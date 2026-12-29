import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useMsal } from '@azure/msal-react'
import { apiRequest } from './msalConfig'
import { RolesContext, hasAccess } from './roles'
import { btnPrimary, card } from '../components/ui'
import Icon from '../components/Icon'

function toRoles(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  return typeof value === 'string' ? [value] : []
}

/** Roles del access token de la API (solo para decidir qué mostrar; la API debe validar). */
function rolesFromToken(token: string): string[] {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(payload)) as Record<string, unknown>
    return toRoles(claims.roles)
  } catch {
    return []
  }
}

/** Deja pasar solo a usuarios con algún rol (ver roles.ts) y comparte sus roles con la app. */
export default function RequireRole({ children }: { children: ReactNode }) {
  const { instance, accounts } = useMsal()
  const account = accounts[0]
  const [roles, setRoles] = useState<string[] | null>(null)

  useEffect(() => {
    if (!account) return
    let cancelled = false

    const idRoles = toRoles((account.idTokenClaims as Record<string, unknown> | undefined)?.roles)

    instance
      .acquireTokenSilent({ ...apiRequest, account })
      .then(({ accessToken }) => [...idRoles, ...rolesFromToken(accessToken)])
      .catch(() => idRoles)
      .then((found) => {
        if (!cancelled) setRoles(found)
      })

    return () => {
      cancelled = true
    }
  }, [instance, account])

  if (roles === null) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-canvas font-semibold text-muted">
        Verificando permisos…
      </div>
    )
  }

  if (!hasAccess(roles)) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-canvas p-4">
        <div className={`${card} max-w-md animate-rise text-center`}>
          <h1 className="font-heading text-2xl font-extrabold text-ink">Acceso restringido</h1>
          <p className="mt-3 text-muted">
            Tu cuenta no tiene un rol asignado en TMS. Solicita acceso al Departamento de TI.
          </p>
          <button
            type="button"
            onClick={() => instance.logoutRedirect({ account }).catch(console.error)}
            className={`${btnPrimary} mt-6`}
          >
            <Icon name="logout" />
            Cerrar sesión
          </button>
        </div>
      </div>
    )
  }

  return <RolesContext.Provider value={roles}>{children}</RolesContext.Provider>
}
