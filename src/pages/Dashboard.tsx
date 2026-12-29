import { useState } from 'react'
import { useMsal } from '@azure/msal-react'
import AdminHome from '../components/home/AdminHome'
import CommercialHome from '../components/home/CommercialHome'
import FinanceHome from '../components/home/FinanceHome'
import OperationsHome from '../components/home/OperationsHome'
import { hasRole, isAdmin, useRoles } from '../auth/roles'

const HOMES = [
  { area: 'Comercial', Home: CommercialHome },
  { area: 'Operaciones', Home: OperationsHome },
  { area: 'Finanzas', Home: FinanceHome },
]

/** Inicio según el área; el administrador ve el general y puede revisar el de cada área. */
export default function Dashboard() {
  const { accounts } = useMsal()
  const roles = useRoles()
  const admin = isAdmin(roles)
  const homes = admin
    ? [{ area: 'General', Home: AdminHome }, ...HOMES]
    : HOMES.filter(({ area }) => hasRole(roles, area))
  const [selected, setSelected] = useState(0)
  const current = homes[selected] ?? homes[0]

  const account = accounts[0]
  if (!account || !current) return null

  return (
    <div className="flex flex-col gap-4">
      <section className="animate-rise rounded-card bg-primary p-6 text-white sm:p-8">
        <p className="text-sm font-bold text-white/80">{admin ? 'Administrador' : current.area}</p>
        <h1 className="mt-1 font-heading text-3xl font-extrabold">Bienvenido, {account.name ?? account.username}</h1>
      </section>

      {homes.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {homes.map(({ area }, i) => (
            <button
              key={area}
              type="button"
              aria-pressed={current.area === area}
              onClick={() => setSelected(i)}
              className={`min-h-11 rounded-full px-5 font-bold transition ${
                current.area === area ? 'bg-primary text-white' : 'bg-surface text-muted hover:text-ink'
              }`}
            >
              {area}
            </button>
          ))}
        </div>
      )}

      <current.Home key={current.area} />
    </div>
  )
}
