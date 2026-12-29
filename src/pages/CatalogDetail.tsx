import { Link, Navigate, useParams } from 'react-router-dom'
import { btnGhost, card } from '../components/ui'
import { CATALOGS, getCatalog } from '../catalogs/definitions'
import { formatCell, makeLabelContext } from '../catalogs/logic'
import { useCatalogData } from '../catalogs/useCatalogData'
import type { CatalogDef } from '../catalogs/types'
import { CatalogView } from './Catalog'

/** Ruta /catalogos/:catalogKey/:id. Detalles de un registro con su catálogo anidado (proveedor → unidades). */
export default function CatalogDetail() {
  const { catalogKey, id } = useParams()
  const def = getCatalog(catalogKey)
  const child = CATALOGS.find((c) => c.nested?.parent === catalogKey && !c.nested?.inModal)
  if (!def || !child) return <Navigate to="/dashboard" replace />
  return <DetailLoader key={`${def.key}-${id}`} def={def} child={child} id={Number(id)} />
}

function DetailLoader({ def, child, id }: { def: CatalogDef; child: CatalogDef; id: number }) {
  // El catálogo anidado referencia al padre, así que una sola carga trae ambos.
  const { data, error, reload } = useCatalogData(child)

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
          <p className="font-semibold text-muted">Cargando {def.singular}…</p>
        )}
      </div>
    )
  }

  const row = data[def.key].find((r) => r.id === id)
  if (!row) return <Navigate to={`/catalogos/${def.key}`} replace />
  const ctx = makeLabelContext(data)

  return (
    <div className="flex flex-col gap-6">
      <header className="animate-rise px-2">
        <Link to={`/catalogos/${def.key}`} className="text-sm font-bold text-primary hover:underline">
          ← {def.title}
        </Link>
        <h1 className="font-heading text-3xl font-extrabold">{def.display(row, ctx)}</h1>
      </header>
      <dl className={`${card} grid animate-rise gap-4 sm:grid-cols-2 lg:grid-cols-3`}>
        {def.fields.map((f) => (
          <div key={f.key}>
            <dt className="text-sm font-bold text-muted">{f.label}</dt>
            <dd className="break-words">{formatCell(f, row, ctx)}</dd>
          </div>
        ))}
      </dl>
      <CatalogView def={child} data={data} onReload={reload} parentId={id} />
    </div>
  )
}
