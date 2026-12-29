import { useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import DocumentPreview from './DocumentPreview'
import Icon from '../Icon'
import { btnAccent, btnGhost, card, cardTitle, fieldBase } from '../ui'
import { errorMessage, useApi } from '../../services/api'
import { formatDateTime } from '../../services/requests'
import { DOCUMENT_KINDS, DESCRIBED_DOCUMENTS, MULTI_FILE_DOCUMENTS } from '../../services/requestExtras'
import type { RequestDocument } from '../../services/requestExtras'

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.xml'
const MAX_BYTES = 10 * 1024 * 1024

const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

export default function DocumentsSection({
  requestId,
  documents,
  canUpload,
  canRemove,
  onChanged,
}: {
  requestId: number
  documents: RequestDocument[]
  canUpload: boolean
  canRemove: boolean
  onChanged: () => void
}) {
  const api = useApi()
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const path = `/solicitudes/${requestId}/documentos`

  const download = async (doc: RequestDocument) => {
    setError(null)
    try {
      const blob = await api<Blob>(`${path}/${doc.id}/archivo`, { responseType: 'blob' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = doc.fileName
      link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const remove = async (doc: RequestDocument) => {
    if (!window.confirm(`¿Quitar el documento "${doc.fileName}"?`)) return
    setBusyId(doc.id)
    setError(null)
    try {
      await api(`${path}/${doc.id}`, { method: 'DELETE' })
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className={`${card} animate-rise`}>
      <h2 className={cardTitle}>Documentos</h2>
      <p className="mb-4 text-sm text-muted">
        {canUpload ? 'Arrastra o elige el archivo en su sección: PDF, JPG, PNG o XML de hasta 10 MB.' : 'Archivos de la solicitud.'}
      </p>

      {error && (
        <p role="alert" className="mb-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}

      {!canUpload && documents.length === 0 ? (
        <p className="rounded-block bg-surface-2 px-5 py-6 text-center text-muted">No hay documentos.</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {DOCUMENT_KINDS.map((kind) => {
            const files = documents.filter((d) => d.type === kind.value)
            // Sin permiso de carga solo se muestran las secciones que tienen algo.
            if (!canUpload && files.length === 0) return null
            return (
              <DocumentSlot key={kind.value} kind={kind} path={path} canUpload={canUpload} onUploaded={onChanged}>
                {files.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center gap-2 rounded-block bg-surface-2 py-2 pr-2 pl-4">
                    <div className="min-w-0 flex-1">
                      <p className="break-all font-bold">{doc.description ?? doc.fileName}</p>
                      <p className="break-all text-sm text-muted">
                        {doc.description ? `${doc.fileName} · ` : ''}
                        {fileSize(doc.sizeBytes)} · {doc.createdBy} · {formatDateTime(doc.createdDate)}
                      </p>
                    </div>
                    <DocumentPreview path={path} doc={doc} />
                    <button type="button" onClick={() => void download(doc)} className={`${btnGhost} !px-4`}>
                      Descargar
                    </button>
                    {canRemove && (
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => void remove(doc)}
                        aria-label={`Quitar ${doc.fileName}`}
                        title="Quitar"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-danger transition hover:-translate-y-px hover:bg-danger-tint"
                      >
                        <Icon name="trash" />
                      </button>
                    )}
                  </li>
                ))}
              </DocumentSlot>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** Sección de un tipo de documento: sus archivos y dónde soltar los nuevos. */
function DocumentSlot({
  kind,
  path,
  canUpload,
  onUploaded,
  children,
}: {
  kind: (typeof DOCUMENT_KINDS)[number]
  path: string
  canUpload: boolean
  onUploaded: () => void
  children: ReactNode[]
}) {
  const api = useApi()
  const [description, setDescription] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const multiple = MULTI_FILE_DOCUMENTS.includes(kind.value)
  const prompt = DESCRIBED_DOCUMENTS[kind.value]

  const choose = (list: FileList | null) => {
    const chosen = Array.from(list ?? []).slice(0, multiple ? undefined : 1)
    if (chosen.length === 0) return
    const tooBig = chosen.filter((f) => f.size > MAX_BYTES)
    if (tooBig.length > 0) return setError(`Superan el máximo de 10 MB: ${tooBig.map((f) => f.name).join(', ')}.`)
    setFiles(chosen)
    setError(null)
  }

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (canUpload && !busy) choose(event.dataTransfer.files)
  }

  const upload = async () => {
    if (prompt && !description.trim()) return setError(`${prompt}: es obligatorio.`)
    setBusy(true)
    setError(null)
    // La API recibe un archivo por petición; los que fallen se quedan seleccionados para reintentar.
    const failed: File[] = []
    let reason = ''
    for (const file of files) {
      const form = new FormData()
      form.append('type', String(kind.value))
      if (prompt) form.append('description', description.trim())
      form.append('file', file)
      try {
        await api(path, { method: 'POST', body: form })
      } catch (e) {
        failed.push(file)
        reason = errorMessage(e)
      }
    }

    setFiles(failed)
    if (failed.length === 0) setDescription('')
    else setError(`No se subió: ${failed.map((f) => f.name).join(', ')}. ${reason}`)
    if (failed.length < files.length) onUploaded()
    setBusy(false)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (canUpload) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`flex flex-col gap-3 rounded-block border-2 p-4 ${
        dragging ? 'border-dashed border-primary bg-tint-blue' : 'border-line'
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-tint-blue text-primary">
          <Icon name={kind.icon} />
        </span>
        <h3 className="min-w-0 flex-1 font-heading font-extrabold">{kind.label}</h3>
        {canUpload && (
          <label className={`${btnGhost} cursor-pointer !px-4 has-focus-visible:outline-2`}>
            <Icon name="upload" />
            {multiple ? 'Elegir archivos' : 'Elegir archivo'}
            <input
              type="file"
              accept={ACCEPT}
              multiple={multiple}
              disabled={busy}
              aria-label={`${multiple ? 'Elegir archivos' : 'Elegir archivo'} de ${kind.label}`}
              className="sr-only"
              onChange={(e) => {
                choose(e.target.files)
                e.target.value = '' // permite volver a elegir el mismo archivo
              }}
            />
          </label>
        )}
      </div>

      {children.length > 0 ? (
        <ul className="flex flex-col gap-2">{children}</ul>
      ) : (
        <p className="text-sm text-muted">Sin archivos.</p>
      )}

      {canUpload && prompt && (
        <input
          type="text"
          maxLength={500}
          value={description}
          placeholder={prompt}
          aria-label={`${prompt} de ${kind.label}`}
          onChange={(e) => setDescription(e.target.value)}
          className={`${fieldBase} min-h-11 rounded-full`}
        />
      )}

      {canUpload && files.length > 0 && (
        <div className="flex flex-col gap-2 rounded-block bg-tint-blue p-3">
          <p className="break-all text-sm font-bold">{files.map((f) => f.name).join(', ')}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void upload()} className={`${btnAccent} !px-5`}>
              {busy ? 'Subiendo…' : files.length > 1 ? `Subir ${files.length}` : 'Subir'}
            </button>
            <button type="button" disabled={busy} onClick={() => setFiles([])} className={`${btnGhost} !px-5`}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}
    </div>
  )
}
