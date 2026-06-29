'use client'

import { useEffect, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { ArrowUp, Square, Trash2, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChatMessageItem } from '@/components/chat-message'
import { SessionMetrics } from '@/components/session-metrics'
import { STORAGE_KEY, type ChatMessage } from '@/lib/chat'

export function ChatPanel() {
  const [input, setInput] = useState('')
  const [restored, setRestored] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const { messages, sendMessage, status, stop, setMessages, error } =
    useChat<ChatMessage>({
      transport: new DefaultChatTransport({ api: '/api/chat' }),
    })

  const isBusy = status === 'streaming' || status === 'submitted'

  // Restore the conversation from localStorage once on mount so a refresh
  // doesn't lose the session.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[]
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed)
        }
      }
    } catch {
      // Ignore malformed storage.
    }
    setRestored(true)
  }, [setMessages])

  // Persist the conversation whenever it changes (after the initial restore).
  useEffect(() => {
    if (!restored) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
    } catch {
      // Ignore quota errors.
    }
  }, [messages, restored])

  // Keep the latest message in view.
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text || isBusy) return
    sendMessage({ text })
    setInput('')
  }

  function handleClear() {
    setMessages([])
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore.
    }
  }

  return (
    <div className="mx-auto grid h-dvh w-full max-w-6xl grid-cols-1 gap-0 lg:grid-cols-[1fr_320px]">
      {/* Chat column */}
      <div className="flex h-dvh min-w-0 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-brand text-brand-foreground">
              <Zap className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-tight text-foreground">
                Groq Chat
              </h1>
              <p className="text-xs text-muted-foreground">
                Streaming responses with live usage metrics
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClear}
            disabled={messages.length === 0 || isBusy}
            className="text-muted-foreground"
          >
            <Trash2 className="size-4" />
            <span className="sr-only sm:not-sr-only">Clear</span>
          </Button>
        </header>

        <div
          ref={scrollRef}
          className="flex-1 space-y-6 overflow-y-auto px-4 py-6"
        >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                <Zap className="size-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Start a conversation
                </p>
                <p className="mx-auto max-w-xs text-pretty text-sm text-muted-foreground">
                  Send a message and watch token usage, response time, and
                  throughput update in real time.
                </p>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <ChatMessageItem key={message.id} message={message} />
            ))
          )}

          {error && (
            <p className="rounded-lg bg-destructive/10 px-4 py-2 text-sm text-destructive">
              Something went wrong. Please try again.
            </p>
          )}
        </div>

        <div className="border-t border-border bg-background px-4 py-3">
          <form onSubmit={handleSubmit} className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  handleSubmit(e)
                }
              }}
              rows={1}
              placeholder="Send a message..."
              className="max-h-40 min-h-[44px] flex-1 resize-none rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground outline-none ring-ring/50 transition focus-visible:ring-2"
            />
            {isBusy ? (
              <Button
                type="button"
                onClick={() => stop()}
                size="icon"
                variant="secondary"
                className="size-11 shrink-0 rounded-xl"
              >
                <Square className="size-4 fill-current" />
                <span className="sr-only">Stop generating</span>
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                disabled={!input.trim()}
                className="size-11 shrink-0 rounded-xl bg-brand text-brand-foreground hover:bg-brand/90"
              >
                <ArrowUp className="size-4" />
                <span className="sr-only">Send message</span>
              </Button>
            )}
          </form>
          <p className="mt-1.5 text-center text-[11px] text-muted-foreground/70">
            History is saved to this browser and survives a refresh.
          </p>
        </div>
      </div>

      {/* Metrics sidebar */}
      <aside className="hidden border-l border-border bg-muted/30 p-4 lg:block lg:overflow-y-auto">
        <SessionMetrics messages={messages} />
      </aside>
    </div>
  )
}
