"use client"

import React, { useState } from "react"
import Image from "next/image"
import f1GPTLogo from "./assets/car.jpg"
import { useChat } from "@ai-sdk/react"
import Bubble from "./components/Bubble"
import LoadingBubble from "./components/LoadingBubble"
import PromptSuggestionRow from "./components/PromptSuggestionRow"

const Home = () => {
  const [input, setInput] = useState("")
  const { messages, sendMessage, status } = useChat()

  const isLoading = status === "streaming" || status === "submitted"
  const noMessages = !messages || messages.length === 0

  const handlePrompt = (promptText: string): void => {
    sendMessage({ text: promptText })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return
    sendMessage({ text: input })
    setInput("")
  }

  return (
    <main>
      <Image src={f1GPTLogo} width={250} height={150} alt="F1GPT Logo" />

      <section className={noMessages ? "" : "populated"}>
        {noMessages ? (
          <>
            <p className="starter-text">The Ultimate place for formula1</p>
            <br />
            <PromptSuggestionRow onPromptClick={handlePrompt} />
          </>
        ) : (
          <>
            {messages.map((message, index) => (
              <Bubble key={`message-${index}`} message={message} />
            ))}
            {isLoading && <LoadingBubble />}
          </>
        )}
      </section>

      <form onSubmit={handleSubmit}>
        <input
          className="question-box"
          onChange={(e) => setInput(e.target.value)}
          value={input}
          placeholder="Ask me something..."
          disabled={isLoading}
        />
        <input type="submit" disabled={isLoading} value="Send" />
      </form>
    </main>
  )
}

export default Home