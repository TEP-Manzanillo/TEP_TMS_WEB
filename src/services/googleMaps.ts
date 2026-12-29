// Carga de Maps JavaScript API (solo para dibujar mapas; búsquedas y rutas pasan por la API).
// La llave es de navegador y distinta a la del servidor: restringirla por dominio y a "Maps JavaScript API".

const KEY = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY as string | undefined

export const mapsEnabled = Boolean(KEY)

let loading: Promise<void> | null = null

export function loadGoogleMaps(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const callback = '__tmsMapsReady'
    Object.assign(window, { [callback]: () => resolve() })
    const script = document.createElement('script')
    const params = new URLSearchParams({
      key: KEY ?? '',
      loading: 'async',
      libraries: 'geometry',
      language: 'es',
      region: 'MX',
      callback,
    })
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('No se pudo cargar Google Maps.'))
    }
    document.head.append(script)
  })
  return loading
}
