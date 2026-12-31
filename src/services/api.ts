import { useCallback } from 'react'
import { useMsal } from '@azure/msal-react'
import { InteractionRequiredAuthError } from '@azure/msal-browser'
import { apiBaseUrl, apiRequest } from '../auth/msalConfig'
import { beginLoading, endLoading } from './loading'

export class ApiError extends Error {
  status: number
  details: string[]

  constructor(message: string, status: number, details: string[] = []) {
    super(message)
    this.status = status
    this.details = details
  }
}

/** Mensaje legible para mostrar al usuario. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.details.length ? error.details.join(' ') : error.message
  if (error instanceof TypeError) return 'No se pudo conectar con la API. Verifica que esté en ejecución.'
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

/** La API responde un texto o un ProblemDetails ({ detail }). */
function problemDetail(body: string): string {
  try {
    const parsed = JSON.parse(body) as string | { detail?: string; title?: string }
    return typeof parsed === 'string' ? parsed : (parsed.detail ?? parsed.title ?? '')
  } catch {
    return body
  }
}

async function toApiError(res: Response): Promise<ApiError> {
  const body = await res.text()
  if (res.status === 400) {
    try {
      // ProblemDetails de validación: { errors: { Campo: ["mensaje"] } }
      const errors = (JSON.parse(body) as { errors?: Record<string, string[]> }).errors ?? {}
      const details = Object.values(errors).flat()
      if (details.length) return new ApiError('Datos inválidos.', 400, details)
    } catch {
      // cuerpo no JSON: se usa el mensaje genérico
    }
    return new ApiError('Datos inválidos.', 400)
  }
  if (res.status === 502) return new ApiError(problemDetail(body) || 'Un servicio externo no respondió.', 502)
  if (res.status === 409) return new ApiError(problemDetail(body) || 'Conflicto al guardar.', 409)
  if (res.status === 404) return new ApiError('El registro ya no existe.', 404)
  if (res.status === 401 || res.status === 403)
    return new ApiError('No tienes permiso para realizar esta acción.', res.status)
  return new ApiError(`Error del servidor (HTTP ${res.status}).`, res.status)
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  /** FormData se envía como multipart; cualquier otro valor, como JSON. */
  body?: unknown
  /** 'blob' para descargar archivos. */
  responseType?: 'json' | 'blob'
  /** Sin indicador de carga: refrescos automáticos, cálculos mientras se escribe y miniaturas. */
  silent?: boolean
}

/** Cliente de la API: adjunta el token de MSAL y traduce los errores. */
export function useApi() {
  const { instance, accounts } = useMsal()

  return useCallback(
    async <T>(path: string, { method = 'GET', body, responseType = 'json', silent = false }: RequestOptions = {}): Promise<T> => {
      const account = accounts[0]
      if (!account) throw new ApiError('Sesión no iniciada.', 401)

      if (!silent) beginLoading()
      try {
        let accessToken: string
        try {
          ;({ accessToken } = await instance.acquireTokenSilent({ ...apiRequest, account }))
        } catch (error) {
          if (error instanceof InteractionRequiredAuthError) {
            await instance.acquireTokenRedirect({ ...apiRequest, account })
          }
          throw new ApiError('No se pudo obtener el acceso a la API.', 401)
        }

        const res = await fetch(`${apiBaseUrl}${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(body !== undefined && !(body instanceof FormData) && { 'Content-Type': 'application/json' }),
          },
          body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
        })
        if (!res.ok) throw await toApiError(res)
        if (res.status === 204) return undefined as T
        return (responseType === 'blob' ? await res.blob() : await res.json()) as T
      } finally {
        if (!silent) endLoading()
      }
    },
    [instance, accounts],
  )
}
