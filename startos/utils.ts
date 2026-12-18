import { ExtendedVersion, T, utils, VersionRange } from '@start9labs/start-sdk'
import { createHash, randomBytes } from 'crypto'
import {
  uiHostId as immichHostId,
  uiPort as immichPort,
} from 'immich-startos/startos/utils'
import { i18n } from './i18n'
import { sdk } from './sdk'

export const uiPort = 8080
// The first slideshow keeps the host and interface ids that domains and frames already point at.
export const mainSlideshowId = 'main'

export const slideshowIds = (id: string) =>
  id === mainSlideshowId
    ? { host: 'ui-multi', ui: 'ui', admin: 'admin', subpath: null }
    : {
        host: `slideshow-${id}`,
        ui: `ui-${id}`,
        admin: `admin-${id}`,
        subpath: `slideshows/${id}`,
      }

export const newSlideshowId = () =>
  utils.getDefaultString({ charset: 'a-z,0-9', len: 8 })

export const freePort = (used: number[]) => {
  let port = uiPort + 1
  while (used.includes(port)) port++
  return port
}

export const slideshowName = (name: string | null) =>
  name ? i18n('Slideshow (${name})', { name }) : i18n('Slideshow')

export const configPath = '/app/Config'
export const cachePath = '/app/ImageCache'

export const IMMICH_ID = 'immich'
export const immichMinVersion = '3.3.3:1'
export const immichVersionRange = `>=${immichMinVersion}`
// What ImmichFrame's docs list under API Key Permissions, plus user.read to learn which account Immich chose.
const immichKeyPermissions = [
  'album.read',
  'album.statistics',
  'asset.read',
  'asset.statistics',
  'asset.view',
  'face.read',
  'memory.read',
  'person.read',
  'person.statistics',
  'tag.read',
  'user.read',
]

type FrameAccount = Record<string, unknown> & {
  immichServerUrl: string
  apiKey: string
  albums?: string[] | null
}
type FrameSettings = {
  General: Record<string, unknown> & { authenticationSecret?: string | null }
  Accounts: FrameAccount[]
}

async function adminApi<R>(
  port: number,
  adminPassword: string,
  path: string,
  init: { method: 'GET' | 'PUT' | 'POST'; body?: unknown } = { method: 'GET' },
): Promise<R> {
  const res = await fetch(`http://127.0.0.1:${port}/api/Admin/${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${adminPassword}`,
      'Content-Type': 'application/json',
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(30_000),
  }).catch((cause) => {
    throw new Error(
      i18n(
        'A slideshow is not answering. Try again once ImmichFrame is running.',
      ),
      { cause },
    )
  })
  if (!res.ok)
    throw new Error(
      i18n('ImmichFrame refused the request: ${detail}', {
        detail: (await res.text()) || String(res.status),
      }),
    )
  return res.json()
}

export const readSettings = (port: number, adminPassword: string) =>
  adminApi<FrameSettings>(port, adminPassword, 'Settings')

export const writeSettings = (
  port: number,
  adminPassword: string,
  settings: FrameSettings,
) =>
  adminApi<{ warnings: string[] }>(port, adminPassword, 'Settings', {
    method: 'PUT',
    body: settings,
  })

export function immichVersion(effects: T.Effects) {
  return sdk.getServiceManifest(effects, IMMICH_ID, (m) => m?.version ?? null)
}

export function immichSupported(version: string) {
  return ExtendedVersion.parse(version).satisfies(
    VersionRange.parse(immichVersionRange),
  )
}

export function immichBridgeAddress(effects: T.Effects) {
  return sdk.host.getBridgeAddress(effects, {
    packageId: IMMICH_ID,
    hostId: immichHostId,
    internalPort: immichPort,
    ssl: false,
  })
}

export const immichUrl = (address: string) => `http://${address}`

// Immich's actions admit only a declared dependent. `keep` leaves Immich declared once fn succeeds.
export async function withImmichDependency<R>(
  effects: T.Effects,
  keep: boolean,
  fn: () => Promise<R>,
): Promise<R> {
  const previous = await effects.getDependencies()
  const declared = previous.some((d) => d.id === IMMICH_ID)
  if (!declared)
    await effects.setDependencies({
      dependencies: [
        ...previous,
        {
          id: IMMICH_ID,
          kind: 'running',
          versionRange: immichVersionRange,
          healthChecks: [],
        },
      ],
    })
  try {
    const result = await fn()
    if (!keep && !declared)
      await effects.setDependencies({ dependencies: previous })
    return result
  } catch (e) {
    if (!declared) await effects.setDependencies({ dependencies: previous })
    throw e
  }
}

export const immichRunning = async (effects: T.Effects) =>
  !!(await sdk.getStatus(effects, { packageId: IMMICH_ID }).once())?.started

export const newImmichKey = () => randomBytes(32).toString('base64url')

const immichKeyHash = (apiKey: string) =>
  createHash('sha256').update(apiKey).digest('hex')

// An account of an Immich server elsewhere carries that server's URL; one Connect Immich added has none.
export const connectionName = (c: {
  email: string
  serverUrl: string | null
}) => (c.serverUrl ? `${c.email} (${new URL(c.serverUrl).host})` : c.email)

// The albums other users shared with the key's account. null when Immich gives no usable answer.
export async function immichSharedAlbums(
  url: string,
  apiKey: string,
): Promise<string[] | null> {
  const res = await fetch(`${url}/api/albums?isOwned=false`, {
    headers: { 'x-api-key': apiKey },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (!res?.ok) return null
  const albums: unknown = await res.json().catch(() => null)
  if (!Array.isArray(albums)) return null
  return albums.map((a: { id: string }) => a.id.toLowerCase())
}

// Typed here: importing Immich's action would bundle its whole package.
const immichApproveAccess = { id: 'approve-access' } as {
  readonly id: 'approve-access'
  readonly _INPUT: { request: string; account: string | null }
}
const immichApprovalTask = 'immich-approve-access'

export const clearImmichApprovalTask = (effects: T.Effects) =>
  sdk.action.clearTask(effects, immichApprovalTask)

// An Immich whose form lacks noTask raises the approval task on its own page.
export async function requestImmichAccess(
  effects: T.Effects,
  request: { apiKey: string; label: string | null },
) {
  const res = await sdk.action.run({
    effects,
    packageId: IMMICH_ID,
    actionId: 'request-access',
    input: ({ spec }) => ({
      keyHash: immichKeyHash(request.apiKey),
      permissions: immichKeyPermissions,
      ...('label' in spec && request.label ? { label: request.label } : {}),
      ...('noTask' in spec ? { noTask: true } : {}),
    }),
  })
  const requestId =
    res?.version === '1' && res.result?.type === 'single'
      ? res.result.value
      : null
  if (!requestId) return
  await sdk.action.createTask(
    effects,
    IMMICH_ID,
    immichApproveAccess,
    'important',
    {
      reason: request.label
        ? i18n('Approve showing ${label}’s Immich photos on your slideshows', {
            label: request.label,
          })
        : i18n('Approve showing an Immich account’s photos on your slideshows'),
      replayId: immichApprovalTask,
      when: { condition: 'input-not-matches', once: true },
      input: {
        kind: 'partial',
        accept: [{ request: requestId }],
        set: {
          request: requestId,
          ...(request.label && { account: request.label }),
        },
      },
    },
  )
}

// With no key, Immich revokes every key and request ImmichFrame holds.
export async function revokeImmichAccess(
  effects: T.Effects,
  apiKey: string | null,
) {
  await sdk.action.run({
    effects,
    packageId: IMMICH_ID,
    actionId: 'revoke-access',
    input: () => ({ keyHash: apiKey === null ? null : immichKeyHash(apiKey) }),
  })
}

// Immich answers 401 both while the request is pending and after a denial.
export async function immichKeyOwner(
  url: string,
  apiKey: string,
): Promise<{ id: string; email: string } | 'unapproved' | 'no-answer'> {
  const res = await fetch(`${url}/api/users/me`, {
    headers: { 'x-api-key': apiKey },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (!res) return 'no-answer'
  if (res.status === 401) return 'unapproved'
  if (!res.ok)
    throw new Error(
      i18n('Immich answered ${status}', { status: String(res.status) }),
    )
  return res.json()
}

// Whose key this is on an Immich server elsewhere. null when the key works but lacks user.read.
export async function externalKeyOwner(
  url: string,
  apiKey: string,
): Promise<{ id: string; email: string } | null> {
  const res = await fetch(`${url}/api/users/me`, {
    headers: { 'x-api-key': apiKey },
    signal: AbortSignal.timeout(15_000),
  }).catch((cause) => {
    throw new Error(
      i18n('ImmichFrame cannot reach an Immich server at ${url}', { url }),
      { cause },
    )
  })
  if (res.status === 401)
    throw new Error(i18n('That Immich server does not accept the API key'))
  if (res.status === 403) return null
  const owner: unknown = res.ok ? await res.json().catch(() => null) : null
  if (
    !owner ||
    typeof owner !== 'object' ||
    typeof (owner as { id?: unknown }).id !== 'string' ||
    typeof (owner as { email?: unknown }).email !== 'string'
  )
    throw new Error(
      i18n('ImmichFrame cannot reach an Immich server at ${url}', { url }),
    )
  return owner as { id: string; email: string }
}

// Stable for one account of one server, and never an Immich user id, so it cannot collide with an account Connect Immich added.
export const externalConnectionId = (url: string, account: string) =>
  `external-${createHash('sha256').update(`${url}\n${account}`).digest('hex').slice(0, 16)}`
