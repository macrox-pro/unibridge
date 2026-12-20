import type { UnibridgeUser } from '@unibridge/core'
import { useState } from 'react'

function displayName(user: UnibridgeUser): string | undefined {
  const parts = [user.firstName, user.lastName].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0,
  )
  if (parts.length > 0) return parts.join(' ')
  if (typeof user.username === 'string' && user.username.length > 0) return `@${user.username}`
  return undefined
}

function initials(user: UnibridgeUser): string {
  const first = user.firstName?.trim().charAt(0)
  const last = user.lastName?.trim().charAt(0)
  if (first || last) return `${first ?? ''}${last ?? ''}`.toUpperCase()
  const fromUsername = user.username?.trim().charAt(0)
  if (fromUsername) return fromUsername.toUpperCase()
  return user.id.trim().charAt(0).toUpperCase() || '?'
}

function extrasLine(user: UnibridgeUser, name: string | undefined): string | undefined {
  const bits: string[] = []
  if (user.username && name !== `@${user.username}`) bits.push(`@${user.username}`)
  if (user.languageCode) bits.push(user.languageCode)
  return bits.length > 0 ? bits.join(' · ') : undefined
}

export function SessionUserPlaque(props: { user: UnibridgeUser | undefined; onCopyId: (id: string) => void }) {
  const user = props.user
  const [photoFailed, setPhotoFailed] = useState(false)
  const id = typeof user?.id === 'string' && user.id.length > 0 ? user.id : undefined

  if (!user || !id) {
    return (
      <p data-testid="launch-user" className="text-sm text-mist-600 dark:text-mist-400">
        There is no mini-app user.
      </p>
    )
  }

  const name = displayName(user)
  const extras = extrasLine(user, name)
  const photoUrl =
    typeof user.photoUrl === 'string' && user.photoUrl.length > 0 && !photoFailed ? user.photoUrl : undefined

  return (
    <div
      data-testid="launch-user"
      className="flex items-center gap-3 rounded-lg border border-mist-200 bg-mist-50/80 px-3 py-2.5 dark:border-mist-800 dark:bg-mist-950/50"
    >
      {photoUrl ? (
        <img
          data-testid="launch-user-avatar"
          src={photoUrl}
          alt=""
          className="h-12 w-12 shrink-0 rounded-full object-cover"
          onError={() => setPhotoFailed(true)}
        />
      ) : (
        <div
          data-testid="launch-user-avatar"
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-200"
        >
          {initials(user)}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <button
          type="button"
          data-testid="copy-user-id"
          title="Copy user id"
          aria-label="Copy user id"
          onClick={() => props.onCopyId(id)}
          className="block max-w-full cursor-pointer truncate text-left font-mono text-[9px] font-semibold tracking-tight text-mist-950 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:text-mist-50 dark:hover:text-sky-300 dark:focus-visible:outline-sky-400"
        >
          <span data-testid="launch-user-id">{id}</span>
        </button>
        {name ? (
          <p data-testid="launch-user-name" className="mt-0.5 truncate text-sm text-mist-700 dark:text-mist-300">
            {name}
          </p>
        ) : null}
        {extras ? (
          <p data-testid="launch-user-extras" className="mt-0.5 truncate text-xs text-mist-500 dark:text-mist-400">
            {extras}
          </p>
        ) : null}
      </div>
    </div>
  )
}
