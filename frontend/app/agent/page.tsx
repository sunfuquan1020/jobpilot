'use client'

import { useState, useRef, useEffect } from 'react'
import type { AutofillField, ChatMessage, Resume } from '@/lib/types'
import { agentApi, resumesApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

const QUICK_PROMPT_KEYS = ['quickPrompt1', 'quickPrompt2', 'quickPrompt3', 'quickPrompt4']

function BlinkCursor() {
  return <span className="inline-block w-0.5 h-4 bg-white/60 animate-pulse ml-0.5 align-middle" />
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
                : 'bg-[#1a1d2e] text-slate-200 rounded-tl-sm border border-white/5'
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
              className="px-3 py-1.5 bg-[#1a1d2e] border border-white/10 hover:border-violet-500/40 text-slate-300 hover:text-white text-xs rounded-full transition-colors"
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
          className="flex-1 bg-[#1a1d2e] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 disabled:opacity-50"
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

function buildBookmarklet(fields: AutofillField[]): string {
  const data = JSON.stringify(
    fields.filter(f => f.value).map(f => ({ n: f.name, v: f.value }))
  )
  const script =
    `(function(){var d=${data};d.forEach(function(f){` +
    `var el=document.querySelector('[name="'+f.n+'"]')||document.getElementById(f.n);` +
    `if(el){el.value=f.v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}` +
    `});})();`
  return 'javascript:' + encodeURIComponent(script)
}

function AutofillTab({ resumes }: { resumes: Resume[] }) {
  const { t } = useI18n()
  const [url, setUrl] = useState('')
  const [resumeId, setResumeId] = useState<number | undefined>(resumes[0]?.id)
  const [fields, setFields] = useState<AutofillField[] | null>(null)
  const [running, setRunning] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [copiedName, setCopiedName] = useState('')

  const run = async () => {
    if (!url.trim() || running) return
    setRunning(true)
    setErrorMsg('')
    setFields(null)
    try {
      const result = await agentApi.autofill(url.trim(), resumeId)
      setFields(result.fields)
    } catch {
      setErrorMsg(t('autofillFailed'))
    } finally {
      setRunning(false)
    }
  }

  const copyValue = async (field: AutofillField) => {
    await navigator.clipboard.writeText(field.value)
    setCopiedName(field.name)
    setTimeout(() => setCopiedName(''), 1500)
  }

  const copyAll = async () => {
    if (!fields) return
    const text = fields.filter(f => f.value).map(f => `${f.label}: ${f.value}`).join('\n')
    await navigator.clipboard.writeText(text)
    setCopiedName('__all__')
    setTimeout(() => setCopiedName(''), 1500)
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <p className="text-sm text-slate-400 mb-4">{t('autofillDesc')}</p>

      <div className="space-y-3">
        <input
          type="url"
          value={url}
          onChange={e => setUrl(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') run() }}
          placeholder={t('autofillUrlPlaceholder')}
          className="w-full bg-[#1a1d2e] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50"
        />
        <div className="flex gap-2">
          {resumes.length > 0 && (
            <select
              value={resumeId || ''}
              onChange={e => setResumeId(Number(e.target.value) || undefined)}
              className="bg-[#1a1d2e] border border-white/10 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-violet-500/50"
            >
              <option value="">{t('noResumeOption')}</option>
              {resumes.map(r => (
                <option key={r.id} value={r.id}>{r.name || r.filename}</option>
              ))}
            </select>
          )}
          <button
            onClick={run}
            disabled={!url.trim() || running}
            className="flex-1 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            {running ? t('autofillRunning') : t('autofillBtn')}
          </button>
        </div>
      </div>

      {errorMsg && <p className="text-sm text-red-400 mt-3">{errorMsg}</p>}

      {fields !== null && fields.length === 0 && (
        <p className="text-sm text-slate-400 mt-4 bg-[#1a1d2e] border border-white/5 rounded-xl p-4">{t('autofillEmpty')}</p>
      )}

      {fields !== null && fields.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-slate-500 uppercase tracking-wider">
              {t('autofillFieldCol')} → {t('autofillValueCol')}
            </p>
            <button onClick={copyAll} className="text-xs text-violet-300 hover:text-violet-200">
              {copiedName === '__all__' ? t('copied') : t('autofillCopyAll')}
            </button>
          </div>
          <div className="space-y-2">
            {fields.map(field => (
              <div key={field.name} className="bg-[#1a1d2e] border border-white/5 rounded-xl p-3 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500 truncate">{field.label || field.name}</p>
                  <p className="text-sm text-slate-200 mt-0.5 whitespace-pre-wrap">{field.value || '—'}</p>
                </div>
                {field.value && (
                  <button
                    onClick={() => copyValue(field)}
                    className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-slate-300 text-xs rounded-lg shrink-0 transition-colors"
                  >
                    {copiedName === field.name ? t('copied') : t('copy')}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Bookmarklet */}
          <div className="mt-5 bg-[#1a1d2e] border border-white/5 rounded-xl p-4">
            <p className="text-sm font-semibold text-white mb-1">{t('autofillBookmarklet')}</p>
            <p className="text-xs text-slate-400 mb-3">{t('autofillBookmarkletTip')}</p>
            <a
              href={buildBookmarklet(fields)}
              onClick={e => e.preventDefault()}
              className="inline-block px-4 py-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-xl text-sm font-semibold cursor-grab"
              draggable
            >
              ⚡ JobPilot Autofill
            </a>
          </div>
        </div>
      )}
    </div>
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
            <h1 className="text-xl font-bold text-white">{t('agentTitle')}</h1>
            <p className="text-slate-400 text-xs mt-0.5">{t('agentSubtitle')}</p>
          </div>
          {tab === 'chat' && resumes.length > 0 && (
            <select
              value={selectedResume || ''}
              onChange={e => setSelectedResume(Number(e.target.value) || undefined)}
              className="bg-[#1a1d2e] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-violet-500/50"
            >
              <option value="">{t('noResumeOption')}</option>
              {resumes.map(r => (
                <option key={r.id} value={r.id}>{r.name || r.filename}</option>
              ))}
            </select>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-3 bg-[#13151e] rounded-xl p-1 w-fit">
          {([['chat', 'agentTabChat'], ['autofill', 'agentTabAutofill']] as const).map(([key, labelKey]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                tab === key ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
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
        <AutofillTab resumes={resumes} />
      )}
    </div>
  )
}
