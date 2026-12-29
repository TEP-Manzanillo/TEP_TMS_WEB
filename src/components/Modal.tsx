import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import Icon from './Icon'

/** Diálogo modal nativo (<dialog>): foco atrapado y cierre con Esc o con el botón.
 * Un clic fuera no lo cierra, para no perder lo capturado. Se monta solo cuando está abierto. */
export default function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="modal-title"
      className="m-auto w-[min(42rem,calc(100%-1.5rem))] animate-rise rounded-card bg-surface p-0 text-ink backdrop:bg-ink/50"
    >
      <div className="flex items-center justify-between gap-4 px-6 pt-6 sm:px-8">
        <h2 id="modal-title" className="font-heading text-xl font-extrabold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink transition hover:-translate-y-px hover:bg-danger-tint hover:text-danger"
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
