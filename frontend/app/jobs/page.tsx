'use client'

import { useEffect, useState, useCallback } from 'react'
import type { JobListResponse } from '@/lib/types'
import { jobsApi } from '@/lib/api'
import JobCard from '@/components/jobs/JobCard'
import { useI18n } from '@/lib/i18n'

const SOURCES = [
  { key: '', labelKey: 'srcAll' },
  { key: 'internal', labelKey: 'srcSmart' },
  { key: 'linkedin', labelKey: 'srcLinkedin' },
  { key: 'external', labelKey: 'srcExternal' },
]

function AddJobModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const { t } = useI18n()
  const [url, setUrl] = useState('')
  const [running, setRunning] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const submit = async () => {
    if (!url.trim() || running) return
    setRunning(true)
    setErrorMsg('')
    try {
      await jobsApi.fromUrl(url.trim())
      onAdded()
      onClose()
    } catch {
      setErrorMsg(t('addJobFailed'))
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30" onClick={onClose}>
      <div
        className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md mx-4"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-slate-900">{t('addJobUrlTitle')}</h2>
        <p className="text-sm text-slate-500 mt-1 mb-4">{t('addJobUrlDesc')}</p>
        <input
          type="url"
          value={url}
          onChange={e => setUrl(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit() }}
          placeholder={t('addJobUrlPlaceholder')}
          autoFocus
          className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-violet-400"
        />
        {errorMsg && <p className="text-xs text-red-600 mt-2">{errorMsg}</p>}
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-sm transition-colors">
            {t('cancel')}
          </button>
          <button
            onClick={submit}
            disabled={!url.trim() || running}
            className="px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            {running ? t('analyzing') : t('addJobUrlBtn')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function JobsPage() {
  const { t } = useI18n()
  const [data, setData] = useState<JobListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [source, setSource] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(keyword), 400)
    return () => clearTimeout(timer)
  }, [keyword])

  const fetchJobs = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {}
      if (debouncedKeyword) params.keyword = debouncedKeyword
      if (source) params.source = source
      const result = await jobsApi.list(params)
      setData(result)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [debouncedKeyword, source])

  useEffect(() => {
    fetchJobs()
  }, [fetchJobs])

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('jobsTitle')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('jobsSubtitle')}</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-sm font-semibold transition-colors shrink-0"
        >
          {t('addJobUrl')}
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          placeholder={t('jobsSearchPlaceholder')}
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-violet-400"
        />
      </div>

      {/* Source Tabs */}
      <div className="flex gap-1 mb-6 bg-slate-100 rounded-xl p-1">
        {SOURCES.map(s => (
          <button
            key={s.key}
            onClick={() => setSource(s.key)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              source === s.key
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {t(s.labelKey)}
          </button>
        ))}
      </div>

      {/* Stats */}
      {data && (
        <p className="text-xs text-slate-500 mb-4">{t('jobsCount', { n: data.total })}</p>
      )}

      {/* Job List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="bg-slate-200 rounded-xl h-36 animate-pulse" />
          ))}
        </div>
      ) : data?.jobs.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          <p className="text-4xl mb-3">🔍</p>
          <p>{t('noJobs')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data?.jobs.map(job => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      )}

      {showAddModal && <AddJobModal onClose={() => setShowAddModal(false)} onAdded={fetchJobs} />}
    </div>
  )
}
