import { fieldBase, fieldLabel } from '../ui'
import type { LabelContext, Row } from '../../catalogs/types'
import type { ContainerForm } from '../../services/serviceLines'

const input = `${fieldBase} min-h-11 rounded-full`

/** Campos de un contenedor; en carga suelta se piden medidas en lugar de número y tipo. */
export default function ContainerFields({
  container,
  lookups,
  ctx,
  onChange,
}: {
  container: ContainerForm
  lookups: Record<string, Row[]>
  ctx: LabelContext
  onChange: (patch: Partial<ContainerForm>) => void
}) {
  const options = (catalog: string, current: string) =>
    lookups[catalog]
      .filter((o) => o.isActive !== false || String(o.id) === current)
      .map((o) => (
        <option key={o.id} value={o.id}>
          {catalog === 'tipos-carga' ? String(o.name) : ctx.label(catalog, o.id)}
        </option>
      ))

  const decimal = (label: string, key: 'weightKg' | 'lengthM' | 'widthM' | 'heightM') => (
    <label className="block">
      <span className={fieldLabel}>
        {label} <span className="text-danger">*</span>
      </span>
      <input
        type="number"
        min={0}
        step="0.01"
        value={container[key]}
        onChange={(e) => onChange({ [key]: e.target.value })}
        className={input}
      />
    </label>
  )

  return (
    <div className="grid gap-4 sm:grid-cols-4">
      <label className="flex min-h-11 items-center gap-2 font-bold sm:col-span-4">
        <input
          type="checkbox"
          checked={container.isLooseCargo}
          onChange={(e) => onChange({ isLooseCargo: e.target.checked })}
          className="size-4 accent-primary"
        />
        Carga suelta
      </label>
      {container.isLooseCargo ? (
        <>
          {decimal('Largo (m)', 'lengthM')}
          {decimal('Ancho (m)', 'widthM')}
          {decimal('Alto (m)', 'heightM')}
        </>
      ) : (
        <>
          <label className="block">
            <span className={fieldLabel}>
              Número <span className="text-danger">*</span>
            </span>
            <input
              type="text"
              maxLength={30}
              value={container.number}
              onChange={(e) => onChange({ number: e.target.value.toUpperCase() })}
              className={input}
            />
          </label>
          <label className="block">
            <span className={fieldLabel}>
              Tipo <span className="text-danger">*</span>
            </span>
            <select value={container.containerTypeId} onChange={(e) => onChange({ containerTypeId: e.target.value })} className={input}>
              <option value="">Selecciona…</option>
              {options('tipos-contenedor', container.containerTypeId)}
            </select>
          </label>
        </>
      )}
      {decimal('Peso (kg)', 'weightKg')}
      <label className="block">
        <span className={fieldLabel}>
          Tipo de carga {!container.isLooseCargo && <span className="text-danger">*</span>}
        </span>
        <select value={container.cargoTypeId} onChange={(e) => onChange({ cargoTypeId: e.target.value })} className={input}>
          <option value="">Selecciona…</option>
          {options('tipos-carga', container.cargoTypeId)}
        </select>
      </label>
    </div>
  )
}
