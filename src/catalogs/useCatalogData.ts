import { useEffect, useState } from 'react'
import { errorMessage, useApi } from '../services/api'
import { neededCatalogKeys } from './logic'
import type { CatalogDef, Row } from './types'

/**
 * Carga un catálogo junto con los que referencia (para mostrar etiquetas).
 * Con `refreshMs` se vuelve a consultar periódicamente.
 */
export function useCatalogData(def: CatalogDef, refreshMs?: number) {
  const api = useApi()
  const [data, setData] = useState<Record<string, Row[]> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    const keys = [def.key, ...neededCatalogKeys(def)]

    const load = (silent = false) =>
      Promise.all(keys.map((key) => api<Row[]>(`/${key}`, { silent })))
        .then((results) => {
          if (cancelled) return
          setData(Object.fromEntries(keys.map((key, i) => [key, results[i]])))
          setError(null)
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(errorMessage(e))
        })

    void load()
    const timer = refreshMs ? setInterval(() => void load(true), refreshMs) : undefined

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [api, def, version, refreshMs])

  return { data, error, reload: () => setVersion((v) => v + 1) }
}
