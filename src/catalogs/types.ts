import type { IconName } from '../components/Icon'

export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'enum' | 'ref' | 'boolean'

export interface Option {
  value: number
  label: string
}

export interface Field {
  key: string
  label: string
  type: FieldType
  required?: boolean
  maxLength?: number
  pattern?: RegExp
  patternMessage?: string
  uppercase?: boolean
  min?: number
  max?: number
  /** Decimales a mostrar en tabla (number). */
  decimals?: number
  /** Sin separador de miles (años, calificaciones). */
  plain?: boolean
  /** Campo de la fila que contiene la moneda (se muestra junto al monto). */
  currencyKey?: string
  options?: Option[]
  /** Clave del catálogo al que apunta (type = 'ref'). */
  ref?: string
  /** Solo se muestra en la tabla; el servidor lo calcula. */
  readOnly?: boolean
  inputType?: 'email' | 'tel'
  defaultValue?: string | boolean
  help?: string
}

export type Row = { id: number } & Record<string, unknown>

export type FormValues = Record<string, string | boolean>
export type FormErrors = Partial<Record<string, string>>

export interface LabelContext {
  label(catalogKey: string, id: unknown): string
}

export interface CatalogFilter {
  key: string
  kind?: 'select' | 'dateRange'
}

/** Registro anidado en captura dentro del modal del padre. row null = nuevo. */
export interface NestedDraft {
  row: Row | null
  form: FormValues
}

export interface CatalogDef {
  /** Ruta del catálogo en la API y en la web: /{key} y /catalogos/{key}. */
  key: string
  group: string
  /** Icono de la opción en el menú. */
  icon: IconName
  title: string
  singular: string
  description: string
  fields: Field[]
  /** Campos que se muestran como columnas, en orden. */
  columns: string[]
  filters?: CatalogFilter[]
  /** false = sin campo IsActive; el borrado en la API es físico (Configuración). */
  hasActive?: boolean
  defaultSort?: { key: string; dir: 'asc' | 'desc' }
  /** Muestra el buscador de Google Maps que llena nombre y coordenadas (catálogo de lugares). */
  placeSearch?: boolean
  /** Ruta entre dos lugares: `originId` y `destinationId` llenan `km` con Google Maps. */
  routeDistance?: boolean
  /** Habilita el botón "Ver documentación" (documentos del proveedor o de la unidad). */
  documents?: 'supplier' | 'unit' | 'client'
  /**
   * No tiene opción de menú: se administra dentro del registro padre, ligado por `field`.
   * `inModal`: como sección del modal de editar y ver detalles; si no, en la página de detalle del padre.
   */
  nested?: { parent: string; field: string; inModal?: boolean }
  /** Si devuelve false, la fila no se puede editar (por ejemplo, una solicitud ya tomada). */
  canEdit?: (row: Row) => boolean
  display: (row: Row, ctx: LabelContext) => string
  /** Reglas entre campos que la API también valida. Devuelve errores por clave de campo. */
  validate?: (form: FormValues) => FormErrors
}
