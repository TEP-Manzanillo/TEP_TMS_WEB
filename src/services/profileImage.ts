import { useLocalValue, writeLocal } from './localStore'

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024
const OUTPUT_SIZE = 256

export const PROFILE_IMAGE_ACCEPT = ACCEPTED_TYPES.join(',')

const keyFor = (accountId: string) => `tep.profileImage.${accountId}`

/** Imagen de perfil (data URL) del usuario, o null si no hay. */
export function useProfileImage(accountId: string | undefined): string | null {
  const stored = useLocalValue(accountId ? keyFor(accountId) : '')
  return accountId ? stored : null
}

/** Valida, recorta al centro (cuadrada) y reduce la imagen antes de guardarla. */
export async function saveProfileImage(accountId: string, file: File): Promise<void> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error('Formato no válido. Usa una imagen PNG, JPG o WebP.')
  }
  if (file.size > MAX_BYTES) {
    throw new Error('La imagen supera los 5 MB.')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('No se pudo leer la imagen.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = OUTPUT_SIZE
  canvas.height = OUTPUT_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('No se pudo procesar la imagen.')
  }

  const side = Math.min(bitmap.width, bitmap.height)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    OUTPUT_SIZE,
    OUTPUT_SIZE,
  )
  bitmap.close()

  try {
    writeLocal(keyFor(accountId), canvas.toDataURL('image/jpeg', 0.85))
  } catch {
    throw new Error('No se pudo guardar la imagen en este navegador.')
  }
}

export function removeProfileImage(accountId: string): void {
  writeLocal(keyFor(accountId), null)
}
