import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import Modal from '../components/Modal'
import CatalogForm from '../components/catalog/CatalogForm'
import DocumentsView from '../components/catalog/DocumentsView'
import ClientDocuments from '../components/requests/ClientDocuments'
import { btnAccent, btnDanger, btnGhost, card, fieldBase } from '../components/ui'
import { CATALOGS, getCatalog } from '../catalogs/definitions'
import {
  EMPTY_VIEW,
  PAGE_SIZE,
  applyView,
  filterOptions,
  formatCell,
  makeLabelContext,
} from '../catalogs/logic'
import { useCatalogData } from '../catalogs/useCatalogData'
import type { ViewState } from '../catalogs/logic'
import type { CatalogDef, Field, Row } from '../catalogs/types'
import { errorMessage, useApi } from '../services/api'

type ModalState =
  | { mode: 'form'; row: Row | null }
  | { mode: 'details'; row: Row }
  | { mode: 'docs'; row: Row }
  | { mode: 'delete'; row: Row }
  | null

const STATUS_CHIPS: Array<{ value: ViewState['status']; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
]

/** Ruta /catalogos/:catalogKey. `key` reinicia el estado al cambiar de catálogo. */
export default function Catalog() {
  const { catalogKey } = useParams()
  const def = getCatalog(catalogKey)
  if (!def) return <Navigate to="/dashboard" replace />
  if (def.nested) return <Navigate to={`/catalogos/${def.nested.parent}`} replace />
  return <CatalogLoader key={def.key} def={def} />
}

function CatalogLoader({ def }: { def: CatalogDef }) {
  const { data, error, reload } = useCatalogData(def)

  if (data === null) {
    return (
      <div className={`${card} text-center`}>
        {error ? (
          <>
            <p role="alert" className="font-bold text-danger-ink">
              {error}
            </p>
            <button type="button" onClick={reload} className={`${btnGhost} mt-4`}>
              Reintentar
            </button>
          </>
        ) : (
          <p className="font-semibold text-muted">Cargando {def.title.toLowerCase()}…</p>
        )}
      </div>
    )
  }

  return <CatalogView def={def} data={data} onReload={reload} />
}

export function CatalogView({
  def,
  data,
  onReload,
  parentId,
}: {
  def: CatalogDef
  data: Record<string, Row[]>
  onReload: () => void
  /** Catálogo anidado: solo los registros de este padre. */
  parentId?: number
}) {
  const api = useApi()
  const parentField = parentId === undefined ? undefined : def.nested?.field
  const rows = parentField ? data[def.key].filter((r) => r[parentField] === parentId) : data[def.key]
  const fixed = parentField ? { [parentField]: String(parentId) } : undefined
  const nested = CATALOGS.filter((c) => c.nested?.parent === def.key)
  const children = nested.filter((c) => !c.nested?.inModal)
  const sections = nested.filter((c) => c.nested?.inModal)
  const ctx = makeLabelContext(data)

  const [view, setView] = useState<ViewState>(EMPTY_VIEW)
  const [sort, setSort] = useState(def.defaultSort ?? { key: def.columns[0], dir: 'asc' as const })
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<ModalState>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const hasActive = def.hasActive !== false
  const columns = def.columns
    .filter((key) => key !== parentField)
    .map((key) => def.fields.find((f) => f.key === key))
    .filter((f): f is Field => !!f)

  const result = applyView(def, rows, view, ctx, sort)
  const pageCount = Math.max(1, Math.ceil(result.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const visible = result.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const filtersActive =
    view.search !== '' ||
    view.status !== 'all' ||
    Object.values(view.selects).some(Boolean) ||
    Object.values(view.ranges).some((r) => r.from || r.to)

  const updateView = (patch: Partial<ViewState>) => {
    setView((prev) => ({ ...prev, ...patch }))
    setPage(1)
  }

  const toggleSort = (key: string) =>
    setSort((prev) => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }))

  const closeModal = () => setModal(null)

  const handleSaved = (message: string) => {
    setModal(null)
    setActionError(null)
    setNotice(message)
    onReload()
  }

  const handleDelete = async (row: Row) => {
    setBusy(true)
    try {
      await api(`/${def.key}/${row.id}`, { method: 'DELETE' })
      setModal(null)
      setActionError(null)
      setNotice(hasActive ? 'Registro desactivado.' : 'Registro eliminado.')
      onReload()
    } catch (error) {
      setModal(null)
      setNotice(null)
      setActionError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const headerCell = (key: string, label: string) => (
    <th
      key={key}
      scope="col"
      aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className="px-4 py-3 text-left text-sm font-extrabold text-muted"
    >
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full py-1 hover:text-ink"
      >
        {label}
        {sort.key === key && <Icon name={sort.dir === 'asc' ? 'chevronUp' : 'chevronDown'} className="size-4" />}
      </button>
    </th>
  )

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-wrap items-end justify-between gap-4 px-2">
        <div>
          {parentField ? (
            <h2 className="font-heading text-2xl font-extrabold">{def.title}</h2>
          ) : (
            <>
              <p className="text-sm font-bold text-primary">{def.group}</p>
              <h1 className="font-heading text-3xl font-extrabold">{def.title}</h1>
              <p className="text-muted">{def.description}</p>
            </>
          )}
        </div>
        <button type="button" onClick={() => setModal({ mode: 'form', row: null })} className={btnAccent}>
          <Icon name="plus" />
          Agregar {def.singular}
        </button>
      </header>

      {notice && (
        <p role="status" className="rounded-full bg-ok-tint px-5 py-3 text-sm font-bold text-ok-ink">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-full bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
          {actionError}
        </p>
      )}

      {/* Búsqueda y filtros */}
      <section className={`${card} animate-rise !p-5`} style={{ animationDelay: '50ms' }} aria-label="Búsqueda y filtros">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={view.search}
            onChange={(e) => updateView({ search: e.target.value })}
            placeholder={`Buscar en ${def.title.toLowerCase()}…`}
            aria-label={`Buscar en ${def.title.toLowerCase()}`}
            className={`${fieldBase} min-h-11 rounded-full pl-12`}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
          {hasActive && (
            <div role="group" aria-label="Estado" className="flex flex-wrap gap-2">
              {STATUS_CHIPS.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={view.status === chip.value}
                  onClick={() => updateView({ status: chip.value })}
                  className={`min-h-11 rounded-full px-5 font-bold transition hover:-translate-y-px ${
                    view.status === chip.value
                      ? 'bg-primary text-white'
                      : 'bg-surface-2 text-muted hover:text-ink'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {def.filters?.filter((filter) => filter.key !== parentField).map((filter) => {
            const field = def.fields.find((f) => f.key === filter.key)
            if (!field) return null

            if (filter.kind === 'dateRange') {
              const range = view.ranges[filter.key] ?? { from: '', to: '' }
              const setRange = (patch: Partial<typeof range>) =>
                updateView({ ranges: { ...view.ranges, [filter.key]: { ...range, ...patch } } })
              return (
                <fieldset key={filter.key} className="flex flex-wrap items-end gap-2">
                  <legend className="mb-1 text-sm font-bold">{field.label}</legend>
                  <input
                    type="date"
                    aria-label={`${field.label}: desde`}
                    value={range.from}
                    onChange={(e) => setRange({ from: e.target.value })}
                    className={`${fieldBase} min-h-11 w-auto rounded-full`}
                  />
                  <input
                    type="date"
                    aria-label={`${field.label}: hasta`}
                    value={range.to}
                    onChange={(e) => setRange({ to: e.target.value })}
                    className={`${fieldBase} min-h-11 w-auto rounded-full`}
                  />
                </fieldset>
              )
            }

            const options = filterOptions(def, filter.key, rows, data, ctx)
            return (
              <label key={filter.key} className="block text-sm font-bold">
                <span className="mb-1 block">{field.label}</span>
                <select
                  value={view.selects[filter.key] ?? ''}
                  onChange={(e) => updateView({ selects: { ...view.selects, [filter.key]: e.target.value } })}
                  className={`${fieldBase} min-h-11 w-auto max-w-56 rounded-full font-normal`}
                >
                  <option value="">Todos</option>
                  {options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            )
          })}

          {filtersActive && (
            <button
              type="button"
              onClick={() => {
                setView(EMPTY_VIEW)
                setPage(1)
              }}
              className={btnGhost}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </section>

      {/* Tabla */}
      <section className="animate-rise overflow-hidden rounded-card bg-surface" style={{ animationDelay: '100ms' }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left">
            <caption className="sr-only">{def.title}</caption>
            <thead className="bg-surface-2">
              <tr>
                {columns.map((f) => headerCell(f.key, f.label))}
                {hasActive && headerCell('isActive', 'Estado')}
                <th scope="col" className="px-4 py-3 text-right text-sm font-extrabold text-muted">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + (hasActive ? 2 : 1)} className="px-4 py-12 text-center text-muted">
                    {rows.length === 0
                      ? `Aún no hay ${def.title.toLowerCase()}.`
                      : 'Ningún registro coincide con la búsqueda o los filtros.'}
                  </td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.id} className="border-t border-line transition hover:bg-surface-2">
                    {columns.map((f) => (
                      <td key={f.key} className="max-w-72 truncate px-4 py-3" title={formatCell(f, row, ctx)}>
                        {formatCell(f, row, ctx)}
                      </td>
                    ))}
                    {hasActive && (
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${
                            row.isActive === false ? 'bg-surface-2 text-muted' : 'bg-ok-tint text-ok-ink'
                          }`}
                        >
                          {row.isActive === false ? 'Inactivo' : 'Activo'}
                        </span>
                      </td>
                    )}
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-1">
                        {children.map((child) => (
                          <Link
                            key={child.key}
                            to={`/catalogos/${def.key}/${row.id}`}
                            aria-label={`${child.title} de ${def.display(row, ctx)}`}
                            className="flex min-h-11 items-center gap-2 rounded-full bg-tint-blue px-4 font-bold text-primary transition hover:-translate-y-px"
                          >
                            <Icon name={child.icon} />
                            {child.title}
                          </Link>
                        ))}
                        <button
                          type="button"
                          onClick={() => setModal({ mode: 'details', row })}
                          aria-label={`Ver detalles de ${def.display(row, ctx)}`}
                          title="Ver detalles"
                          className="flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-blue"
                        >
                          <Icon name="eye" />
                        </button>
                        {def.documents && (
                          <button
                            type="button"
                            onClick={() => setModal({ mode: 'docs', row })}
                            aria-label={`Ver documentación de ${def.display(row, ctx)}`}
                            title="Ver documentación"
                            className="flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-purple"
                          >
                            <Icon name="file" />
                          </button>
                        )}
                        {(!def.canEdit || def.canEdit(row)) && (
                        <button
                          type="button"
                          onClick={() => setModal({ mode: 'form', row })}
                          aria-label={`Editar ${def.display(row, ctx)}`}
                          title="Editar"
                          className="flex size-11 items-center justify-center rounded-full text-primary transition hover:-translate-y-px hover:bg-tint-blue"
                        >
                          <Icon name="edit" />
                        </button>
                        )}
                        {(!hasActive || row.isActive !== false) && (
                          <button
                            type="button"
                            onClick={() => setModal({ mode: 'delete', row })}
                            aria-label={`${hasActive ? 'Desactivar' : 'Eliminar'} ${def.display(row, ctx)}`}
                            className="flex size-11 items-center justify-center rounded-full text-danger transition hover:-translate-y-px hover:bg-danger-tint"
                          >
                            <Icon name="trash" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm text-muted">
          <span>
            {result.length === rows.length
              ? `${rows.length} registros`
              : `${result.length} de ${rows.length} registros`}
          </span>
          {pageCount > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
                className={`${btnGhost} !px-4`}
              >
                Anterior
              </button>
              <span className="font-bold">
                Página {current} de {pageCount}
              </span>
              <button
                type="button"
                disabled={current === pageCount}
                onClick={() => setPage(current + 1)}
                className={`${btnGhost} !px-4`}
              >
                Siguiente
              </button>
            </div>
          )}
        </div>
      </section>

      {modal?.mode === 'form' && (
        <Modal
          title={`${modal.row ? 'Editar' : 'Agregar'} ${def.singular}`}
          onClose={closeModal}
        >
          <CatalogForm
            def={def}
            row={modal.row}
            data={data}
            ctx={ctx}
            fixed={fixed}
            onCancel={closeModal}
            onSaved={handleSaved}
            sections={sections}
          />
        </Modal>
      )}

      {modal?.mode === 'details' && (
        <Modal title={`Detalles de ${def.singular}`} onClose={closeModal}>
          <CatalogForm
            def={def}
            row={modal.row}
            data={data}
            ctx={ctx}
            readOnly
            fixed={fixed}
            onCancel={closeModal}
            onSaved={closeModal}
            sections={sections}
          />
        </Modal>
      )}

      {modal?.mode === 'docs' && def.documents && (
        <Modal title={`Documentación · ${def.display(modal.row, ctx)}`} onClose={closeModal}>
          {def.documents === 'client' ? (
            <div className="max-h-[65svh] overflow-y-auto">
              <ClientDocuments clientId={modal.row.id} />
            </div>
          ) : (
            <DocumentsView owner={def.documents} row={modal.row} />
          )}
          <div className="flex justify-end border-t border-line px-6 py-4 sm:px-8">
            <button type="button" onClick={closeModal} className={btnGhost}>
              Cerrar
            </button>
          </div>
        </Modal>
      )}

      {modal?.mode === 'delete' && (
        <Modal title={hasActive ? `Desactivar ${def.singular}` : `Eliminar ${def.singular}`} onClose={closeModal}>
          <div className="px-6 py-6 sm:px-8">
            <p>
              {hasActive
                ? 'El registro dejará de estar disponible para nuevas capturas, pero se conserva su historial. Puedes reactivarlo editándolo.'
                : 'El registro se eliminará de forma permanente.'}
            </p>
            <p className="mt-3 rounded-block bg-surface-2 p-4 font-bold">{def.display(modal.row, ctx)}</p>
          </div>
          <div className="flex justify-end gap-3 border-t border-line px-6 py-4 sm:px-8">
            <button type="button" onClick={closeModal} className={btnGhost}>
              Cancelar
            </button>
            <button type="button" disabled={busy} onClick={() => handleDelete(modal.row)} className={btnDanger}>
              {hasActive ? 'Desactivar' : 'Eliminar'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
