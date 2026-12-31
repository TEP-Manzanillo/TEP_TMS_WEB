import type { LineContainer } from './requests'

export interface Quote {
  id: number
  supplierId: number
  supplierName: string
  amount: number
  currency: number
  notes: string | null
  isSelected: boolean
  /** MXN por USD; null si el presupuesto no se convirtió. */
  exchangeRate: number | null
  overBudgetReason: string | null
  differenceAmount: number
  differencePercent: number
  qualityAverage: number | null
  priceAverage: number | null
  productivityAverage: number | null
  evaluationCount: number
}

export const LOG_TYPES = [
  { value: 1, label: 'Información' },
  { value: 2, label: 'Estado' },
  { value: 3, label: 'Incidente' },
]

export const LOG_TONE: Record<number, string> = {
  1: 'bg-tint-blue text-primary-dark',
  2: 'bg-surface-2 text-muted',
  3: 'bg-danger-tint text-danger-ink',
}

export interface TripLog {
  id: number
  type: number
  message: string
  createdBy: string
  createdDate: string
}

export interface Trip {
  id: number
  number: number
  supplierId: number
  unitId: number
  unitPlates: string
  driverName: string
  startedDate: string | null
  endedDate: string | null
  planas: number
  containers: LineContainer[]
  logs: TripLog[]
}

export function tripState(trip: Trip): { label: string; tone: string } {
  if (trip.endedDate) return { label: 'Finalizado', tone: 'bg-ok-tint text-ok-ink' }
  if (trip.startedDate) return { label: 'En tránsito', tone: 'bg-warn-tint text-warn-ink' }
  return { label: 'Sin iniciar', tone: 'bg-surface-2 text-muted' }
}
