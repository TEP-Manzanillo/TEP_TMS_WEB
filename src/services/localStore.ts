import { useSyncExternalStore } from 'react'

// Almacenamiento local reactivo (misma pestaña y entre pestañas).
// Es la única capa que toca localStorage: cuando la API ofrezca estos datos,
// se reemplaza aquí y en los servicios que la usan.

const CHANGE_EVENT = 'tep:local-store'

export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Escribe o borra (value = null). Puede lanzar si se excede la cuota. */
export function writeLocal(key: string, value: string | null): void {
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, value)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

export function useLocalValue(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readLocal(key),
    () => null,
  )
}
