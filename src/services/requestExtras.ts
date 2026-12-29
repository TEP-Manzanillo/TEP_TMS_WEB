import type { IconName } from '../components/Icon'

/** Mismos valores que ServiceRequestDocumentType en la API. */
export const DOCUMENT_KINDS: Array<{ value: number; label: string; icon: IconName }> = [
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
/** Obligatorio para finalizar la orden. */
export const POD_DOCUMENT = 5
/** Tipos que piden un texto para identificar el archivo (lo que se escribe en la descripción). */
export const DESCRIBED_DOCUMENTS: Record<number, string> = {
  [OTHER_DOCUMENT]: 'Describe el documento',
  15: 'Nombre del operador',
  16: 'Nombre del operador',
}
/** POD, foto de entrega y captura GPS: se pueden subir varios archivos a la vez. */
export const MULTI_FILE_DOCUMENTS = [5, 6, 7]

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
