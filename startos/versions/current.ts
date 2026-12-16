import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '1.0.40.0:1',
  releaseNotes: {
    en_US:
      'Manage Slideshows has a new option, Show shared albums: a slideshow then shows every album other people share with its Immich accounts and picks up newly shared albums by itself, so a dedicated frame account needs no album IDs.',
    es_ES:
      'Gestionar presentaciones tiene una nueva opción, Mostrar álbumes compartidos: la presentación muestra entonces todos los álbumes que otras personas comparten con sus cuentas de Immich y recoge por sí sola los recién compartidos, así que una cuenta dedicada al marco no necesita ningún ID de álbum.',
    de_DE:
      '„Diashows verwalten“ hat eine neue Option, „Geteilte Alben anzeigen“: Die Diashow zeigt dann jedes Album, das andere mit ihren Immich-Konten teilen, und übernimmt neu geteilte Alben von selbst, sodass ein eigenes Konto für den Bilderrahmen keine Album-IDs braucht.',
    pl_PL:
      '„Zarządzaj pokazami slajdów” ma nową opcję „Pokazuj udostępnione albumy”: pokaz slajdów pokazuje wtedy każdy album, który inne osoby udostępniają jego kontom Immich, i sam uwzględnia nowo udostępnione albumy, więc konto przeznaczone dla ramki nie potrzebuje żadnych identyfikatorów albumów.',
    fr_FR: `« Gérer les diaporamas » a une nouvelle option, « Afficher les albums partagés » : le diaporama affiche alors tous les albums que d'autres personnes partagent avec ses comptes Immich et prend en compte de lui-même les albums nouvellement partagés ; un compte dédié au cadre n'a donc besoin d'aucun identifiant d'album.`,
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
