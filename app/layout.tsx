import "./global.css";

export const metadata = {
  title: "RAG Chatbot",
  description: "F1 GPT Chatbot",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
