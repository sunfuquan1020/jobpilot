'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import type { Resume } from '@/lib/types'
import { resumesApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

function ScoreBar({ label, score, color }: { label: string; score: number | null; color: string }) {
  if (score === null) return null
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-slate-600">{label}</span>
        <span className="text-slate-900 font-medium">{score}</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  )
}

export default function ResumeDetailPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const router = useRouter()
  const [resume, setResume] = useState<Resume | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    resumesApi.get(Number(id)).then(setResume).finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="p-8 text-slate-500 animate-pulse">{t('loading')}</div>
  if (!resume) return <div className="p-8 text-slate-500">{t('resumeNotFound')}</div>

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <button onClick={() => router.back()} className="text-slate-500 hover:text-slate-900 text-sm mb-6 flex items-center gap-1">
        ← {t('back')}
      </button>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{resume.name || t('resumeDetailTitle')}</h1>
        {resume.status === 'ready' && (
          <Link
            href={`/resume/${id}/visualize`}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            📊 {t('visualAnalysis')}
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Score Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">{t('resumeScoreSection')}</h2>
          {resume.score_overall !== null && (
            <div className="text-center mb-5">
              <div className="text-5xl font-bold text-slate-900">{resume.score_overall}</div>
              <div className="text-slate-500 text-sm mt-1">{t('resumeScoreOutOf')}</div>
            </div>
          )}
          <div className="space-y-3">
            <ScoreBar label={t('scoreCompleteness')} score={resume.score_completeness} color="bg-cyan-500" />
            <ScoreBar label={t('scoreQuantification')} score={resume.score_quantification} color="bg-violet-500" />
            <ScoreBar label={t('scoreKeywordCoverage')} score={resume.score_keywords} color="bg-emerald-500" />
            <ScoreBar label={t('scoreFormat')} score={resume.score_format} color="bg-amber-500" />
          </div>
        </div>

        {/* Contact */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">{t('resumeBasicInfo')}</h2>
          <div className="space-y-2 text-sm">
            {resume.email && <InfoRow icon="📧" text={resume.email} />}
            {resume.phone && <InfoRow icon="📞" text={resume.phone} />}
            {resume.location && <InfoRow icon="📍" text={resume.location} />}
            {resume.target_role && <InfoRow icon="🎯" text={resume.target_role} />}
          </div>
        </div>

        {/* Skills */}
        {resume.skills && resume.skills.length > 0 && (
          <div className="md:col-span-2 bg-white border border-slate-100 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">{t('resumeSkillTags')}</h2>
            <div className="flex flex-wrap gap-2">
              {resume.skills.map(s => (
                <span key={s} className="px-3 py-1 bg-violet-100 text-violet-700 text-xs rounded-lg">{s}</span>
              ))}
            </div>
          </div>
        )}

        {/* Education */}
        {resume.education && resume.education.length > 0 && (
          <div className="bg-white border border-slate-100 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">{t('resumeEducation')}</h2>
            <div className="space-y-3">
              {resume.education.map((edu, i) => (
                <div key={i}>
                  <p className="text-slate-900 text-sm font-medium">{edu.school}</p>
                  {edu.degree && <p className="text-slate-500 text-xs">{edu.degree} {edu.field}</p>}
                  {edu.start_year && (
                    <p className="text-slate-500 text-xs">{edu.start_year} – {edu.end_year || t('presentLabel')}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Experience */}
        {resume.experience && resume.experience.length > 0 && (
          <div className="bg-white border border-slate-100 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">{t('resumeExperience')}</h2>
            <div className="space-y-3">
              {resume.experience.map((exp, i) => (
                <div key={i}>
                  <p className="text-slate-900 text-sm font-medium">{exp.title}</p>
                  <p className="text-slate-500 text-xs">{exp.company}</p>
                  {exp.start_year && (
                    <p className="text-slate-500 text-xs">{exp.start_year} – {exp.is_current ? t('presentLabel') : exp.end_year || ''}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function InfoRow({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-center gap-2 text-slate-600">
      <span>{icon}</span>
      <span>{text}</span>
    </div>
  )
}
