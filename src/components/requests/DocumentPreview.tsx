import { useEffect, useState } from 'react'
import Icon from '../Icon'
import Modal from '../Modal'
import { btnGhost } from '../ui'
import { useApi } from '../../services/api'
import type { RequestDocument } from '../../services/requestExtras'

/** Vista previa de un documento: miniatura en las imágenes y ventana para imágenes y PDF. Un XML no tiene. */
export default function DocumentPreview({ path, doc }: { path: string; doc: RequestDocument }) {
  const api = useApi()
  const isImage = doc.contentType.startsWith('image/')
  const isPdf = doc.contentType === 'application/pdf'
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  // La imagen se pide de inmediato (miniatura); el PDF, hasta que se abre.
  const needed = isImage || (isPdf && open)

  // El archivo requiere sesión: se descarga con el token y se muestra desde una URL local (blob).
  useEffect(() => {
    if (!needed) return
    let cancelled = false
    let objectUrl: string | null = null

    api<Blob>(`${path}/${doc.id}/archivo`, { responseType: 'blob', silent: true })
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
        setUnavailable(false)
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setUrl(null)
    }
  }, [api, path, doc.id, needed])

  if (!isImage && !isPdf) return null

  return (
    <>
      {isImage && url && <img src={url} alt="" className="order-first size-14 shrink-0 rounded-block bg-white object-cover" />}
      <button type="button" onClick={() => setOpen(true)} aria-label={`Ver ${doc.fileName}`} className={`${btnGhost} !px-4`}>
        <Icon name="eye" />
        Ver
      </button>
      {open && (
        <Modal title={doc.fileName} onClose={() => setOpen(false)}>
          <div className="px-6 py-4 sm:px-8">
            {unavailable ? (
              <p role="alert" className="font-bold text-danger-ink">
                El archivo no está disponible en el servidor.
              </p>
            ) : !url ? (
              <p className="font-semibold text-muted">Cargando…</p>
            ) : isImage ? (
              <img src={url} alt={doc.description ?? doc.fileName} className="max-h-[70vh] w-full object-contain" />
            ) : (
              <iframe src={url} title={doc.fileName} className="h-[70vh] w-full rounded-block border border-line" />
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
