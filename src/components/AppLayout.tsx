import { useMsal } from '@azure/msal-react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import Avatar from './Avatar'
import GlobalAlertBanner from './GlobalAlertBanner'
import Icon from './Icon'
import type { IconName } from './Icon'
import { btnGhost } from './ui'
import { canOpen, hasRole, useRoles } from '../auth/roles'
import { CATALOGS, CATALOG_GROUPS } from '../catalogs/definitions'
import { useNewRequestsCount } from '../services/requests'
import { useProfileImage } from '../services/profileImage'
import { useLocalValue, writeLocal } from '../services/localStore'

interface NavItem {
  to: string
  label: string
  icon?: IconName
  /** Contador que se muestra a la derecha (si es mayor que 0). */
  badge?: number
}

const HOME: NavItem = { to: '/dashboard', label: 'Inicio', icon: 'home' }

// Páginas que no son catálogos y van al inicio de su área.
const LEAD_ITEMS: Record<string, NavItem[]> = {
  Comercial: [
    { to: '/comercial/solicitudes', label: 'Solicitudes', icon: 'list' },
    { to: '/tarifas', label: 'Tarifas', icon: 'tag' },
  ],
  Operaciones: [{ to: '/operaciones/solicitudes', label: 'Solicitudes recibidas', icon: 'inbox' }],
  Finanzas: [{ to: '/finanzas/solicitudes', label: 'Por facturar', icon: 'inbox' }],
}

// Páginas que no son catálogos y van al final de su área.
const EXTRA_ITEMS: Record<string, NavItem[]> = {
  Configuración: [
    { to: '/perfil', label: 'Mi perfil', icon: 'user' },
    { to: '/configuracion', label: 'Alerta global', icon: 'bell' },
  ],
}

// Una sección por área, con sus catálogos y las páginas extra.
const SECTIONS = CATALOG_GROUPS.map((group) => ({
  group,
  items: [
    ...(LEAD_ITEMS[group] ?? []),
    ...CATALOGS.filter((c) => c.group === group && !c.nested).map((c) => ({
      to: `/catalogos/${c.key}`,
      label: c.title,
      icon: c.icon,
    })),
    ...(EXTRA_ITEMS[group] ?? []),
  ] as NavItem[],
}))

const COLLAPSED_KEY = 'tep:menu-contraido'

const linkBase =
  'flex min-h-11 items-center gap-3 rounded-full px-4 font-bold transition hover:-translate-y-px'

function NavItemLink({ to, label, icon, badge, collapsed }: NavItem & { collapsed: boolean }) {
  return (
    <NavLink
      to={to}
      title={label}
      className={({ isActive }) =>
        `${linkBase} ${collapsed ? 'lg:relative lg:justify-center lg:px-0' : ''} ${
          isActive ? 'bg-primary text-white' : 'text-muted hover:bg-surface-2 hover:text-ink'
        }`
      }
    >
      {icon && <Icon name={icon} />}
      <span className={`truncate ${collapsed ? 'lg:sr-only' : ''}`}>{label}</span>
      {badge ? (
        <span
          className={`ml-auto min-w-6 rounded-full bg-accent px-2 text-center text-sm font-extrabold text-white ${
            collapsed ? 'lg:absolute lg:top-0 lg:right-0 lg:min-w-5 lg:px-1 lg:text-xs' : ''
          }`}
          aria-label={`${badge} nuevas`}
        >
          {badge}
        </span>
      ) : null}
    </NavLink>
  )
}

export default function AppLayout() {
  const { instance, accounts } = useMsal()
  const account = accounts[0]
  const image = useProfileImage(account?.localAccountId)
  const roles = useRoles()
  const { pathname } = useLocation()
  const newRequests = useNewRequestsCount(hasRole(roles, 'Operaciones'))
  // Cada quien ve solo las opciones de su rol; las secciones sin opciones no se muestran.
  const sections = SECTIONS.map(({ group, items }) => ({
    group,
    items: items.filter((item) => canOpen(roles, item.to)),
  })).filter((section) => section.items.length > 0)
  const displayName = account?.name ?? account?.username ?? ''
  // Solo aplica en pantallas grandes; en móvil el menú va arriba a todo lo ancho.
  const collapsed = useLocalValue(COLLAPSED_KEY) === '1'
  const toggleMenu = () => writeLocal(COLLAPSED_KEY, collapsed ? null : '1')

  const handleLogout = () =>
    instance.logoutRedirect({ account }).catch(console.error)

  return (
    <div className="min-h-svh bg-canvas p-3 text-ink lg:flex lg:gap-4 lg:p-4">
      <aside
        className={`flex flex-col gap-4 rounded-card bg-surface p-5 lg:sticky lg:top-4 lg:h-[calc(100svh-2rem)] lg:shrink-0 ${
          collapsed ? 'lg:w-24 lg:px-3' : 'lg:w-72'
        }`}
      >
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-line px-2 pt-1 pb-4 ${
            collapsed ? 'lg:flex-col lg:px-0' : ''
          }`}
        >
          <img
            src="/logo-tms.svg"
            alt="TEP TMS"
            width={815}
            height={571}
            className={`h-16 w-auto ${collapsed ? 'lg:h-10' : ''}`}
          />
          <button
            type="button"
            onClick={toggleMenu}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
            title={collapsed ? 'Expandir menú' : 'Contraer menú'}
            className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted transition hover:-translate-y-px hover:bg-primary hover:text-white lg:flex"
          >
            <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} />
          </button>
        </div>

        <nav aria-label="Principal" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          <NavItemLink {...HOME} collapsed={collapsed} />

          {sections.map(({ group, items }) => (
            <div
              key={group}
              role="group"
              aria-labelledby={`nav-${group}`}
              className="flex flex-col gap-1 border-t border-line pt-3"
            >
              <p
                id={`nav-${group}`}
                className={`px-4 pb-1 text-xs font-extrabold uppercase tracking-wider text-muted ${collapsed ? 'lg:sr-only' : ''}`}
              >
                {group}
              </p>
              {items.map((item) => (
                <NavItemLink
                  key={item.to}
                  {...item}
                  collapsed={collapsed}
                  badge={item.to === '/operaciones/solicitudes' ? newRequests : undefined}
                />
              ))}
            </div>
          ))}
        </nav>

        <div className="flex shrink-0 flex-col gap-3 border-t border-line pt-4">
          <div
            className={`flex items-center gap-3 px-1 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
            title={collapsed ? displayName : undefined}
          >
            <Avatar src={image} name={displayName} />
            <div className={`min-w-0 ${collapsed ? 'lg:sr-only' : ''}`}>
              <p className="truncate font-bold">{displayName}</p>
              <p className="truncate text-sm text-muted">{account?.username}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Cerrar sesión' : undefined}
            className={`${btnGhost} w-full ${collapsed ? 'lg:!px-0' : ''}`}
          >
            <Icon name="logout" />
            <span className={collapsed ? 'lg:sr-only' : ''}>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col gap-4 pt-3 lg:pt-0">
        <GlobalAlertBanner />
        {canOpen(roles, pathname) ? <Outlet /> : <Navigate to="/dashboard" replace />}
      </main>
    </div>
  )
}
