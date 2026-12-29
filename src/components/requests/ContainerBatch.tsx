import { useState } from 'react'
import { btnGhost, fieldBase, fieldLabel } from '../ui'
import { newContainer } from '../../services/serviceLines'
import type { ContainerForm } from '../../services/serviceLines'

const MAX = 200

const isEmpty = (c: ContainerForm) => !c.number.trim() && !c.weightKg && !c.isLooseCargo

/** Captura rápida de varios contenedores: cuántos son, pegar sus códigos y repetir los datos comunes. */
export default function ContainerBatch({
  containers,
  defaultTypeId,
  onChange,
}: {
  containers: ContainerForm[]
  /** Tipo que pide el flete elegido. */
  defaultTypeId: string
  onChange: (containers: ContainerForm[]) => void
}) {
  const [count, setCount] = useState<string | null>(null)
  const [codes, setCodes] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const blank = () => ({
    ...newContainer(),
    containerTypeId: defaultTypeId || (containers[0]?.containerTypeId ?? ''),
    cargoTypeId: containers[0]?.cargoTypeId ?? '',
  })

  const resize = () => {
    const wanted = Math.min(MAX, Math.floor(Number(count)))
    setCount(null)
    if (!(wanted >= 1)) return
    if (wanted >= containers.length) {
      setMessage(null)
      return onChange([...containers, ...Array.from({ length: wanted - containers.length }, blank)])
    }
    // Al reducir solo se quitan filas vacías: lo capturado se borra a mano.
    const next = [...containers]
    for (let i = next.length - 1; i >= 0 && next.length > wanted; i--) if (isEmpty(next[i])) next.splice(i, 1)
    setMessage(next.length > wanted ? 'Quita a mano los contenedores que ya tienen datos.' : null)
    onChange(next)
  }

  const paste = () => {
    const found = [...new Set(codes.toUpperCase().split(/[\s,;]+/).filter(Boolean))]
    const taken = new Set(containers.map((c) => c.number.trim().toUpperCase()))
    const pending = found.filter((code) => !taken.has(code))
    if (pending.length === 0) return setMessage('No hay códigos nuevos que agregar.')

    const next = containers.map((c) => (!c.isLooseCargo && !c.number.trim() ? { ...c, number: pending.shift() ?? '' } : c))
    next.push(...pending.map((number) => ({ ...blank(), number })))
    onChange(next.slice(0, MAX))
    setCodes('')
    setMessage(null)
  }

  const repeat = () => {
    const [first] = containers
    onChange(
      containers.map((c) =>
        c.isLooseCargo
          ? c
          : { ...c, containerTypeId: first.containerTypeId, weightKg: first.weightKg, cargoTypeId: first.cargoTypeId },
      ),
    )
  }

  return (
    <div className="mb-4 grid gap-4 rounded-block bg-surface-2 p-4 sm:grid-cols-[12rem_1fr]">
      <label className="block">
        <span className={fieldLabel}>Número de contenedores</span>
        <input
          type="number"
          min={1}
          max={MAX}
          value={count ?? containers.length}
          onChange={(e) => setCount(e.target.value)}
          onBlur={() => count !== null && resize()}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            resize()
          }}
          className={`${fieldBase} min-h-11 rounded-full`}
        />
      </label>
      <label className="block">
        <span className={fieldLabel}>Pegar códigos (uno por línea o separados por coma)</span>
        <textarea rows={2} value={codes} onChange={(e) => setCodes(e.target.value)} className={`${fieldBase} resize-y rounded-block py-3`} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="button" disabled={!codes.trim()} onClick={paste} className={btnGhost}>
          Agregar códigos
        </button>
        {containers.length > 1 && (
          <button type="button" onClick={repeat} className={btnGhost}>
            Copiar tipo, peso y carga del primero a todos
          </button>
        )}
        {message && (
          <p role="status" className="text-sm font-semibold text-warn-ink">
            {message}
          </p>
        )}
      </div>
    </div>
  )
}
