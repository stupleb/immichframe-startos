import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '1.0.41.0:0',
  releaseNotes: {
    en_US:
      'Updated ImmichFrame to 1.0.41.0, which needs Immich 4.0.0 or newer. Update Immich first on every server your slideshows show photos from.',
    es_ES:
      'ImmichFrame actualizado a 1.0.41.0, que necesita Immich 4.0.0 o posterior. Actualiza primero Immich en cada servidor del que tus presentaciones muestran fotos.',
    de_DE:
      'ImmichFrame auf 1.0.41.0 aktualisiert, das Immich 4.0.0 oder neuer braucht. Aktualisiere zuerst Immich auf jedem Server, von dem deine Diashows Fotos zeigen.',
    pl_PL:
      'Zaktualizowano ImmichFrame do wersji 1.0.41.0, która wymaga Immich 4.0.0 lub nowszego. Najpierw zaktualizuj Immich na każdym serwerze, z którego pochodzą zdjęcia w twoich pokazach slajdów.',
    fr_FR:
      "ImmichFrame mis à jour vers la version 1.0.41.0, qui nécessite Immich 4.0.0 ou une version plus récente. Mettez d'abord Immich à jour sur chaque serveur dont vos diaporamas affichent les photos.",
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
