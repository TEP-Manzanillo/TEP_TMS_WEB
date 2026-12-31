import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { beginLoading, endLoading, isLoading, subscribeLoading } from '../services/loading'

/** Cubre la pantalla mientras hay una espera. Es un popover para quedar también sobre los diálogos. */
export default function LoadingOverlay() {
  const visible = useSyncExternalStore(subscribeLoading, isLoading)
  const { pathname } = useLocation()
  const ref = useRef<HTMLDivElement>(null)

  // Al cambiar de pantalla se muestra aunque no haya nada que pedir.
  useEffect(() => {
    beginLoading()
    endLoading()
  }, [pathname])

  useEffect(() => {
    ref.current?.togglePopover(visible)
  }, [visible])

  return (
    <div
      ref={ref}
      popover="manual"
      role="status"
      className="fixed inset-0 m-0 size-full max-h-none max-w-none items-center justify-center border-0 bg-ink/20 p-0 open:flex"
    >
      <div className="flex items-center gap-3 rounded-full bg-surface px-6 py-4 font-bold text-ink">
        <span aria-hidden="true" className="size-6 animate-spin rounded-full border-4 border-line border-t-primary motion-reduce:animate-none" />
        Cargando…
      </div>
    </div>
  )
}
