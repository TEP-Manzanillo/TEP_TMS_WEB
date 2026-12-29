import { ListCard, Lists, LoadError, Stat, Stats } from './parts'
import { card, cardTitle } from '../ui'
import type { Row } from '../../catalogs/types'
import { COMMITTED, expiringTariffs, latestRate } from '../../services/home'
import { CURRENCIES, STATUS, STATUS_LABEL, money, useRequestList } from '../../services/requests'
import type { CommercialRequest } from '../../services/requests'
import { APPROVAL } from '../../services/tariffs'
import type { Tariff } from '../../services/tariffs'

/** Panorama de todas las áreas; incluye venta y costo, que solo ven Comercial y Admin. */
export default function AdminHome() {
  const requests = useRequestList<CommercialRequest>('/solicitudes', 30_000)
  const tariffs = useRequestList<Tariff>('/tarifas')
  const rates = useRequestList<Row>('/tipos-cambio')
  const rows = requests.rows

  const count = (...statuses: number[]) => rows?.filter((r) => statuses.includes(r.status)).length ?? '…'
  const pendingTariffs = tariffs.rows?.filter((t) => t.approvalStatus === APPROVAL.Pending).length
  const rate = rates.rows ? latestRate(rates.rows) : null

  const totals = CURRENCIES.map(({ value, label }) => {
    const found = (rows ?? [])
      .filter((r) => COMMITTED.includes(r.status))
      .flatMap((r) => r.totals.filter((t) => t.currency === value))
    return {
      value,
      label,
      orders: found.length,
      price: found.reduce((sum, t) => sum + t.price, 0),
      cost: found.reduce((sum, t) => sum + t.cost, 0),
    }
  }).filter((t) => t.orders > 0)

  const byStatus = rows
    ? Object.values(STATUS)
        .map((status) => ({ status, n: rows.filter((r) => r.status === status).length }))
        .filter((s) => s.n > 0)
        .map((s) => ({ key: s.status, title: STATUS_LABEL[s.status], detail: `${s.n} solicitud(es)` }))
    : null

  return (
    <>
      <LoadError errors={[requests.error, tariffs.error, rates.error]} />
      <Stats>
        <Stat label="Sin recibir por Operaciones" value={count(STATUS.Sent)} to="/operaciones/solicitudes" />
        <Stat label="En tránsito" value={count(STATUS.InTransit)} to="/operaciones/solicitudes" />
        <Stat label="Borradores" value={count(STATUS.Draft)} to="/comercial/solicitudes" />
        <Stat label="Rechazadas" value={count(STATUS.Rejected)} to="/comercial/solicitudes" />
        <Stat label="Tarifas por aprobar" value={pendingTariffs ?? '…'} to="/tarifas" alert={!!pendingTariffs} />
        <Stat label="Tarifas por vencer" value={tariffs.rows ? expiringTariffs(tariffs.rows).length : '…'} to="/tarifas" />
        <Stat label="Tipo de cambio" value={rate ? Number(rate.rate).toFixed(4) : rates.rows ? '—' : '…'} to="/catalogos/tipos-cambio" />
      </Stats>

      <section className={`${card} animate-rise`}>
        <h2 className={cardTitle}>Venta y costo presupuestado</h2>
        <p className="text-sm text-muted">Solicitudes enviadas a Operaciones, sin canceladas ni rechazadas.</p>
        {totals.length === 0 ? (
          <p className="mt-4 text-muted">{rows ? 'Aún no hay importes.' : 'Cargando…'}</p>
        ) : (
          totals.map((t) => (
            <dl key={t.value} className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                [`Venta ${t.label}`, t.price],
                [`Costo presupuestado ${t.label}`, t.cost],
                [`Ganancia esperada ${t.label}`, t.price - t.cost],
              ].map(([label, amount]) => (
                <div key={label} className="rounded-block bg-surface-2 p-4">
                  <dt className="text-sm font-bold text-muted">{label}</dt>
                  <dd className="font-heading text-2xl font-extrabold">{money(Number(amount), t.value)}</dd>
                </div>
              ))}
            </dl>
          ))
        )}
      </section>

      <Lists>
        <ListCard title="Solicitudes por estado" items={byStatus} empty="Aún no hay solicitudes." />
      </Lists>
    </>
  )
}
