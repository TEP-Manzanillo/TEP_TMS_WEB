import { useEffect, useEffectEvent } from 'react'
import MapFrame from './MapFrame'
import { useGoogleMap } from './useGoogleMap'
import type { Coordinates } from '../../services/places'

/** Muestra una ubicación; con `onPick` se puede fijar el punto exacto con un clic o arrastrando el marcador. */
export default function LocationMap({
  position,
  onPick,
}: {
  position: Coordinates | null
  onPick?: (point: Coordinates) => void
}) {
  const { ref, map, error } = useGoogleMap()
  const latitude = position?.latitude
  const longitude = position?.longitude
  const editable = onPick !== undefined

  const pick = useEffectEvent((point: google.maps.LatLng | null) => {
    if (point) onPick?.({ latitude: point.lat(), longitude: point.lng() })
  })

  useEffect(() => {
    if (!map || !editable) return
    const listener = map.addListener('click', (e: google.maps.MapMouseEvent) => pick(e.latLng))
    return () => listener.remove()
  }, [map, editable])

  useEffect(() => {
    if (!map || latitude === undefined || longitude === undefined) return
    const point = { lat: latitude, lng: longitude }
    const marker = new google.maps.Marker({ map, position: point, draggable: editable })
    marker.addListener('dragend', (e: google.maps.MapMouseEvent) => pick(e.latLng))
    // Se acerca solo si el punto quedó fuera de la vista, para no mover el mapa al ajustar con clics.
    if ((map.getZoom() ?? 0) < 12) {
      map.setCenter(point)
      map.setZoom(15)
    } else if (!map.getBounds()?.contains(point)) {
      map.panTo(point)
    }
    return () => marker.setMap(null)
  }, [map, latitude, longitude, editable])

  return (
    <MapFrame
      mapRef={ref}
      label="Mapa de la ubicación"
      message={error ?? (editable ? 'Si el punto no es exacto, haz clic en el lugar correcto o arrastra el marcador.' : null)}
    />
  )
}
