import { useState } from 'react'
import Icon from '../Icon'
import { btnGhost, btnPrimary } from '../ui'
import { MAX_CONTAINERS } from '../../services/containerGroups'
import { isValidContainerNumber, splitContainerNumbers } from '../../services/containerNumber'

/** Barra para pegar números de un correo o Excel, o agregar un contenedor sin número. */
export default function ContainerPasteBar({
  taken,
  total,
  onAdd,
}: {
  /** Números que ya están en la solicitud. */
  taken: Set<string>
  /** Contenedores que ya tiene la solicitud (máximo 200). */
  total: number
  onAdd: (numbers: string[]) => void
}) {
  const [text, setText] = useState('')
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)
  const room = MAX_CONTAINERS - total

  const add = () => {
    const found = splitContainerNumbers(text)
    if (found.length === 0) return
    const fresh = [...new Set(found)].filter((n) => !taken.has(n))
    const added = fresh.slice(0, room)
    const invalid = added.filter((n) => !isValidContainerNumber(n)).length
    const repeated = found.length - fresh.length
    const left = fresh.length - added.length

    onAdd(added)
    setText('')
    setMessage({
      ok: invalid === 0 && left === 0,
      text: [
        `${added.length} contenedor(es) agregados`,
        invalid && `${invalid} con número inválido`,
        repeated && `${repeated} repetido(s) omitido(s)`,
        left && `${left} sin agregar (máximo ${MAX_CONTAINERS})`,
      ]
        .filter(Boolean)
        .join(' · '),
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            add()
          }}
          // Un input quita los saltos de línea al pegar: se convierten en comas para no juntar números.
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text')
            if (!/[\r\n\t]/.test(pasted)) return
            e.preventDefault()
            setText((current) => [current.trim(), ...splitContainerNumbers(pasted)].filter(Boolean).join(', '))
          }}
          aria-label="Números de contenedor"
          placeholder="Pega los números del correo o Excel…"
          className="min-h-11 min-w-48 flex-1 rounded-full border-2 border-dashed border-line bg-surface px-4 outline-none focus:border-primary"
        />
        <button type="button" onClick={add} disabled={!text.trim() || room <= 0} className={btnPrimary}>
          Agregar
        </button>
        <button
          type="button"
          disabled={room <= 0}
          onClick={() => {
            onAdd([''])
            setMessage(null)
          }}
          className={btnGhost}
        >
          <Icon name="plus" />
          Sin número
        </button>
      </div>
      {message && (
        <p role="status" className={`text-sm font-bold ${message.ok ? 'text-ok-ink' : 'text-danger-ink'}`}>
          {message.text}
        </p>
      )}
    </div>
  )
}
