import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import Icon from '../Icon'
import { btnAccent, btnGhost, fieldBase, fieldLabel } from '../ui'
import { DOCUMENT_TYPES } from '../../catalogs/definitions'
import type { Row } from '../../catalogs/types'
import { errorMessage, useApi } from '../../services/api'

type Owner = 'supplier' | 'unit'

const UPLOAD_PATH: Record<Owner, string> = {
  supplier: 'proveedores',
  unit: 'unidades',
}

const OWNER_KEY: Record<Owner, string> = {
  supplier: 'supplierId',
  unit: 'unitId',
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp)$/i
const ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf'
const MAX_BYTES = 10 * 1024 * 1024

function typeLabel(type: unknown) {
  return DOCUMENT_TYPES.find((t) => t.value === type)?.label ?? 'Documento'
}

interface Group {
  title: string
  docs: Row[]
}

function DocumentCard({ doc }: { doc: Row }) {
  const api = useApi()
  const path = String(doc.filePath ?? '')
  const isImage = IMAGE_EXT.test(path)
  const [preview, setPreview] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  // El archivo requiere sesión: se descarga con el token y se muestra desde una URL local (blob).
  useEffect(() => {
    if (!isImage) return
    let cancelled = false
    let objectUrl: string | null = null

    api<Blob>(`/documentos-proveedores/${doc.id}/archivo`, { responseType: 'blob', silent: true })
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setPreview(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [api, doc.id, isImage])

  const openFile = async () => {
    const win = window.open('', '_blank') // se abre antes del await para que no lo bloquee el navegador
    try {
      const blob = await api<Blob>(`/documentos-proveedores/${doc.id}/archivo`, { responseType: 'blob' })
      if (win) win.location.href = URL.createObjectURL(blob)
    } catch {
      win?.close()
      setUnavailable(true)
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-block bg-surface-2 p-4">
      {preview && (
        <img src={preview} alt={typeLabel(doc.type)} className="h-40 w-full rounded-block bg-white object-contain" />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">{typeLabel(doc.type)}</p>
        {doc.needsRenewal === true && (
          <span className="rounded-full bg-warn-tint px-3 py-1 text-sm font-bold text-warn-ink">Renovar (febrero)</span>
        )}
      </div>
      <p className="break-all text-sm text-muted">{path}</p>
      {unavailable && (
        <p role="alert" className="text-sm font-semibold text-danger-ink">
          El archivo no está disponible en el servidor.
        </p>
      )}
      <button type="button" onClick={openFile} className={`${btnGhost} self-start`}>
        <Icon name="file" />
        Abrir archivo
      </button>
    </li>
  )
}

function UploadForm({ owner, ownerId, onUploaded }: { owner: Owner; ownerId: number; onUploaded: () => void }) {
  const api = useApi()
  const [type, setType] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [inputKey, setInputKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!type) return setError('Selecciona el tipo de documento.')
    if (!file) return setError('Selecciona un archivo.')
    if (file.size > MAX_BYTES) return setError('El archivo supera el máximo de 10 MB.')

    const form = new FormData()
    form.append('type', type)
    form.append('file', file)

    setBusy(true)
    setError(null)
    try {
      await api(`/${UPLOAD_PATH[owner]}/${ownerId}/documentos`, { method: 'POST', body: form })
      setType('')
      setFile(null)
      setInputKey((k) => k + 1) // vacía el selector de archivo
      onUploaded()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mb-6 rounded-block border border-line p-4" noValidate>
      <h3 className="mb-3 font-heading text-lg font-extrabold">Subir documento</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="doc-type" className={fieldLabel}>
            Tipo <span className="text-danger">*</span>
          </label>
          <select
            id="doc-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={`${fieldBase} min-h-11 rounded-full`}
          >
            <option value="">Selecciona…</option>
            {DOCUMENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="doc-file" className={fieldLabel}>
            Archivo <span className="text-danger">*</span>
          </label>
          <input
            key={inputKey}
            id="doc-file"
            type="file"
            accept={ACCEPT}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className={`${fieldBase} rounded-full py-2 file:mr-4 file:rounded-full file:border-0 file:bg-tint-blue file:px-4 file:py-1 file:font-bold file:text-primary`}
          />
          <p className="mt-1 text-sm text-muted">PNG, JPG, WebP o PDF de hasta 10 MB.</p>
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

/** Documentos de un proveedor (con los de sus unidades) o de una unidad. */
export default function DocumentsView({ owner, row }: { owner: Owner; row: Row }) {
  const api = useApi()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      const docs = (await api<Row[]>('/documentos-proveedores')).filter((d) => d.isActive !== false)

      if (owner !== 'supplier') {
        return [{ title: 'Unidad', docs: docs.filter((d) => d[OWNER_KEY[owner]] === row.id) }]
      }

      const units = await api<Row[]>('/unidades')
      const result: Group[] = [{ title: 'Proveedor', docs: docs.filter((d) => d.supplierId === row.id) }]
      for (const unit of units.filter((u) => u.supplierId === row.id)) {
        result.push({ title: `Unidad ${unit.plates}`, docs: docs.filter((d) => d.unitId === unit.id) })
      }
      return result
    }

    load()
      .then((result) => {
        if (cancelled) return
        setGroups(result)
        setError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })

    return () => {
      cancelled = true
    }
  }, [api, owner, row.id, version])

  const withDocs = groups?.filter((g) => g.docs.length > 0) ?? []

  return (
    <div className="max-h-[65svh] overflow-y-auto px-6 py-6 sm:px-8">
      <UploadForm owner={owner} ownerId={row.id} onUploaded={() => setVersion((v) => v + 1)} />

      {error ? (
        <p role="alert" className="font-bold text-danger-ink">
          {error}
        </p>
      ) : groups === null ? (
        <p className="font-semibold text-muted">Cargando documentos…</p>
      ) : withDocs.length === 0 ? (
        <p className="py-6 text-center text-muted">Sin documentos registrados.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {withDocs.map((group) => (
            <section key={group.title}>
              <h3 className="mb-3 font-heading text-lg font-extrabold text-primary">{group.title}</h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {group.docs.map((doc) => (
                  <DocumentCard key={doc.id} doc={doc} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
