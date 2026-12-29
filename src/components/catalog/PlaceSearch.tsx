import { useEffect, useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import Icon from '../Icon'
import { fieldBase, fieldLabel } from '../ui'
import { errorMessage } from '../../services/api'
import { useMaps } from '../../services/places'
import type { PlaceDetails, PlaceSuggestion } from '../../services/places'

const MIN_CHARS = 3
const DEBOUNCE_MS = 300

/** Buscador de lugares (Google Maps). Al elegir una opción entrega nombre y coordenadas. */
export default function PlaceSearch({
  onSelect,
  label = 'Buscar en Google Maps',
  hint = 'Al elegir un resultado se llenan el nombre y las coordenadas; puedes ajustarlos después.',
  className = 'sm:col-span-2',
}: {
  onSelect: (place: PlaceDetails) => void
  label?: string
  hint?: string
  className?: string
}) {
  const id = useId()
  const maps = useMaps()
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [session, setSession] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const searching = query.trim().length >= MIN_CHARS

  useEffect(() => {
    const input = query.trim()
    if (input.length < MIN_CHARS) return

    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const found = await maps.search(input, session)
        if (cancelled) return
        setSuggestions(found)
        setActive(-1)
        setOpen(true)
        setError(null)
      } catch (e) {
        if (cancelled) return
        setSuggestions([])
        setError(errorMessage(e))
      }
    }, DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
      cancelled = true
    }
  }, [maps, query, session])

  const choose = async (suggestion: PlaceSuggestion) => {
    setBusy(true)
    setOpen(false)
    try {
      onSelect(await maps.details(suggestion.placeId, session))
      setQuery('')
      setSuggestions([])
      setSession(crypto.randomUUID()) // la selección cierra la sesión de cobro
      setError(null)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const visible = open && searching && suggestions.length > 0
    if (event.key === 'ArrowDown' && visible) {
      event.preventDefault()
      setActive((i) => (i + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp' && visible) {
      event.preventDefault()
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1))
    } else if (event.key === 'Enter' && visible && active >= 0) {
      event.preventDefault()
      void choose(suggestions[active])
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation() // no cierra el modal, solo la lista
      setOpen(false)
    }
  }

  const showList = open && searching && suggestions.length > 0

  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-option-${active}` : undefined}
          autoComplete="off"
          value={query}
          disabled={busy}
          placeholder="Escribe un puerto, empresa o dirección…"
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => setOpen(false)}
          className={`${fieldBase} min-h-11 rounded-full pl-12`}
        />
      </div>

      {showList && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute z-10 mt-2 max-h-64 w-full overflow-y-auto rounded-block border border-line bg-surface p-2 shadow-lg"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.placeId}
              id={`${id}-option-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown evita que el blur cierre la lista antes del clic
              onMouseDown={(e) => {
                e.preventDefault()
                void choose(s)
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-full px-4 py-2 ${i === active ? 'bg-tint-blue' : ''}`}
            >
              <span className="block truncate font-bold">{s.title}</span>
              {s.subtitle && <span className="block truncate text-sm text-muted">{s.subtitle}</span>}
            </li>
          ))}
        </ul>
      )}

      {error ? (
        <p role="alert" className="mt-1 text-sm font-semibold text-danger-ink">
          {error}
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
