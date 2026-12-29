import type { RefObject } from 'react'

export default function MapFrame({
  mapRef,
  label,
  message,
}: {
  mapRef: RefObject<HTMLDivElement | null>
  label: string
  message: string | null
}) {
  return (
    <div className="sm:col-span-2">
      <div ref={mapRef} role="region" aria-label={label} className="h-72 w-full overflow-hidden rounded-block bg-surface-2" />
      {message && (
        <p aria-live="polite" className="mt-1 text-sm text-muted">
          {message}
        </p>
      )}
    </div>
  )
}
