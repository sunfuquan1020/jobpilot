'use client'

import { useState, useRef, useEffect } from 'react'
import type { ChatMessage, Resume } from '@/lib/types'
import { agentApi, resumesApi } from '@/lib/api'
import AutofillPanel from '@/components/autofill/AutofillPanel'
import { useI18n } from '@/lib/i18n'

const QUICK_PROMPT_KEYS = ['quickPrompt1', 'quickPrompt2', 'quickPrompt3', 'quickPrompt4']

function BlinkCursor() {
  return <span className="inline-block w-0.5 h-4 bg-slate-500 animate-pulse ml-0.5 align-middle" />
}

function ChatTab({ resumes, selectedResume }: { resumes: Resume[]; selectedResume?: number }) {
  const { t, lang } = useI18n()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Welcome message follows the active language until the user starts chatting
  const displayMessages: ChatMessage[] = messages.length > 0
    ? messages
    : [{ role: 'assistant', content: t('agentWelcome') }]

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (text: string) => {
    if (!text.trim() || streaming) return
    const base = messages.length > 0 ? messages : [{ role: 'assistant' as const, content: t('agentWelcome') }]
    const updatedMessages = [...base, { role: 'user' as const, content: text }]
    setMessages([...updatedMessages, { role: 'assistant', content: '' }])
    setInput('')
    setStreaming(true)

    try {
      const langHint: ChatMessage = {
        role: 'user',
        content: lang === 'zh' ? '请用中文回答。' : 'Please answer in English.',
      }
      const apiMessages = [langHint, ...updatedMessages]
      const res = await agentApi.streamChat(apiMessages, selectedResume)

      if (!res.body) return
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ') || line === 'data: [DONE]') continue
          try {
            const data = JSON.parse(line.slice(6))
            if (data.token) {
              setMessages(prev => {
                const next = [...prev]
                next[next.length - 1] = { role: 'assistant', content: next[next.length - 1].content + data.token }
                return next
              })
            }
          } catch {}
        }
      }
    } catch {
      setMessages(prev => {
        const next = [...prev]
        next[next.length - 1] = { role: 'assistant', content: t('agentUnavailable') }
        return next
      })
    } finally {
      setStreaming(false)
    }
  }

  return (
    <>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {displayMessages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-xs font-bold shrink-0 mr-2 mt-0.5">
                AI
              </div>
            )}
            <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
              msg.role === 'user'
                ? 'bg-violet-600 text-white rounded-tr-sm'
                : 'bg-white text-slate-700 rounded-tl-sm border border-slate-100'
            }`}>
              {msg.content || (streaming && i === displayMessages.length - 1 ? <BlinkCursor /> : '')}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts */}
      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2 my-3">
          {QUICK_PROMPT_KEYS.map(key => (
            <button
              key={key}
              onClick={() => sendMessage(t(key))}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:border-violet-300 text-slate-600 hover:text-slate-900 text-xs rounded-full transition-colors"
            >
              {t(key)}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 mt-3">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input) } }}
          placeholder={t('agentInputPlaceholder')}
          disabled={streaming}
          className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-violet-400 disabled:opacity-50"
        />
        <button
          onClick={() => sendMessage(input)}
          disabled={!input.trim() || streaming}
          className="px-4 py-3 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded-xl transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </>
  )
}

export default function AgentPage() {
  const { t } = useI18n()
  const [tab, setTab] = useState<'chat' | 'autofill'>('chat')
  const [resumes, setResumes] = useState<Resume[]>([])
  const [selectedResume, setSelectedResume] = useState<number | undefined>()

  useEffect(() => {
    resumesApi.list().then(rs => {
      setResumes(rs)
      if (rs.length > 0) setSelectedResume(rs[0].id)
    })
  }, [])

  return (
    <div className="flex flex-col h-full max-w-3xl mx-auto px-4 py-4">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t('agentTitle')}</h1>
            <p className="text-slate-500 text-xs mt-0.5">{t('agentSubtitle')}</p>
          </div>
          {tab === 'chat' && resumes.length > 0 && (
            <select
              value={selectedResume || ''}
              onChange={e => setSelectedResume(Number(e.target.value) || undefined)}
              className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-600 focus:outline-none focus:border-violet-400"
            >
              <option value="">{t('noResumeOption')}</option>
              {resumes.map(r => (
                <option key={r.id} value={r.id}>{r.name || r.filename}</option>
              ))}
            </select>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-3 bg-slate-100 rounded-xl p-1 w-fit">
          {([['chat', 'agentTabChat'], ['autofill', 'agentTabAutofill']] as const).map(([key, labelKey]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                tab === key ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
      </div>

      {tab === 'chat' ? (
        <ChatTab resumes={resumes} selectedResume={selectedResume} />
      ) : (
        <div className="flex-1 overflow-y-auto"><AutofillPanel resumes={resumes} /></div>
      )}
    </div>
  )
}
