import { containerStatus, formatWeight, totalWeight, typeLabel } from '../../services/containerGroups'
import type { Row } from '../../catalogs/types'
import type { ContainerForm } from '../../services/serviceLines'

/** Resumen lateral de los contenedores capturados; el botón solo se bloquea por números inválidos. */
export default function ContainerSummary({
  rows,
  containerTypes,
  readOnly,
  onContinue,
}: {
  rows: ContainerForm[]
  containerTypes: Row[]
  readOnly: boolean
  onContinue: () => void
}) {
  const byType = Map.groupBy(rows, (r) => {
    if (r.isLooseCargo) return 'Carga suelta'
    const type = containerTypes.find((t) => String(t.id) === r.containerTypeId)
    return type ? typeLabel(String(type.code)) : 'Sin tipo'
  })
  const missing = rows.filter((r) => containerStatus(r) === 'missing').length
  const invalid = rows.filter((r) => containerStatus(r) === 'invalid').length

  return (
    <aside aria-label="Resumen de contenedores" className="flex flex-col gap-3 rounded-card bg-ink p-6 text-white lg:sticky lg:top-4">
      <h2 className="font-heading text-xl font-extrabold">Resumen</h2>
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-block bg-white/10 p-3">
          <dt className="text-xs font-bold">Contenedores</dt>
          <dd className="font-heading text-3xl font-extrabold">{rows.length}</dd>
        </div>
        <div className="rounded-block bg-white/10 p-3">
          <dt className="text-xs font-bold">Peso total</dt>
          <dd className="font-heading text-xl font-extrabold">{formatWeight(totalWeight(rows))}</dd>
        </div>
      </dl>
      <ul className="flex flex-wrap gap-2">
        {[...byType].map(([label, list]) => (
          <li key={label} className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold">
            {list.length} × {label}
          </li>
        ))}
      </ul>
      {missing > 0 && (
        <p className="rounded-block bg-accent/20 p-3 text-sm">
          <span className="block font-extrabold">{missing} contenedor(es) sin número</span>
          Se pueden completar después
        </p>
      )}
      {invalid > 0 && (
        <p role="alert" className="rounded-block bg-danger/25 p-3 text-sm font-extrabold">
          {invalid} número(s) con dígito verificador inválido
        </p>
      )}
      {!readOnly && (
        <button
          type="button"
          disabled={invalid > 0}
          onClick={onContinue}
          className="min-h-12 rounded-full bg-accent px-5 font-extrabold text-ink transition hover:-translate-y-px disabled:opacity-50"
        >
          Continuar a servicios →
        </button>
      )}
    </aside>
  )
}
