/**
 * content.ts — every display name and line of flavor text in the game.
 *
 * Single source of truth for names. The default (and only shipped) preset
 * is original IP: STARFALL GUARDIANS. Hero stats and hero display names
 * live in gameConfig.json (read through heroConfig.ts); everything else
 * (enemies, boss, levels, title, banners, decoration text) lives here.
 *
 * The old fan-made names are kept ONLY in `content.fanmade.ts` at the
 * project root. That file is never imported and never bundled.
 */

export const CONTENT = {
  title: 'STARFALL GUARDIANS',
  subtitle: 'DEAD MOON STRIKE',
  heroes: {
    arc: 'ARC',
    tempest: 'TEMPEST',
    bulwark: 'BULWARK',
  },
  enemies: {
    swarmer: { name: 'Swarmer', plural: 'Swarmers' },
    sentinel: { name: 'Sentinel Drone', plural: 'Sentinel Drones' },
    ripper: { name: 'Ripper', plural: 'Rippers' },
  },
  boss: {
    name: 'The Tyrant',
    shortName: 'Tyrant',
    defeatedBanner: 'THE TYRANT IS DEFEATED!',
    summonBanner: 'SWARMERS RISE!', // (kept plural: the boss summons a pack)
  },
  levels: {
    level1: { name: 'Ruined City', subtitle: 'A CITY IN RUINS' },
    level2: { name: 'Sky Fortress', subtitle: 'AIRBORNE OVER THE RUINS' },
    level3: { name: 'Dead Moon', subtitle: 'THE TYRANT AWAITS' },
  },
  banners: {
    overcharge: 'OVERCHARGE!',
    skybreaker: 'SKYBREAKER STORM!',
    earthsplitter: 'EARTHSPLITTER!',
  },
  decorations: {
    skyFortress: '>>> SKY FORTRESS <<<',
  },
  narrative: {
    opening: [
      { speaker: 'ARC', text: 'Tempest, the starfall is swallowing the city lights.' },
      { speaker: 'TEMPEST', text: 'Then we carry our own. Bulwark, hold the rescue corridor.' },
      { speaker: 'BULWARK', text: 'Always. Keep moving; I have the ground.' },
    ],
    safeMoments: {
      level1: [
        { speaker: 'BULWARK', text: 'Shelter beacon lit. The people below have a way out.' },
        { speaker: 'TEMPEST', text: 'Those impact fires are spreading. We keep the corridor clear.' },
      ],
      level2: [
        { speaker: 'TEMPEST', text: 'These anchors feed on fallen stars. We break them together.' },
        { speaker: 'ARC', text: 'The fortress is losing altitude. Bulwark, get its crew to the skiffs.' },
        { speaker: 'BULWARK', text: 'Already on it. You two bring down the anchors.' },
      ],
      level3: [
        { speaker: 'ARC', text: 'The moon is dimming. We end this before its last light is gone.' },
        { speaker: 'TEMPEST', text: 'Every star he drains leaves another world in the dark.' },
      ],
    },
    tyrant: {
      arrival: { speaker: 'TYRANT', text: 'Little sparks. I have extinguished constellations.' },
      phaseTwo: { speaker: 'TYRANT', text: 'Burn brighter. Your light will only feed the dark.' },
      defeated: { speaker: 'TYRANT', text: 'The dark... was never mine to keep.' },
    },
    ending: [
      { speaker: 'TEMPEST', text: 'The stolen stars are returning to the sky.' },
      { speaker: 'BULWARK', text: 'And the rescue corridor held. Everyone is coming home.' },
      { speaker: 'ARC', text: 'That is why we stand together. Guardians, signal clear.' },
    ],
  },
} as const;

export type Content = typeof CONTENT;
