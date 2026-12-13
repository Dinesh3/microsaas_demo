import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'

type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

const SUGGESTIONS = [
  'What needs attention today?',
  'How is my quotation pipeline?',
  'Summarize overdue payments',
]

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ detail?: string }>(error)) {
    return error.response?.data?.detail ?? 'The assistant could not respond. Please try again.'
  }
  return 'The assistant could not respond. Please try again.'
}

export default function ChatWidget({
  userName,
  variant = 'floating',
  onStartConversation,
  onNewChat,
}: {
  userName?: string
  variant?: 'floating' | 'landing' | 'conversation'
  onStartConversation?: () => void
  onNewChat?: () => void
}) {
  const embedded = variant !== 'floating'
  const landing = variant === 'landing'
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const conversationRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if ((open || embedded) && (messages.length > 0 || sending || error)) {
      const conversation = conversationRef.current
      conversation?.scrollTo({ top: conversation.scrollHeight, behavior: 'smooth' })
    }
  }, [open, embedded, messages, sending, error])

  async function sendMessage(text: string) {
    const content = text.trim()
    if (!content || sending) return

    const previousMessages = landing ? [] : messages
    const conversation = [...previousMessages, { role: 'user' as const, content }]
    const recentMessages = conversation.slice(-10)
    if (recentMessages[0]?.role === 'assistant') recentMessages.shift()

    setMessages(conversation)
    setInput('')
    setError('')
    setSending(true)
    if (landing) onStartConversation?.()

    try {
      const response = await api.post<{ answer: string }>('/agent/chat', { messages: recentMessages }, { timeout: 40000 })
      setMessages((current) => [...current, { role: 'assistant', content: response.data.answer }])
    } catch (requestError) {
      setMessages(previousMessages)
      setInput(content)
      setError(getErrorMessage(requestError))
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void sendMessage(input)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void sendMessage(input)
    }
  }

  function startNewChat() {
    setMessages([])
    setInput('')
    setError('')
    setShowGuide(false)
    onNewChat?.()
  }

  const conversationContent = (
    <>
      {messages.map((message, index) => (
        <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          <p className={`${embedded && message.role === 'assistant' ? 'w-full py-2 text-ink' : `max-w-[88%] rounded-2xl px-4 py-3 ${message.role === 'user' ? 'rounded-br-sm bg-violet/10 text-ink' : 'rounded-bl-sm border border-ink-100 bg-white text-ink'}`} whitespace-pre-wrap break-words text-sm leading-7 sm:text-base`}>
            {message.content}
          </p>
        </div>
      ))}
      {sending && <p role="status" className="animate-pulse text-sm text-violet">Reviewing your business summary...</p>}
      {error && <p role="alert" className="rounded-xl border border-rust/15 bg-rust/10 px-3 py-2.5 text-xs leading-5 text-rust">{error}</p>}
    </>
  )

  const composer = (
    <form onSubmit={handleSubmit} className={embedded ? 'relative z-10 w-full' : 'shrink-0 border-t border-ink-100 bg-white p-3 sm:p-4'}>
      <div className={`${embedded ? 'home-composer rounded-[28px] p-4 sm:p-5' : 'rounded-2xl bg-ink-50/60 p-2'} border border-ink-100 bg-white transition-shadow focus-within:border-violet/40 focus-within:ring-4 focus-within:ring-violet/5`}>
        <textarea
          ref={inputRef}
          rows={landing ? 3 : 1}
          maxLength={2000}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={embedded ? 'Tell me what you need help with...' : 'Ask about your business…'}
          aria-label="Message the assistant"
          className="focus-ring w-full max-h-36 min-h-10 min-w-0 resize-none rounded-xl border-0 bg-transparent px-1 py-1 text-base text-ink shadow-none placeholder:text-ink-400 focus:ring-0"
          disabled={sending}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[11px] text-ink-400">{embedded ? 'Read-only insights. You stay in control.' : 'Aggregate data only'}</span>
          <button type="submit" disabled={sending || !input.trim()} className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-900 text-white transition-colors hover:bg-violet disabled:cursor-not-allowed disabled:opacity-35" aria-label="Send message">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
              <path d="M12 19V5m-6 6 6-6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
      <p className="mt-3 text-center text-[10px] leading-5 text-ink-400">Aggregate business data and your messages are sent to Gemini. Avoid identifying details.</p>
    </form>
  )

  if (embedded) {
    const started = variant === 'conversation'
    return (
      <section aria-label="Site Ledger AI chat" className={`home-assistant ${started ? 'home-assistant-active' : ''}`}>
        {started ? (
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col overflow-hidden">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-ink-100 pb-4">
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-ink">Site Ledger <span className="text-violet">AI</span></h1>
                <p className="mt-1 text-xs text-ink-400">Your read-only business assistant</p>
              </div>
              <button type="button" onClick={startNewChat} disabled={sending} aria-label="Start a new chat" className="focus-ring rounded-full border border-ink-100 bg-white px-4 py-2 text-xs font-semibold text-ink disabled:opacity-40">New chat</button>
            </header>
            <div ref={conversationRef} className="min-h-0 flex-1 space-y-6 overflow-y-auto py-6 pr-2" aria-live="polite">
              {messages.length === 0 && !sending && !error && <p className="rounded-2xl border border-violet/10 bg-white p-5 text-sm leading-6 text-ink-400">Ask about payments, quotations or today&apos;s priorities to start a conversation. Only aggregate business data is available; no records are changed.</p>}
              {conversationContent}
              {!sending && messages.some((message) => message.role === 'assistant') && (
                <div className="rounded-2xl border border-violet/15 bg-white/80 p-4">
                  <h2 className="text-sm font-bold text-ink">Continue in your workspace</h2>
                  <p className="mt-1 text-xs text-ink-400">Review the records yourself. Chat does not make changes.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[['/payments', 'Payments'], ['/quotations', 'Quotations'], ['/tasks', 'Tasks']].map(([to, label]) => (
                      <Link key={to} to={to} className="focus-ring rounded-full border border-violet/15 bg-violet/5 px-4 py-2 text-xs font-semibold text-violet">{label} <span aria-hidden="true">&rarr;</span></Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {composer}
          </div>
        ) : (
          <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center">
            <span className="mb-6 rounded-full border border-violet/15 bg-white/70 px-4 py-2 text-xs font-semibold text-violet">Site Ledger AI / Your business, in focus</span>
            <h1 className="max-w-3xl text-center text-4xl font-extrabold leading-[1.12] tracking-tight text-ink-900 sm:text-5xl lg:text-[56px]">What needs attention<br className="hidden sm:block" /> in your business today?</h1>
            <p className="mb-8 mt-5 max-w-xl text-center text-sm leading-6 text-ink-400 sm:text-base">Hi {userName?.split(' ')[0] || 'there'}. Start with a question. Get clarity on your payments, pipeline and next priorities.</p>
            {composer}
            {error && <p role="alert" className="mt-4 w-full rounded-xl bg-rust/10 p-3 text-sm text-rust">{error}</p>}
            <button type="button" aria-expanded={showGuide} onClick={() => setShowGuide((current) => !current)} className="focus-ring mt-5 rounded-full border border-violet/20 bg-violet/10 px-5 py-3 text-sm text-ink-600">Need a starting point? <span className="ml-1 font-bold text-violet">{showGuide ? 'Hide guide' : 'Guide me'}</span></button>
            {showGuide && (
              <div className="mt-4 w-full rounded-2xl border border-violet/15 bg-white/90 p-4 text-left">
                <h2 className="text-sm font-bold text-ink">Choose what you want to understand</h2>
                <p className="mt-1 text-xs leading-5 text-ink-400">Try payments for cash flow, quotations for your pipeline, or today&apos;s priorities. Select a question below, or write your own. Suggestions fill the box; only Send contacts Gemini.</p>
              </div>
            )}
            <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => { setInput(suggestion); inputRef.current?.focus(); }} className="focus-ring rounded-full border border-ink-100/80 bg-white/85 px-4 py-3 text-xs font-medium text-ink transition-colors hover:border-violet/30 hover:bg-violet/5 sm:text-sm">{suggestion}</button>
              ))}
            </div>
          </div>
        )}
      </section>
    )
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      {open && (
        <section
          aria-label="Site Ledger AI chat"
          className="chat-panel mb-3 shadow-modal flex flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white"
        >
          <header className="chat-header flex shrink-0 items-center gap-3 px-4 py-4 text-white sm:px-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                <path d="m12 2 1.8 7.2L21 11l-7.2 1.8L12 20l-1.8-7.2L3 11l7.2-1.8L12 2Z" fill="currentColor" />
                <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" fill="currentColor" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-extrabold tracking-tight">Your AI workspace</h2>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-white/80">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                Business insights, without the busywork
              </p>
            </div>
            <button
              type="button"
              onClick={startNewChat}
              disabled={sending}
              className="focus-ring shrink-0 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Start a new chat"
              title="New chat"
            >
              New chat
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="focus-ring flex h-9 w-9 items-center justify-center rounded-full text-xl leading-none text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Close chat"
            >
              ×
            </button>
          </header>

          <div ref={conversationRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-brass-50/50 via-white to-white p-4 sm:p-5" aria-live="polite">
            {messages.length === 0 && (
              <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-sm">
                <span className="mb-4 inline-flex rounded-full border border-violet/15 bg-violet/5 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-violet">Read-only assistant</span>
                <p className="text-lg font-display font-extrabold tracking-tight text-ink">
                  Hi {userName?.split(' ')[0] || 'there'}.<br />Let&apos;s find your next focus.
                </p>
                <p className="mt-3 max-w-lg text-xs leading-5 text-ink-400">
                  Get a clearer view of your pipeline, payments and priorities. Choose a starting point or ask a question.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendMessage(suggestion)}
                      disabled={sending}
                      className="focus-ring rounded-xl border border-ink-100 bg-white px-3 py-2 text-left text-xs font-semibold text-ink-600 shadow-sm transition-colors hover:border-brass/40 hover:bg-brass-50 hover:text-brass disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[11px] leading-5 text-ink-400">Only aggregate business data is shared. Messages go to Gemini; avoid identifying details. No records are changed.</p>
              </div>
            )}

            {conversationContent}
          </div>

          {composer}
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="chat-header focus-ring ml-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-elevated transition-all hover:-translate-y-1 hover:brightness-110"
        aria-label={open ? 'Close business assistant' : 'Open business assistant'}
        aria-expanded={open}
      >
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-6 w-6" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
            <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 7.7 7.7 0 0 1-3.3-.75L4 20l1.2-4.1A7.5 7.5 0 1 1 20 11.5Z" />
            <path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01" />
          </svg>
        )}
      </button>
    </div>
  )
}
