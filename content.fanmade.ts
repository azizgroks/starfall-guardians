/**
 * Non-shipped compatibility preset containing only original STARFALL GUARDIANS IP.
 * The export name is retained for external tooling; it is never imported by the game.
 * All characters, dialogue, equipment, emblems, and presentation are original.
 */
export const FANMADE_CONTENT = {
  title: 'STARFALL GUARDIANS',
  heroes: ['Arc', 'Tempest', 'Bulwark'],
  enemies: ['Starless Ward', 'Starless Stiletto', 'Starless Lancer'],
  boss: 'The Starless Regent',
  levels: ['Skyline Gaps', 'Starhold Flight Decks', 'The Hollow Moon'],
  faction: {
    name: 'The Starless Host',
    origin: 'Starfall-born shards that gather obsidian armor around exposed ember hearts.',
    insignia: 'A broken inverted eclipse with one detached falling shard.',
  },
  ui: {
    titleEyebrow: 'GUARDIAN ARCHIVE // DEAD MOON STRIKE',
    start: 'BEGIN MISSION',
    levelSelect: 'CHOOSE MISSION',
    resultsEyebrow: 'GUARDIAN ARCHIVE // MISSION DEBRIEF',
    resultsTitle: 'STARFALL SECURED',
    resultsSubtitle: 'Guardian signal stable. The Starless breach is sealed.',
    rankKey: 'RANK KEY // S ≥ 90 · A ≥ 75 · B ≥ 55 · C < 55',
    next: 'NEXT MISSION',
    retry: 'RETRY MISSION',
  },
} as const;
