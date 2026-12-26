import { ExtendedVersion, Version } from '@start9labs/start-sdk'
import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import {
  connectionName,
  externalConnectionId,
  externalKeyOwner,
  immichMinVersion,
  slideshowName,
} from '../utils'

const { InputSpec, Value } = sdk

const immichMinRelease = ExtendedVersion.parse(immichMinVersion).upstream

const inputSpec = InputSpec.of({
  serverUrl: Value.text({
    name: i18n('Immich Server Address'),
    description: i18n(
      'The address of an Immich server elsewhere, as ImmichFrame can reach it, like https://photos.example.com. It must run Immich ${version} or newer.',
      { version: immichMinRelease.toString() },
    ),
    required: true,
    default: null,
    placeholder: 'https://photos.example.com',
    inputmode: 'url',
    patterns: [
      {
        regex: '^https?://[^\\s/?#<>]+(/[^\\s?#<>]*)?$',
        description: i18n(
          'Must be an address starting with http:// or https://',
        ),
      },
    ],
  }),
  apiKey: Value.text({
    name: i18n('API Key'),
    description: i18n(
      'A key made in that Immich account, under Account Settings → API Keys, with the permissions ImmichFrame’s configuration reference lists. Add user.read so ImmichFrame can read the account’s email.',
    ),
    required: true,
    default: null,
    masked: true,
    patterns: [
      { regex: '^[!-~]+$', description: i18n('Cannot contain spaces') },
    ],
  }),
  name: Value.text({
    name: i18n('Name'),
    description: i18n(
      'What Manage Slideshows calls this account. Leave it empty to use the account’s email, which needs a key with user.read.',
    ),
    required: false,
    default: null,
    maxLength: 64,
    patterns: [
      { regex: '^[^<>]*$', description: i18n('Cannot contain < or >') },
    ],
  }),
  slideshows: Value.dynamicMultiselect(async () => {
    const slideshows = (await storeJson.read((s) => s.slideshows).once()) ?? []
    return {
      name: i18n('Show on'),
      description: i18n('The slideshows that show this account’s photos.'),
      values: Object.fromEntries(
        slideshows.map((s) => [s.id, slideshowName(s.name)]),
      ),
      default: slideshows.length === 1 ? [slideshows[0].id] : [],
      minLength: 1,
    }
  }),
})

export const addExternalImmich = sdk.Action.withInput(
  'add-external-immich',

  async () => ({
    name: i18n('Add External Immich'),
    description: i18n(
      'Let slideshows show one person’s photos from an Immich server elsewhere, with an API key you made there. Run it once for each person. Adding an account again replaces its key and keeps its slideshow settings.',
    ),
    warning: null,
    allowedStatuses: 'only-running',
    group: i18n('Immich'),
    visibility: 'enabled',
  }),

  inputSpec,

  async () => ({}),

  async ({ effects, input }) => {
    const serverUrl = input.serverUrl.trim().replace(/\/+$/, '')
    const apiKey = input.apiKey.trim()
    const name = input.name?.trim() || null
    const store = await storeJson.read().once()
    const slideshows = input.slideshows.filter((id) =>
      store?.slideshows.some((s) => s.id === id),
    )
    if (!store || !slideshows.length)
      throw new Error(i18n('Choose at least one slideshow'))

    const server: {
      major: number
      minor: number
      patch: number
      prerelease?: string | null
    } | null = await fetch(`${serverUrl}/api/server/version`, {
      signal: AbortSignal.timeout(15_000),
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
    const running =
      server &&
      [server.major, server.minor, server.patch].every(Number.isInteger) &&
      new Version(
        [server.major, server.minor, server.patch],
        server.prerelease ? [server.prerelease] : [],
      )
    // A pre-release of the minimum compares lower, so it is refused too, as ImmichFrame does.
    if (running && running.compare(immichMinRelease) === 'less')
      throw new Error(
        i18n(
          'That server runs Immich ${version}. ImmichFrame needs Immich ${minimum} or newer.',
          { version: running.toString(), minimum: immichMinRelease.toString() },
        ),
      )

    const owner = await externalKeyOwner(serverUrl, apiKey)
    if (!owner && !name)
      throw new Error(
        i18n(
          'This key cannot read its account’s email. Enter a name, or add user.read to the key.',
        ),
      )
    // A key that cannot say whose it is counts as an account of its own.
    const immichUserId = externalConnectionId(serverUrl, owner?.id ?? apiKey)
    // A new key for an account already here takes over that account's entry, filters included.
    const replaced = store.immichConnections.find(
      (c) => c.immichUserId === immichUserId,
    )
    const connection = {
      immichUserId,
      email: name ?? owner!.email,
      apiKey,
      serverUrl,
      replacedKeys:
        replaced && replaced.apiKey !== apiKey
          ? [...replaced.replacedKeys, replaced.apiKey]
          : (replaced?.replacedKeys ?? []),
    }

    await storeJson.update(
      effects,
      (s) =>
        s && {
          ...s,
          immichConnections: [
            ...s.immichConnections.filter(
              (c) => c.immichUserId !== connection.immichUserId,
            ),
            connection,
          ],
          slideshows: s.slideshows.map((sl) =>
            slideshows.includes(sl.id) &&
            !sl.accounts.includes(connection.immichUserId)
              ? { ...sl, accounts: [...sl.accounts, connection.immichUserId] }
              : sl,
          ),
        },
    )

    return {
      version: '1',
      title: i18n('Immich Account Added'),
      message: i18n(
        'The slideshows you chose now show ${account}, with its whole library. Choose which of its photos on a slideshow’s Admin interface, and which slideshows show it in Manage Slideshows.',
        { account: connectionName(connection) },
      ),
      result: null,
    }
  },
)
