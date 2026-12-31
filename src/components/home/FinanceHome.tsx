import { ListCard, Lists, LoadError, Stat, Stats } from './parts'
import type { Row } from '../../catalogs/types'
import { latestRate } from '../../services/home'
import { formatDate, useRequestList } from '../../services/requests'
import type { FinanceRequest } from '../../services/requests'
import { todayIso } from '../../services/tariffs'

export default function FinanceHome() {
  const rates = useRequestList<Row>('/tipos-cambio')
  const billable = useRequestList<FinanceRequest>('/solicitudes/finanzas')
  const today = todayIso()
  const latest = rates.rows ? latestRate(rates.rows, today) : null
  const missingToday = rates.rows !== null && String(latest?.date ?? '') !== today

  return (
    <>
      <LoadError errors={[rates.error, billable.error]} />
      {missingToday && (
        <p role="status" className="rounded-block bg-warn-tint px-5 py-3 font-bold text-warn-ink">
          Falta el tipo de cambio de hoy.
        </p>
      )}
      <Stats>
        <Stat label="Solicitudes por facturar" value={billable.rows?.length ?? '…'} to="/finanzas/solicitudes" />
        <Stat
          label={latest ? `Tipo de cambio del ${formatDate(String(latest.date))}` : 'Tipo de cambio'}
          value={latest ? Number(latest.rate).toFixed(4) : rates.rows ? '—' : '…'}
          to="/catalogos/tipos-cambio"
          alert={missingToday}
        />
      </Stats>
      <Lists>
        <ListCard
          title="Últimos tipos de cambio"
          items={
            rates.rows
              ?.slice()
              .sort((a, b) => String(b.date).localeCompare(String(a.date)))
              .map((r) => ({ key: r.id, title: Number(r.rate).toFixed(4), detail: formatDate(String(r.date)) })) ?? null
          }
          empty="Aún no hay tipos de cambio."
        />
        <ListCard title="Facturación y pagos" items={[]} empty="Aparecerán aquí cuando exista esa etapa del sistema." />
      </Lists>
    </>
  )
}
