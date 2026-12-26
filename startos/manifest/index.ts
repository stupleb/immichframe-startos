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
        dockerTag:
          'ghcr.io/immichframe/immichframe:v1.0.41.0@sha256:207b342bdc762358308fa73d0491e9b1c3fcf256d70701c01525f1db04975848',
      },
      arch: ['x86_64', 'aarch64'],
    },
  },
})
