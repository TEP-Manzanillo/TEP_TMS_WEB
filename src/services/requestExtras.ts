import type { IconName } from '../components/Icon'

/** Mismos valores que ServiceRequestDocumentType en la API. */
export const DOCUMENT_KINDS: Array<{ value: number; label: string; icon: IconName }> = [
  { value: 17, label: 'Constancia de situación fiscal', icon: 'file' },
  { value: 18, label: 'Opinión de cumplimiento (vigente)', icon: 'file' },
  { value: 19, label: 'Comprobante de domicilio (vigente)', icon: 'pin' },
  { value: 20, label: 'Carátula bancaria', icon: 'tag' },
  { value: 21, label: 'Acta constitutiva', icon: 'list' },
  { value: 22, label: 'Identificación del representante legal', icon: 'idCard' },
  { value: 1, label: 'DODA', icon: 'file' },
  { value: 2, label: 'Pedimento', icon: 'file' },
  { value: 3, label: 'Cita', icon: 'bell' },
  { value: 4, label: 'Carta porte', icon: 'truck' },
  { value: 5, label: 'POD (evidencia de entrega)', icon: 'box' },
  { value: 6, label: 'Foto de entrega', icon: 'eye' },
  { value: 7, label: 'Captura GPS', icon: 'pin' },
  { value: 8, label: 'EIR de entrada', icon: 'list' },
  { value: 9, label: 'EIR de salida', icon: 'list' },
  { value: 10, label: 'Certificado de lavado', icon: 'star' },
  { value: 11, label: 'Factura de proveedor (PDF)', icon: 'tag' },
  { value: 12, label: 'Factura de proveedor (XML)', icon: 'tag' },
  { value: 13, label: 'Autorización de cargo', icon: 'idCard' },
  { value: 15, label: 'Licencia del operador', icon: 'idCard' },
  { value: 16, label: 'INE del operador', icon: 'idCard' },
  { value: 14, label: 'Otro', icon: 'file' },
]
export const OTHER_DOCUMENT = 14
/** Información del cliente: es lo único que Comercial sube y quita. Las dos últimas son de persona moral. */
export const CLIENT_DOCUMENTS = [17, 18, 19, 20, 21, 22]
/** Los propios de cada solicitud. */
export const REQUEST_DOCUMENTS = DOCUMENT_KINDS.map((k) => k.value).filter((value) => !CLIENT_DOCUMENTS.includes(value))
/** Los que se piden a todos; si faltan solo se avisa. */
export const REQUIRED_CLIENT_DOCUMENTS = [17, 18, 19, 20]
/** Obligatorio para finalizar la orden. */
export const POD_DOCUMENT = 5
/** Tipos que piden un texto para identificar el archivo (lo que se escribe en la descripción). */
export const DESCRIBED_DOCUMENTS: Record<number, string> = {
  [OTHER_DOCUMENT]: 'Describe el documento',
  15: 'Nombre del operador',
  16: 'Nombre del operador',
}
/** POD, foto de entrega y captura GPS acumulan archivos; los demás se reemplazan. */
export const MULTI_FILE_DOCUMENTS = [5, 6, 7]

/** Avisos de los documentos del cliente: obligatorios que faltan y los que toca renovar. */
export function clientDocumentWarnings(documents: RequestDocument[]): string[] {
  const names = (types: number[]) => DOCUMENT_KINDS.filter((k) => types.includes(k.value)).map((k) => k.label).join(', ')
  const missing = REQUIRED_CLIENT_DOCUMENTS.filter((type) => !documents.some((d) => d.type === type))
  const renew = documents.filter((d) => d.needsRenewal).map((d) => d.type)
  return [
    ...(missing.length ? [`Faltan documentos del cliente: ${names(missing)}.`] : []),
    ...(renew.length ? [`Toca renovar (febrero): ${names(renew)}.`] : []),
  ]
}

export const CHARGE_TYPES = [
  { value: 1, label: 'Estadía' },
  { value: 2, label: 'Reexpedición' },
  { value: 3, label: 'Cambio de domicilio' },
  { value: 4, label: 'Otro' },
]
export const OTHER_CHARGE = 4

export interface RequestDocument {
  id: number
  type: number
  fileName: string
  contentType: string
  sizeBytes: number
  description: string | null
  createdBy: string | null
  createdDate: string
  /** Solo documentos del cliente: toca renovarlo (febrero). */
  needsRenewal?: boolean
}

export interface AdditionalCharge {
  id: number
  type: number
  description: string | null
  quantity: number
  unitAmount: number
  total: number
  currency: number
  isTepFault: boolean
  authorizedBy: string | null
  authorizedDate: string | null
  notes: string | null
}

export interface RequestLog {
  id: number
  message: string
  createdBy: string
  createdDate: string
}
