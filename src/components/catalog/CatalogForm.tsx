import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { btnAccent, btnGhost, fieldBase, fieldLabel } from '../ui'
import { enumOptions, makeLabelContext, refOptions, toForm, toPayload, validateForm } from '../../catalogs/logic'
import type { CatalogDef, Field, FormValues, LabelContext, NestedDraft, Row } from '../../catalogs/types'
import NestedSection from './NestedSection'
import PlaceSearch from './PlaceSearch'
import LocationMap from '../maps/LocationMap'
import RouteMap from '../maps/RouteMap'
import { mapsEnabled } from '../../services/googleMaps'
import { useMaps } from '../../services/places'
import type { PlaceDetails } from '../../services/places'
import { ApiError, errorMessage, useApi } from '../../services/api'

interface Props {
  def: CatalogDef
  row: Row | null
  data: Record<string, Row[]>
  ctx: LabelContext
  onCancel: () => void
  onSaved: (message: string) => void
  /** Vista de detalles: mismos campos, deshabilitados y sin guardar. */
  readOnly?: boolean
  /** Valores impuestos por la pantalla (el registro padre): no se muestran ni se editan. */
  fixed?: Record<string, string>
  /** Catálogos anidados que se capturan como sección bajo los campos (domicilios del cliente). */
  sections?: CatalogDef[]
}

export default function CatalogForm({ def, row, data, ctx, onCancel, onSaved, readOnly = false, fixed, sections = [] }: Props) {
  const api = useApi()
  const maps = useMaps()
  const [form, setForm] = useState<FormValues>(() => ({ ...toForm(def, row, readOnly), ...fixed }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverErrors, setServerErrors] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, NestedDraft | null>>({})
  // Secciones a medias que se perderían al guardar; se pide confirmación.
  const [incomplete, setIncomplete] = useState<CatalogDef[]>([])
  // Lugares creados desde este formulario: aún no vienen en `data`.
  const [newPlaces, setNewPlaces] = useState<Row[]>([])
  const [route, setRoute] = useState<{ busy: boolean; message: string | null }>({ busy: false, message: null })
  const latestRoute = useRef(0)

  const allData = newPlaces.length ? { ...data, lugares: [...data.lugares, ...newPlaces] } : data
  const labels = newPlaces.length ? makeLabelContext(allData) : ctx
  const canRoute = !readOnly && def.routeDistance === true

  const fields = def.fields.filter((f) => (readOnly || !f.readOnly) && !(fixed && f.key in fixed))

  const set = (key: string, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  const calculateKm = async (originId: string, destinationId: string, places: Row[]) => {
    const request = ++latestRoute.current
    const [from, to] = [originId, destinationId].map((id) => places.find((p) => String(p.id) === id))
    if (!from || !to || originId === destinationId) return setRoute({ busy: false, message: null })

    const point = (p: Row) => ({ latitude: Number(p.latitude), longitude: Number(p.longitude) })
    const missing = [from, to].find((p) => !Number(p.latitude) || !Number(p.longitude))
    set('km', '')
    if (missing)
      return setRoute({ busy: false, message: `${String(missing.name)} no tiene coordenadas: captura los kilómetros.` })

    setRoute({ busy: true, message: 'Calculando la distancia…' })
    try {
      const km = (await maps.route(point(from), point(to))).km
      // Solo vale la última selección.
      if (request !== latestRoute.current) return
      set('km', String(km))
      setRoute({ busy: false, message: `Distancia por carretera según Google Maps: ${km} km.` })
    } catch (e) {
      if (request !== latestRoute.current) return
      setRoute({ busy: false, message: `${errorMessage(e)} Captura los kilómetros.` })
    }
  }

  const change = (key: string, value: string | boolean) => {
    set(key, value)
    if (!canRoute) return
    if (key === 'km') {
      latestRoute.current++
      setRoute({ busy: false, message: null })
    }
    if (key === 'originId' || key === 'destinationId') {
      const next = { ...form, [key]: value }
      void calculateKm(String(next.originId), String(next.destinationId), allData.lugares)
    }
  }

  /** Guarda en Ubicaciones el lugar elegido en Google (o reutiliza el de mismo nombre) y lo selecciona. */
  const addPlace = async (key: 'originId' | 'destinationId', place: PlaceDetails) => {
    setServerErrors([])
    const name = place.name.slice(0, 150)
    try {
      let row = allData.lugares.find((p) => String(p.name).toLowerCase() === name.toLowerCase())
      if (!row) {
        row = await api<Row>('/lugares', {
          method: 'POST',
          body: {
            name,
            latitude: Number(place.latitude.toFixed(6)),
            longitude: Number(place.longitude.toFixed(6)),
            isActive: true,
          },
        })
        const created = row
        setNewPlaces((list) => [...list, created])
      }
      const selected = String(row.id)
      set(key, selected)
      const next = { ...form, [key]: selected }
      await calculateKm(String(next.originId), String(next.destinationId), [...allData.lugares, row])
    } catch (e) {
      setServerErrors([errorMessage(e)])
    }
  }

  const fillFromPlace = (place: { name: string; latitude: number; longitude: number }) => {
    setForm((prev) => ({
      ...prev,
      name: place.name.slice(0, 150),
      latitude: place.latitude.toFixed(6),
      longitude: place.longitude.toFixed(6),
    }))
    setErrors((prev) => ({ ...prev, name: '', latitude: '', longitude: '' }))
  }

  const coordinates = (latitude: unknown, longitude: unknown) => {
    const point = { latitude: Number(latitude), longitude: Number(longitude) }
    const valid = point.latitude !== 0 && point.longitude !== 0
    return valid && Math.abs(point.latitude) <= 90 && Math.abs(point.longitude) <= 180 ? point : null
  }
  const placeCoordinates = (id: unknown) => {
    const place = allData.lugares?.find((p) => String(p.id) === String(id))
    return place ? coordinates(place.latitude, place.longitude) : null
  }
  const origin = def.routeDistance ? placeCoordinates(form.originId) : null
  const destination = def.routeDistance ? placeCoordinates(form.destinationId) : null

  /** Separa lo capturado en las secciones en completo (se guarda con el padre) e incompleto. */
  const splitDrafts = () => {
    const complete: Array<{ child: CatalogDef; draft: NestedDraft }> = []
    const partial: CatalogDef[] = []
    for (const child of sections) {
      const draft = drafts[child.key]
      if (!draft) continue
      const field = child.nested!.field
      const blank = child.fields.every((f) => f.key === field || !String(draft.form[f.key] ?? '').trim())
      if (blank && !draft.row) continue
      // El padre puede no existir aún: se valida con un id provisional.
      if (Object.keys(validateForm(child, { ...draft.form, [field]: '1' })).length > 0) partial.push(child)
      else complete.push({ child, draft })
    }
    return { complete, partial }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateForm(def, form)
    setErrors(found)
    setServerErrors([])
    if (Object.keys(found).length > 0) return
    const { partial } = splitDrafts()
    if (partial.length > 0) return setIncomplete(partial)
    await save()
  }

  const save = async () => {
    const { complete } = splitDrafts()
    setIncomplete([])
    setServerErrors([])
    setSaving(true)
    try {
      const path = row ? `/${def.key}/${row.id}` : `/${def.key}`
      const saved = await api<Row>(path, { method: row ? 'PUT' : 'POST', body: toPayload(def, form) })
      let message = row ? 'Cambios guardados.' : 'Registro agregado.'
      const parentId = row?.id ?? saved?.id
      for (const { child, draft } of complete) {
        const id = draft.row?.id
        try {
          await api(id ? `/${child.key}/${id}` : `/${child.key}`, {
            method: id ? 'PUT' : 'POST',
            body: toPayload(child, { ...draft.form, [child.nested!.field]: String(parentId) }),
          })
        } catch (error) {
          // El padre ya quedó guardado: se cierra para no crearlo dos veces.
          message += ` No se guardó el ${child.singular}: ${errorMessage(error)}`
        }
      }
      onSaved(message)
    } catch (error) {
      setServerErrors(
        error instanceof ApiError && error.details.length ? error.details : [errorMessage(error)],
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid max-h-[65svh] gap-5 overflow-y-auto px-6 py-6 sm:grid-cols-2 sm:px-8">
        {!readOnly && def.placeSearch && <PlaceSearch onSelect={fillFromPlace} />}

        {canRoute && (
          <>
            <PlaceSearch
              label="Buscar origen en Google"
              hint="Si no está en Ubicaciones, se agrega."
              className=""
              onSelect={(place) => void addPlace('originId', place)}
            />
            <PlaceSearch
              label="Buscar destino en Google"
              hint="Si no está en Ubicaciones, se agrega."
              className=""
              onSelect={(place) => void addPlace('destinationId', place)}
            />
          </>
        )}

        {def.placeSearch && mapsEnabled && (
          <LocationMap
            position={coordinates(form.latitude, form.longitude)}
            onPick={
              readOnly
                ? undefined
                : (point) => {
                    set('latitude', point.latitude.toFixed(6))
                    set('longitude', point.longitude.toFixed(6))
                  }
            }
          />
        )}

        <fieldset disabled={readOnly} className="contents">
        {fields.map((f) => (
          <FieldInput
            key={f.key}
            f={f}
            value={form[f.key]}
            error={errors[f.key]}
            onChange={(v) => change(f.key, v)}
            options={optionsFor(f, allData, labels, String(form[f.key] ?? ''))}
          />
        ))}

        {def.hasActive !== false && (
          <label className="flex min-h-11 items-center gap-3 font-bold sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive === true}
              onChange={(e) => set('isActive', e.target.checked)}
              className="size-5 accent-primary"
            />
            Activo
          </label>
        )}
        </fieldset>

        {sections.map((child) => (
          <NestedSection
            key={child.key}
            def={child}
            parentId={row?.id ?? null}
            readOnly={readOnly}
            draft={drafts[child.key] ?? null}
            onDraft={(draft) => {
              setDrafts((prev) => ({ ...prev, [child.key]: draft }))
              setIncomplete([])
            }}
          />
        ))}

        {origin && destination && mapsEnabled && <RouteMap origin={origin} destination={destination} />}

        {canRoute && (
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <p aria-live="polite" className="text-sm font-semibold text-muted">
              {route.message}
            </p>
            <button
              type="button"
              disabled={route.busy || !form.originId || !form.destinationId}
              onClick={() => void calculateKm(String(form.originId), String(form.destinationId), allData.lugares)}
              className={btnGhost}
            >
              Recalcular km
            </button>
          </div>
        )}
      </div>

      {serverErrors.length > 0 && (
        <ul
          role="alert"
          className="mx-6 mb-4 list-disc rounded-block bg-danger-tint py-3 pr-4 pl-8 text-sm font-semibold text-danger-ink sm:mx-8"
        >
          {serverErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      {incomplete.length > 0 && (
        <div role="alert" className="mx-6 mb-4 rounded-block bg-warn-tint p-4 text-sm font-semibold text-warn-ink sm:mx-8">
          <p>
            La información del {incomplete.map((c) => c.singular).join(' y ')} está incompleta y se perderá: solo se
            guardará el {def.singular}.
          </p>
          <div className="mt-3 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setIncomplete([])} className={btnGhost}>
              Seguir capturando
            </button>
            <button type="button" disabled={saving} onClick={() => void save()} className={btnAccent}>
              Guardar sin {incomplete.map((c) => c.singular).join(' ni ')}
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-end gap-3 border-t border-line px-6 py-4 sm:px-8">
        <button type="button" onClick={onCancel} className={btnGhost}>
          {readOnly ? 'Cerrar' : 'Cancelar'}
        </button>
        {!readOnly && (
          <button type="submit" disabled={saving || route.busy} className={btnAccent}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        )}
      </div>
    </form>
  )
}

function optionsFor(f: Field, data: Record<string, Row[]>, ctx: LabelContext, current: string) {
  if (f.type === 'enum') return enumOptions(f.options)
  if (f.type === 'ref') return refOptions(f, data, ctx, current)
  return []
}

function FieldInput({
  f,
  value,
  error,
  options,
  onChange,
}: {
  f: Field
  value: string | boolean | undefined
  error?: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string | boolean) => void
}) {
  const id = `field-${f.key}`
  const wide = f.type === 'textarea'
  const describedBy = error ? `${id}-error` : f.help ? `${id}-help` : undefined

  if (f.type === 'boolean') {
    return (
      <div className="sm:col-span-1">
        <label className="flex min-h-11 items-center gap-3 font-bold">
          <input
            id={id}
            type="checkbox"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
            className="size-5 accent-primary"
          />
          {f.label}
        </label>
        {error && (
          <p id={`${id}-error`} className="text-sm font-semibold text-danger-ink">
            {error}
          </p>
        )}
      </div>
    )
  }

  const common = {
    id,
    value: String(value ?? ''),
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }

  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <label htmlFor={id} className={fieldLabel}>
        {f.label}
        {f.required && <span className="text-danger"> *</span>}
      </label>

      {f.type === 'textarea' ? (
        <textarea
          {...common}
          rows={3}
          maxLength={f.maxLength}
          onChange={(e) => onChange(e.target.value)}
          className={`${fieldBase} resize-y rounded-block py-3`}
        />
      ) : f.type === 'enum' || f.type === 'ref' ? (
        <select
          {...common}
          onChange={(e) => onChange(e.target.value)}
          className={`${fieldBase} min-h-11 rounded-full`}
        >
          <option value="">{f.required ? 'Selecciona…' : '— Sin asignar —'}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : (f.inputType ?? 'text')}
          step={f.type === 'number' ? 'any' : undefined}
          maxLength={f.maxLength}
          onChange={(e) => onChange(e.target.value)}
          className={`${fieldBase} min-h-11 rounded-full`}
        />
      )}

      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-danger-ink">
          {error}
        </p>
      ) : (
        f.help && (
          <p id={`${id}-help`} className="mt-1 text-sm text-muted">
            {f.help}
          </p>
        )
      )}
    </div>
  )
}
