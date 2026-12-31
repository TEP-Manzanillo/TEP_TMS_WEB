import { fieldBase, fieldLabel } from '../ui'
import type { LabelContext, Row } from '../../catalogs/types'
import { serviceOptions } from '../../services/serviceLines'
import type { LineForm } from '../../services/serviceLines'

const input = `${fieldBase} min-h-11 rounded-full`

/** Campos de un servicio: flete y/o servicio comercial y los contenedores a los que aplica. */
export default function ServiceLineFields({
  line,
  containers,
  lookups,
  ctx,
  otherFreights = [],
  onChange,
}: {
  line: LineForm
  containers: { key: string; label: string }[]
  lookups: Record<string, Row[]>
  ctx: LabelContext
  /** Fletes de los demás servicios: solo se admite uno normal y uno de sobrepeso de la misma ruta. */
  otherFreights?: (string | number)[]
  onChange: (patch: Partial<LineForm>) => void
}) {
  const selected = line.containerKeys ?? containers.map((c) => c.key)
  const toggle = (key: string) => {
    const next = selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]
    onChange({ containerKeys: containers.every((c) => next.includes(c.key)) ? null : next })
  }

  const routes = lookups['servicios-transporte']
  const others = routes.filter((s) => otherFreights.map(Number).includes(Number(s.id)))
  const freights = serviceOptions('transport', lookups, ctx).filter((option) => {
    const route = routes.find((s) => String(s.id) === option.value)!
    return (
      option.value === line.transportationServiceId ||
      others.every(
        (o) => o.originId === route.originId && o.destinationId === route.destinationId && o.isOverweight !== route.isOverweight,
      )
    )
  })
  const kinds =
    others.length > 0 && freights.length === 0 ? (['commercial'] as const) : (['transport', 'commercial'] as const)

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {kinds.map((kind) => {
        const field = kind === 'transport' ? 'transportationServiceId' : 'commercialServiceId'
        return (
          <label key={kind} className="block">
            <span className={fieldLabel}>{kind === 'transport' ? 'Flete' : 'Servicio comercial'}</span>
            <select value={line[field]} onChange={(e) => onChange({ [field]: e.target.value })} className={input}>
              <option value="">{kind === 'transport' ? 'Sin flete' : 'Sin servicio comercial'}</option>
              {(kind === 'transport' ? freights : serviceOptions(kind, lookups, ctx)).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        )
      })}

      {containers.length > 0 && (
        <fieldset className="sm:col-span-2">
          <legend className={fieldLabel}>Aplica a ({selected.length})</legend>
          <div className="flex flex-wrap gap-2">
            {containers.map((c) => (
              <label
                key={c.key}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 font-bold transition ${
                  selected.includes(c.key) ? 'border-primary bg-tint-blue text-primary-dark' : 'border-line bg-surface'
                }`}
              >
                <input type="checkbox" checked={selected.includes(c.key)} onChange={() => toggle(c.key)} className="size-4 accent-primary" />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="block sm:col-span-2">
        <span className={fieldLabel}>Notas del servicio</span>
        <input type="text" maxLength={500} value={line.notes} onChange={(e) => onChange({ notes: e.target.value })} className={input} />
      </label>
    </div>
  )
}
