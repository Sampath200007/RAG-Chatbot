import { DataAPIClient } from "@datastax/astra-db-ts";
import { PuppeteerWebBaseLoader } from "@langchain/community/document_loaders/web/puppeteer";
import { HuggingFaceTransformersEmbeddings } from "@langchain/community/embeddings/huggingface_transformers";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import "dotenv/config";

type SimilarityMetric = "dot_product" | "cosine" | "euclidean" // use to measure how two vector databases are
// Add this after your imports
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
//Reading Environment variables (read these values from .env file)

const { ASTRA_DB_NAMESPACE,
    ASTRA_DB_COLLECTION,
    ASTRA_DB_API_ENDPOINT,
    ASTRA_DB_APPLICATION_TOKEN,
} = process.env

if (!ASTRA_DB_NAMESPACE || !ASTRA_DB_COLLECTION || !ASTRA_DB_API_ENDPOINT || !ASTRA_DB_APPLICATION_TOKEN) {
    throw new Error("Missing required environment variables. Check your .env file.");
}
// Initialize the Gemini Embeddings
const embeddings = new HuggingFaceTransformersEmbeddings({
    model: "Xenova/all-MiniLM-L6-v2",
});

// Initialize the text splitter
const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 512,
    chunkOverlap: 100,
});

const f1Data = [
    "https://en.wikipedia.org/wiki/Formula_One",
    "https://www.skysports.com/f1/news/12433/13117256/lewis-hamilton-says-move-to-ferrari-from-mercedes-doesnt-need-vindicating-amid-irritation-at-coverage",
    "https://www.formula1.com/en/latest",
    "https://en.wikipedia.org/wiki/2025_Formula_One_World_Championship",
    "https://en.wikipedia.org/wiki/List_of_Formula_One_World_Drivers%27_Champions",
    "https://en.wikipedia.org/wiki/2024_Formula_One_World_Championship",
    "https://f1.fandom.com/wiki/World_Drivers%27_Championship",
    "https://en.wikipedia.org/wiki/2021_Formula_One_World_Championship",
    "https://www.formula1.com/en/teams/ferrari"


]

//This connects to AstraDB database using API
const client = new DataAPIClient(ASTRA_DB_APPLICATION_TOKEN, {
    httpOptions: {
        maxTimeMS: 120000,
    },
});
const db = client.db(ASTRA_DB_API_ENDPOINT, { namespace: ASTRA_DB_NAMESPACE })

// Create vector collection
const createCollection = async (
    similarityMetric: SimilarityMetric = "cosine") => {

    //const ai = new GoogleGenAI({});
    const res = await db.createCollection(ASTRA_DB_COLLECTION, {
        vector: {
            dimension: 384,
            metric: similarityMetric,
        },
        checkExists: false,
    });
    console.log(res);
};

//functionto load sample Data

const loadSampleData = async () => {
    const collection = await db.collection(ASTRA_DB_COLLECTION);

    for await (const url of f1Data) {
        console.log(`\nScraping: ${url}`);
        const content = await scrapePage(url);
        const chunks = await splitter.splitText(content);
        console.log(`Split into ${chunks.length} chunks`);

        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            try {
                // ✅ FIX 2: Generate embedding first, completely separate from the insert
                console.log(`Embedding chunk ${i + 1}/${chunks.length}...`);
                const vector = await embeddings.embedQuery(chunk);

                // ✅ FIX 3: Only call insertOne after embedding is ready
                console.log(`Inserting chunk ${i + 1}/${chunks.length}...`);
                const res = await collection.insertOne(
                    { $vector: vector, text: chunk },
                    { maxTimeMS: 120000 } // ✅ FIX 4: Per-operation timeout too
                );
                console.log(`✅ Inserted: ${res.insertedId}`);

                await sleep(500);
            } catch (err) {
                console.error(`❌ Failed on chunk ${i + 1}:`, err);
                // ✅ FIX 5: Skip failed chunks instead of crashing everything
                continue;
            }
        }
    }
};

const scrapePage = async (url: string) => {
    const loader = new PuppeteerWebBaseLoader(url, {
        launchOptions: { headless: true },
        gotoOptions: { waitUntil: "domcontentloaded" },
    });

    const docs = await loader.load();
    // Combine all page content and strip extra whitespace/tags
    return docs.map(doc => doc.pageContent).join(" ").replace(/<[^>]*>?/gm, '');
};


createCollection().then(() => loadSampleData())