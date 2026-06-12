'use client'

import { useEffect, useState } from 'react'
import type { FeedbackItem } from '@/lib/types'
import { feedbackApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

const CATEGORIES = [
  { key: 'suggestion', labelKey: 'feedbackCatSuggestion' },
  { key: 'bug', labelKey: 'feedbackCatBug' },
  { key: 'other', labelKey: 'feedbackCatOther' },
]

export default function FeedbackPage() {
  const { t } = useI18n()
  const [category, setCategory] = useState('suggestion')
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [history, setHistory] = useState<FeedbackItem[]>([])

  useEffect(() => {
    feedbackApi.list().then(setHistory).catch(() => {})
  }, [])

  const timeAgo = (dateStr: string) => {
    const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
    return days === 0 ? t('today') : t('daysAgo', { n: days })
  }

  const submit = async () => {
    if (!content.trim() || submitting) return
    setSubmitting(true)
    try {
      const created = await feedbackApi.create(category, content.trim())
      setHistory(prev => [created, ...prev])
      setContent('')
      setSubmitted(true)
      setTimeout(() => setSubmitted(false), 3000)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('feedbackTitle')}</h1>
      <p className="text-slate-500 text-sm mb-6">{t('feedbackSubtitle')}</p>

      <div className="bg-white border border-slate-100 rounded-2xl p-5">
        {/* Category */}
        <label className="text-xs text-slate-500 uppercase tracking-wider">{t('feedbackCategory')}</label>
        <div className="flex gap-2 mt-2 mb-4">
          {CATEGORIES.map(c => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                category === c.key ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-900'
              }`}
            >
              {t(c.labelKey)}
            </button>
          ))}
        </div>

        <textarea
          value={content}
          onChange={e => setContent(e.target.value)}
          rows={5}
          placeholder={t('feedbackPlaceholder')}
          className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-violet-400 resize-none"
        />

        <div className="flex items-center justify-between mt-3">
          {submitted ? (
            <p className="text-sm text-emerald-600">{t('feedbackThanks')}</p>
          ) : <span />}
          <button
            onClick={submit}
            disabled={!content.trim() || submitting}
            className="px-5 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            {t('feedbackSubmit')}
          </button>
        </div>
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="mt-6 space-y-3">
          {history.map(item => {
            const cat = CATEGORIES.find(c => c.key === item.category)
            return (
              <div key={item.id} className="bg-white border border-slate-100 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded">{cat ? t(cat.labelKey) : item.category}</span>
                  <span className="text-xs text-slate-500">{timeAgo(item.created_at)}</span>
                </div>
                <p className="text-sm text-slate-600 whitespace-pre-wrap">{item.content}</p>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
