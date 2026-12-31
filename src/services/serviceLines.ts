import type { LabelContext, Row } from '../catalogs/types'
import type { PricedLine, RequestContainer } from './requests'
import { isValidContainerNumber } from './containerNumber'

/** Captura de un contenedor o bulto de carga suelta. */
export interface ContainerForm {
  key: string
  id: number
  number: string
  containerTypeId: string
  weightKg: string
  cargoTypeId: string
  isLooseCargo: boolean
  lengthM: string
  widthM: string
  heightM: string
  /** Grupo de la captura y si su peso se cambió a mano; no se guardan. */
  groupKey?: string
  weightEdited?: boolean
}

/** Captura de un servicio (flete, servicio comercial o ambos); el precio lo pone la tarifa. */
export interface LineForm {
  key: string
  id: number
  transportationServiceId: string
  commercialServiceId: string
  /** null = todos los contenedores. */
  containerKeys: string[] | null
  notes: string
}

export const newContainer = (): ContainerForm => ({
  key: crypto.randomUUID(),
  id: 0,
  number: '',
  containerTypeId: '',
  weightKg: '',
  cargoTypeId: '',
  isLooseCargo: false,
  lengthM: '',
  widthM: '',
  heightM: '',
})

export const newLine = (): LineForm => ({
  key: crypto.randomUUID(),
  id: 0,
  transportationServiceId: '',
  commercialServiceId: '',
  containerKeys: null,
  notes: '',
})

const text = (value: number | null) => (value === null ? '' : String(value))
export const num = (value: string) => (value.trim() === '' ? null : Number(value))

export const toContainerForm = (c: RequestContainer): ContainerForm => ({
  key: crypto.randomUUID(),
  id: c.id,
  number: c.number ?? '',
  containerTypeId: text(c.containerTypeId),
  weightKg: text(c.weightKg),
  cargoTypeId: text(c.cargoTypeId),
  isLooseCargo: c.isLooseCargo,
  lengthM: text(c.lengthM),
  widthM: text(c.widthM),
  heightM: text(c.heightM),
})

export const toLineForm = (line: PricedLine, containers: ContainerForm[]): LineForm => ({
  key: crypto.randomUUID(),
  id: line.id,
  transportationServiceId: text(line.transportationServiceId),
  commercialServiceId: text(line.commercialServiceId),
  containerKeys:
    line.containerIndexes.length === containers.length ? null : line.containerIndexes.map((i) => containers[i].key),
  notes: line.notes ?? '',
})

/** Primer dato que falta en un contenedor (la API valida lo mismo). */
export function containerError(c: ContainerForm): string | null {
  if (!(Number(c.weightKg) > 0)) return 'Captura el peso en kg.'
  if (c.isLooseCargo) {
    const sized = Number(c.lengthM) > 0 && Number(c.widthM) > 0 && Number(c.heightM) > 0
    return sized ? null : 'La carga suelta necesita largo, ancho y alto.'
  }
  // El número puede llegar después; si está, debe ser válido.
  const number = c.number.trim().toUpperCase()
  if (number && !isValidContainerNumber(number)) return `El número ${number} no es válido (deben ser 4 letras y 7 números).`
  if (!c.containerTypeId) return 'Elige el tipo de contenedor.'
  return c.cargoTypeId ? null : 'Elige el tipo de carga.'
}

export function lineError(l: LineForm): string | null {
  if (!l.transportationServiceId && !l.commercialServiceId) return 'Elige un flete o un servicio comercial.'
  return l.containerKeys?.length === 0 ? 'Elige a qué contenedores aplica.' : null
}

export const containerPayload = (c: ContainerForm) => ({
  number: c.isLooseCargo ? null : c.number.trim().toUpperCase() || null,
  containerTypeId: c.isLooseCargo ? null : num(c.containerTypeId),
  weightKg: num(c.weightKg),
  cargoTypeId: num(c.cargoTypeId),
  isLooseCargo: c.isLooseCargo,
  lengthM: num(c.lengthM),
  widthM: num(c.widthM),
  heightM: num(c.heightM),
})

/** Posiciones de los contenedores del servicio; vacío = todos. */
export const containerIndexes = (line: LineForm, containers: ContainerForm[]) =>
  line.containerKeys === null
    ? []
    : containers.flatMap((c, i) => (line.containerKeys!.includes(c.key) ? [i] : []))

export const linePayload = (l: LineForm) => ({
  id: l.id,
  transportationServiceId: num(l.transportationServiceId),
  commercialServiceId: num(l.commercialServiceId),
  notes: l.notes.trim() || null,
})

export const toNumber = (value: string) => (value.trim() === '' ? NaN : Number(value))

/** Servicios activos del tipo elegido, para el selector. */
export function serviceOptions(kind: 'transport' | 'commercial', lookups: Record<string, Row[]>, ctx: LabelContext) {
  const catalog = kind === 'transport' ? 'servicios-transporte' : 'servicios-comerciales'
  return lookups[catalog]
    .filter((s) => s.isActive !== false)
    .map((s) => ({ value: String(s.id), label: ctx.label(catalog, s.id) }))
}
