import { createContext, useContext } from 'react'
import { getCatalog } from '../catalogs/definitions'

/** Roles de Entra ID (los mismos que valida la API). Los de área se llaman como su sección del menú. */
const ADMIN = 'Admin'
const AREAS = ['Comercial', 'Operaciones', 'Finanzas']
/** Aprueba tarifas. Provisional: cualquiera de Comercial (igual que AppRoles.TariffApprover en la API). */
const TARIFF_APPROVER = 'Comercial'

export const RolesContext = createContext<string[]>([])
export const useRoles = () => useContext(RolesContext)

/** True si tiene el rol; el administrador siempre pasa. */
export const hasRole = (roles: string[], role: string) =>
  roles.some((r) => [ADMIN, role].some((allowed) => allowed.toLowerCase() === r.toLowerCase()))

export const isAdmin = (roles: string[]) => roles.some((r) => r.toLowerCase() === ADMIN.toLowerCase())

/** True si puede entrar a la aplicación: administrador o algún área. */
export const hasAccess = (roles: string[]) => AREAS.some((area) => hasRole(roles, area))

export const canApproveTariff = (roles: string[]) => hasRole(roles, TARIFF_APPROVER)

/** Decide qué páginas se muestran en el menú y se pueden abrir (la API valida por su cuenta). */
export function canOpen(roles: string[], path: string): boolean {
  const [, section, key] = path.split('/')
  if (section === 'comercial' || section === 'tarifas') return hasRole(roles, 'Comercial')
  if (section === 'operaciones') return hasRole(roles, 'Operaciones')
  if (section === 'configuracion') return hasRole(roles, ADMIN)
  if (section === 'catalogos') {
    const group = getCatalog(key)?.group
    // Un catálogo que no existe lo redirige la propia pantalla.
    return !group || hasRole(roles, group === 'Configuración' ? ADMIN : group)
  }
  return true
}
