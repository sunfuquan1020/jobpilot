'use client'

import { useEffect, useState } from 'react'
import type { AppMessage } from '@/lib/types'
import { messagesApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

const CATEGORY_ICONS: Record<string, string> = {
  system: '🔔',
  application: '📨',
  reminder: '⏰',
}

export default function MessagesPage() {
  const { t } = useI18n()
  const [messages, setMessages] = useState<AppMessage[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    messagesApi.list().then(setMessages).finally(() => setLoading(false))
  }, [])

  const timeAgo = (dateStr: string) => {
    const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
    return days === 0 ? t('today') : t('daysAgo', { n: days })
  }

  const markRead = async (id: number) => {
    await messagesApi.markRead(id)
    setMessages(prev => prev.map(m => m.id === id ? { ...m, is_read: true } : m))
  }

  const markAllRead = async () => {
    await messagesApi.markAllRead()
    setMessages(prev => prev.map(m => ({ ...m, is_read: true })))
  }

  const hasUnread = messages.some(m => !m.is_read)

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('messagesTitle')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('messagesSubtitle')}</p>
        </div>
        {hasUnread && (
          <button onClick={markAllRead} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-sm transition-colors">
            {t('markAllRead')}
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="bg-slate-200 rounded-xl h-24 animate-pulse" />)}</div>
      ) : messages.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-100">
          <p className="text-4xl mb-3">📭</p>
          <p className="text-slate-500">{t('noMessages')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map(msg => (
            <div
              key={msg.id}
              className={`bg-white border rounded-xl p-4 ${msg.is_read ? 'border-slate-100' : 'border-violet-300'}`}
            >
              <div className="flex items-start gap-3">
                <span className="text-xl shrink-0">{CATEGORY_ICONS[msg.category] || '🔔'}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`font-semibold ${msg.is_read ? 'text-slate-600' : 'text-slate-900'}`}>{msg.title}</p>
                    {!msg.is_read && <span className="w-2 h-2 rounded-full bg-violet-400 shrink-0" />}
                  </div>
                  <p className="text-sm text-slate-500 mt-1 whitespace-pre-wrap">{msg.body}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <p className="text-xs text-slate-500">{timeAgo(msg.created_at)}</p>
                    {!msg.is_read && (
                      <button onClick={() => markRead(msg.id)} className="text-xs text-violet-600 hover:text-violet-700">
                        {t('markRead')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
