import { ListCard, Lists, LoadError, Stat, Stats } from './parts'
import { byAppointment } from '../../services/home'
import {
  STATUS,
  STATUS_LABEL,
  STATUS_TONE,
  folio,
  formatAppointment,
  useRequestList,
} from '../../services/requests'
import type { OpsRequest } from '../../services/requests'
import { addDays, todayIso } from '../../services/tariffs'

/** Una cita a dos días o menos (o ya pasada) sin proveedor es urgente. */
const URGENT_DAYS = 2

export default function OperationsHome() {
  const requests = useRequestList<OpsRequest>('/solicitudes/operaciones', 30_000)
  const rows = requests.rows
  const today = todayIso()

  const count = (...statuses: number[]) => rows?.filter((r) => statuses.includes(r.status)).length ?? '…'
  const item = (r: OpsRequest) => ({
    key: r.id,
    title: `${folio(r.id)} · ${r.clientName ?? '—'}`,
    detail: `Cita ${formatAppointment(r.appointmentDate)}`,
    to: `/operaciones/solicitudes/${r.id}`,
    tag: { text: STATUS_LABEL[r.status], tone: STATUS_TONE[r.status] },
  })
  const list = (statuses: number[], filter: (r: OpsRequest) => boolean = () => true) =>
    rows
      ?.filter((r) => statuses.includes(r.status) && filter(r))
      .sort(byAppointment)
      .map(item) ?? null

  const limit = `${addDays(today, URGENT_DAYS)}T23:59`
  const urgent = list(
    [STATUS.Sent, STATUS.Sourcing],
    (r) => r.appointmentDate !== null && r.appointmentDate <= limit,
  )

  return (
    <>
      <LoadError errors={[requests.error]} />
      <Stats>
        <Stat label="Nuevas por recibir" value={count(STATUS.Sent)} to="/operaciones/solicitudes" />
        <Stat label="Buscando proveedor" value={count(STATUS.Sourcing)} to="/operaciones/solicitudes" />
        <Stat label="En tránsito" value={count(STATUS.InTransit)} to="/operaciones/solicitudes" />
        <Stat label="Por finalizar" value={count(STATUS.Delivered)} to="/operaciones/solicitudes" />
      </Stats>
      <Lists>
        <ListCard title="Urgentes sin proveedor" items={urgent} empty="Nada urgente." />
        <ListCard title="Nuevas por recibir" items={list([STATUS.Sent])} empty="No hay solicitudes nuevas." />
        <ListCard title="En curso" items={list([STATUS.Assigned, STATUS.InTransit])} empty="No hay órdenes en curso." />
        <ListCard title="Por finalizar" items={list([STATUS.Delivered])} empty="No hay entregas por cerrar." />
      </Lists>
    </>
  )
}
