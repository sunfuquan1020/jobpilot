'use client'

import { useEffect, useState } from 'react'
import type { AppSettings } from '@/lib/types'
import { settingsApi } from '@/lib/api'
import { useI18n, type Lang } from '@/lib/i18n'

const PROVIDERS = [
  { key: 'ollama', label: 'Ollama (本地/Local)' },
  { key: 'claude', label: 'Claude (Anthropic)' },
  { key: 'openai', label: 'OpenAI' },
]

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n()
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [form, setForm] = useState({
    ai_provider: '',
    ollama_url: '',
    ollama_model: '',
    anthropic_api_key: '',
    openai_api_key: '',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    settingsApi.get().then(s => {
      setSettings(s)
      setForm(f => ({ ...f, ai_provider: s.ai_provider, ollama_url: s.ollama_url, ollama_model: s.ollama_model }))
    })
  }, [])

  const save = async () => {
    setSaving(true)
    try {
      const updated = await settingsApi.update({
        ai_provider: form.ai_provider || undefined,
        ollama_url: form.ollama_url || undefined,
        ollama_model: form.ollama_model || undefined,
        anthropic_api_key: form.anthropic_api_key || undefined,
        openai_api_key: form.openai_api_key || undefined,
      })
      setSettings(updated)
      setForm(f => ({ ...f, anthropic_api_key: '', openai_api_key: '' }))
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } finally {
      setSaving(false)
    }
  }

  if (!settings) return <div className="p-8 text-slate-500 animate-pulse">{t('loading')}</div>

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('settingsTitle')}</h1>
      <p className="text-slate-500 text-sm mb-6">{t('settingsSubtitle')}</p>

      {/* Language */}
      <div className="bg-white border border-slate-100 rounded-2xl p-5 mb-5">
        <label className="text-xs text-slate-500 uppercase tracking-wider">{t('settingsLanguage')}</label>
        <div className="flex gap-2 mt-2">
          {([['zh', 'settingsLangZh'], ['en', 'settingsLangEn']] as [Lang, string][]).map(([code, labelKey]) => (
            <button
              key={code}
              onClick={() => setLang(code)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                lang === code ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-900'
              }`}
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
      </div>

      {/* AI Service */}
      <div className="bg-white border border-slate-100 rounded-2xl p-5 space-y-4">
        <p className="text-sm font-semibold text-slate-900">{t('settingsAiSection')}</p>

        <div>
          <label className="text-xs text-slate-500 uppercase tracking-wider">{t('settingsProvider')}</label>
          <div className="flex gap-2 mt-2">
            {PROVIDERS.map(p => (
              <button
                key={p.key}
                onClick={() => setForm(f => ({ ...f, ai_provider: p.key }))}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  form.ai_provider === p.key ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {form.ai_provider === 'ollama' && (
          <>
            <SettingInput
              label={t('settingsOllamaUrl')}
              value={form.ollama_url}
              onChange={v => setForm(f => ({ ...f, ollama_url: v }))}
              placeholder="http://localhost:11434"
            />
            <SettingInput
              label={t('settingsOllamaModel')}
              value={form.ollama_model}
              onChange={v => setForm(f => ({ ...f, ollama_model: v }))}
              placeholder="gemma4:12b"
            />
          </>
        )}

        {form.ai_provider === 'claude' && (
          <SettingInput
            label={`${t('settingsAnthropicKey')}${settings.has_anthropic_key ? ' ✓' : ''}`}
            value={form.anthropic_api_key}
            onChange={v => setForm(f => ({ ...f, anthropic_api_key: v }))}
            placeholder={t('settingsKeyPlaceholder')}
            secret
          />
        )}

        {form.ai_provider === 'openai' && (
          <SettingInput
            label={`${t('settingsOpenaiKey')}${settings.has_openai_key ? ' ✓' : ''}`}
            value={form.openai_api_key}
            onChange={v => setForm(f => ({ ...f, openai_api_key: v }))}
            placeholder={t('settingsKeyPlaceholder')}
            secret
          />
        )}

        <div className="flex items-center justify-between pt-1">
          {saved ? <p className="text-sm text-emerald-600">{t('settingsSaved')}</p> : <span />}
          <button
            onClick={save}
            disabled={saving}
            className="px-5 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            {saving ? t('saving') : t('save')}
          </button>
        </div>
      </div>
    </div>
  )
}

function SettingInput({
  label, value, onChange, placeholder, secret
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; secret?: boolean
}) {
  return (
    <div>
      <label className="text-xs text-slate-500 uppercase tracking-wider">{label}</label>
      <input
        type={secret ? 'password' : 'text'}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="mt-1.5 w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-violet-400"
      />
    </div>
  )
}
