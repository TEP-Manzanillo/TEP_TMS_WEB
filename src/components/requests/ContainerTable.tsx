import { useState } from 'react'
import { containerStatus, formatWeight, totalWeight } from '../../services/containerGroups'
import type { ContainerForm } from '../../services/serviceLines'

const PAGE = 10

const DOT = { valid: 'bg-ok', invalid: 'bg-danger', missing: 'bg-line' }

/** Tabla compacta de los contenedores de un grupo; solo el peso se edita por fila. */
export default function ContainerTable({
  rows,
  weightKg,
  typeName,
  cargoName,
  readOnly,
  onWeight,
  onRemove,
}: {
  rows: ContainerForm[]
  /** Peso del grupo: las filas distintas se resaltan. */
  weightKg: string
  typeName: string
  cargoName: string
  readOnly: boolean
  onWeight: (key: string, weightKg: string) => void
  onRemove: (key: string) => void
}) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, PAGE)

  return (
    <div className="overflow-x-auto rounded-block border border-line">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="bg-surface-2 text-xs text-muted uppercase">
          <tr>
            {['#', 'Número', 'Tipo', 'Peso (kg)', 'Carga'].map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-extrabold">
                {h}
              </th>
            ))}
            <th scope="col" className="w-14">
              <span className="sr-only">Quitar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row, i) => {
            const status = containerStatus(row)
            const name = row.isLooseCargo ? `Bulto ${i + 1}` : row.number || 'Sin número'
            return (
              <tr key={row.key} className="h-[46px] border-t border-line transition hover:bg-surface-2">
                <td className="px-3 font-bold text-muted">{i + 1}</td>
                <td className="px-3 whitespace-nowrap">
                  <span aria-hidden="true" className={`mr-2 inline-block size-2 rounded-full ${DOT[status]}`} />
                  <span
                    className={`font-extrabold ${status === 'invalid' ? 'text-danger-ink' : status === 'missing' ? 'text-muted' : ''}`}
                  >
                    {name}
                  </span>
                  {status === 'invalid' && (
                    <span className="ml-2 rounded-full bg-danger-tint px-2 py-0.5 text-xs font-bold text-danger-ink">
                      Dígito inválido
                    </span>
                  )}
                </td>
                <td className="px-3 whitespace-nowrap">
                  <span className="rounded-full bg-tint-blue px-2 py-0.5 text-xs font-bold text-primary-dark">{typeName}</span>
                </td>
                <td className="px-3">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={readOnly}
                    value={row.weightKg}
                    onChange={(e) => onWeight(row.key, e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                    aria-label={`Peso de ${name} en kg`}
                    className={`h-9 w-28 rounded-full border px-3 font-bold outline-none focus:border-primary ${
                      row.weightKg !== weightKg ? 'border-accent bg-tint-orange' : 'border-line bg-surface'
                    }`}
                  />
                </td>
                <td className="px-3 text-muted">{cargoName}</td>
                <td className="px-1">
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => onRemove(row.key)}
                      aria-label={`Quitar ${name}`}
                      title="Quitar"
                      className="flex size-11 items-center justify-center rounded-full text-xl text-muted transition hover:bg-danger-tint hover:text-danger"
                    >
                      ×
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2 px-4 py-2 text-sm font-bold text-muted">
        <span>{rows.length} contenedor(es)</span>
        {rows.length > PAGE && (
          <button type="button" onClick={() => setAll(!all)} className="min-h-11 rounded-full px-4 text-primary hover:bg-tint-blue">
            {all ? 'Ver menos' : `Ver todos (${rows.length})`}
          </button>
        )}
        <span>{formatWeight(totalWeight(rows))}</span>
      </div>
    </div>
  )
}
