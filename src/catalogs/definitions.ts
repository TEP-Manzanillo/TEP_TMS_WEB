import type { CatalogDef, Field, FieldType, Option } from './types'

const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/
const PHONE = /^\d{10}$/
const EMAIL = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/

const CURRENCIES: Option[] = [
  { value: 1, label: 'MXN' },
  { value: 2, label: 'USD' },
]
const RATE_SOURCES: Option[] = [
  { value: 1, label: 'Banxico' },
  { value: 2, label: 'DOF' },
  { value: 3, label: 'Autorizado' },
]
export const DOCUMENT_TYPES: Option[] = [
  { value: 1, label: 'Póliza' },
  { value: 2, label: 'Tarjeta de movilidad' },
  { value: 3, label: 'Tarjeta de circulación' },
  { value: 4, label: 'Licencia' },
  { value: 5, label: 'INE' },
]

const field =
  (type: FieldType) =>
  (key: string, label: string, extra: Partial<Field> = {}): Field => ({ key, label, type, ...extra })

const text = field('text')
const textarea = field('textarea')
const number = field('number')
const date = field('date')
const choice = field('enum')
const ref = field('ref')
const bool = field('boolean')



export const CATALOGS: CatalogDef[] = [
  {
    key: 'clientes',
    icon: 'users',
    group: 'Comercial',
    title: 'Clientes',
    singular: 'cliente',
    description: 'Empresas a las que se les presta servicio.',
    fields: [
      text('legalName', 'Razón social', { maxLength: 250 }),
      text('tradeName', 'Nombre comercial', { maxLength: 250 }),
      text('rfc', 'RFC', { maxLength: 13, uppercase: true, pattern: RFC, patternMessage: 'Formato de RFC inválido.' }),
      text('contact', 'Contacto', { required: true, maxLength: 150 }),
      text('city', 'Ciudad', { maxLength: 100 }),
      text('phone', 'Teléfono', { required: true, inputType: 'tel', pattern: PHONE, patternMessage: 'El teléfono debe tener 10 dígitos.' }),
      text('email', 'Correo electrónico', { required: true, maxLength: 150, inputType: 'email', pattern: EMAIL, patternMessage: 'Formato de correo inválido.' }),
      textarea('notes', 'Notas', { maxLength: 1000 }),
    ],
    columns: ['tradeName', 'legalName', 'rfc', 'contact', 'phone', 'email', 'city'],
    filters: [{ key: 'city' }],
    defaultSort: { key: 'tradeName', dir: 'asc' },
    display: (r) => String(r.tradeName || r.legalName || `#${r.id}`),
  },
  {
    key: 'domicilios-clientes',
    icon: 'pin',
    group: 'Comercial',
    title: 'Domicilios',
    singular: 'domicilio',
    description: 'Domicilios de entrega de cada cliente.',
    nested: { parent: 'clientes', field: 'clientId', inModal: true },
    fields: [
      ref('clientId', 'Cliente', { ref: 'clientes', required: true }),
      text('name', 'Nombre', { required: true, maxLength: 150 }),
      textarea('address', 'Domicilio', { required: true, maxLength: 500 }),
    ],
    columns: ['clientId', 'name', 'address'],
    filters: [{ key: 'clientId' }],
    display: (r) => String(r.name ?? `#${r.id}`),
  },
  {
    key: 'tipos-carga',
    icon: 'box',
    group: 'Comercial',
    title: 'Tipos de carga',
    singular: 'tipo de carga',
    description: 'Clasificación de la carga de cada contenedor.',
    fields: [text('name', 'Nombre', { required: true, maxLength: 100 })],
    columns: ['name'],
    display: (r) => String(r.name ?? `#${r.id}`),
  },
  {
    key: 'servicios-comerciales',
    icon: 'briefcase',
    group: 'Comercial',
    title: 'Servicios comerciales',
    singular: 'servicio comercial',
    description: 'Servicios adicionales con costo de referencia.',
    fields: [
      text('name', 'Nombre', { required: true, maxLength: 150 }),
      number('referenceCost', 'Costo de referencia', { min: 0, decimals: 2, currencyKey: 'currency' }),
      choice('currency', 'Moneda', { required: true, options: CURRENCIES, defaultValue: '1' }),
    ],
    columns: ['name', 'referenceCost'],
    filters: [{ key: 'currency' }],
    defaultSort: { key: 'name', dir: 'asc' },
    display: (r) => String(r.name ?? `#${r.id}`),
  },
  {
    key: 'lugares',
    icon: 'pin',
    group: 'Comercial',
    title: 'Ubicaciones',
    singular: 'lugar',
    description: 'Orígenes y destinos con coordenadas.',
    placeSearch: true,
    fields: [
      text('name', 'Nombre', { required: true, maxLength: 150 }),
      number('latitude', 'Latitud', { min: -90, max: 90, decimals: 6, plain: true }),
      number('longitude', 'Longitud', { min: -180, max: 180, decimals: 6, plain: true }),
    ],
    columns: ['name', 'latitude', 'longitude'],
    defaultSort: { key: 'name', dir: 'asc' },
    display: (r) => String(r.name ?? `#${r.id}`),
  },
  {
    key: 'tipos-contenedor',
    icon: 'box',
    group: 'Operaciones',
    title: 'Tipos de contenedor',
    singular: 'tipo de contenedor',
    description: 'Códigos de contenedor que se transportan.',
    fields: [
      text('code', 'Código', { required: true, maxLength: 20 }),
      text('description', 'Descripción', { maxLength: 250 }),
      choice('sizeFeet', 'Tamaño', {
        options: [
          { value: 20, label: "20'" },
          { value: 40, label: "40'" },
        ],
        help: 'Define cuántos caben en una plana.',
      }),
    ],
    columns: ['code', 'description'],
    defaultSort: { key: 'code', dir: 'asc' },
    display: (r) => String(r.code ?? `#${r.id}`),
  },
  {
    key: 'servicios-transporte',
    icon: 'route',
    group: 'Comercial',
    title: 'Servicios de transporte',
    singular: 'servicio de transporte',
    description: 'Rutas con kilómetros y costo de referencia.',
    routeDistance: true,
    fields: [
      ref('originId', 'Origen', { ref: 'lugares', required: true }),
      ref('destinationId', 'Destino', { ref: 'lugares', required: true }),
      ref('containerTypeId', 'Tipo de contenedor', { ref: 'tipos-contenedor', required: true }),
      number('km', 'Kilómetros', { min: 0, max: 99999999.99, decimals: 2 }),
      number('referenceCost', 'Costo de referencia', { min: 0, decimals: 2, currencyKey: 'currency' }),
      choice('currency', 'Moneda', { required: true, options: CURRENCIES, defaultValue: '1' }),
    ],
    columns: ['originId', 'destinationId', 'containerTypeId', 'km', 'referenceCost'],
    filters: [{ key: 'originId' }, { key: 'destinationId' }, { key: 'containerTypeId' }, { key: 'currency' }],
    display: (r, ctx) =>
      `${ctx.label('lugares', r.originId)} → ${ctx.label('lugares', r.destinationId)} · ${ctx.label('tipos-contenedor', r.containerTypeId)}`,
    validate: (f) =>
      f.originId && f.originId === f.destinationId
        ? { destinationId: 'El origen y el destino deben ser distintos.' }
        : {},
  },
  {
    key: 'tipos-cambio',
    icon: 'exchange',
    group: 'Finanzas',
    title: 'Tipos de cambio',
    singular: 'tipo de cambio',
    description: 'Tipo de cambio diario y su fuente.',
    fields: [
      date('date', 'Fecha', { required: true }),
      number('rate', 'Tipo de cambio', { required: true, min: 0.000001, decimals: 4 }),
      choice('source', 'Fuente', { required: true, options: RATE_SOURCES }),
      text('authorizedBy', 'Autorizado por', { maxLength: 150, help: 'Obligatorio cuando la fuente es Autorizado.' }),
    ],
    columns: ['date', 'rate', 'source', 'authorizedBy'],
    filters: [{ key: 'source' }, { key: 'date', kind: 'dateRange' }],
    defaultSort: { key: 'date', dir: 'desc' },
    display: (r) => `${r.date} · ${r.rate}`,
    validate: (f) =>
      f.source === '3' && !String(f.authorizedBy ?? '').trim()
        ? { authorizedBy: 'Indica quién autorizó el tipo de cambio.' }
        : {},
  },
  {
    key: 'proveedores',
    icon: 'building',
    group: 'Operaciones',
    title: 'Proveedores',
    singular: 'proveedor',
    description: 'Transportistas que prestan el servicio.',
    documents: 'supplier',
    fields: [
      text('legalName', 'Razón social', { required: true, maxLength: 250 }),
      text('rfc', 'RFC', { maxLength: 13, uppercase: true, pattern: RFC, patternMessage: 'Formato de RFC inválido.' }),
      text('contact', 'Contacto', { required: true, maxLength: 150 }),
      text('phone', 'Teléfono', { required: true, inputType: 'tel', pattern: PHONE, patternMessage: 'El teléfono debe tener 10 dígitos.' }),
      text('email', 'Correo electrónico', { required: true, maxLength: 150, inputType: 'email', pattern: EMAIL, patternMessage: 'Formato de correo inválido.' }),
      bool('chargesInMxn', 'Cobra en MXN'),
      bool('chargesInUsd', 'Cobra en USD'),
    ],
    columns: ['legalName', 'rfc', 'contact', 'phone', 'email', 'chargesInMxn', 'chargesInUsd'],
    filters: [{ key: 'chargesInMxn' }, { key: 'chargesInUsd' }],
    defaultSort: { key: 'legalName', dir: 'asc' },
    display: (r) => String(r.legalName ?? `#${r.id}`),
    validate: (f) =>
      !f.chargesInMxn && !f.chargesInUsd
        ? { chargesInMxn: 'El proveedor debe cobrar en al menos una moneda.' }
        : {},
  },
  {
    key: 'unidades',
    icon: 'truck',
    group: 'Operaciones',
    title: 'Unidades',
    singular: 'unidad',
    description: 'Tractocamiones y remolques por proveedor.',
    documents: 'unit',
    nested: { parent: 'proveedores', field: 'supplierId' },
    fields: [
      ref('supplierId', 'Proveedor', { ref: 'proveedores', required: true }),
      text('plates', 'Placas', { required: true, maxLength: 15 }),
      text('brand', 'Marca', { required: true, maxLength: 50 }),
      text('model', 'Modelo', { required: true, maxLength: 50 }),
      number('year', 'Año', { required: true, min: 1980, max: 2100, decimals: 0, plain: true }),
      text('circulationCardNumber', 'Tarjeta de circulación', { required: true, maxLength: 30 }),
      text('trailerPlates', 'Placas del remolque', { maxLength: 15 }),
      text('trailerCirculationCardNumber', 'Tarjeta de circulación del remolque', { maxLength: 30 }),
    ],
    columns: ['plates', 'brand', 'model', 'year', 'supplierId', 'trailerPlates'],
    filters: [{ key: 'supplierId' }, { key: 'brand' }, { key: 'year' }],
    defaultSort: { key: 'plates', dir: 'asc' },
    display: (r) => String(r.plates ?? `#${r.id}`),
  },
  {
    key: 'evaluaciones-proveedores',
    icon: 'star',
    group: 'Comercial',
    title: 'Evaluaciones de proveedores',
    singular: 'evaluación',
    description: 'Calificaciones de calidad, precio y productividad.',
    fields: [
      ref('supplierId', 'Proveedor', { ref: 'proveedores', required: true }),
      date('evaluationDate', 'Fecha de evaluación', { required: true }),
      number('qualityScore', 'Calidad (1-5)', { required: true, min: 1, max: 5, decimals: 0, plain: true }),
      number('priceScore', 'Precio (1-5)', { required: true, min: 1, max: 5, decimals: 0, plain: true }),
      number('productivityScore', 'Productividad (1-5)', { required: true, min: 1, max: 5, decimals: 0, plain: true }),
      text('evaluatedBy', 'Evaluado por', { required: true, maxLength: 150 }),
      textarea('comments', 'Comentarios', { maxLength: 1000 }),
    ],
    columns: ['supplierId', 'evaluationDate', 'qualityScore', 'priceScore', 'productivityScore', 'evaluatedBy'],
    filters: [{ key: 'supplierId' }, { key: 'evaluationDate', kind: 'dateRange' }],
    defaultSort: { key: 'evaluationDate', dir: 'desc' },
    display: (r, ctx) => `${ctx.label('proveedores', r.supplierId)} · ${r.evaluationDate}`,
  },
  {
    key: 'configuraciones',
    icon: 'settings',
    group: 'Configuración',
    title: 'Configuraciones',
    singular: 'configuración',
    description: 'Parámetros clave-valor del sistema.',
    hasActive: false,
    fields: [
      text('key', 'Clave', { required: true, maxLength: 100 }),
      textarea('value', 'Valor', { required: true, maxLength: 1000 }),
      text('description', 'Descripción', { maxLength: 250 }),
      date('updatedDate', 'Actualizada', { readOnly: true }),
    ],
    columns: ['key', 'value', 'description', 'updatedDate'],
    defaultSort: { key: 'key', dir: 'asc' },
    display: (r) => String(r.key ?? `#${r.id}`),
  },
]

export const CATALOG_GROUPS = ['Finanzas', 'Operaciones', 'Comercial', 'Configuración']

export const getCatalog = (key: string | undefined): CatalogDef | undefined =>
  CATALOGS.find((c) => c.key === key)
