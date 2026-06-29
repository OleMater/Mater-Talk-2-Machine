import { convertToModelMessages, streamText } from 'ai'
import { createGroq } from '@ai-sdk/groq'
import type { ChatMessage, MessageMetrics } from '@/lib/chat'
import { MODEL_ID } from '@/lib/chat'

export const maxDuration = 30

export async function POST(req: Request) {
  const { messages }: { messages: ChatMessage[] } = await req.json()

  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    throw new Error('Missing GROQ_API_KEY in environment variables.')
  }

  const groqProvider = createGroq({ apiKey: groqApiKey })
  globalThis.AI_SDK_DEFAULT_PROVIDER = groqProvider as any

  // Timing for tokens-per-second + response time metrics.
  let startTime = Date.now()

  const result = streamText({
    model: MODEL_ID,
    system:
      'You are a helpful, concise assistant running on Groq. Answer clearly and directly.',
    messages: await convertToModelMessages(messages),
    abortSignal: req.signal,
  })

  return result.toUIMessageStreamResponse<ChatMessage>({
    originalMessages: messages,
    messageMetadata: ({ part }): MessageMetrics | undefined => {
      if (part.type === 'start') {
        startTime = Date.now()
        return { model: MODEL_ID, provider: 'Groq' }
      }

      if (part.type === 'finish') {
        const responseTimeMs = Date.now() - startTime
        const usage = part.totalUsage
        const completionTokens = usage?.outputTokens ?? 0
        const seconds = responseTimeMs / 1000
        const tokensPerSecond =
          seconds > 0 && completionTokens > 0 ? completionTokens / seconds : 0

        return {
          model: MODEL_ID,
          provider: 'Groq',
          promptTokens: usage?.inputTokens ?? 0,
          completionTokens,
          totalTokens: usage?.totalTokens ?? 0,
          responseTimeMs,
          tokensPerSecond: Math.round(tokensPerSecond * 10) / 10,
        }
      }

      return undefined
    },
  })
}
