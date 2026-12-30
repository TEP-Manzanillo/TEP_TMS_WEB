import { containerStatus } from '../../services/containerGroups'
import type { ContainerForm } from '../../services/serviceLines'

/** Vista rápida del grupo: un mini contenedor por fila, coloreado según su estado. */
export default function ContainerStrip({ rows, weightKg }: { rows: ContainerForm[]; weightKg: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label="Vista rápida de contenedores" className="flex flex-wrap gap-1">
        {rows.map((row, i) => {
          const status = containerStatus(row)
          const color =
            status === 'invalid'
              ? 'bg-danger'
              : status === 'missing'
                ? 'border border-dashed border-muted bg-line'
                : row.weightKg !== weightKg
                  ? 'bg-accent'
                  : 'bg-primary'
          const label = row.isLooseCargo ? `Bulto ${i + 1}` : row.number || 'Sin número'
          return (
            <li
              key={row.key}
              title={label}
              className={`flex h-[18px] w-[30px] animate-pop items-center justify-evenly rounded-md px-0.5 ${color}`}
            >
              <span className="sr-only">{label}</span>
              {[0, 1, 2, 3].map((stripe) => (
                <span key={stripe} aria-hidden="true" className="h-3 w-px bg-white/45" />
              ))}
            </li>
          )
        })}
      </ul>
      <p className="text-sm font-bold text-muted">
        {rows.length} {rows.length === 1 ? 'contenedor' : 'contenedores'}
      </p>
    </div>
  )
}
