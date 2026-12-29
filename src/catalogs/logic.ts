import { getCatalog } from './definitions'
import type { CatalogDef, Field, FormValues, LabelContext, Option, Row } from './types'

const CURRENCY_LABEL: Record<number, string> = { 1: 'MXN', 2: 'USD' }

export const PAGE_SIZE = 15

/** Catálogos que hay que cargar además del propio (para mostrar etiquetas de referencias). */
export function neededCatalogKeys(def: CatalogDef): string[] {
  const seen = new Set<string>()
  const visit = (d: CatalogDef) => {
    for (const f of d.fields) {
      if (f.type !== 'ref' || !f.ref || seen.has(f.ref)) continue
      seen.add(f.ref)
      const next = getCatalog(f.ref)
      if (next) visit(next)
    }
  }
  visit(def)
  seen.delete(def.key)
  return [...seen]
}

export function makeLabelContext(data: Record<string, Row[]>): LabelContext {
  const index = new Map<string, Map<number, Row>>()
  const ctx: LabelContext = {
    label(key, id) {
      if (id === null || id === undefined || id === '') return '—'
      let rows = index.get(key)
      if (!rows) {
        rows = new Map((data[key] ?? []).map((r) => [r.id, r]))
        index.set(key, rows)
      }
      const row = rows.get(Number(id))
      const def = getCatalog(key)
      return row && def ? def.display(row, ctx) : `#${id}`
    },
  }
  return ctx
}

export function formatCell(f: Field, row: Row, ctx: LabelContext): string {
  const v = row[f.key]
  if (v === null || v === undefined || v === '') return '—'

  switch (f.type) {
    case 'boolean':
      return v ? 'Sí' : 'No'
    case 'enum':
      return f.options?.find((o) => o.value === v)?.label ?? String(v)
    case 'ref':
      return ctx.label(f.ref ?? '', v)
    case 'date': {
      const s = String(v)
      if (s.length > 10)
        return new Date(s).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
      const [y, m, d] = s.split('-')
      return `${d}/${m}/${y}`
    }
    case 'number': {
      const n = Number(v)
      const text = f.plain
        ? n.toFixed(f.decimals ?? 0)
        : n.toLocaleString('es-MX', {
            minimumFractionDigits: f.decimals ?? 0,
            maximumFractionDigits: f.decimals ?? 2,
          })
      const currency = f.currencyKey ? CURRENCY_LABEL[Number(row[f.currencyKey])] : undefined
      return currency ? `${text} ${currency}` : text
    }
    default:
      return String(v)
  }
}

// ---------- Formulario ----------

/** `includeReadOnly`: vista de detalles, donde también se muestran los campos calculados. */
export function toForm(def: CatalogDef, row: Row | null, includeReadOnly = false): FormValues {
  const form: FormValues = {}
  for (const f of def.fields) {
    if (f.readOnly && !includeReadOnly) continue
    const v = row?.[f.key]
    if (f.type === 'date' && typeof v === 'string') {
      form[f.key] = v.slice(0, 10)
      continue
    }
    if (f.type === 'boolean') form[f.key] = row ? v === true : f.defaultValue === true
    else if (v === null || v === undefined) form[f.key] = row ? '' : String(f.defaultValue ?? '')
    else form[f.key] = String(v)
  }
  if (def.hasActive !== false) form.isActive = row ? row.isActive !== false : true
  return form
}

export function toPayload(def: CatalogDef, form: FormValues): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of def.fields) {
    if (f.readOnly) continue
    const raw = form[f.key]
    switch (f.type) {
      case 'boolean':
        out[f.key] = raw === true
        break
      case 'number':
        out[f.key] = raw === '' ? 0 : Number(raw)
        break
      case 'date':
        out[f.key] = raw === '' ? null : raw
        break
      case 'enum':
      case 'ref':
        out[f.key] = raw === '' ? null : Number(raw)
        break
      default: {
        const s = String(raw).trim()
        out[f.key] = s === '' ? null : f.uppercase ? s.toUpperCase() : s
      }
    }
  }
  if (def.hasActive !== false) out.isActive = form.isActive === true
  return out
}

export function validateForm(def: CatalogDef, form: FormValues): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const f of def.fields) {
    if (f.readOnly || f.type === 'boolean') continue
    const raw = String(form[f.key] ?? '')
    const value = f.type === 'text' || f.type === 'textarea' ? raw.trim() : raw

    if (value === '') {
      if (f.required) errors[f.key] = `${f.label} es obligatorio.`
      continue
    }
    if (f.maxLength && value.length > f.maxLength) {
      errors[f.key] = `Máximo ${f.maxLength} caracteres.`
    } else if (f.pattern && !f.pattern.test(f.uppercase ? value.toUpperCase() : value)) {
      errors[f.key] = f.patternMessage ?? 'Formato inválido.'
    } else if (f.type === 'number') {
      const n = Number(value)
      if (Number.isNaN(n)) errors[f.key] = 'Ingresa un número válido.'
      else if (f.min !== undefined && n < f.min) errors[f.key] = `Debe ser mayor o igual a ${f.min}.`
      else if (f.max !== undefined && n > f.max) errors[f.key] = `Debe ser menor o igual a ${f.max}.`
    }
  }

  const cross = def.validate?.(form) ?? {}
  for (const [key, message] of Object.entries(cross)) if (message) errors[key] ??= message
  return errors
}

type SelectOption = { value: string; label: string }

export function enumOptions(options: Option[] = []): SelectOption[] {
  return options.map((o) => ({ value: String(o.value), label: o.label }))
}

/** Opciones de una referencia: solo registros activos (más el valor actual, aunque esté inactivo). */
export function refOptions(
  f: Field,
  data: Record<string, Row[]>,
  ctx: LabelContext,
  current?: string,
): SelectOption[] {
  return (data[f.ref ?? ''] ?? [])
    .filter((r) => r.isActive !== false || String(r.id) === current)
    .map((r) => ({ value: String(r.id), label: ctx.label(f.ref ?? '', r.id) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'))
}

// ---------- Consulta: búsqueda, filtros, orden ----------

export interface ViewState {
  search: string
  status: 'all' | 'active' | 'inactive'
  selects: Record<string, string>
  ranges: Record<string, { from: string; to: string }>
}

export const EMPTY_VIEW: ViewState = { search: '', status: 'all', selects: {}, ranges: {} }

const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function filterOptions(
  def: CatalogDef,
  key: string,
  rows: Row[],
  data: Record<string, Row[]>,
  ctx: LabelContext,
): SelectOption[] {
  const f = def.fields.find((x) => x.key === key)
  if (!f) return []
  if (f.type === 'boolean')
    return [
      { value: 'true', label: 'Sí' },
      { value: 'false', label: 'No' },
    ]
  if (f.type === 'enum') return enumOptions(f.options)
  if (f.type === 'ref') {
    const used = new Set(rows.map((r) => r[key]).filter((v) => v !== null && v !== undefined))
    return refOptions(f, data, ctx).filter((o) => used.has(Number(o.value)))
  }
  const values = new Set(
    rows.map((r) => r[key]).filter((v) => v !== null && v !== undefined && v !== ''),
  )
  return [...values]
    .map(String)
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
    .map((v) => ({ value: v, label: v }))
}

export function applyView(
  def: CatalogDef,
  rows: Row[],
  view: ViewState,
  ctx: LabelContext,
  sort: { key: string; dir: 'asc' | 'desc' },
): Row[] {
  const columns = def.columns
    .map((key) => def.fields.find((f) => f.key === key))
    .filter((f): f is Field => !!f)
  const term = normalize(view.search.trim())

  const filtered = rows.filter((row) => {
    if (view.status === 'active' && row.isActive === false) return false
    if (view.status === 'inactive' && row.isActive !== false) return false

    for (const [key, value] of Object.entries(view.selects)) {
      if (value !== '' && String(row[key] ?? '') !== value) return false
    }
    for (const [key, { from, to }] of Object.entries(view.ranges)) {
      const v = String(row[key] ?? '').slice(0, 10)
      if ((from && (!v || v < from)) || (to && (!v || v > to))) return false
    }
    if (term && !columns.some((f) => normalize(formatCell(f, row, ctx)).includes(term))) return false
    return true
  })

  const field = def.fields.find((f) => f.key === sort.key)
  const sortValue = (row: Row): string | number => {
    if (sort.key === 'isActive') return row.isActive === false ? 0 : 1
    if (!field) return ''
    if (field.type === 'number') return Number(row[field.key] ?? 0)
    if (field.type === 'date') return String(row[field.key] ?? '')
    return formatCell(field, row, ctx)
  }
  const dir = sort.dir === 'asc' ? 1 : -1

  return [...filtered].sort((a, b) => {
    const x = sortValue(a)
    const y = sortValue(b)
    const cmp =
      typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y), 'es', { numeric: true })
    return cmp * dir
  })
}
