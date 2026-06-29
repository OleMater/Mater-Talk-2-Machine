import { createUIMessageStreamResponse } from 'ai'
import type { ChatMessage, MessageMetrics } from '@/lib/chat'
import { getMessageText, MODEL_ID } from '@/lib/chat'

export const maxDuration = 30

function toGroqMessages(messages: ChatMessage[]) {
  const history = messages
    .map((message) => {
      const text = getMessageText(message)
      if (!text) return null

      return {
        role: message.role === 'user' ? 'user' : 'assistant',
        content: text,
      }
    })
    .filter(Boolean)

  return [
    {
      role: 'system' as const,
      content:
        'You are a helpful, concise assistant running on Groq. Answer clearly and directly.',
    },
    ...history,
  ]
}

function parseSseEvents(raw: string) {
  const events = raw
    .split('\n\n')
    .map((block) => block.trim())
    .filter(Boolean)

  return events
    .map((event) => {
      const lines = event.split('\n')
      const dataLines = lines
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.replace(/^data:\s?/, '').trim())

      if (dataLines.length === 0) return null

      const data = dataLines.join('\n')
      if (data === '[DONE]') return null

      try {
        return JSON.parse(data)
      } catch {
        return null
      }
    })
    .filter(Boolean)
}

export async function POST(req: Request) {
  const { messages }: { messages: ChatMessage[] } = await req.json()

  const groqApiKey = process.env.GROQ_API_KEY
  if (!groqApiKey) {
    return createUIMessageStreamResponse({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({
            type: 'error' as const,
            errorText: 'Missing GROQ_API_KEY in environment variables.',
          })
          controller.close()
        },
      }),
    })
  }

  const startTime = Date.now()
  const requestBody = {
    model: MODEL_ID,
    stream: true,
    messages: toGroqMessages(messages),
  }

  let response: Response
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqApiKey}`,
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(requestBody),
      signal: req.signal,
    })
  } catch (error) {
    return createUIMessageStreamResponse({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({
            type: 'error' as const,
            errorText:
              error instanceof Error
                ? error.message
                : 'Unable to reach Groq right now.',
          })
          controller.close()
        },
      }),
    })
  }

  if (!response.ok) {
    const errorText = await response.text()
    return createUIMessageStreamResponse({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({
            type: 'error' as const,
            errorText: errorText || 'Groq request failed.',
          })
          controller.close()
        },
      }),
    })
  }

  const stream = new ReadableStream({
    async start(controller) {
      const reader = response.body?.getReader()
      if (!reader) {
        controller.enqueue({
          type: 'error' as const,
          errorText: 'Groq returned no stream body.',
        })
        controller.close()
        return
      }

      const decoder = new TextDecoder()
      let buffer = ''
      let textId = `txt-${Date.now()}`
      let textStarted = false
      let fullText = ''

      try {
        controller.enqueue({
          type: 'start' as const,
          messageMetadata: { model: MODEL_ID, provider: 'Groq' } satisfies MessageMetrics,
        })

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const events = parseSseEvents(buffer)
          buffer = buffer.split('\n\n').pop() ?? ''

          for (const event of events) {
            const delta = event?.choices?.[0]?.delta?.content as string | undefined
            if (delta) {
              if (!textStarted) {
                controller.enqueue({ type: 'text-start' as const, id: textId })
                textStarted = true
              }

              fullText += delta
              controller.enqueue({
                type: 'text-delta' as const,
                id: textId,
                delta,
              })
            }

            const usage = event?.usage
            if (usage) {
              const completionTokens = usage.output_tokens ?? 0
              const promptTokens = usage.input_tokens ?? 0
              const totalTokens = usage.total_tokens ?? 0
              const seconds = (Date.now() - startTime) / 1000
              const tokensPerSecond =
                seconds > 0 && completionTokens > 0
                  ? completionTokens / seconds
                  : 0

              const metadata: MessageMetrics = {
                model: MODEL_ID,
                provider: 'Groq',
                promptTokens,
                completionTokens,
                totalTokens,
                responseTimeMs: Date.now() - startTime,
                tokensPerSecond: Math.round(tokensPerSecond * 10) / 10,
              }

              controller.enqueue({
                type: 'finish' as const,
                finishReason: 'stop',
                messageMetadata: metadata,
              })
            }
          }
        }

        if (textStarted) {
          controller.enqueue({ type: 'text-end' as const, id: textId })
        }

        if (!buffer.includes('[DONE]')) {
          const completionTokens = fullText.length
          const seconds = (Date.now() - startTime) / 1000
          const tokensPerSecond =
            seconds > 0 && completionTokens > 0 ? completionTokens / seconds : 0

          controller.enqueue({
            type: 'finish' as const,
            finishReason: 'stop',
            messageMetadata: {
              model: MODEL_ID,
              provider: 'Groq',
              promptTokens: toGroqMessages(messages).length - 1,
              completionTokens,
              totalTokens: toGroqMessages(messages).length - 1 + completionTokens,
              responseTimeMs: Date.now() - startTime,
              tokensPerSecond: Math.round(tokensPerSecond * 10) / 10,
            } satisfies MessageMetrics,
          })
        }

        controller.close()
      } catch (error) {
        if (textStarted) {
          controller.enqueue({ type: 'text-end' as const, id: textId })
        }

        controller.enqueue({
          type: 'error' as const,
          errorText:
            error instanceof Error ? error.message : 'Groq stream failed.',
        })
        controller.close()
      }
    },
  })

  return createUIMessageStreamResponse({ stream })
}
