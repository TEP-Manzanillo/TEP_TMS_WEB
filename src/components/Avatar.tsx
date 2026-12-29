const SIZES = {
  sm: 'size-11 text-base',
  lg: 'size-36 text-4xl',
} as const

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
}

export default function Avatar({
  src,
  name,
  size = 'sm',
}: {
  src: string | null
  name: string
  size?: keyof typeof SIZES
}) {
  const box = `${SIZES[size]} shrink-0 rounded-full`

  if (src) {
    return <img src={src} alt={`Foto de ${name}`} className={`${box} object-cover`} />
  }

  return (
    <span
      className={`${box} inline-flex items-center justify-center bg-tint-blue font-heading font-extrabold text-primary`}
      aria-hidden="true"
    >
      {initialsOf(name) || '?'}
    </span>
  )
}
