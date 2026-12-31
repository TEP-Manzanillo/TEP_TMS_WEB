import { createContext, useContext } from 'react'
import { getCatalog } from '../catalogs/definitions'

/** Roles de Entra ID (los mismos que valida la API). Los de área se llaman como su sección del menú. */
const ADMIN = 'Admin'
const AREAS = ['Comercial', 'Operaciones', 'Finanzas']
/** Jefatura de Comercial: todo lo de Comercial y además, en exclusiva, decide las tarifas (ni Admin). */
const COMMERCIAL_MANAGER = 'JEFE_COMERCIAL'

export const RolesContext = createContext<string[]>([])
export const useRoles = () => useContext(RolesContext)

const includesRole = (roles: string[], role: string) => roles.some((r) => r.toLowerCase() === role.toLowerCase())

/** True si tiene el rol; el administrador siempre pasa y la jefatura cuenta como Comercial. */
export const hasRole = (roles: string[], role: string) =>
  includesRole(roles, ADMIN) ||
  includesRole(roles, role) ||
  (role === 'Comercial' && includesRole(roles, COMMERCIAL_MANAGER))

export const isAdmin = (roles: string[]) => roles.some((r) => r.toLowerCase() === ADMIN.toLowerCase())

/** True si puede entrar a la aplicación: administrador o algún área. */
export const hasAccess = (roles: string[]) => AREAS.some((area) => hasRole(roles, area))

export const canApproveTariff = (roles: string[]) => includesRole(roles, COMMERCIAL_MANAGER)

/** Decide qué páginas se muestran en el menú y se pueden abrir (la API valida por su cuenta). */
export function canOpen(roles: string[], path: string): boolean {
  const [, section, key] = path.split('/')
  if (section === 'comercial' || section === 'tarifas') return hasRole(roles, 'Comercial')
  if (section === 'operaciones') return hasRole(roles, 'Operaciones')
  if (section === 'finanzas') return hasRole(roles, 'Finanzas')
  if (section === 'configuracion') return hasRole(roles, ADMIN)
  if (section === 'catalogos') {
    const group = getCatalog(key)?.group
    // Un catálogo que no existe lo redirige la propia pantalla.
    return !group || hasRole(roles, group === 'Configuración' ? ADMIN : group)
  }
  return true
}
