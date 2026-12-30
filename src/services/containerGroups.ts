import { isValidContainerNumber } from './containerNumber'
import { newContainer } from './serviceLines'
import type { ContainerForm } from './serviceLines'

export const MAX_CONTAINERS = 200

/** Datos que comparten los contenedores de un grupo. Los grupos solo existen en pantalla: se guarda una fila por contenedor. */
export interface GroupForm {
  key: string
  isLooseCargo: boolean
  containerTypeId: string
  weightKg: string
  cargoTypeId: string
  lengthM: string
  widthM: string
  heightM: string
}

export type ContainerStatus = 'valid' | 'invalid' | 'missing'

export const containerStatus = (c: ContainerForm): ContainerStatus =>
  c.isLooseCargo ? 'valid' : !c.number ? 'missing' : isValidContainerNumber(c.number) ? 'valid' : 'invalid'

export const newGroup = (): GroupForm => ({
  key: crypto.randomUUID(),
  isLooseCargo: false,
  containerTypeId: '',
  weightKg: '',
  cargoTypeId: '',
  lengthM: '',
  widthM: '',
  heightM: '',
})

const shared = ({ isLooseCargo, containerTypeId, cargoTypeId, lengthM, widthM, heightM }: GroupForm) => ({
  isLooseCargo,
  containerTypeId,
  cargoTypeId,
  lengthM,
  widthM,
  heightM,
})

/** Fila nueva con los datos del grupo. */
export const groupRow = (group: GroupForm, number = ''): ContainerForm => ({
  ...newContainer(),
  ...shared(group),
  groupKey: group.key,
  weightKg: group.weightKg,
  number,
})

/** Aplica un cambio del grupo a sus filas; el peso no pisa el de las filas editadas a mano. */
export const applyGroup = (rows: ContainerForm[], group: GroupForm): ContainerForm[] =>
  rows.map((row) =>
    row.groupKey === group.key ? { ...row, ...shared(group), weightKg: row.weightEdited ? row.weightKg : group.weightKg } : row,
  )

/** Reconstruye los grupos de un borrador guardado: mismo modo, tipo, carga y medidas; el peso es el más repetido. */
export function toGroups(saved: ContainerForm[]): { groups: GroupForm[]; containers: ContainerForm[] } {
  const byKind = Map.groupBy(saved, (c) =>
    [c.isLooseCargo, c.containerTypeId, c.cargoTypeId, c.lengthM, c.widthM, c.heightM].join('|'),
  )
  const groups: GroupForm[] = []
  const containers = [...saved]

  for (const rows of byKind.values()) {
    const counts = Map.groupBy(rows, (r) => r.weightKg)
    const [weightKg] = [...counts].sort((a, b) => b[1].length - a[1].length)[0]
    const { isLooseCargo, containerTypeId, cargoTypeId, lengthM, widthM, heightM } = rows[0]
    const group = { ...newGroup(), isLooseCargo, containerTypeId, cargoTypeId, lengthM, widthM, heightM, weightKg }
    groups.push(group)
    // Se conserva el orden original: los servicios apuntan a los contenedores por posición.
    for (const row of rows) containers[saved.indexOf(row)] = { ...row, groupKey: group.key, weightEdited: row.weightKg !== weightKg }
  }

  return { groups: groups.length ? groups : [newGroup()], containers }
}

/** Peso total en kg; las filas sin peso cuentan como cero. */
export const totalWeight = (rows: ContainerForm[]) => rows.reduce((sum, r) => sum + (Number(r.weightKg) || 0), 0)

export const formatWeight = (kg: number) => `${kg.toLocaleString('es-MX', { maximumFractionDigits: 2 })} kg`

/** "40HC" → "40' HC"; otros códigos (como Isotanque) quedan igual. */
export const typeLabel = (code: string) => code.replace(/^(\d{2})([A-Z]+)$/, "$1' $2")
