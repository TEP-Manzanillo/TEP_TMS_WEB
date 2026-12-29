import { useEffect, useRef, useState } from 'react'
import { loadGoogleMaps } from '../../services/googleMaps'

const MEXICO = { lat: 23.6, lng: -102.5 }

/** Crea el mapa dentro de `ref`; `map` es null mientras carga. */
export function useGoogleMap() {
  const ref = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<google.maps.Map | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    // Google avisa así que la llave no es válida para este dominio.
    Object.assign(window, {
      gm_authFailure: () => setError('Google Maps rechazó la llave del mapa. Revisa sus restricciones.'),
    })
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !ref.current) return
        setMap(
          new google.maps.Map(ref.current, {
            center: MEXICO,
            zoom: 5,
            streetViewControl: false,
            gestureHandling: 'cooperative',
          }),
        )
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'No se pudo cargar el mapa.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { ref, map, error }
}
