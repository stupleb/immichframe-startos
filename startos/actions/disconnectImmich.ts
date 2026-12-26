import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import {
  clearImmichApprovalTask,
  connectionName,
  immichRunning,
  immichVersion,
  readSettings,
  revokeImmichAccess,
  withImmichDependency,
  writeSettings,
} from '../utils'

const { InputSpec, Value } = sdk

// Immich account ids are UUIDs.
const pendingRequest = 'pending'

const inputSpec = InputSpec.of({
  immichUserId: Value.dynamicSelect(async () => {
    const store = await storeJson.read().once()
    return {
      name: i18n('Immich account'),
      values: {
        ...Object.fromEntries(
          (store?.immichConnections ?? []).map((c) => [
            c.immichUserId,
            connectionName(c),
          ]),
        ),
        ...(store?.immichRequest && {
          [pendingRequest]: [
            i18n('Request waiting for approval'),
            store.immichRequest.label,
          ]
            .filter(Boolean)
            .join(': '),
        }),
      },
      default: null,
    }
  }),
})

export const disconnectImmich = sdk.Action.withInput(
  'disconnect-immich',

  async ({ effects }) => ({
    name: i18n('Disconnect Immich'),
    description: i18n(
      'Remove an Immich account from every slideshow, or withdraw a request still waiting for approval in Immich. The key ImmichFrame used for an account from Immich on this server is deleted.',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n('Immich'),
    visibility: (await storeJson
      .read((s) => s.immichConnections.length > 0 || !!s.immichRequest)
      .const(effects))
      ? 'enabled'
      : 'hidden',
  }),

  inputSpec,

  async () => ({}),

  async ({ effects, input }) => {
    const store = await storeJson.read().once()
    if (!store) throw new Error(i18n('That Immich account is not connected'))
    const connection = store.immichConnections.find(
      (c) => c.immichUserId === input.immichUserId,
    )
    const apiKey =
      connection?.apiKey ??
      (input.immichUserId === pendingRequest
        ? store.immichRequest?.apiKey
        : null)
    if (!apiKey) throw new Error(i18n('That Immich account is not connected'))
    // An uninstalled Immich took its keys with it, and a key made on a server elsewhere is its owner's to delete.
    if (!connection?.serverUrl && (await immichVersion(effects).once())) {
      if (!(await immichRunning(effects)))
        throw new Error(i18n('Start Immich first'))
      await withImmichDependency(effects, true, async () => {
        for (const key of [apiKey, ...(connection?.replacedKeys ?? [])])
          await revokeImmichAccess(effects, key)
      })
    }

    if (!connection) {
      await clearImmichApprovalTask(effects)
      await storeJson.merge(effects, { immichRequest: null })
      return {
        version: '1',
        title: i18n('Request Withdrawn'),
        message: i18n('ImmichFrame no longer asks you to approve its request.'),
        result: null,
      }
    }

    for (const { port, adminPassword } of store.slideshows) {
      if (!adminPassword) continue
      const settings = await readSettings(port, adminPassword)
      const keys = [apiKey, ...connection.replacedKeys]
      if (!settings.Accounts.some((a) => keys.includes(a.apiKey))) continue
      await writeSettings(port, adminPassword, {
        ...settings,
        Accounts: settings.Accounts.filter((a) => !keys.includes(a.apiKey)),
      })
    }
    await storeJson.update(
      effects,
      (s) =>
        s && {
          ...s,
          immichConnections: s.immichConnections.filter(
            (c) => c.immichUserId !== connection.immichUserId,
          ),
          slideshows: s.slideshows.map((sl) => ({
            ...sl,
            accounts: sl.accounts.filter((a) => a !== connection.immichUserId),
          })),
        },
    )
    return {
      version: '1',
      title: i18n('Immich Disconnected'),
      message: connection.serverUrl
        ? i18n(
            'No slideshow shows ${email}’s photos any more. To retire the key ImmichFrame used, delete it in that Immich account, under Account Settings → API Keys.',
            { email: connectionName(connection) },
          )
        : i18n(
            'No slideshow shows ${email}’s photos any more, and the key ImmichFrame used is deleted from Immich.',
            { email: connection.email },
          ),
      result: null,
    }
  },
)
