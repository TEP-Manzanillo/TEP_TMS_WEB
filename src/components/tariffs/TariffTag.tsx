import { APPROVAL, APPROVAL_LABEL, isUsable, validity } from '../../services/tariffs'
import type { Tariff } from '../../services/tariffs'

const TONE: Record<number, string> = {
  [APPROVAL.NotRequired]: 'bg-ok-tint text-ok-ink',
  [APPROVAL.Pending]: 'bg-warn-tint text-warn-ink',
  [APPROVAL.Approved]: 'bg-ok-tint text-ok-ink',
  [APPROVAL.Rejected]: 'bg-danger-tint text-danger-ink',
}

const chip = 'inline-flex whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold'

/** Estatus de aprobación y, si no está vigente hoy, la vigencia. */
export default function TariffTag({ tariff }: { tariff: Tariff }) {
  const when = validity(tariff)

  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`${chip} ${TONE[tariff.approvalStatus]}`}>{APPROVAL_LABEL[tariff.approvalStatus]}</span>
      {isUsable(tariff) && when !== 'current' && (
        <span className={`${chip} bg-surface-2 text-muted`}>{when === 'expired' ? 'Vencida' : 'Programada'}</span>
      )}
    </span>
  )
}
