import ContainerPasteBar from './ContainerPasteBar'
import ContainerStrip from './ContainerStrip'
import ContainerTable from './ContainerTable'
import Icon from '../Icon'
import { card, cardTitle, fieldBase } from '../ui'
import type { Row } from '../../catalogs/types'
import { MAX_CONTAINERS, groupRow, typeLabel } from '../../services/containerGroups'
import type { GroupForm } from '../../services/containerGroups'
import type { ContainerForm } from '../../services/serviceLines'

const pill = 'flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4'
const pillInput = 'w-24 bg-transparent text-right font-extrabold outline-none'

/** Tarjeta de un grupo: datos que se aplican a todos sus contenedores, vista rápida y tabla. */
export default function ContainerGroup({
  index,
  group,
  rows,
  containerTypes,
  cargoTypes,
  taken,
  total,
  readOnly,
  onGroup,
  onAdd,
  onWeight,
  onRemove,
  onRemoveGroup,
}: {
  index: number
  group: GroupForm
  rows: ContainerForm[]
  containerTypes: Row[]
  cargoTypes: Row[]
  taken: Set<string>
  total: number
  readOnly: boolean
  onGroup: (patch: Partial<GroupForm>) => void
  onAdd: (rows: ContainerForm[]) => void
  onWeight: (key: string, weightKg: string) => void
  onRemove: (keys: string[]) => void
  /** Sin esta función el grupo no se puede quitar (es el único). */
  onRemoveGroup?: () => void
}) {
  const active = (list: Row[], current: string) => list.filter((o) => o.isActive !== false || String(o.id) === current)
  const type = containerTypes.find((t) => String(t.id) === group.containerTypeId)
  const typeName = group.isLooseCargo ? 'Carga suelta' : type ? typeLabel(String(type.code)) : 'Sin tipo'
  const cargo = cargoTypes.find((c) => String(c.id) === group.cargoTypeId)
  const cargoName = cargo ? String(cargo.name) : '—'
  const title = `Grupo ${index + 1}`

  const resize = (value: string) => {
    const wanted = Math.min(MAX_CONTAINERS - total + rows.length, Math.max(0, Math.floor(Number(value)) || 0))
    if (wanted > rows.length) onAdd(Array.from({ length: wanted - rows.length }, () => groupRow(group)))
    else if (wanted < rows.length) onRemove(rows.slice(wanted).map((r) => r.key))
  }

  const number = (label: string, key: 'weightKg' | 'lengthM' | 'widthM' | 'heightM', unit: string) => (
    <label className={pill}>
      <span className="text-sm font-bold text-muted">{label}</span>
      <input
        type="number"
        min={0}
        step="0.01"
        value={group[key]}
        onChange={(e) => onGroup({ [key]: e.target.value })}
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        className={pillInput}
      />
      <span className="text-sm text-muted">{unit}</span>
    </label>
  )

  return (
    <section aria-label={title} className={`${card} flex animate-rise flex-col gap-4`}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={cardTitle}>
          {title}
          <span className="ml-3 text-sm font-semibold text-muted">
            {typeName}
            {cargo && ` · ${cargoName}`}
          </span>
        </h2>
        <div className="flex items-center gap-2">
          <div role="group" aria-label={`Modo del ${title}`} className="flex rounded-full bg-surface-2 p-1">
            {[false, true].map((loose) => (
              <button
                key={String(loose)}
                type="button"
                disabled={readOnly}
                aria-pressed={group.isLooseCargo === loose}
                onClick={() => onGroup({ isLooseCargo: loose })}
                className={`min-h-11 rounded-full px-4 text-sm font-extrabold transition ${
                  group.isLooseCargo === loose ? 'bg-surface text-ink' : 'text-muted'
                }`}
              >
                {loose ? 'Carga suelta' : 'Contenedor'}
              </button>
            ))}
          </div>
          {!readOnly && onRemoveGroup && (
            <button
              type="button"
              onClick={onRemoveGroup}
              aria-label={`Quitar ${title}`}
              title="Quitar grupo"
              className="flex size-11 items-center justify-center rounded-full text-danger transition hover:bg-danger-tint"
            >
              <Icon name="trash" />
            </button>
          )}
        </div>
      </header>

      {!readOnly && (
        <div className="flex flex-col gap-3 rounded-block bg-surface-2 p-4">
          <p className="text-xs font-extrabold text-muted uppercase">Se aplica a todo el grupo</p>
          <div className="flex flex-wrap items-center gap-2">
            {!group.isLooseCargo && (
              <div role="group" aria-label="Tipo de contenedor" className="flex flex-wrap gap-2">
                {active(containerTypes, group.containerTypeId).map((t) => {
                  const selected = String(t.id) === group.containerTypeId
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onGroup({ containerTypeId: String(t.id) })}
                      className={`min-h-11 rounded-full border px-4 text-sm font-extrabold transition hover:-translate-y-px ${
                        selected ? 'border-primary bg-primary text-white' : 'border-line bg-surface'
                      }`}
                    >
                      {typeLabel(String(t.code))}
                    </button>
                  )
                })}
              </div>
            )}
            {group.isLooseCargo && (
              <label className={pill}>
                <span className="text-sm font-bold text-muted">Bultos</span>
                <input
                  type="number"
                  min={0}
                  max={MAX_CONTAINERS}
                  value={rows.length || ''}
                  onChange={(e) => resize(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  className={pillInput}
                />
              </label>
            )}
            {group.isLooseCargo && (
              <>
                {number('Largo', 'lengthM', 'm')}
                {number('Ancho', 'widthM', 'm')}
                {number('Alto', 'heightM', 'm')}
              </>
            )}
            {number('Peso c/u', 'weightKg', 'kg')}
            <label className="flex items-center gap-2">
              <span className="text-sm font-bold text-muted">Carga</span>
              <select
                value={group.cargoTypeId}
                onChange={(e) => onGroup({ cargoTypeId: e.target.value })}
                className={`${fieldBase} min-h-11 !w-auto rounded-full`}
              >
                <option value="">Selecciona…</option>
                {active(cargoTypes, group.cargoTypeId).map((c) => (
                  <option key={c.id} value={c.id}>
                    {String(c.name)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!group.isLooseCargo && (
            <ContainerPasteBar
              taken={taken}
              total={total}
              onAdd={(numbers) => onAdd(numbers.map((n) => groupRow(group, n)))}
            />
          )}
        </div>
      )}

      {rows.length > 0 && (
        <>
          <ContainerStrip rows={rows} weightKg={group.weightKg} />
          <ContainerTable
            rows={rows}
            weightKg={group.weightKg}
            typeName={typeName}
            cargoName={cargoName}
            readOnly={readOnly}
            onWeight={onWeight}
            onRemove={(key) => onRemove([key])}
          />
        </>
      )}
    </section>
  )
}
