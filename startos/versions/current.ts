import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '1.0.41.0:1',
  releaseNotes: {
    en_US:
      'A slideshow with more than one Immich account no longer fails to load about one photo in a hundred. Also updates ImmichFrame to 1.0.41.0, which needs Immich 4.0.0 or newer: update Immich first on every server your slideshows show photos from.',
    es_ES:
      'Una presentación con más de una cuenta de Immich ya no falla al cargar aproximadamente una foto de cada cien. Además, actualiza ImmichFrame a 1.0.41.0, que necesita Immich 4.0.0 o posterior: actualiza primero Immich en cada servidor del que tus presentaciones muestran fotos.',
    de_DE:
      'Eine Diashow mit mehr als einem Immich-Konto scheitert nicht mehr bei etwa einem von hundert Fotos am Laden. Aktualisiert außerdem ImmichFrame auf 1.0.41.0, das Immich 4.0.0 oder neuer braucht: Aktualisiere zuerst Immich auf jedem Server, von dem deine Diashows Fotos zeigen.',
    pl_PL:
      'Pokaz slajdów z więcej niż jednym kontem Immich nie ma już problemu z wczytaniem mniej więcej jednego zdjęcia na sto. Aktualizuje też ImmichFrame do wersji 1.0.41.0, która wymaga Immich 4.0.0 lub nowszego: najpierw zaktualizuj Immich na każdym serwerze, z którego pochodzą zdjęcia w twoich pokazach slajdów.',
    fr_FR:
      "Un diaporama avec plus d'un compte Immich n'échoue plus à charger environ une photo sur cent. Met aussi à jour ImmichFrame vers la version 1.0.41.0, qui nécessite Immich 4.0.0 ou une version plus récente : mettez d'abord Immich à jour sur chaque serveur dont vos diaporamas affichent les photos.",
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
