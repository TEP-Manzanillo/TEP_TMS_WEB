import { card } from '../ui'

const STEPS = ['Datos generales', 'Contenedores', 'Servicios', 'Documentos', 'Enviar']

/**
 * Asistente de un borrador: círculos numerados unidos por una línea que se llena al avanzar.
 * Solo se salta a los pasos hasta `max`, para no perder captura sin guardar.
 */
export default function Steps({
  current,
  max,
  onSelect,
}: {
  current: number
  max: number
  onSelect: (step: number) => void
}) {
  return (
    <nav aria-label="Pasos de la solicitud" className={`${card} animate-rise`}>
      <ol className="flex">
        {STEPS.map((label, i) => {
          const step = i + 1
          const done = step < current
          const active = step === current
          return (
            <li key={label} className="relative flex-1">
              {/* Tramo que llega a este paso desde el anterior. */}
              {i > 0 && (
                <span aria-hidden="true" className="absolute top-5 right-[calc(50%+1.75rem)] left-[calc(-50%+1.75rem)] h-1 rounded-full bg-line">
                  <span
                    className={`block h-full rounded-full bg-primary transition-[width] duration-500 ${step <= current ? 'w-full' : 'w-0'}`}
                  />
                </span>
              )}
              <button
                type="button"
                disabled={step > max}
                aria-current={active ? 'step' : undefined}
                onClick={() => onSelect(step)}
                className="group flex w-full flex-col items-center gap-2 text-center"
              >
                <span
                  aria-hidden="true"
                  className={`flex size-11 items-center justify-center rounded-full border-2 font-heading font-extrabold transition group-enabled:group-hover:-translate-y-px ${
                    active
                      ? 'border-primary bg-primary text-white ring-4 ring-tint-blue'
                      : done
                        ? 'border-primary bg-tint-blue text-primary-dark'
                        : 'border-line bg-surface text-muted'
                  }`}
                >
                  {done ? '✓' : step}
                </span>
                <span className={`text-sm font-extrabold max-sm:sr-only ${active ? 'text-ink' : 'text-muted'}`}>{label}</span>
                {done && <span className="sr-only">(completado)</span>}
              </button>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-center text-sm font-bold text-muted sm:sr-only">
        Paso {current} de {STEPS.length} · {STEPS[current - 1]}
      </p>
    </nav>
  )
}
