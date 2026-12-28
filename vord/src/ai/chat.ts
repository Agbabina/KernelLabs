export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

type ChatCompletionResponse = {
  choices?: Array<{ message?: { content?: unknown } }>
  error?: string
}

/** Sends a conversation to the backend; provider keys stay on the server. */
export async function askAiChat(messages: ChatMessage[], backendUrl = 'http://localhost:8080'): Promise<string> {
  let response: Response
  try {
    response = await fetch(`${backendUrl.replace(/\/$/, '')}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    })
  } catch {
    throw new Error('AI service unreachable. Check that it is running and that the backend URL is correct.')
  }

  const body = await response.json().catch(() => null) as ChatCompletionResponse | null
  if (!response.ok) throw new Error(body?.error || `AI service returned HTTP ${response.status}.`)

  const content = body?.choices?.[0]?.message?.content
  if (typeof content !== 'string') throw new Error('AI service returned an invalid response.')
  return content
}
