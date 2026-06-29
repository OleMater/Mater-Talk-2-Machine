'use client'

import { Activity, ArrowDownToLine, ArrowUpFromLine, Gauge, Clock, Layers } from 'lucide-react'
import { computeSessionTotals, MODEL_ID, type ChatMessage } from '@/lib/chat'

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Activity
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-card p-3 ring-1 ring-border">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-mono text-lg font-semibold tabular-nums text-foreground">
          {value}
        </p>
        {hint && <p className="text-[11px] text-muted-foreground/70">{hint}</p>}
      </div>
    </div>
  )
}

export function SessionMetrics({ messages }: { messages: ChatMessage[] }) {
  const totals = computeSessionTotals(messages)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">
          Session Metrics
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">
          <span className="size-1.5 rounded-full bg-brand" />
          Groq
        </span>
      </div>

      <div className="rounded-lg bg-muted/50 p-3 ring-1 ring-border">
        <p className="text-xs text-muted-foreground">Model</p>
        <p className="break-all font-mono text-sm font-medium text-foreground">
          {MODEL_ID}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Stat
          icon={Layers}
          label="Total tokens"
          value={totals.totalTokens.toLocaleString()}
          hint={`${totals.exchanges} response${totals.exchanges === 1 ? '' : 's'}`}
        />
        <Stat
          icon={Gauge}
          label="Avg throughput"
          value={
            totals.avgTokensPerSecond
              ? `${totals.avgTokensPerSecond.toFixed(1)}`
              : '—'
          }
          hint="tokens / sec"
        />
        <Stat
          icon={ArrowUpFromLine}
          label="Prompt tokens"
          value={totals.promptTokens.toLocaleString()}
          hint="cumulative input"
        />
        <Stat
          icon={ArrowDownToLine}
          label="Completion tokens"
          value={totals.completionTokens.toLocaleString()}
          hint="cumulative output"
        />
        <Stat
          icon={Clock}
          label="Avg response"
          value={
            totals.avgResponseTimeMs
              ? `${(totals.avgResponseTimeMs / 1000).toFixed(2)}s`
              : '—'
          }
          hint="per message"
        />
        <Stat
          icon={Activity}
          label="Exchanges"
          value={totals.exchanges.toLocaleString()}
          hint="this session"
        />
      </div>
    </div>
  )
}
