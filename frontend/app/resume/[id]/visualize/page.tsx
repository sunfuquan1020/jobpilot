'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import type { VisualizeData } from '@/lib/types'
import { resumesApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

const TimelineChart = dynamic(() => import('@/components/visualize/TimelineChart'), { ssr: false })
const SkillBubbleChart = dynamic(() => import('@/components/visualize/SkillBubbleChart'), { ssr: false })
const SkillLevelMatrix = dynamic(() => import('@/components/visualize/SkillLevelMatrix'), { ssr: false })
const ExperienceTreemap = dynamic(() => import('@/components/visualize/ExperienceTreemap'), { ssr: false })

export default function VisualizePage() {
  const { t } = useI18n()
  const { id } = useParams()
  const router = useRouter()
  const [data, setData] = useState<VisualizeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    resumesApi.visualize(Number(id))
      .then(setData)
      .catch(() => setError(t('vizLoadFailed')))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto space-y-4">
        {[...Array(4)].map((_, i) => <div key={i} className="bg-slate-200 rounded-2xl h-64 animate-pulse" />)}
      </div>
    </div>
  )

  if (error || !data) return (
    <div className="p-8 text-slate-500">
      {error || t('vizNoData')}
      <button onClick={() => router.back()} className="block mt-4 text-violet-600 hover:text-violet-700">{t('back')}</button>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <button onClick={() => router.back()} className="text-slate-500 hover:text-slate-900 text-sm flex items-center gap-1 mb-2">
            ← {t('back')}
          </button>
          <h1 className="text-2xl font-bold text-slate-900">{t('vizTitle')}</h1>
          <p className="text-slate-500 text-sm mt-1">{t('vizSubtitle')}</p>
        </div>
      </div>

      <div className="space-y-5">
        {/* Timeline */}
        {data.timeline.length > 0 && <TimelineChart data={data.timeline} />}

        {/* Side by side: Bubble + Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {data.skill_bubbles.length > 0 && <SkillBubbleChart data={data.skill_bubbles} />}
          {data.skill_matrix.length > 0 && <SkillLevelMatrix data={data.skill_matrix} />}
        </div>

        {/* Treemap */}
        {data.experience_tree.length > 0 && <ExperienceTreemap data={data.experience_tree} />}

        {data.timeline.length === 0 && data.skill_bubbles.length === 0 && (
          <div className="text-center py-20 text-slate-500">
            <p className="text-4xl mb-3">📊</p>
            <p>{t('vizEmpty')}</p>
          </div>
        )}
      </div>
    </div>
  )
}
