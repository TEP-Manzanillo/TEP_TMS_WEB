import { Link } from 'react-router-dom'
import Icon from '../Icon'
import { btnAccent } from '../ui'
import { ListCard, Lists, LoadError, Stat, Stats } from './parts'
import { ALERT_DAYS, byAppointment, expiringTariffs } from '../../services/home'
import {
  STATUS,
  STATUS_LABEL,
  STATUS_TONE,
  folio,
  formatAppointment,
  formatDate,
  useLookups,
  useRequestList,
} from '../../services/requests'
import type { CommercialRequest } from '../../services/requests'
import { APPROVAL, tariffServices, todayIso } from '../../services/tariffs'
import type { Tariff } from '../../services/tariffs'

export default function CommercialHome() {
  const requests = useRequestList<CommercialRequest>('/solicitudes', 30_000)
  const tariffs = useRequestList<Tariff>('/tarifas')
  const { ctx, lookupError } = useLookups()
  const rows = requests.rows
  const today = todayIso()

  const count = (...statuses: number[]) => rows?.filter((r) => statuses.includes(r.status)).length ?? '…'
  const client = (id: number) => ctx?.label('clientes', id) ?? '…'
  const item = (r: CommercialRequest, detail: string) => ({
    key: r.id,
    title: `${folio(r.id)} · ${client(r.clientId)}`,
    detail,
    to: `/comercial/solicitudes/${r.id}`,
    tag: { text: STATUS_LABEL[r.status], tone: STATUS_TONE[r.status] },
  })

  const pending =
    rows
      ?.filter((r) => r.status === STATUS.Draft || r.status === STATUS.Rejected)
      .map((r) => item(r, r.status === STATUS.Rejected ? (r.operationsNotes ?? 'Sin motivo') : 'Sin enviar')) ?? null

  const upcoming =
    rows
      ?.filter((r) => r.status !== STATUS.Cancelled && r.status !== STATUS.Rejected && (r.appointmentDate ?? '') >= today)
      .sort(byAppointment)
      .map((r) => item(r, `Cita ${formatAppointment(r.appointmentDate)}`)) ?? null

  const tariffItem = (t: Tariff, detail: string) => ({
    key: t.id,
    title: client(t.clientId),
    detail: `${ctx ? tariffServices(t, ctx) : '…'} · ${detail}`,
    to: `/tarifas/${t.id}`,
  })
  const toApprove =
    tariffs.rows?.filter((t) => t.approvalStatus === APPROVAL.Pending).map((t) => tariffItem(t, `margen ${t.marginPercent} %`)) ??
    null
  const expiring = tariffs.rows
    ? expiringTariffs(tariffs.rows, today).map((t) => tariffItem(t, `vence el ${formatDate(t.endDate)}`))
    : null

  return (
    <>
      <LoadError errors={[requests.error, tariffs.error, lookupError]} />
      <Link to="/comercial/solicitudes/nueva" className={`${btnAccent} self-start`}>
        <Icon name="plus" />
        Nueva solicitud
      </Link>
      <Stats>
        <Stat label="Borradores" value={count(STATUS.Draft)} to="/comercial/solicitudes" />
        <Stat
          label="Rechazadas"
          value={count(STATUS.Rejected)}
          to="/comercial/solicitudes"
          alert={Number(count(STATUS.Rejected)) > 0}
        />
        <Stat label="En Operaciones" value={count(STATUS.Sent, STATUS.Sourcing, STATUS.Assigned)} />
        <Stat label="En tránsito" value={count(STATUS.InTransit)} />
      </Stats>
      <Lists>
        <ListCard title="Mis pendientes" items={pending} empty="No hay borradores ni rechazadas." />
        <ListCard title="Próximas citas" items={upcoming} empty="No hay citas próximas." />
        <ListCard title="Tarifas por aprobar" items={toApprove} empty="No hay tarifas pendientes." />
        <ListCard title={`Tarifas que vencen en ${ALERT_DAYS} días`} items={expiring} empty="Ninguna está por vencer." />
      </Lists>
    </>
  )
}
