import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Icon from '../components/Icon'
import TariffTag from '../components/tariffs/TariffTag'
import { btnAccent, btnGhost, card, fieldBase } from '../components/ui'
import { canApproveTariff, useRoles } from '../auth/roles'
import type { LabelContext, Row } from '../catalogs/types'
import { CURRENCIES, formatDate, money, useLookups, useRequestList } from '../services/requests'
import { serviceOptions } from '../services/serviceLines'
import {
  APPROVAL,
  APPROVAL_LABEL,
  isUsable,
  tariffServices,
  validity,
} from '../services/tariffs'
import type { Tariff } from '../services/tariffs'

export default function Tariffs() {
  const { rows, error, reload } = useRequestList<Tariff>('/tarifas')
  const { lookups, lookupError, ctx } = useLookups()

  if (rows === null || lookups === null || ctx === null) {
    const message = error ?? lookupError
    return (
      <div className={`${card} text-center`}>
        {message ? (
          <>
            <p role="alert" className="font-bold text-danger-ink">
              {message}
            </p>
            <button type="button" onClick={reload} className={`${btnGhost} mt-4`}>
              Reintentar
            </button>
          </>
        ) : (
          <p className="font-semibold text-muted">Cargando tarifas…</p>
        )}
      </div>
    )
  }

  return <TariffList rows={rows} lookups={lookups} ctx={ctx} />
}

const EMPTY = { client: '', service: '', status: '', currency: '', current: false }

const pill = `${fieldBase} min-h-11 w-auto max-w-64 rounded-full`

function TariffList({ rows, lookups, ctx }: { rows: Tariff[]; lookups: Record<string, Row[]>; ctx: LabelContext }) {
  const approver = canApproveTariff(useRoles())
  const notice = (useLocation().state as { notice?: string } | null)?.notice
  const [tab, setTab] = useState<'all' | 'pending'>('all')
  const [filters, setFilters] = useState(EMPTY)
  const update = (patch: Partial<typeof EMPTY>) => setFilters((f) => ({ ...f, ...patch }))

  const pending = rows.filter((r) => r.approvalStatus === APPROVAL.Pending)
  const visible = (tab === 'pending' ? pending : rows).filter((r) => {
    const [kind, serviceId] = filters.service.split(':')
    return (
      (!filters.client || r.clientId === Number(filters.client)) &&
      (!filters.service ||
        (kind === 'transport' ? r.transportationServiceId : r.commercialServiceId) === Number(serviceId)) &&
      (!filters.status || r.approvalStatus === Number(filters.status)) &&
      (!filters.currency || r.currency === Number(filters.currency)) &&
      (!filters.current || (isUsable(r) && validity(r) === 'current'))
    )
  })

  const tabButton = (key: 'all' | 'pending', label: string, count: number) => (
    <button
      type="button"
      aria-pressed={tab === key}
      onClick={() => setTab(key)}
      className={`min-h-11 rounded-full px-5 font-bold transition hover:-translate-y-px ${
        tab === key ? 'bg-primary text-white' : 'bg-surface text-muted hover:text-ink'
      }`}
    >
      {label} ({count})
    </button>
  )

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          <p className="text-sm font-bold text-primary">Comercial</p>
          <h1 className="font-heading text-3xl font-extrabold">Tarifas</h1>
          <p className="text-muted">Precio de venta pactado con cada cliente.</p>
        </div>
        <Link to="/tarifas/nueva" className={btnAccent}>
          <Icon name="plus" />
          Nueva tarifa
        </Link>
      </header>

      {notice && (
        <p role="status" className="rounded-full bg-ok-tint px-5 py-3 text-sm font-bold text-ok-ink">
          {notice}
        </p>
      )}

      {approver && (
        <div role="group" aria-label="Vista" className="flex flex-wrap gap-2 px-1">
          {tabButton('all', 'Todas', rows.length)}
          {tabButton('pending', 'Por aprobar', pending.length)}
        </div>
      )}

      <section aria-label="Filtros" className={`${card} animate-rise flex flex-wrap items-center gap-3 !p-5`}>
        <select aria-label="Cliente" value={filters.client} onChange={(e) => update({ client: e.target.value })} className={pill}>
          <option value="">Todos los clientes</option>
          {lookups.clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {ctx.label('clientes', c.id)}
            </option>
          ))}
        </select>
        <select aria-label="Servicio" value={filters.service} onChange={(e) => update({ service: e.target.value })} className={pill}>
          <option value="">Todos los servicios</option>
          {(['transport', 'commercial'] as const).map((kind) => (
            <optgroup key={kind} label={kind === 'transport' ? 'Flete' : 'Servicios comerciales'}>
              {serviceOptions(kind, lookups, ctx).map((o) => (
                <option key={o.value} value={`${kind}:${o.value}`}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {tab === 'all' && (
          <select aria-label="Estatus" value={filters.status} onChange={(e) => update({ status: e.target.value })} className={pill}>
            <option value="">Todos los estatus</option>
            {Object.entries(APPROVAL_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
        <select aria-label="Moneda" value={filters.currency} onChange={(e) => update({ currency: e.target.value })} className={pill}>
          <option value="">Todas las monedas</option>
          {CURRENCIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={filters.current}
          onClick={() => update({ current: !filters.current })}
          className={`min-h-11 rounded-full px-5 font-bold transition hover:-translate-y-px ${
            filters.current ? 'bg-primary text-white' : 'bg-surface-2 text-muted hover:text-ink'
          }`}
        >
          Solo vigentes
        </button>
      </section>

      <section className="animate-rise overflow-hidden rounded-card bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left">
            <caption className="sr-only">Tarifas</caption>
            <thead className="bg-surface-2 text-sm text-muted">
              <tr>
                {['Cliente', 'Servicios', 'Contenedor', 'Precio de venta', 'Margen', 'Vigencia', 'Estatus'].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-extrabold">
                    {h}
                  </th>
                ))}
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-muted">
                    {rows.length === 0 ? 'Aún no hay tarifas.' : 'Ninguna tarifa coincide con los filtros.'}
                  </td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.id} className="border-t border-line transition hover:bg-surface-2">
                    <td className="max-w-56 truncate px-4 py-3 font-bold">{ctx.label('clientes', row.clientId)}</td>
                    <td className="max-w-80 truncate px-4 py-3" title={tariffServices(row, ctx)}>
                      {tariffServices(row, ctx)}
                    </td>
                    <td className="px-4 py-3">
                      {row.containerTypeId === null ? 'Cualquiera' : ctx.label('tipos-contenedor', row.containerTypeId)}
                    </td>
                    <td className="px-4 py-3 font-bold">{money(row.salePrice, row.currency)}</td>
                    <td className="px-4 py-3">{row.marginPercent.toFixed(2)} %</td>
                    <td className="px-4 py-3">
                      {formatDate(row.startDate)} – {row.endDate ? formatDate(row.endDate) : 'sin fin'}
                    </td>
                    <td className="px-4 py-3">
                      <TariffTag tariff={row} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Link
                        to={`/tarifas/${row.id}`}
                        aria-label={`Ver tarifa de ${ctx.label('clientes', row.clientId)}: ${tariffServices(row, ctx)}`}
                        title="Ver detalle"
                        className="inline-flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-blue"
                      >
                        <Icon name="eye" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-5 py-3 text-sm text-muted">
          {visible.length} de {rows.length} tarifas
        </p>
      </section>
    </div>
  )
}
