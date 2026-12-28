import { setupManifest } from '@start9labs/start-sdk'
import { long, short } from './i18n'

export const manifest = setupManifest({
  id: 'immichframe',
  title: 'ImmichFrame',
  license: 'GPL-3.0',
  packageRepo: 'https://github.com/stupleb/immichframe-startos',
  upstreamRepo: 'https://github.com/immichFrame/ImmichFrame',
  marketingUrl: 'https://immichframe.dev',
  donationUrl: null,
  description: { short, long },
  volumes: ['startos', 'config', 'cache'],
  images: {
    immichframe: {
      source: {
        // Built from the ImmichFrame submodule with patches/ applied. VERSION is the submodule's tag without its v.
        dockerBuild: { buildArgs: { VERSION: '1.0.41.0' } },
      },
      arch: ['x86_64', 'aarch64'],
    },
  },
})
