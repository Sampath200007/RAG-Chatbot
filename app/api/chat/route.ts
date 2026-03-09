import { huggingface } from "@ai-sdk/huggingface";
import { streamText } from "ai";
import { DataAPIClient } from "@datastax/astra-db-ts";

const {
  ASTRA_DB_NAMESPACE,
  ASTRA_DB_COLLECTION,
  ASTRA_DB_API_ENDPOINT,
  ASTRA_DB_APPLICATION_TOKEN,
  HUGGINGFACE_API_KEY,
} = process.env;

const client = new DataAPIClient(ASTRA_DB_APPLICATION_TOKEN);
const db = client.db(ASTRA_DB_API_ENDPOINT!, { namespace: ASTRA_DB_NAMESPACE });

async function getEmbedding(text: string): Promise<number[]> {
  const response = await fetch(
    "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${HUGGINGFACE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ inputs: text }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error("HuggingFace API error:", response.status, errorText);
    throw new Error(`HuggingFace API error: ${response.status}`);
  }

  const result = await response.json();
  return result;
}

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();

    const lastMessage = messages[messages.length - 1];
    const latestMessageText = lastMessage?.parts?.[0]?.text || lastMessage?.content;

    if (!latestMessageText) {
      return new Response("Message content is missing", { status: 400 });
    }

    const embedding = await getEmbedding(latestMessageText);

    let docContext = "";
    try {
      const collection = db.collection(ASTRA_DB_COLLECTION as string);
      const cursor = collection.find({}, {
        sort: { $vector: embedding },
        limit: 5,
      });
      const documents = await cursor.toArray();
      docContext = documents.map((doc) => doc.text).join("\n\n");
    } catch (e) {
      console.error("Error querying Astra DB", e);
    }

    // Convert v5 parts format → content string format for streamText
    const convertedMessages = messages.map((msg: any) => ({
      role: msg.role,
      content: msg.parts?.[0]?.text ?? msg.content ?? "",
    }));

    const streamResult = streamText({
      model: huggingface("meta-llama/Llama-3.1-8B-Instruct"),
      system: `You are an F1 expert assistant. Use the context below to answer the user's question.
               ----------------
               CONTEXT: ${docContext}
               ----------------`,
      messages: convertedMessages, // ← use converted messages
    });

    return streamResult.toUIMessageStreamResponse();

  } catch (err) {
    console.error("API Route Error:", err);
    return new Response("Internal Error", { status: 500 });
  }
}