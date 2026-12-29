// Clases compartidas del diseño (botones, campos, tarjetas). Ver CLAUDE.md.

const buttonBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 font-bold transition hover:-translate-y-px disabled:pointer-events-none disabled:opacity-50'

/** Acción principal de la pantalla (naranja TEP). */
export const btnAccent = `${buttonBase} bg-accent text-white hover:bg-accent-dark`

export const btnPrimary = `${buttonBase} bg-primary text-white hover:bg-primary-dark`

export const btnGhost = `${buttonBase} border border-line bg-surface text-primary hover:bg-surface-2`

/** Acciones destructivas (desactivar / eliminar). */
export const btnDanger = `${buttonBase} bg-danger text-white hover:bg-danger-ink`

export const fieldLabel = 'mb-2 block text-sm font-bold text-ink'

export const fieldBase =
  'w-full border border-line bg-surface px-4 text-ink placeholder:text-muted disabled:bg-surface-2 disabled:opacity-100'

export const card = 'rounded-card bg-surface p-6 sm:p-8'

export const cardTitle = 'font-heading text-xl font-extrabold text-ink'
