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
      className="fixed inset-0 m-0 size-full max-h-none max-w-none flex-col items-center justify-center gap-4 border-0 bg-transparent p-0 text-xl font-extrabold text-ink open:flex"
    >
      <span aria-hidden="true" className="size-20 animate-spin rounded-full border-8 border-line border-t-primary motion-reduce:animate-none" />
      Cargando…
    </div>
  )
}
