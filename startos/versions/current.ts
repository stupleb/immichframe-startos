import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '1.0.40.0:3',
  releaseNotes: {
    en_US:
      'Connect Immich now raises the Approve Access task here, on ImmichFrame’s page, and opens it with the account you named already selected. This needs the Immich release that supports it; with an older Immich the task still appears on Immich’s page.',
    es_ES:
      'Conectar Immich crea ahora la tarea «Aprobar acceso» aquí, en la página de ImmichFrame, y la abre con la cuenta que indicaste ya seleccionada. Requiere la versión de Immich que lo admite; con un Immich anterior, la tarea sigue apareciendo en la página de Immich.',
    de_DE:
      '„Immich verbinden“ legt die Aufgabe „Zugriff genehmigen“ jetzt hier auf der Seite von ImmichFrame an und öffnet sie mit dem von dir genannten Konto als Auswahl. Dafür ist die Immich-Version nötig, die das unterstützt; mit einem älteren Immich erscheint die Aufgabe weiterhin auf der Seite von Immich.',
    pl_PL:
      '„Połącz Immich” tworzy teraz zadanie „Zatwierdź dostęp” tutaj, na stronie ImmichFrame, i otwiera je z już wybranym kontem, które wskazałeś. Wymaga to wersji Immich, która to obsługuje; przy starszym Immich zadanie nadal pojawia się na stronie Immich.',
    fr_FR:
      "Connecter Immich crée désormais la tâche « Approuver l'accès » ici, sur la page d'ImmichFrame, et l'ouvre avec le compte que vous avez indiqué déjà sélectionné. Il faut la version d'Immich qui le prend en charge ; avec un Immich plus ancien, la tâche apparaît toujours sur la page d'Immich.",
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
