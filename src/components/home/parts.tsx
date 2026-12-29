import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { card, cardTitle } from '../ui'

/** Indicador; con `to` lleva a la pantalla donde se atiende. */
export function Stat({ label, value, to, alert }: { label: string; value: ReactNode; to?: string; alert?: boolean }) {
  const content = (
    <>
      <span className="block text-sm font-bold text-muted">{label}</span>
      <span className={`block font-heading text-3xl font-extrabold ${alert ? 'text-danger-ink' : ''}`}>{value}</span>
    </>
  )
  const box = 'block animate-rise rounded-card bg-surface p-5'
  return to ? (
    <Link to={to} className={`${box} transition hover:-translate-y-px`}>
      {content}
    </Link>
  ) : (
    <div className={box}>{content}</div>
  )
}

export const Stats = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
)

export interface Item {
  key: string | number
  title: string
  detail: string
  to?: string
  tag?: { text: string; tone: string }
}

const MAX_ITEMS = 6

/** Lista corta de pendientes; `items` en null = todavía cargando. */
export function ListCard({ title, items, empty }: { title: string; items: Item[] | null; empty: string }) {
  return (
    <section className={`${card} animate-rise`}>
      <h2 className={cardTitle}>{title}</h2>
      {items === null ? (
        <p className="mt-4 text-muted">Cargando…</p>
      ) : items.length === 0 ? (
        <p className="mt-4 text-muted">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {items.slice(0, MAX_ITEMS).map((item) => {
            const row = (
              <div className="flex min-h-11 items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-bold">{item.title}</span>
                  <span className="block truncate text-sm text-muted">{item.detail}</span>
                </span>
                {item.tag && (
                  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${item.tag.tone}`}>{item.tag.text}</span>
                )}
              </div>
            )
            return <li key={item.key}>{item.to ? <Link to={item.to} className="block hover:bg-surface-2">{row}</Link> : row}</li>
          })}
        </ul>
      )}
      {items !== null && items.length > MAX_ITEMS && (
        <p className="mt-2 text-sm font-semibold text-muted">y {items.length - MAX_ITEMS} más</p>
      )}
    </section>
  )
}

export const Lists = ({ children }: { children: ReactNode }) => (
  <div className="grid items-start gap-4 lg:grid-cols-2">{children}</div>
)

export function LoadError({ errors }: { errors: (string | null)[] }) {
  const message = errors.find(Boolean)
  return message ? (
    <p role="alert" className="rounded-block bg-danger-tint px-5 py-3 text-sm font-bold text-danger-ink">
      {message}
    </p>
  ) : null
}
