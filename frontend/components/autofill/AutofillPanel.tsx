'use client'

import { useState } from 'react'
import type { AutofillField, Resume } from '@/lib/types'
import { agentApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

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

interface AutofillPanelProps {
  resumes: Resume[]
}

export default function AutofillPanel({ resumes }: AutofillPanelProps) {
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
    <div>
      <p className="text-sm text-slate-500 mb-4">{t('autofillDesc')}</p>

      <div className="space-y-3">
        <input
          type="url"
          value={url}
          onChange={e => setUrl(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') run() }}
          placeholder={t('autofillUrlPlaceholder')}
          className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-violet-400"
        />
        <div className="flex gap-2">
          {resumes.length > 0 && (
            <select
              value={resumeId || ''}
              onChange={e => setResumeId(Number(e.target.value) || undefined)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-600 focus:outline-none focus:border-violet-400"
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

      {errorMsg && <p className="text-sm text-red-600 mt-3">{errorMsg}</p>}

      {fields !== null && fields.length === 0 && (
        <p className="text-sm text-slate-500 mt-4 bg-slate-50 border border-slate-100 rounded-xl p-4">{t('autofillEmpty')}</p>
      )}

      {fields !== null && fields.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-slate-500 uppercase tracking-wider">
              {t('autofillFieldCol')} → {t('autofillValueCol')}
            </p>
            <button onClick={copyAll} className="text-xs text-violet-600 hover:text-violet-700">
              {copiedName === '__all__' ? t('copied') : t('autofillCopyAll')}
            </button>
          </div>
          <div className="space-y-2">
            {fields.map(field => (
              <div key={field.name} className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500 truncate">{field.label || field.name}</p>
                  <p className="text-sm text-slate-700 mt-0.5 whitespace-pre-wrap">{field.value || '—'}</p>
                </div>
                {field.value && (
                  <button
                    onClick={() => copyValue(field)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs rounded-lg shrink-0 transition-colors"
                  >
                    {copiedName === field.name ? t('copied') : t('copy')}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Bookmarklet */}
          <div className="mt-5 bg-slate-50 border border-slate-100 rounded-xl p-4">
            <p className="text-sm font-semibold text-slate-900 mb-1">{t('autofillBookmarklet')}</p>
            <p className="text-xs text-slate-500 mb-3">{t('autofillBookmarkletTip')}</p>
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
