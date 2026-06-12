'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Resume } from '@/lib/types'
import { resumesApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

function ScoreRing({ score, label }: { score: number | null; label: string }) {
  if (score === null) return null
  const color = score >= 70 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444'
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-14 h-14">
        <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
          <circle cx="28" cy="28" r="22" fill="none" stroke="#e2e8f0" strokeWidth="6" />
          <circle
            cx="28" cy="28" r="22"
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeDasharray={`${2 * Math.PI * 22}`}
            strokeDashoffset={`${2 * Math.PI * 22 * (1 - score / 100)}`}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-900">{score}</span>
      </div>
      <span className="text-[10px] text-slate-500 mt-1 text-center">{label}</span>
    </div>
  )
}

export default function ResumePage() {
  const { t } = useI18n()
  const [resumes, setResumes] = useState<Resume[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    resumesApi.list().then(setResumes).finally(() => setLoading(false))
  }, [])

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('resumeTitle')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('resumeSubtitle')}</p>
        </div>
        <Link
          href="/resume/upload"
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-sm font-semibold transition-colors"
        >
          {t('uploadResume')}
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(2)].map((_, i) => <div key={i} className="bg-slate-200 rounded-xl h-36 animate-pulse" />)}
        </div>
      ) : resumes.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-slate-100">
          <p className="text-5xl mb-4">📄</p>
          <p className="text-slate-900 font-semibold mb-1">{t('noResumeTitle')}</p>
          <p className="text-slate-500 text-sm mb-6">{t('noResumeDesc')}</p>
          <Link href="/resume/upload" className="px-6 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-sm font-semibold">
            {t('uploadNow')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {resumes.map(resume => (
            <div key={resume.id} className="bg-white border border-slate-100 rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{resume.name || resume.filename}</p>
                    <StatusBadge status={resume.status} />
                  </div>
                  {resume.target_role && (
                    <p className="text-sm text-slate-500 mt-0.5">{t('targetRole')}: {resume.target_role}</p>
                  )}
                  {resume.skills && resume.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {resume.skills.slice(0, 6).map(s => (
                        <span key={s} className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded">{s}</span>
                      ))}
                      {resume.skills.length > 6 && (
                        <span className="px-2 py-0.5 text-slate-500 text-xs">+{resume.skills.length - 6}</span>
                      )}
                    </div>
                  )}
                  <div className="flex gap-3 mt-4">
                    <Link href={`/resume/${resume.id}`} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs rounded-lg transition-colors">
                      {t('viewDetail')}
                    </Link>
                    {resume.status === 'ready' && (
                      <Link href={`/resume/${resume.id}/visualize`} className="px-3 py-1.5 bg-violet-100 hover:bg-violet-200 text-violet-700 text-xs rounded-lg transition-colors">
                        {t('visualAnalysis')}
                      </Link>
                    )}
                  </div>
                </div>

                {resume.status === 'ready' && (
                  <div className="flex gap-3 shrink-0">
                    <ScoreRing score={resume.score_overall} label={t('scoreOverall')} />
                    <ScoreRing score={resume.score_completeness} label={t('scoreCompleteness')} />
                    <ScoreRing score={resume.score_keywords} label={t('scoreKeywords')} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n()
  const map: Record<string, string> = {
    ready: 'bg-emerald-100 text-emerald-700',
    processing: 'bg-amber-100 text-amber-700',
    error: 'bg-red-100 text-red-700',
  }
  const labelKeys: Record<string, string> = { ready: 'statusReady', processing: 'statusProcessing', error: 'statusError' }
  return <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${map[status] || map.processing}`}>{labelKeys[status] ? t(labelKeys[status]) : status}</span>
}
