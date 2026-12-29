import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useMsal } from '@azure/msal-react'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'
import { btnAccent, btnGhost, card, cardTitle } from '../components/ui'
import {
  PROFILE_IMAGE_ACCEPT,
  removeProfileImage,
  saveProfileImage,
  useProfileImage,
} from '../services/profileImage'

export default function Profile() {
  const { accounts } = useMsal()
  const account = accounts[0]
  const image = useProfileImage(account?.localAccountId)
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!account) return null

  const displayName = account.name ?? account.username

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // permite volver a elegir el mismo archivo
    if (!file) return

    setBusy(true)
    setError(null)
    try {
      await saveProfileImage(account.localAccountId, file)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la imagen.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="animate-rise px-2 font-heading text-3xl font-extrabold">Mi perfil</h1>

      <section className={`${card} animate-rise`} style={{ animationDelay: '50ms' }}>
        <h2 className={cardTitle}>Imagen de usuario</h2>
        <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
          <Avatar src={image} name={displayName} size="lg" />

          <div className="flex flex-col items-center gap-3 sm:items-start">
            <p className="text-sm text-muted">
              PNG, JPG o WebP de hasta 5 MB. Se recorta en cuadrado y se ajusta a 256 px.
            </p>

            <input
              ref={inputRef}
              type="file"
              accept={PROFILE_IMAGE_ACCEPT}
              onChange={handleFile}
              className="hidden"
            />

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
                className={btnAccent}
              >
                <Icon name="upload" />
                {busy ? 'Procesando…' : image ? 'Cambiar imagen' : 'Cargar imagen'}
              </button>
              {image && (
                <button
                  type="button"
                  onClick={() => removeProfileImage(account.localAccountId)}
                  disabled={busy}
                  className={btnGhost}
                >
                  <Icon name="trash" />
                  Quitar
                </button>
              )}
            </div>

            {error && (
              <p role="alert" className="text-sm font-bold text-danger-ink">
                {error}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className={`${card} animate-rise`} style={{ animationDelay: '100ms' }}>
        <h2 className={cardTitle}>Datos de la cuenta</h2>
        <dl className="mt-4 divide-y divide-line">
          {(
            [
              ['Nombre', account.name],
              ['Correo', account.username],
            ] as Array<[string, string | undefined]>
          )
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="text-muted">{label}</dt>
                <dd className="break-all text-right font-bold">{value}</dd>
              </div>
            ))}
        </dl>
        <p className="mt-2 text-sm text-muted">
          Estos datos vienen de tu cuenta corporativa y no se editan aquí.
        </p>
      </section>
    </div>
  )
}
