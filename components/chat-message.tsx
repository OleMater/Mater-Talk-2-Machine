'use client'

import { Bot, User, Clock, Gauge, Hash } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getMessageText, type ChatMessage } from '@/lib/chat'

function MetricChip({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock
  label: string
  value: string
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
      <Icon className="size-3" aria-hidden="true" />
      <span className="sr-only">{label}: </span>
      {value}
    </span>
  )
}

export function ChatMessageItem({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'
  const text = getMessageText(message)
  const m = message.metadata

  return (
    <div
      className={cn(
        'flex w-full gap-3',
        isUser ? 'flex-row-reverse' : 'flex-row',
      )}
    >
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full',
          isUser
            ? 'bg-primary text-primary-foreground'
            : 'bg-brand text-brand-foreground',
        )}
        aria-hidden="true"
      >
        {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
      </div>

      <div
        className={cn(
          'flex min-w-0 max-w-[85%] flex-col gap-1.5',
          isUser ? 'items-end' : 'items-start',
        )}
      >
        <div
          className={cn(
            'whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
            isUser
              ? 'rounded-tr-sm bg-primary text-primary-foreground'
              : 'rounded-tl-sm bg-card text-card-foreground ring-1 ring-border',
          )}
        >
          {text || (
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-current" />
            </span>
          )}
        </div>

        {!isUser && m && m.totalTokens !== undefined && (
          <div className="flex flex-wrap items-center gap-1.5">
            <MetricChip
              icon={Hash}
              label="Tokens"
              value={`${m.promptTokens ?? 0}+${m.completionTokens ?? 0} tok`}
            />
            {m.responseTimeMs !== undefined && (
              <MetricChip
                icon={Clock}
                label="Response time"
                value={`${(m.responseTimeMs / 1000).toFixed(2)}s`}
              />
            )}
            {m.tokensPerSecond ? (
              <MetricChip
                icon={Gauge}
                label="Throughput"
                value={`${m.tokensPerSecond} tok/s`}
              />
            ) : null}
            {m.model && (
              <span className="font-mono text-[11px] text-muted-foreground/70">
                {m.model}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
