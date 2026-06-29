import type { UIMessage } from 'ai'

/**
 * Per-message metrics attached as message metadata by the API route.
 * These come from the Groq usage object plus server-side timing.
 */
export type MessageMetrics = {
  model?: string
  provider?: string
  promptTokens?: number
  completionTokens?: number
  totalTokens?: number
  responseTimeMs?: number
  tokensPerSecond?: number
}

export type ChatMessage = UIMessage<MessageMetrics>

export const STORAGE_KEY = 'groq-chat-session-v1'

/** The model id requested through the AI Gateway, pinned to the Groq provider. */
export const MODEL_ID = 'openai/gpt-oss-120b'

export function getMessageText(message: ChatMessage): string {
  return (message.parts ?? [])
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('')
}

export type SessionTotals = {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  exchanges: number
  avgTokensPerSecond: number
  avgResponseTimeMs: number
}

/** Aggregate cumulative usage across every assistant response in the session. */
export function computeSessionTotals(messages: ChatMessage[]): SessionTotals {
  let promptTokens = 0
  let completionTokens = 0
  let totalTokens = 0
  let exchanges = 0
  let tpsSum = 0
  let tpsCount = 0
  let responseTimeSum = 0

  for (const message of messages) {
    if (message.role !== 'assistant') continue
    const m = message.metadata
    if (!m || m.totalTokens === undefined) continue
    exchanges += 1
    promptTokens += m.promptTokens ?? 0
    completionTokens += m.completionTokens ?? 0
    totalTokens += m.totalTokens ?? 0
    if (m.tokensPerSecond) {
      tpsSum += m.tokensPerSecond
      tpsCount += 1
    }
    if (m.responseTimeMs) {
      responseTimeSum += m.responseTimeMs
    }
  }

  return {
    promptTokens,
    completionTokens,
    totalTokens,
    exchanges,
    avgTokensPerSecond: tpsCount > 0 ? tpsSum / tpsCount : 0,
    avgResponseTimeMs: exchanges > 0 ? responseTimeSum / exchanges : 0,
  }
}
