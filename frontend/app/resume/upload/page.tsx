'use client'

import { useState, useRef, DragEvent } from 'react'
import { useRouter } from 'next/navigation'
import { resumesApi } from '@/lib/api'
import { useI18n } from '@/lib/i18n'

export default function UploadPage() {
  const { t } = useI18n()
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [targetRole, setTargetRole] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f && (f.name.endsWith('.pdf') || f.name.endsWith('.docx'))) setFile(f)
    else setError(t('uploadSubtitle'))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) { setFile(f); setError('') }
  }

  const handleSubmit = async () => {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const resume = await resumesApi.upload(file, targetRole)
      router.push(`/resume/${resume.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('uploadFailed'))
      setUploading(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto px-6 py-8">
      <button onClick={() => router.back()} className="text-slate-500 hover:text-slate-900 text-sm mb-6 flex items-center gap-1">
        ← {t('back')}
      </button>

      <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('uploadTitle')}</h1>
      <p className="text-slate-500 text-sm mb-8">{t('uploadSubtitle')}</p>

      {/* Drop Zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors ${
          dragging ? 'border-violet-400 bg-violet-50' : file ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 hover:border-violet-300 hover:bg-violet-50'
        }`}
      >
        <input ref={fileRef} type="file" accept=".pdf,.docx,.doc" className="hidden" onChange={handleFileChange} />
        {file ? (
          <>
            <p className="text-4xl mb-3">📄</p>
            <p className="text-slate-900 font-medium">{file.name}</p>
            <p className="text-slate-500 text-sm mt-1">{(file.size / 1024).toFixed(0)} KB</p>
            <p className="text-emerald-600 text-xs mt-2">{t('uploadDrop')}</p>
          </>
        ) : (
          <>
            <p className="text-4xl mb-3">⬆️</p>
            <p className="text-slate-900 font-medium">{t('uploadDrop')}</p>
            <p className="text-slate-500 text-sm mt-1">PDF · DOCX · ≤10MB</p>
          </>
        )}
      </div>

      {error && <p className="mt-3 text-red-600 text-sm">{error}</p>}

      {/* Target Role */}
      <div className="mt-5">
        <label className="block text-sm font-medium text-slate-600 mb-1.5">{t('uploadTargetRoleLabel')}</label>
        <input
          type="text"
          placeholder={t('uploadTargetRolePlaceholder')}
          value={targetRole}
          onChange={e => setTargetRole(e.target.value)}
          className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-violet-400"
        />
      </div>

      <button
        onClick={handleSubmit}
        disabled={!file || uploading}
        className="mt-6 w-full py-3 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-colors"
      >
        {uploading ? t('uploading') : t('uploadBtn')}
      </button>
    </div>
  )
}
