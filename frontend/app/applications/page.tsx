'use client'

import { useEffect, useState } from 'react'
import type { Application } from '@/lib/types'
import { applicationsApi } from '@/lib/api'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n'

const STATUS_CONFIG: Record<string, { labelKey: string; style: string }> = {
  applied: { labelKey: 'statusApplied', style: 'bg-blue-100 text-blue-700' },
  interview: { labelKey: 'statusInterview', style: 'bg-amber-100 text-amber-700' },
  offer: { labelKey: 'statusOffer', style: 'bg-emerald-100 text-emerald-700' },
  rejected: { labelKey: 'statusRejected', style: 'bg-red-100 text-red-700' },
}

function formatSalary(min: number | null, max: number | null) {
  if (!min && !max) return null
  const fmt = (n: number) => `$${Math.round(n / 1000)}k`
  return min && max ? `${fmt(min)}–${fmt(max)}` : min ? `${fmt(min)}+` : `≤${fmt(max!)}`
}

export default function ApplicationsPage() {
  const { t } = useI18n()
  const [apps, setApps] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    applicationsApi.list().then(setApps).finally(() => setLoading(false))
  }, [])

  const timeAgo = (dateStr: string) => {
    const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
    return days === 0 ? t('today') : t('daysAgo', { n: days })
  }

  const updateStatus = async (id: number, status: string) => {
    await applicationsApi.updateStatus(id, status)
    setApps(prev => prev.map(a => a.id === id ? { ...a, status } : a))
  }

  const stats = {
    total: apps.length,
    interview: apps.filter(a => a.status === 'interview').length,
    offer: apps.filter(a => a.status === 'offer').length,
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('appsTitle')}</h1>
      <p className="text-slate-500 text-sm mb-6">{t('appsSubtitle')}</p>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <StatCard label={t('statTotal')} value={stats.total} color="text-slate-900" />
        <StatCard label={t('statInterview')} value={stats.interview} color="text-amber-600" />
        <StatCard label={t('statOffer')} value={stats.offer} color="text-emerald-700" />
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="bg-slate-200 rounded-xl h-24 animate-pulse" />)}</div>
      ) : apps.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-100">
          <p className="text-4xl mb-3">📋</p>
          <p className="text-slate-900 font-semibold mb-1">{t('noAppsTitle')}</p>
          <p className="text-slate-500 text-sm mb-4">{t('noAppsDesc')}</p>
          <Link href="/jobs" className="px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-sm font-semibold">
            {t('browseJobs')}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {apps.map(app => {
            const cfg = STATUS_CONFIG[app.status] || STATUS_CONFIG.applied
            const salary = formatSalary(app.job.salary_min, app.job.salary_max)
            return (
              <div key={app.id} className="bg-white border border-slate-100 rounded-xl p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <Link href={`/jobs/${app.job.id}`} className="font-semibold text-slate-900 hover:text-violet-700 transition-colors truncate block">
                      {app.job.title}
                    </Link>
                    <p className="text-sm text-slate-500">{app.job.company} · {app.job.location}</p>
                    {salary && <p className="text-xs text-emerald-600 mt-0.5">{salary}</p>}
                    <p className="text-xs text-slate-500 mt-1">{timeAgo(app.applied_at)} {t('appliedSuffix')}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${cfg.style}`}>{t(cfg.labelKey)}</span>
                    <select
                      value={app.status}
                      onChange={e => updateStatus(app.id, e.target.value)}
                      className="bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-500 px-2 py-1 focus:outline-none"
                    >
                      {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                        <option key={k} value={k}>{t(v.labelKey)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-white border border-slate-100 rounded-xl p-4 text-center">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
    </div>
  )
}
