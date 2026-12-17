import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '1.0.40.0:2',
  releaseNotes: {
    en_US:
      'A new action, Add External Immich, adds an account from an Immich server elsewhere with an API key you made there. Manage Slideshows then lists it beside the accounts from Connect Immich, so each slideshow can show any mix of people and servers, and Show shared albums covers those accounts too.',
    es_ES:
      'Una nueva acción, Añadir Immich externo, añade una cuenta de un servidor de Immich en otro lugar con una clave de API que creaste allí. Gestionar presentaciones la muestra entonces junto a las cuentas de Conectar Immich, así que cada presentación puede mostrar cualquier combinación de personas y servidores, y Mostrar álbumes compartidos también cubre esas cuentas.',
    de_DE:
      'Eine neue Aktion, „Externes Immich hinzufügen“, fügt ein Konto von einem Immich-Server anderswo hinzu, mit einem API-Schlüssel, den du dort erstellt hast. „Diashows verwalten“ führt es dann neben den Konten aus „Immich verbinden“ auf, sodass jede Diashow eine beliebige Mischung aus Personen und Servern zeigen kann, und „Geteilte Alben anzeigen“ gilt auch für diese Konten.',
    pl_PL:
      'Nowa akcja „Dodaj zewnętrzny Immich” dodaje konto z serwera Immich w innym miejscu za pomocą klucza API, który tam utworzyłeś. „Zarządzaj pokazami slajdów” pokazuje je wtedy obok kont z „Połącz Immich”, więc każdy pokaz slajdów może pokazywać dowolne połączenie osób i serwerów, a „Pokazuj udostępnione albumy” obejmuje także te konta.',
    fr_FR:
      "Une nouvelle action, « Ajouter un Immich externe », ajoute un compte d'un serveur Immich situé ailleurs avec une clé API que vous y avez créée. « Gérer les diaporamas » l'affiche alors à côté des comptes de Connecter Immich ; chaque diaporama peut donc afficher n'importe quelle combinaison de personnes et de serveurs, et « Afficher les albums partagés » couvre aussi ces comptes.",
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
