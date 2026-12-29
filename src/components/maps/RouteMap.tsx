import { useEffect, useState } from 'react'
import MapFrame from './MapFrame'
import { useGoogleMap } from './useGoogleMap'
import { errorMessage } from '../../services/api'
import { useMaps } from '../../services/places'
import type { Coordinates } from '../../services/places'

/** Vista previa de la ruta por carretera entre origen (A) y destino (B). */
export default function RouteMap({ origin, destination }: { origin: Coordinates; destination: Coordinates }) {
  const maps = useMaps()
  const { ref, map, error } = useGoogleMap()
  const [routeError, setRouteError] = useState<string | null>(null)
  const { latitude: fromLat, longitude: fromLng } = origin
  const { latitude: toLat, longitude: toLng } = destination

  useEffect(() => {
    if (!map) return
    let cancelled = false
    const from = { lat: fromLat, lng: fromLng }
    const to = { lat: toLat, lng: toLng }
    const drawn: (google.maps.Marker | google.maps.Polyline)[] = [
      new google.maps.Marker({ map, position: from, label: 'A' }),
      new google.maps.Marker({ map, position: to, label: 'B' }),
    ]
    const bounds = new google.maps.LatLngBounds()
    bounds.extend(from)
    bounds.extend(to)
    map.fitBounds(bounds)

    maps
      .route({ latitude: fromLat, longitude: fromLng }, { latitude: toLat, longitude: toLng })
      .then(({ polyline }) => {
        if (cancelled || !polyline) return
        const path = google.maps.geometry.encoding.decodePath(polyline)
        drawn.push(new google.maps.Polyline({ map, path, strokeColor: '#1d4ed8', strokeWeight: 5 }))
        for (const point of path) bounds.extend(point)
        map.fitBounds(bounds)
        setRouteError(null)
      })
      .catch((e: unknown) => {
        if (!cancelled) setRouteError(errorMessage(e))
      })

    return () => {
      cancelled = true
      for (const item of drawn) item.setMap(null)
    }
  }, [map, maps, fromLat, fromLng, toLat, toLng])

  return <MapFrame mapRef={ref} label="Vista previa de la ruta" message={error ?? routeError} />
}
