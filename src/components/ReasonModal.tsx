import { useState } from 'react'
import type { FormEvent } from 'react'
import Modal from './Modal'
import { btnDanger, btnGhost, btnPrimary, fieldBase, fieldLabel } from './ui'

/** Pide un motivo (obligatorio) antes de confirmar una acción como rechazar o devolver. */
export default function ReasonModal({
  title,
  label,
  confirmLabel,
  danger = false,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string
  label: string
  confirmLabel: string
  danger?: boolean
  busy: boolean
  onCancel: () => void
  onConfirm: (notes: string) => void
}) {
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!notes.trim()) return setError('Escribe el motivo.')
    onConfirm(notes.trim())
  }

  return (
    <Modal title={title} onClose={onCancel}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="px-6 py-6 sm:px-8">
          <label htmlFor="reason-notes" className={fieldLabel}>
            {label} <span className="text-danger">*</span>
          </label>
          <textarea
            id="reason-notes"
            value={notes}
            maxLength={1000}
            rows={4}
            onChange={(e) => {
              setNotes(e.target.value)
              setError(null)
            }}
            className={`${fieldBase} resize-y rounded-block py-3`}
          />
          {error && <p className="mt-1 text-sm font-semibold text-danger-ink">{error}</p>}
        </div>
        <div className="flex justify-end gap-3 border-t border-line px-6 py-4 sm:px-8">
          <button type="button" onClick={onCancel} className={btnGhost}>
            Cancelar
          </button>
          <button type="submit" disabled={busy} className={danger ? btnDanger : btnPrimary}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
