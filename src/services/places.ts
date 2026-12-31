// Google Maps a través de la API (/mapas): la llave vive en el servidor, nunca en el front.
import { useMemo } from 'react'
import { useApi } from './api'

export interface PlaceSuggestion {
  placeId: string
  title: string
  subtitle: string
}

export interface PlaceDetails {
  name: string
  latitude: number
  longitude: number
}

export interface Coordinates {
  latitude: number
  longitude: number
}

export interface Route {
  km: number
  polyline: string | null
}

// Cada cálculo se cobra: el mismo par de puntos se pide una sola vez.
const routes = new Map<string, Promise<Route>>()

export function useMaps() {
  const api = useApi()
  return useMemo(
    () => ({
      /** `session` agrupa las búsquedas y la selección en una sola sesión de cobro. */
      search: (text: string, session: string) =>
        api<PlaceSuggestion[]>(`/mapas/lugares?${new URLSearchParams({ texto: text, sesion: session })}`, { silent: true }),
      details: (placeId: string, session: string) =>
        api<PlaceDetails>(`/mapas/lugares/${encodeURIComponent(placeId)}?${new URLSearchParams({ sesion: session })}`),
      /** Ruta por carretera (de auto, un sentido): kilómetros y trazo. */
      route: (origin: Coordinates, destination: Coordinates) => {
        const key = JSON.stringify([origin, destination])
        let found = routes.get(key)
        if (!found) {
          found = api<Route>('/mapas/distancia', { method: 'POST', body: { origin, destination }, silent: true })
          found.catch(() => routes.delete(key))
          routes.set(key, found)
        }
        return found
      },
    }),
    [api],
  )
}
