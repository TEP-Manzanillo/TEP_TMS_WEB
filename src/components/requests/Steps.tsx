const STEPS = ['Datos generales', 'Documentos', 'Enviar']

/** Pasos de un borrador. Solo se puede saltar entre ellos cuando se pasa onSelect (ya no hay captura sin guardar). */
export default function Steps({ current, onSelect }: { current: number; onSelect?: (step: number) => void }) {
  return (
    <ol className="flex flex-wrap gap-2 px-2">
      {STEPS.map((label, i) => {
        const step = i + 1
        return (
          <li key={label}>
            <button
              type="button"
              disabled={!onSelect}
              aria-current={step === current ? 'step' : undefined}
              onClick={() => onSelect?.(step)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-bold transition ${
                step === current ? 'bg-primary text-white' : 'bg-surface-2 text-muted enabled:hover:-translate-y-px'
              }`}
            >
              <span aria-hidden="true">{step}.</span>
              {label}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
