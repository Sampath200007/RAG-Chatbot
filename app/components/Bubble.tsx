import React from "react"


interface BubbleProps {
    // Using `any` here as a safe fallback in case the strict v6 Message type causes TS errors with custom part additions
    message: any;
}

const Bubble = ({ message }: BubbleProps) => {
    // Read from the new 'parts' array instead of the deprecated 'content' string
    const { role, parts } = message
    console.log("Message:", JSON.stringify(message, null, 2)) // ← add this
    return (
        <div className={`${role}bubble`}>
            {parts?.map((part: any, index: number) => {
                // Ensure we only render the text parts (helpful if you add images/tools later)
                if (part.type === "text") {
                    return <span key={`part-${index}`}>{part.text}</span>
                }
                return null
            })}
        </div>
    )
}

export default Bubble