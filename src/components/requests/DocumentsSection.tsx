import { useState } from 'react'
import type { FormEvent } from 'react'
import DocumentPreview from './DocumentPreview'
import Icon from '../Icon'
import { btnAccent, btnGhost, card, cardTitle, fieldBase, fieldLabel } from '../ui'
import { errorMessage, useApi } from '../../services/api'
import { formatDateTime } from '../../services/requests'
import {
  CLIENT_DOCUMENTS,
  DOCUMENT_KINDS,
  DESCRIBED_DOCUMENTS,
  MULTI_FILE_DOCUMENTS,
  REQUIRED_CLIENT_DOCUMENTS,
} from '../../services/requestExtras'
import type { RequestDocument } from '../../services/requestExtras'

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.xml'
const MAX_BYTES = 10 * 1024 * 1024

const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Carga y vista previa de los documentos de una solicitud. La API valida los mismos permisos. */
export default function DocumentsSection({
  requestId,
  documents,
  canUpload,
  clientOnly,
  onChanged,
}: {
  requestId: number
  documents: RequestDocument[]
  canUpload: boolean
  /** Comercial: ve todo, pero solo sube y quita los documentos del cliente. */
  clientOnly: boolean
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
      <h2 className={`${cardTitle} mb-4`}>Documentos</h2>

      <ClientChecklist documents={documents} />

      {canUpload && (
        <UploadForm path={path} documents={documents} clientOnly={clientOnly} onUploaded={onChanged} />
      )}

      {error && (
        <p role="alert" className="mb-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}

      {documents.length === 0 ? (
        <p className="rounded-block bg-surface-2 px-5 py-6 text-center text-muted">Sin documentos registrados.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {DOCUMENT_KINDS.map((kind) => {
            const files = documents.filter((d) => d.type === kind.value)
            if (files.length === 0) return null
            return (
              <section key={kind.value}>
                <h3 className="mb-3 font-heading text-lg font-extrabold text-primary">{kind.label}</h3>
                <ul className="grid gap-3 lg:grid-cols-2">
                  {files.map((doc) => (
                    <li key={doc.id} className="flex flex-wrap items-center gap-2 rounded-block bg-surface-2 p-4">
                      <div className="min-w-48 flex-1">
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
                      {canUpload && (!clientOnly || CLIENT_DOCUMENTS.includes(doc.type)) && (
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
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** Los 6 documentos del cliente y cuáles ya están. */
function ClientChecklist({ documents }: { documents: RequestDocument[] }) {
  const has = (type: number) => documents.some((d) => d.type === type)
  const missing = REQUIRED_CLIENT_DOCUMENTS.filter((type) => !has(type)).length

  return (
    <div className="mb-6 rounded-block bg-surface-2 p-4">
      <h3 className="font-heading text-lg font-extrabold">Información del cliente</h3>
      <p className={`mb-3 text-sm font-bold ${missing ? 'text-warn-ink' : 'text-ok-ink'}`}>
        {missing
          ? `Faltan ${missing} obligatorios: sin ellos no se puede enviar la solicitud.`
          : '✓ Obligatorios completos.'}
      </p>
      <ul className="grid gap-2 text-sm sm:grid-cols-2">
        {DOCUMENT_KINDS.filter((k) => CLIENT_DOCUMENTS.includes(k.value)).map((k) => (
          <li key={k.value} className={has(k.value) ? 'font-bold text-ok-ink' : ''}>
            {has(k.value) ? '✓' : '○'} {k.label}
            {!has(k.value) && (
              <span className="text-muted">
                {REQUIRED_CLIENT_DOCUMENTS.includes(k.value) ? ' · obligatorio' : ' · opcional (persona moral)'}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function UploadForm({
  path,
  documents,
  clientOnly,
  onUploaded,
}: {
  path: string
  documents: RequestDocument[]
  clientOnly: boolean
  onUploaded: () => void
}) {
  const api = useApi()
  const [type, setType] = useState('')
  const [description, setDescription] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [inputKey, setInputKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const multiple = MULTI_FILE_DOCUMENTS.includes(Number(type))
  const prompt = DESCRIBED_DOCUMENTS[Number(type)]
  const uploaded = (value: number) => documents.some((d) => d.type === value)

  const clearFiles = () => {
    setFiles([])
    setInputKey((k) => k + 1) // vacía el selector de archivo
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!type) return setError('Selecciona el tipo de documento.')
    if (prompt && !description.trim()) return setError(`${prompt}: es obligatorio.`)
    if (files.length === 0) return setError('Selecciona un archivo.')
    const tooBig = files.filter((f) => f.size > MAX_BYTES)
    if (tooBig.length > 0) return setError(`Superan el máximo de 10 MB: ${tooBig.map((f) => f.name).join(', ')}.`)

    setBusy(true)
    setError(null)
    // La API recibe un archivo por petición.
    const failed: string[] = []
    let reason = ''
    for (const file of files) {
      const form = new FormData()
      form.append('type', type)
      if (prompt) form.append('description', description.trim())
      form.append('file', file)
      try {
        await api(path, { method: 'POST', body: form })
      } catch (e) {
        failed.push(file.name)
        reason = errorMessage(e)
      }
    }

    if (failed.length < files.length) onUploaded()
    if (failed.length === 0) {
      clearFiles()
      setDescription('')
      setType('')
    } else {
      setError(`No se subió: ${failed.join(', ')}. ${reason}`)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mb-6 rounded-block border border-line p-4">
      <h3 className="mb-3 font-heading text-lg font-extrabold">Subir documento</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="doc-type" className={fieldLabel}>
            Tipo <span className="text-danger">*</span>
          </label>
          <select
            id="doc-type"
            value={type}
            disabled={busy}
            onChange={(e) => {
              setType(e.target.value)
              setDescription('')
              clearFiles()
              setError(null)
            }}
            className={`${fieldBase} min-h-11 rounded-full`}
          >
            <option value="">Selecciona…</option>
            {DOCUMENT_KINDS.filter((k) => !clientOnly || CLIENT_DOCUMENTS.includes(k.value)).map((k) => (
              <option key={k.value} value={k.value}>
                {uploaded(k.value) ? '✓ ' : ''}
                {k.label}
              </option>
            ))}
          </select>
          {uploaded(Number(type)) && (
            <p className="mt-1 text-sm font-bold text-ok-ink">
              ✓ Ya está subido.{' '}
              {multiple
                ? 'Lo nuevo se agrega.'
                : prompt
                  ? 'Se reemplaza si escribes el mismo texto.'
                  : 'Si lo vuelves a subir, se reemplaza.'}
            </p>
          )}
        </div>
        {prompt && (
          <div>
            <label htmlFor="doc-description" className={fieldLabel}>
              {prompt} <span className="text-danger">*</span>
            </label>
            <input
              id="doc-description"
              type="text"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${fieldBase} min-h-11 rounded-full`}
            />
          </div>
        )}
        <div className="sm:col-span-2">
          <label htmlFor="doc-file" className={fieldLabel}>
            {multiple ? 'Archivos' : 'Archivo'} <span className="text-danger">*</span>
          </label>
          <input
            key={inputKey}
            id="doc-file"
            type="file"
            accept={ACCEPT}
            multiple={multiple}
            disabled={busy}
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className={`${fieldBase} rounded-full py-2 file:mr-4 file:rounded-full file:border-0 file:bg-tint-blue file:px-4 file:py-1 file:font-bold file:text-primary`}
          />
          <p className="mt-1 text-sm text-muted">PDF, JPG, PNG o XML de hasta 10 MB.</p>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${btnAccent} mt-4`}>
        <Icon name="upload" />
        {busy ? 'Subiendo…' : 'Subir documento'}
      </button>
    </form>
  )
}
