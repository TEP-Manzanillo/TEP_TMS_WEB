// Cálculos de las pantallas de inicio.
import type { Row } from '../catalogs/types'
import { STATUS } from './requests'
import { addDays, isUsable, todayIso } from './tariffs'
import type { Tariff } from './tariffs'

/** Días de anticipación para avisar de vencimientos (igual que la configuración inicial de la API). */
export const ALERT_DAYS = 30

/** Ya salieron de Comercial y siguen su curso o terminaron. */
export const COMMITTED: number[] = [
  STATUS.Sent,
  STATUS.Sourcing,
  STATUS.Assigned,
  STATUS.InTransit,
  STATUS.Delivered,
  STATUS.Closed,
  STATUS.Completed,
]

export const byAppointment = <T extends { appointmentDate: string | null }>(a: T, b: T) =>
  (a.appointmentDate ?? '9999').localeCompare(b.appointmentDate ?? '9999')

/** Tarifas utilizables que terminan pronto y aún no tienen una versión que las sustituya. */
export function expiringTariffs(tariffs: Tariff[], today = todayIso()): Tariff[] {
  const replaced = new Set(tariffs.filter(isUsable).map((t) => t.previousFeeId))
  const limit = addDays(today, ALERT_DAYS)
  return tariffs
    .filter((t) => isUsable(t) && t.endDate !== null && t.endDate >= today && t.endDate <= limit && !replaced.has(t.id))
    .sort((a, b) => a.endDate!.localeCompare(b.endDate!))
}

/** El tipo de cambio más reciente que no sea de una fecha futura. */
export function latestRate(rates: Row[], today = todayIso()): Row | null {
  return (
    rates
      .filter((r) => r.isActive !== false && String(r.date) <= today)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] ?? null
  )
}
