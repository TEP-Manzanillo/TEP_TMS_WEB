import { useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import Icon from '../Icon'
import { btnAccent, btnGhost, fieldBase, fieldLabel } from '../ui'
import { toForm, toPayload, validateForm } from '../../catalogs/logic'
import type { CatalogDef, NestedDraft, Row } from '../../catalogs/types'
import { ApiError, errorMessage, useApi } from '../../services/api'

/**
 * Registros de un catálogo anidado dentro del modal del padre (domicilios del cliente).
 * Va dentro del formulario del padre, así que no usa <form> y guarda por su cuenta. Solo campos de texto.
 */
export default function NestedSection({
  def,
  parentId,
  readOnly,
  draft: editing,
  onDraft: setEditing,
}: {
  def: CatalogDef
  /** null = el padre aún no existe. */
  parentId: number | null
  readOnly: boolean
  /** Lo que se está capturando; lo guarda el formulario padre para incluirlo al guardar. */
  draft: NestedDraft | null
  onDraft: (draft: NestedDraft | null) => void
}) {
  const api = useApi()
  const field = def.nested!.field
  const [rows, setRows] = useState<Row[] | null>(null)
  const [version, setVersion] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (parentId === null) return
    let cancelled = false
    api<Row[]>(`/${def.key}`)
      .then((all) => {
        if (!cancelled) setRows(all.filter((r) => r[field] === parentId && r.isActive !== false))
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [api, def.key, field, parentId, version])

  const inputs = def.fields.filter((f) => f.key !== field && !f.readOnly)

  const open = (row: Row | null) => {
    setEditing({ row, form: { ...toForm(def, row), [field]: String(parentId ?? '') } })
    setErrors({})
    setError(null)
  }

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      setEditing(null)
      setVersion((v) => v + 1)
    } catch (e) {
      setError(e instanceof ApiError && e.details.length ? e.details.join(' ') : errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    // Sin padre todavía, se guarda junto con él.
    if (!editing || parentId === null) return
    const found = validateForm(def, editing.form)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const { row, form } = editing
    void run(() =>
      api(row ? `/${def.key}/${row.id}` : `/${def.key}`, { method: row ? 'PUT' : 'POST', body: toPayload(def, form) }),
    )
  }

  // Enter guarda este registro, no el formulario del padre.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    save()
  }

  return (
    <section className="border-t border-line pt-5 sm:col-span-2" aria-label={def.title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-heading text-lg font-extrabold">{def.title}</h3>
        {!readOnly && !editing && (
          <button type="button" onClick={() => open(null)} className={btnGhost}>
            <Icon name="plus" />
            Agregar {def.singular}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-bold text-danger-ink">
          {error}
        </p>
      )}

      {parentId === null ? (
        !editing && <p className="mt-2 text-muted">Opcional: se guarda junto con el registro.</p>
      ) : rows === null ? (
        !error && <p className="mt-2 text-muted">Cargando…</p>
      ) : rows.length === 0 && !editing ? (
        <p className="mt-2 text-muted">Sin {def.title.toLowerCase()} registrados.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-3 rounded-block bg-surface-2 p-4">
              <div className="min-w-0 break-words">
                {inputs.map((f, i) => (
                  <p key={f.key} className={i === 0 ? 'font-bold' : 'whitespace-pre-line text-muted'}>
                    {String(row[f.key] ?? '')}
                  </p>
                ))}
              </div>
              {!readOnly && (
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => open(row)}
                    aria-label={`Editar ${String(row.name)}`}
                    className="flex size-11 items-center justify-center rounded-full text-primary transition hover:bg-tint-blue"
                  >
                    <Icon name="edit" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => api(`/${def.key}/${row.id}`, { method: 'DELETE' }))}
                    aria-label={`Desactivar ${String(row.name)}`}
                    className="flex size-11 items-center justify-center rounded-full text-danger transition hover:bg-danger-tint"
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <div className="mt-3 grid gap-4 rounded-block border border-line p-4">
          {inputs.map((f) => {
            const props = {
              value: String(editing.form[f.key] ?? ''),
              maxLength: f.maxLength,
              onChange: (e: { target: { value: string } }) =>
                setEditing({ ...editing, form: { ...editing.form, [f.key]: e.target.value } }),
            }
            return (
              <label key={f.key} className="block">
                <span className={fieldLabel}>{f.label}</span>
                {f.type === 'textarea' ? (
                  <textarea {...props} rows={3} className={`${fieldBase} resize-y rounded-block py-3`} />
                ) : (
                  <input {...props} type="text" onKeyDown={onKeyDown} className={`${fieldBase} min-h-11 rounded-full`} />
                )}
                {errors[f.key] && <span className="mt-1 block text-sm font-bold text-danger-ink">{errors[f.key]}</span>}
              </label>
            )
          })}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setEditing(null)} className={btnGhost}>
              Cancelar
            </button>
            {parentId !== null && (
              <button type="button" disabled={busy} onClick={save} className={btnAccent}>
                {busy ? 'Guardando…' : `Guardar ${def.singular}`}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
