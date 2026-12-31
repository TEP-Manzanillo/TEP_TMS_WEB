/** Indicador de carga de toda la app: cuenta las esperas en curso y dura lo suficiente para que se vea. */
const MIN_MS = 400

let pending = 0
let visible = false
let since = 0
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function show(value: boolean) {
  visible = value
  listeners.forEach((notify) => notify())
}

export function beginLoading() {
  pending++
  clearTimeout(timer)
  if (!visible) {
    since = Date.now()
    show(true)
  }
}

export function endLoading() {
  pending--
  if (pending === 0) timer = setTimeout(() => show(false), Math.max(0, MIN_MS - (Date.now() - since)))
}

export const isLoading = () => visible

export function subscribeLoading(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
