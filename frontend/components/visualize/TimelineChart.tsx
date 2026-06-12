'use client'

import type { TimelineItem } from '@/lib/types'
import { useI18n } from '@/lib/i18n'

interface Props {
  data: TimelineItem[]
}

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  education: 'catEducation',
  internship: 'catInternship',
  work: 'catWork',
}

function computeYearRange(data: TimelineItem[]): [number, number] {
  const currentYear = new Date().getFullYear()
  const startYears = data.map(d => d.start_year).filter((y): y is number => y !== null)
  const endYears = data.map(d => d.is_current ? currentYear : d.end_year).filter((y): y is number => y !== null)
  if (!startYears.length) return [currentYear - 8, currentYear + 1]
  const min = Math.min(...startYears)
  const max = Math.max(...endYears, min + 1)
  return [min, max + 1]
}

export default function TimelineChart({ data }: Props) {
  const { t } = useI18n()
  const [minYear, maxYear] = computeYearRange(data)
  const span = Math.max(maxYear - minYear, 1)
  const yearStep = span > 12 ? 2 : 1
  const years = Array.from({ length: Math.floor(span / yearStep) + 1 }, (_, i) => minYear + i * yearStep)

  const yearToPercent = (year: number, month: number = 1): number =>
    ((year - minYear + (month - 1) / 12) / span) * 100

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-5">
      <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">{t('vizTimeline')}</h2>

      {/* Legend */}
      <div className="flex gap-4 mb-4">
        {Object.entries(CATEGORY_LABEL_KEYS).map(([key, labelKey]) => (
          <div key={key} className="flex items-center gap-1.5 text-xs text-slate-500">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: getCategoryColor(key) }} />
            {t(labelKey)}
          </div>
        ))}
      </div>

      {/* Year axis */}
      <div className="relative ml-32">
        <div className="flex justify-between text-[10px] text-slate-500 mb-1 pr-2">
          {years.map(y => (
            <span key={y}>{y}</span>
          ))}
        </div>

        {/* Rows */}
        <div className="space-y-2">
          {data.map((item, i) => {
            const startY = item.start_year || minYear
            const endY = item.end_year || (item.is_current ? new Date().getFullYear() : startY + 1)
            const startPct = yearToPercent(startY, item.start_month)
            const endPct = yearToPercent(endY, item.end_month)
            const widthPct = Math.max(endPct - startPct, 2)

            return (
              <div key={i} className="flex items-center gap-2">
                <div className="w-32 shrink-0 text-right">
                  <p className="text-xs text-slate-600 truncate" title={item.label}>{item.label}</p>
                  {item.sublabel && <p className="text-[10px] text-slate-500 truncate" title={item.sublabel}>{item.sublabel}</p>}
                </div>
                <div className="flex-1 relative h-6 bg-slate-100 rounded">
                  <div
                    className="absolute h-full rounded"
                    style={{
                      left: `${Math.min(startPct, 97)}%`,
                      width: `${Math.min(widthPct, 100 - Math.min(startPct, 97))}%`,
                      backgroundColor: item.color,
                      opacity: 0.85,
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function getCategoryColor(category: string): string {
  const map: Record<string, string> = {
    education: '#4ECDC4',
    internship: '#FFB347',
    work: '#FF6B6B',
  }
  return map[category] || '#8b5cf6'
}
