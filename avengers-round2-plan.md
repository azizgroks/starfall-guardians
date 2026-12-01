# STARFALL GUARDIANS — Round 2 Plan

## Section A — Super Brainstorm

Initial brainstorm seed, to be calibrated against the project configuration and expanded below:

1. **Hero-switch combat chemistry**
   - **What it is:** Make Arc, Tempest, and Bulwark instantly swappable during play, with complementary strengths such as fast close-range pressure, mobile ranged control, and armored defense. Preserve momentum through switches and add a small set of cross-hero interactions, such as Bulwark launching an enemy into Tempest's juggling shot or Arc finishing a target exposed by a guard break, so switching becomes part of a combo rather than a menu choice.
   - **Why it matters:** A switch that creates an immediate tactical answer gives three heroes more depth than three isolated movesets. In *Trine 4*, swapping from the wizard's conjured platform to the thief's grapple turns separate abilities into one traversal sentence; Starfall Guardians could create the same satisfaction when a player swaps to answer a shield, an airborne target, or a crowd without breaking combat flow.
   - **Cost and risk:** Medium-high effort for switch-state handling, animation blending, input buffering, balance, and encounter testing across every hero pairing. The main risks are one hero dominating, switching becoming mandatory busywork, and unclear invulnerability or cooldown rules; limiting the system to a few authored interactions keeps it testable.
   - **Scope fit:** **Yes.** The three-hero premise already exists, and switch interactions can multiply the value of current moves and enemies without requiring a large new campaign, provided Round 2 focuses on core swaps plus two or three deliberate combinations.
2. **Movement with mastery**
   - **What it is:** Build a responsive baseline with acceleration tuned by grounded and airborne states, variable jump height, coyote time, jump buffering, and forgiving corner handling. Layer one or two advanced techniques, such as a momentum-preserving dash-jump or an attack-assisted aerial extension, with consistent rules so skilled players can route rooms faster without making basic controls difficult.
   - **Why it matters:** Movement is the verb players repeat most, so small responsiveness gains improve exploration, combat, and retries simultaneously. *Celeste* pairs coyote time and jump buffering with a single highly expressive dash: a missed input feels understandable, while chaining dashes and preserving momentum gives experts a deep mastery ceiling without adding more buttons.
   - **Cost and risk:** Medium effort, concentrated in controller tuning, collision edge cases, animation timing, and repeated playtesting across different frame rates and input devices. Poorly bounded techniques could skip encounters or break camera and collision assumptions, so advanced movement needs explicit speed limits and test rooms before levels are tuned around it.
   - **Scope fit:** **Yes.** This improves every existing room and supports later ranks and optional routes; Round 2 should prioritize baseline forgiveness plus one expressive technique rather than an oversized traversal kit.
3. **Enemies as tactical puzzles**
   - **What it is:** Define a compact roster around distinct jobs—an advancing shield, an aerial diver, and a ranged suppressor—with clear anticipation, active, and recovery states. Give each enemy soft counters for all three heroes and one interaction with another enemy, such as a guard protecting a suppressor until its formation is broken, so encounters ask for target priority and positioning rather than health-bar attrition.
   - **Why it matters:** Readable roles make mixed encounters generate decisions without requiring dozens of enemy types. *DOOM Eternal* makes this concrete when a Cacodemon's grenade stagger and an Arachnotron's destructible turret create different immediate priorities; the player reads the arena and chooses a tool instead of repeating one damage routine.
   - **Cost and risk:** High effort across state machines, telegraphs, navigation, hero-specific balancing, and encounter testing. The risks are hard counters that force tedious switching, simultaneous attacks becoming visually noisy, and emergent AI bugs; shared behavior components and strict limits on concurrent attackers would contain them.
   - **Scope fit:** **Yes, in a bounded form.** Deepening three or four existing archetypes and composing them deliberately offers more value than adding a large bestiary, but enemy-to-enemy combinations should be limited to a few tested pairings.
4. **A multi-phase boss worthy of the title**
   - **What it is:** Rebuild The Tyrant as a three-phase examination of movement, hero switching, and attack recognition, with each phase recombining an established attack grammar before adding one new twist. Use distinct anticipation poses, consistent danger colors, guaranteed punish windows, and fast phase transitions and retries; difficulty should come from tighter decisions, not surprise damage or inflated health.
   - **Why it matters:** A strong climax validates the whole combat system and gives players a memorable story told through mastery. In *Hollow Knight*, the Mantis Lords first teach a readable one-on-one slash rhythm and then introduce paired attacks with the same clear telegraphs, making the escalation demanding while still feeling fair and learnable.
   - **Cost and risk:** High effort for bespoke behaviors, animation and effects, camera framing, phase-state cleanup, checkpointing, and extensive fairness testing against every hero. Risks include excessive production time, unavoidable overlapping attacks, and late phases dragging after repeated attempts, so the attack count and phase length need firm limits.
   - **Scope fit:** **Yes.** Investing in the existing named boss creates a focused showcase for the rest of Round 2; three compact phases with reused attack building blocks are reasonable, while additional bosses are not required.
5. **Combat feel and hit-stop**
   - **What it is:** Centralize a tiered feedback system for light hits, heavy hits, blocks, kills, and player damage using brief hit-stop, impact poses or flashes, directional particles, restrained camera impulses, and distinct layered synth sounds. Match feedback to gameplay timing and hero identity so an armored counter feels weighty while a rapid ranged hit stays crisp.
   - **Why it matters:** Feedback communicates contact, strength, and success before the player consciously reads health bars, making even simple encounters satisfying. *Dead Cells* combines hit freezes, enemy flashes, debris, sharp sound, and small camera reactions so a heavy weapon's impact is unmistakable and repeated basic attacks remain pleasurable.
   - **Cost and risk:** Low-medium effort for a shared feedback controller and initial assets, with additional tuning for each attack and for object pooling under heavy combat. Excessive freeze or shake can obscure hazards, cause discomfort, or disrupt physics and audio timing, so durations must be short, simulation-safe, and adjustable through accessibility settings.
   - **Scope fit:** **Yes.** This is a high-leverage polish layer across all current and planned combat, and a reusable implementation avoids requiring bespoke effects code for every hero or enemy.
6. **Authored levels with memorable set pieces**
   - **What it is:** Structure each mission around one level-specific mechanic that is introduced safely, developed through combinations, and twisted in a climactic playable set piece. Pair that mechanical arc with a distinct palette, landmark, ambient behavior, and music identity, while keeping spectacle interactive rather than replacing play with a long scripted sequence.
   - **Why it matters:** A clear identity helps players remember and discuss a level, while an authored arc teaches mechanics without relying only on enemies or difficulty spikes. *Rayman Legends* makes this vivid in Castle Rock, where familiar jumps and attacks become beat-matched choreography; the spectacle is memorable because the player still performs every action.
   - **Cost and risk:** High effort in layout iteration, bespoke assets, scripted sequencing, checkpoint placement, and repeated difficulty testing. Unique mechanics can consume production time without reuse, and fragile scripting or surprise hazards can undermine fair retries, so each level should reuse the core movement and combat grammar.
   - **Scope fit:** **Yes, if sharply limited.** One polished mission with a signature set piece is a strong Round 2 showcase; attempting several wholly unique levels or cinematic sequences would exceed the prototype's content budget.
7. **A progression web instead of a shop list**
   - **What it is:** Replace linear stat purchases with a small branching set of sidegrades that modify abilities, enable hero synergies, or open optional traversal routes. Use limited equip capacity and previewable branches so an upgrade creates a build choice—such as a wider defensive counter window versus a counter that launches enemies—rather than a mandatory damage increase.
   - **Why it matters:** Choices with tradeoffs let players express a style and revisit content with new possibilities instead of watching numbers rise. *Hollow Knight*'s charm system does this when Mark of Pride extends nail reach but consumes charm notches that could support another build, turning progression into a deliberate loadout decision.
   - **Cost and risk:** Medium-high effort for upgrade behavior, UI, persistence, route gating, tutorialization, and balance across three heroes and old encounters. Combinatorial synergies can produce dominant builds or sequence breaks, while unclear prerequisites can frustrate exploration; every node needs isolated and combined testing.
   - **Scope fit:** **No for a full web in Round 2.** A three-node pilot with one meaningful branch fits as a proof of value, but a broad economy, many route gates, and respec systems would divert effort from the core combat and levels they depend on.
8. **Replayable mission structure**
   - **What it is:** Add a fast mission-results screen with transparent ranks based on a few legible measures such as completion time, damage taken, and combat variety. Offer two optional objectives per mission, including one hero-specific challenge, and reward completion with cosmetics, lore, or sidegrade unlocks rather than repeatable currency grinding.
   - **Why it matters:** Clear goals make a finished level become a mastery space and give different heroes reasons to feel distinct. *Devil May Cry 5* uses its live D-to-SSS style rank and end-of-mission grades to turn varied, clean combat into an immediate performance target, encouraging another run without requiring new level content.
   - **Cost and risk:** Medium effort for event tracking, score formulas, results UI, saved bests, and objective state restoration on restart. Poor weights can make ranks opaque, reward exploitative farming, or push speedruns that skip the intended experience, so scoring needs visible feedback and deliberate exploit testing.
   - **Scope fit:** **Yes, in a lean version.** Ranks plus two objectives can reuse one existing mission and extend its life substantially; a large challenge-mode catalog, online leaderboards, or grind economy should remain out of scope.
9. **Adaptive electronic score**
   - **What it is:** Build the soundtrack from synchronized synth stems that crossfade or enter on musical boundaries for exploration, combat, high intensity, and boss phases. Let performance affect only a subtle accent layer, such as a high-rank arpeggio, while keeping tempo and core rhythm stable so gameplay cues and player concentration are not disrupted.
   - **Why it matters:** Music that follows play makes encounters feel authored and gives combat intensity an emotional arc without extra dialogue or cutscenes. *DOOM (2016)* moves between subdued exploration textures and aggressive layered music as combat erupts, making the same arena feel like a different dramatic space while reinforcing the player's rising energy.
   - **Cost and risk:** Medium-high effort for composing compatible stems, implementing sample-accurate looping and transitions, mixing, handling browser audio lifecycle, and testing rapid state changes. Browser timing drift, abrupt transitions, repetitive layering, and audio bugs during pause or restart are significant risks; performance-linked music also needs restraint to avoid becoming evaluative noise.
   - **Scope fit:** **No for a fully adaptive, performance-reactive score in Round 2.** A compact exploration/combat crossfade plus one boss-phase layer is a feasible pilot, but producing and validating many states is less essential than controls, encounters, and combat feedback.
10. **World-class onboarding and accessibility**
   - **What it is:** Teach one action at a time through safe spaces, contextual prompts, immediate application, and a later combined test, with prompts that disappear once understood. Pair this with near-instant restarts, remappable controls, independent screen-shake and flash controls, readable UI scaling, and clearly described assists such as extra health or reduced game speed that never shame the player.
   - **Why it matters:** Good onboarding preserves the satisfaction of discovery while preventing early confusion from being mistaken for difficulty, and accessibility broadens who can enjoy that intended challenge. *Celeste* introduces mechanics through playable rooms and offers an Assist Mode with options including game-speed reduction and invincibility, allowing players to adjust barriers without changing the core level design for everyone else.
   - **Cost and risk:** Medium effort for tutorial sequencing, prompt detection, settings and persistence, restart-state cleanup, remapping, and testing assists across combat and boss logic. Conflicting bindings, stale tutorial flags, assist-related physics edge cases, and menu proliferation are the main risks, but shared settings and deterministic resets reduce them.
   - **Scope fit:** **Yes.** Fast restarts and a small, well-tested set of assists and readability options support every feature and are much cheaper to establish now than retrofit after content expands.
11. **A cohesive visual language**
   - **What it is:** Establish a compact art bible for Starfall Guardians covering heroic silhouettes, shape motifs, value contrast, cosmic materials, hazard patterns, telegraph timing, effect priority, and UI typography. Encode danger through shape and motion as well as color, reserve the brightest values for gameplay-critical events, and use a recurring fractured-star motif to make the original IP recognizable across characters, levels, and interface.
   - **Why it matters:** A consistent grammar lets players parse threats in a fraction of a second while making screenshots feel like one authored world rather than assembled assets. *Hades* keeps crowded battles readable through bold silhouettes and highly consistent red attack zones and telegraphs, while its distinctive character and UI treatment maintains a strong identity amid dense effects.
   - **Cost and risk:** Medium effort for the style guide, asset audits, palette and silhouette revisions, VFX cleanup, and UI consistency passes. The risks are an expensive wholesale art redo, color-only signaling that excludes color-blind players, and over-bright effects hiding enemies; prioritizing representative assets and grayscale or color-vision checks limits both problems.
   - **Scope fit:** **Yes.** A shared language multiplies the perceived quality and usability of existing assets, and Round 2 can focus on heroes, enemies, hazards, telegraphs, and HUD without replacing every background asset.
12. **A compact narrative told in motion**
   - **What it is:** Establish the guardians' relationships and the stakes of the starfall through short non-blocking exchanges, environmental changes, hero-specific animations, and The Tyrant's behavior. Limit explicit story beats to a brief playable opening, a few radio-style lines at safe moments, visual consequences after major encounters, and a concise ending, with subtitles and no lengthy loss of control.
   - **Why it matters:** Environmental and behavioral storytelling gives the action emotional context without interrupting its pacing or demanding a large cinematic budget. In *Hollow Knight*, the rain-soaked ruins and monumental architecture of the City of Tears communicate a fallen civilization before lore explains it, letting place and atmosphere carry narrative weight while exploration continues.
   - **Cost and risk:** Low-medium effort for focused writing, trigger placement, subtitle UI, a handful of environmental states, and animation or boss-behavior accents. Combat can mask dialogue, repeated attempts can make lines annoying, and narrative triggers can break after skips or restarts, so lines need cooldowns, replay rules, and a transcript or subtitle fallback.
   - **Scope fit:** **Yes.** One mission's worth of environmental beats and sparse exchanges can strengthen the original IP at modest cost; branching dialogue, voiced cinematics, and a lore-heavy campaign do not fit Round 2.

### Ranked top five — highest impact per effort

1. **5 — Combat feel and hit-stop:** A low-medium-cost shared feedback layer immediately improves every attack and enemy while reducing the need for bespoke polish later.
2. **2 — Movement with mastery:** Focused controller tuning benefits every second of play and establishes the foundation needed by combat, level design, challenges, and the boss.
3. **11 — A cohesive visual language:** A bounded readability and identity pass makes existing content clearer and more professional without requiring a full asset rebuild.
4. **1 — Hero-switch combat chemistry:** Although more expensive, this is the strongest gameplay differentiator and can multiply the depth of the current three-hero roster with only a few authored interactions.
5. **10 — World-class onboarding and accessibility:** Fast retries and a small settings foundation improve every playtest and player experience while preventing costly retrofitting across later systems.

## Section B — Research findings

### Open-source libraries and engines

| Name | URL | License | Production-ready? | Fits this game? | How it would be used |
|---|---|---|---|---|---|
| Phaser 3 | https://github.com/phaserjs/phaser | MIT | Yes; mature, widely shipped HTML5 framework. | Yes; it is the project's existing runtime. | Retain for scenes, Arcade Physics, animation, cameras, input, audio, and rendering rather than changing engines. |
| Matter.js | https://github.com/liabru/matter-js | MIT | Yes, using a stable release; the repository describes `master` as experimental. | Limited; useful for rigid-body set pieces, not a drop-in improvement to precision platforming. | Use through Phaser's Matter integration only for authored debris, pendulums, or physics props; keep hero movement deterministic and separately tuned. |
| EasyStar.js | https://github.com/prettymuchbryce/easystarjs | MIT | Yes; established asynchronous A* library with TypeScript definitions. | Partial; grid A* does not by itself understand jumps, ladders, drops, or moving platforms. | Reserve for grid-suitable flying enemies or tactical probes; platforming enemies need authored links and traversal actions rather than raw grid paths. |
| Tone.js | https://github.com/Tonejs/Tone.js | MIT | Yes, with target-browser performance and autoplay testing. | Yes for the synth-music goal, but optional because it adds a dependency and runtime surface. | Prototype original exploration/combat stems, synth voices, and bar-aligned Transport scheduling; keep gameplay SFX latency independent of the music transport. |
| howler.js | https://github.com/goldfire/howler.js | MIT | Yes; mature browser-audio wrapper with Web Audio and HTML5 Audio fallback. | Optional; Phaser audio may already be sufficient, so adoption needs a demonstrated compatibility benefit. | Use only if long-music streaming, codec fallback, audio sprites, or mobile unlock behavior outgrows the existing audio layer. |
| Excalibur | https://github.com/excaliburjs/Excalibur | BSD-2-Clause | Yes; the project explicitly states production confidence, semantic versioning, and browser testing. | Technically relevant, but not for this iteration; changing engines would discard working Phaser systems and delay polish. | Treat as a benchmark for TypeScript actor/scene APIs and collision design, not a migration target for Round 2. |
| KAPLAY | https://github.com/kaplayjs/kaplay | MIT | Promising and usable after a prototype/target-browser audit; repository evidence alone is not a production guarantee. | Relevant to small 2D browser games, but a poor fit for an established Phaser 3.90 codebase. | Use only for isolated mechanic experiments or API comparison; do not maintain a second runtime or port existing gameplay. |
| Godot Engine | https://github.com/godotengine/godot | MIT for the engine; third-party copyright notices also apply. | Yes as a general engine, with web-export compatibility, hosting, and download-size validation still required. | No for Round 2; it would replace the TypeScript/Vite/Phaser workflow and require a full port. | Consider only for a separate future project requiring Godot's editor or native exports; not a dependency to add here. |

### Free/open game assets

License labels below apply to the linked item, not automatically to other assets on the same site or to separately bundled samples. Before shipping, preserve the source URL, author, exact download version, license text, and any required attribution in an asset manifest; re-check the actual downloaded files.

| Name | URL | Exact license | How it would be used |
|---|---|---|---|
| Kenney — Pixel Platformer | https://kenney.nl/assets/pixel-platformer | Creative Commons CC0 (no version stated on the page) | Prototype 18×18 tile collision, parallax backgrounds, moving-platform framing, and level-greybox readability; final tiles should be redrawn into the fractured-star sci-fi palette rather than presented as the game's distinctive identity. |
| Kenney — Sci-fi Sounds | https://kenney.nl/assets/sci-fi-sounds | Creative Commons CC0 (no version stated on the page) | Audition engine, space, and interface layers for machinery, shields, and cosmic ambience; trim, layer, and process selected sounds so they support the original synth soundscape. |
| Kenney — Game Icons | https://kenney.nl/assets/game-icons | Creative Commons CC0 (no version stated on the page) | Supply temporary keyboard/gamepad prompts and settings icons while testing remapping and onboarding; normalize size, stroke, palette, and focus states in the final HUD. |
| SubspaceAudio — 512 Sound Effects (8-bit Style) | https://opengameart.org/content/512-sound-effects-8-bit-style | CC0 (no version stated on the page) | Build a placeholder SFX audition library for jumps, hits, pickups, UI, and explosions; select only a small coherent subset, then process or replace it with original synth SFX for the final mix. |
| SubspaceAudio — 5 Chiptunes (Action) | https://opengameart.org/content/5-chiptunes-action | CC0 (no version stated on the page) | Use the five seamless loops only as temporary pacing references for exploration, combat, and boss transitions; replace with an original Starfall score so the soundtrack does not inherit a generic chiptune identity. |
| Buch — A Platformer in the Forest | https://opengameart.org/content/a-platformer-in-the-forest | CC0 (no version stated on the page) | Study 16×16 sprite-sheet organization and animation state coverage (run, jump, hit, slash, climb); do not use its fantasy characters as final Guardians or enemies. |
| Kenney — UI Audio | https://kenney.nl/assets/ui-audio | Creative Commons CC0 (no version stated on the page) | Prototype hover, confirm, cancel, error, purchase, and pause cues; shortlist a consistent family and match its level/timbre to the synth mix rather than enabling every sound. |
| Kenney — Particle Pack | https://kenney.nl/assets/particle-pack | Creative Commons CC0 (no version stated on the page) | Prototype pooled sparks, trails, smoke, and impact debris; recolor and reshape emitters around the fractured-star motif while keeping effects below gameplay-critical silhouettes. |

## Section C — Reskin list

**Rule:** Treat every Marvel/Avengers-derived element and every asset without verified redistribution permission as unavailable for the release, including material labeled “fan-made.” Generic mechanics such as jumping, shooting, blocking, shopping, and multi-phase bosses may remain; their names, expressive presentation, writing, art, and audio must be original or properly licensed.

- **Game title, Avengers/Marvel names, and logo treatments** — These names, marks, and distinctive logo presentations cannot brand an independent original-IP game merely because it is non-commercial or fan-made. Replace them everywhere with **STARFALL GUARDIANS**, an original fractured-star wordmark, original iconography, and a newly designed title screen, favicon, loading treatment, and promotional graphics.
- **Marvel hero and civilian identities** — Names and identities such as Iron Man/Tony Stark, Captain America/Steve Rogers, Thor, Hulk/Bruce Banner, Black Widow, and related team references tie the game to someone else's characters and stories. Rewrite the cast as Arc, Tempest, and Bulwark with original callsigns, personalities, histories, relationships, portraits, and non-Marvel dialogue; remove civilian aliases rather than simply abbreviating them.
- **Hero costumes, likenesses, and silhouettes** — Ripped sprites, traced film/comic artwork, actor likenesses, and recognizable combinations such as an arc-reactor suit, star shield costume, winged helmet, or other signature Marvel designs cannot remain as-is. Concept and redraw all three Guardians from a new shape language, material palette, face/hair design, costume construction, emblems, and silhouette sheet; a palette swap alone is insufficient.
- **Signature weapons, devices, and power presentation** — Mjolnir, Captain America's shield, Iron Man-style armor/repulsors, Infinity Stones, and their recognizable audiovisual treatment are distinctive franchise expression even when underlying mechanics are generic. Preserve only useful mechanical roles, then invent original equipment, names, hand poses, projectiles, trails, impacts, upgrade terminology, and animations that express each Guardian's new fiction.
- **Marvel villains, boss identity, and enemy factions** — Thanos, Loki, Ultron, Chitauri, Outriders, Hydra, and similar names, likenesses, insignia, dialogue, and faction lore cannot be carried into the original release. Rebuild the boss as **The Tyrant** and the three enemy roles as an original starfall-born or cosmic faction, with new silhouettes, weak points, telegraphs, spawn introductions, names, and behavioral storytelling.
- **Story premise, locations, and lore artifacts** — Avengers Tower, Stark Industries, S.H.I.E.L.D., the Helicarrier, Asgard, Wakanda, Infinity Stone plots, and copied film/comic/game plot beats would keep the campaign dependent on Marvel's world. Write a concise original crisis around the starfall, rename and redesign all three levels and their landmarks, and create original mission briefings, collectible text, ending, environmental clues, and boss motivation.
- **Ripped or unlicensed character art and animation** — Sprite extractions, screenshots, comic scans, movie stills, traced poses, and fan art without an explicit reusable license are not made safe by resizing, recoloring, or crediting the source. Produce new sprite sheets and portraits from original concepts and animation timing, or commission/license replacements; retain provenance for every frame and source file.
- **Franchise-specific level art, backgrounds, and props** — Backgrounds, tiles, decals, vehicles, computer displays, flags, and signage containing Marvel locations, emblems, characters, or extracted art cannot survive a text-only rename. Redraw environment kits around three original biome identities, replace props and signs with original symbols, and use licensed packs only as generic construction material after checking that no franchise imagery remains.
- **HUD, menus, shop, and typography derived from Marvel** — Avengers-style “A” emblems, character icons, film poster layouts, copied UI screens, logo fonts, and Marvel-branded upgrade names would expose the old identity throughout play. Build a consistent original HUD and menu system using Guardian portraits, fractured-star geometry, licensed fonts, accessible iconography, original shop categories, and newly written button/item labels.
- **Music themes and copied compositions** — The Avengers theme, other film/game scores, cover versions, and close imitations are not replaceable by attribution or a synthesizer rearrangement. Compose new looping stems and boss cues with an original motif, harmony, rhythm, and structure; keep temporary CC0 music clearly marked for replacement and do not use recognizable Marvel melodies as placeholders in distributed builds.
- **Voice lines, film dialogue, catchphrases, and ripped sound effects** — Actor recordings, quoted character dialogue, signature catchphrases, and audio extracted from films, shows, or games cannot be included as-is. Write and record or synthesize original short lines without actor imitation, replace catchphrases with new characterization, and create original combat/UI/ambience SFX or use verified licensed sources.
- **Copied narrative text and franchise terminology across content** — Marvel references can persist in tutorials, item descriptions, achievements, difficulty names, subtitles, credits, loading tips, and results text after the main art is changed. Perform a full text audit and rewrite those strings in the Starfall vocabulary, including shop/progression copy and control prompts that mention character-specific abilities.
- **Copied level layouts, cinematics, and encounter presentation** — Verbatim reproductions of commercial Avengers game rooms, cutscenes, boss choreography, camera shots, or scripted spectacle are not cleansed by replacing sprites. Re-block levels around the Guardians' own movement and combat grammar, author new encounter pacing and boss sequences, and use original transitions and camera compositions.
- **Unverified third-party packs, fonts, and generated/source assets** — “Free to download,” “fanmade,” a missing license file, or an AI/tool export does not by itself establish commercial redistribution rights or a clean chain of title. Quarantine anything with unknown provenance; replace it with original work or a verified CC0/CC-BY/commercially licensed asset, follow attribution/share-alike terms where applicable, and record source, author, version, and license in the asset manifest.
- **Residual filenames, metadata, and public-facing repository artifacts** — Marvel names in asset keys, atlas/frame labels, audio filenames, scene labels, save-data labels, page metadata, README screenshots, and distribution copy can still present the build as an Avengers product even after visible art changes. Rename user-facing and packaged identifiers during implementation, regenerate affected atlases/manifests and screenshots, and preserve compatibility or migrate saves deliberately rather than leaving stale branding behind.

## Section D — Executive plan

### Delivery rules

- Build on the existing Phaser 3.90 + TypeScript + Vite game. Each phase is one small agent run with a playable, reversible checkpoint; extend working systems rather than creating parallel replacements.
- Use only Phaser and the assets already identified in Sections B–C. Prefer existing Phaser audio and Arcade Physics; do not adopt Tone.js, howler.js, Matter.js, EasyStar.js, or another engine unless a later, separately approved prototype demonstrates a need and passes a license review.
- Every phase runs the repository's existing typecheck, tests, and build where applicable. “Existing module” below means locate and modify the current implementation at execution time rather than assuming a new architecture or filename.
- Do not add new franchise-derived material. Replace or quarantine touched Marvel-derived or unprovenanced content, and record any added third-party asset's source, author, version, and license in the existing asset manifest/protocol.

### Phase 1 — Responsive movement baseline

- **Goal:** Tune the existing shared hero controller for grounded/airborne acceleration, variable jump height, coyote time, jump buffering, and forgiving corner handling before adding higher-level mechanics.
- **Files:** Existing hero input/movement controller, player collision integration, associated movement tests or test scene; `src/gameConfig.json` only for movement tuning already supported by the configuration schema.
- **Acceptance checks:** Short and full jumps are distinct; buffered and just-after-ledge jumps trigger reliably; corner correction cannot push the hero through solid geometry; behavior is consistent at supported frame rates and with keyboard/gamepad input; all three heroes retain their intended movement identity without separate controller logic.
- **Depends on:** Sections A–C and a captured baseline of current controls and collision behavior.

### Phase 2 — One expressive movement technique

- **Goal:** Prototype either a momentum-preserving dash-jump or an attack-assisted aerial extension, select one through playtesting, and ship only that technique with explicit speed bounds and reset rules.
- **Files:** Existing movement/controller and combat-state integration, movement test scene and tests, current input-prompt definitions; `src/gameConfig.json` for established tuning fields only.
- **Acceptance checks:** The technique is discoverable and repeatable without making baseline jumps mandatory harder; momentum and resources reset correctly on landing, damage, death, scene restart, and hero switch; maximum speed is bounded; collision and camera remain stable at room boundaries; the rejected prototype is removed rather than left as a second half-supported mechanic.
- **Depends on:** Phase 1.

### Phase 3 — Reliable in-play hero switching

- **Goal:** Make Arc, Tempest, and Bulwark instantly swappable during play while preserving momentum and making cooldown, invulnerability, and interrupted-action rules explicit and consistent.
- **Files:** Existing hero roster/switch controller, shared player state and input buffer, current HUD hero indicator, switch/restart tests; `src/gameConfig.json` for existing hero definitions.
- **Acceptance checks:** Grounded and airborne swaps preserve position and intended velocity; attacks, damage, death, pause, and scene restart cannot leave duplicate actors, stale hitboxes, listeners, or invulnerability; rapid switch input is deterministic; the active hero and unavailable-switch state are readable; no encounter yet requires a specific hero to avoid damage.
- **Depends on:** Phases 1–2.

### Phase 4 — Distinct, viable hero combat roles

- **Goal:** Tune the existing moves so Arc provides fast close-range pressure, Tempest mobile ranged control, and Bulwark armored defense, using shared hit, block, stagger, and recovery rules.
- **Files:** Existing three hero combat/attack modules, shared damage and hitbox/hurtbox logic, combat tests or sandbox scene, existing combat values in `src/gameConfig.json`.
- **Acceptance checks:** Each hero can clear the current baseline encounter without a mandatory swap; each role has a clear advantage and limitation; identical hit states produce identical rules across heroes; repeated attacks cannot apply unintended duplicate damage; blocks, counters, launches, and interruptions clean up correctly on switch and restart.
- **Depends on:** Phase 3.

### Phase 5 — Authored switch combinations

- **Goal:** Add two deliberate cross-hero interactions, such as Bulwark launching a target into Tempest's juggling shot and Arc finishing an enemy exposed by a guard break; consider a third only if the first two remain clear and balanced.
- **Files:** Existing hero attack modules, shared enemy reaction/stagger state, switch-combo detection and tests, minimal combat HUD/prompt hooks.
- **Acceptance checks:** Each combination has a readable setup, a bounded response window, and one resolved payoff; it cannot trigger twice from one hit or persist across targets/restarts; ordinary attacks remain useful; no single hero or loop dominates the sandbox; prompts explain opportunities without requiring players to memorize hidden rules.
- **Depends on:** Phase 4.

### Phase 6 — Advancing shield enemy

- **Goal:** Deepen the existing ground defender into a readable advancing shield with anticipation, active, recovery, guard-break, and punish states rather than adding another enemy type.
- **Files:** Existing shield/defender enemy and shared enemy-state modules, enemy reaction tests, combat sandbox encounter definitions, relevant existing values in `src/gameConfig.json`.
- **Acceptance checks:** Facing and guard coverage match the visible shield; every hero has at least one soft counter; guard break always creates a punish opportunity; attacks cannot damage before their anticipation completes; ledges, walls, switching, and repeated stagger do not deadlock navigation or state; death and restart remove all collision and timers.
- **Depends on:** Phases 4–5.

### Phase 7 — Aerial diver enemy

- **Goal:** Give the existing flying enemy a legible hover, aim, dive, recovery, and return cycle with authored platformer-aware movement rather than generic grid pathfinding.
- **Files:** Existing aerial enemy and shared enemy-state modules, flight/dive collision integration, combat sandbox and behavior tests, existing enemy tuning values.
- **Acceptance checks:** The dive origin and path are understandable before impact; the diver cannot attack from off-screen or through solid geometry; all three heroes can evade and punish it; switching or juggling cannot strand it outside the arena; pause, death, phase transitions, and restart cancel its movement and attack callbacks cleanly.
- **Depends on:** Phase 6's shared enemy-state conventions.

### Phase 8 — Ranged suppressor enemy

- **Goal:** Refine the existing ranged enemy around visible aiming, committed shots, relocation, and recovery so it creates target priority without unavoidable projectile pressure.
- **Files:** Existing suppressor/ranged enemy and projectile modules, shared enemy-state and combat sandbox files, projectile/behavior tests, existing enemy tuning values.
- **Acceptance checks:** Aim and firing lines are visible early enough to answer; projectile spawn, ownership, collision, pooling, and destruction are deterministic; every hero has a soft counter; the suppressor relocates without unsafe platforming AI; simultaneous player death, enemy death, and scene restart leave no live projectiles or timers.
- **Depends on:** Phase 6's shared enemy-state conventions.

### Phase 9 — Mixed-enemy encounter grammar

- **Goal:** Compose the three existing roles into a few tested encounters, including a shield protecting a suppressor until the formation breaks, with a shared limit on concurrent attackers.
- **Files:** `src/LevelManager.ts` and existing encounter/spawn definitions, enemy attack-coordination logic, combat sandbox scenes and encounter tests.
- **Acceptance checks:** Players can identify a useful target priority without a prescribed hero; spawn introductions are safe and readable; concurrent attacks leave a valid escape route; enemy combinations produce no infinite protection, permanent juggling, or off-screen hits; encounters reset to identical state and remain performant under repeated restarts.
- **Depends on:** Phases 6–8.

### Phase 10 — The Tyrant: shared attack grammar and opening phase

- **Goal:** Refactor only the existing boss's attack building blocks as needed, then implement a compact opening phase that examines movement with distinct anticipation, active, recovery, and punish windows.
- **Files:** Existing Tyrant/boss controller and attack modules, boss arena and camera integration, boss tests or sandbox, existing boss tuning values.
- **Acceptance checks:** Every attack has a unique readable anticipation and a guaranteed punish window; damage matches active frames and visible danger zones; each hero can avoid and punish every move; arena edges and camera do not conceal threats; boss health is tuned for decisions rather than attrition; all original faction naming in touched code follows The Tyrant/Starfall vocabulary.
- **Depends on:** Phases 1–5 for player grammar and Phase 9 for encounter conventions.

### Phase 11 — The Tyrant: switch-and-recognition phase

- **Goal:** Add the second phase by recombining established attacks into patterns that reward hero switching and recognition, introducing only one new twist.
- **Files:** Existing Tyrant phase controller and attack-pattern definitions, boss arena/hazard integration, phase-transition and behavior tests, existing boss tuning values.
- **Acceptance checks:** The new twist is safely introduced before combination; overlapping patterns always leave a valid response and cannot deal unavoidable stacked damage; switching is advantageous but no single hero is mandatory; transition invulnerability and input rules are consistent; repeated stagger, player damage, or pause during transition cannot skip, duplicate, or soft-lock the phase.
- **Depends on:** Phase 10.

### Phase 12 — The Tyrant: climax, victory, and fast retries

- **Goal:** Implement the short final phase with one last recombination, then complete phase cleanup, boss-start checkpointing, victory flow, and near-instant retry behavior.
- **Files:** Existing Tyrant controller and arena, checkpoint/restart and mission-flow modules, boss HUD, victory/results hooks, full boss regression tests.
- **Acceptance checks:** All three phases are beatable with every hero and do not overstay repeated attempts; phase changes clear old hitboxes, projectiles, hazards, timers, and audio; death retries at the boss without replaying unrelated content; victory fires once and cannot be followed by boss damage; retry restores player, boss, arena, camera, and HUD deterministically across many cycles.
- **Depends on:** Phase 11.

### Phase 13 — Showcase mission greybox and mechanical arc

- **Goal:** Select one existing mission and one existing hazard or moving-platform mechanic, then author an original safe introduction, development sequence, and combined test around the established movement and combat grammar.
- **Files:** `src/LevelManager.ts`, the selected mission scene/map and encounter definitions, collision/hazard integration, level tests; Kenney Pixel Platformer greybox files and the existing asset manifest only if placeholder tiles are needed.
- **Acceptance checks:** The mechanic is learned safely before punishment and later combined with each enemy role; the layout is newly blocked rather than copied; all intended routes are completable with baseline controls and all heroes; expressive movement can open a faster route without skipping required triggers or breaking the camera; no final-art or additional-mission work is included.
- **Depends on:** Phases 1–9.

### Phase 14 — Playable set piece and checkpoint flow

- **Goal:** Twist the showcase mission's established mechanic in one short interactive climax, then tune checkpoints, camera framing, encounter pacing, and transitions around it.
- **Files:** Selected mission scene/map, `src/LevelManager.ts`, existing scripted-sequence/checkpoint/camera modules, mission-flow tests; only existing Phaser physics and already listed greybox assets.
- **Acceptance checks:** The player retains control except for brief, clearly bounded transitions; spectacle never hides a live hazard; checkpoints precede difficult combinations and the set piece; retries cannot duplicate triggers, music, actors, or rewards; the set piece is completable without a specific hero or later upgrade and remains stable under repeated restart and pause.
- **Depends on:** Phase 13 and Phase 12's restart conventions.

### Phase 15 — Remaining missions: functional original re-blocking

- **Goal:** Keep the other existing missions functional while renaming and re-blocking copied or franchise-dependent rooms around the Guardians' own mechanics; reserve unique mechanical arcs and bespoke set pieces for the showcase mission.
- **Files:** Remaining mission scenes/maps and encounter definitions, `src/LevelManager.ts`, mission-name references in `content.fanmade.ts`, associated progression/unlock tests.
- **Acceptance checks:** All three existing level slots have original Starfall names and landmark layouts, contain no copied commercial room choreography, and can be entered, completed, failed, and replayed; encounter difficulty follows the mechanics already taught; no additional biome mechanic, boss, cinematic, or campaign branch is introduced.
- **Depends on:** Phases 13–14 for level-design conventions.

### Phase 16 — Three-node sidegrade pilot

- **Goal:** Replace the touched linear stat-purchase path with three previewable sidegrade nodes containing one meaningful branch, limited equip capacity, and persistent loadout state; use the existing counter-width versus counter-launch example where appropriate.
- **Files:** Existing shop/upgrade UI and ability-modifier modules, save/persistence layer, `content.fanmade.ts` upgrade copy, `src/gameConfig.json` upgrade definitions if already configured there, isolated and combined upgrade tests.
- **Acceptance checks:** Every node changes behavior or a tradeoff rather than adding mandatory raw power; prerequisites and equip limits are visible before selection; branch exclusions and save restoration are deterministic; every node works alone and in every legal combination across combat, switching, death, and boss restart; no broad currency economy, respec system, or additional route gate is added.
- **Depends on:** Phases 4–5 and 12–15 so upgrades are tested against stable encounters and missions.

### Phase 17 — Transparent mission ranks and results

- **Goal:** Track completion time, damage taken, and combat variety through existing gameplay events, then present a fast results screen with a legible rank calculation and immediate replay action.
- **Files:** Existing mission event/stat tracking, results UI and mission-flow modules, rank calculation and persistence tests, `content.fanmade.ts` results labels.
- **Acceptance checks:** Players can understand which actions improved or reduced each measure; identical event sequences produce identical ranks; pausing, cutscenes, retries, and checkpoints cannot distort time or duplicate combat credit; farming one repeatable action cannot inflate variety; replay starts quickly with clean transient stats and preserves valid saved bests.
- **Depends on:** Phases 12 and 14–16.

### Phase 18 — Two optional objectives and non-grind rewards

- **Goal:** Add exactly two optional objectives to the showcase mission, including one hero-specific challenge, and connect completion to an existing sidegrade unlock or original cosmetic/lore reward rather than repeatable currency.
- **Files:** Showcase mission definitions and objective tracker, results/HUD UI, save/persistence layer, `content.fanmade.ts` objective and reward copy, objective/reset/migration tests.
- **Acceptance checks:** Objective progress and failure conditions are visible and restore correctly on checkpoint, restart, and replay; the hero-specific objective is completable without making that hero mandatory for mission completion; rewards unlock once and never require grinding; old saves load safely; ranks cannot be exploited by objective resets; no challenge catalog or online leaderboard is introduced.
- **Depends on:** Phases 16–17.

### Phase 19 — Starfall art bible and representative readability slice

- **Goal:** Document the established fractured-star motif, heroic silhouettes, shape language, cosmic materials, value hierarchy, hazard patterns, telegraph timing, effect priority, and UI typography, then apply it to one representative combat frame before broader asset work.
- **Files:** Existing design documents under `docs/gdd/`, relevant palette/render/UI style definitions, one representative mission and encounter's existing assets, `docs/asset_protocol.md` and the asset manifest for any replacement.
- **Acceptance checks:** Heroes, enemies, hazards, and interactables remain distinguishable in grayscale and common color-vision simulations; danger uses shape and motion as well as color; brightest values are reserved for gameplay-critical events; the sample remains legible during the busiest legal encounter; the guide calls for targeted replacement, not a wholesale background redo.
- **Depends on:** Phases 9 and 12–15 so the guide reflects actual gameplay demands.

### Phase 20 — Original Guardian sprites, equipment, and portraits

- **Goal:** Replace all three heroes' franchise-derived visual expression with original Arc, Tempest, and Bulwark concepts, silhouettes, costumes, equipment, animation frames, portraits, and emblems; use Buch's sheet only as an animation-organization reference, never as final character art.
- **Files:** Existing Guardian sprite sheets/atlases and portrait assets, animation/equipment attachment definitions, `content.fanmade.ts` character and ability copy, affected asset keys and load paths, `docs/asset_protocol.md` and the asset manifest.
- **Acceptance checks:** Each Guardian is identifiable by silhouette and motion without color and is not merely a palette swap or trace; no signature Marvel costume, weapon, likeness, emblem, or power treatment remains; animation contacts still match movement, hitboxes, blocks, and switch combinations; every shipped frame has recorded original provenance; quarantined files are absent from the build.
- **Depends on:** Phase 19 and stable mechanics from Phases 1–5.

### Phase 21 — Original enemy faction and The Tyrant presentation

- **Goal:** Redesign the shield, diver, and suppressor as one original starfall-born faction and replace The Tyrant's inherited identity, weak-point presentation, telegraphs, spawn introduction, and portraits without changing validated mechanics.
- **Files:** Existing enemy/boss sprites, atlases, portraits, animation and telegraph definitions, `content.fanmade.ts` faction and boss text, affected asset keys/load paths, `docs/asset_protocol.md` and the asset manifest.
- **Acceptance checks:** No Marvel villain, faction insignia, likeness, dialogue, or signature device remains; roles are distinguishable by silhouette before attacking; telegraph poses line up with the active and recovery windows validated in Phases 6–12; weak points and danger shapes remain visible under effects; all replacement frames have clean provenance and mechanical regression checks pass.
- **Depends on:** Phase 19; Phases 6–12 must remain behaviorally stable.

### Phase 22 — Original environment kits and interactive landmarks

- **Goal:** Give the three existing level slots distinct Starfall palettes, landmarks, ambient behavior, and original props/signage while preserving validated collision and room choreography; redraw any Kenney greybox material into the fractured-star sci-fi language.
- **Files:** Existing tilesets, parallax backgrounds, props/decals/signage and map visual layers, ambient animation/tween definitions, asset keys/load paths, `docs/asset_protocol.md` and the asset manifest.
- **Acceptance checks:** No franchise location, emblem, flag, display, vehicle, or extracted background survives; decorative and collision layers still align; landmarks do not obscure hazards or actors; ambient motion stops or resumes correctly with pause and restart; each biome reads differently in a screenshot while retaining the shared motif; no new level mechanic is introduced during art replacement.
- **Depends on:** Phases 15 and 19.

### Phase 23 — Cohesive title, HUD, menus, and results presentation

- **Goal:** Apply the fractured-star language to the STARFALL GUARDIANS title, HUD, pause/settings, sidegrade, and results screens using original Guardian portraits and normalized iconography, without changing their validated flows.
- **Files:** Existing HUD/menu/shop/results UI modules and styles, `index.html` visible title/metadata, `content.fanmade.ts` UI labels, original logo/UI assets; Kenney Game Icons only for temporary control/settings symbols with manifest records.
- **Acceptance checks:** No Avengers-style emblem, poster layout, copied screen, unlicensed logo font, or franchise terminology remains; active hero, health, boss phase, cooldown, objectives, focus, and rank measures are readable during play; keyboard/gamepad navigation and visible focus are preserved; information is not encoded by color alone; no additional menu or economy feature is added.
- **Depends on:** Phases 16–20 and 22.

### Phase 24 — Tiered combat feedback and simulation-safe hit-stop

- **Goal:** Centralize brief hit-stop, impact poses/flashes, directional particles, restrained camera impulses, and sound-event hooks for light hits, heavy hits, blocks, kills, and player damage, with distinct intensity by hero and event.
- **Files:** Existing combat event/damage pipeline, shared feedback/effects controller, camera and animation integration, pooled particle emitters, existing settings/configuration flags, feedback tests; Kenney Particle Pack only as listed CC0 source material with provenance records.
- **Acceptance checks:** Every hit produces feedback once and matches actual damage timing; hit-stop never advances physics, duplicates inputs, or desynchronizes invulnerability and attack state; particles are pooled and cleaned on restart; shake and flash intensity can be reduced through configuration even before the settings UI pass; heavy combat preserves silhouettes, hazards, frame rate, and valid player responses.
- **Depends on:** Phases 4–12 and 19–23.

### Phase 25 — Original compact score and coherent sound pass

- **Goal:** Use the existing Phaser audio layer for an original exploration/combat crossfade plus one boss-phase layer, and establish a small coherent synth/UI/ambience SFX family without performance-reactive music or a new audio dependency.
- **Files:** Existing audio manager, music/SFX assets and event hooks, pause/restart/browser-unlock integration, mix settings and audio tests; only original compositions plus the Kenney and SubspaceAudio sources listed in Section B, recorded in `docs/asset_protocol.md` and the asset manifest.
- **Acceptance checks:** No copied or recognizable franchise melody, actor recording, or ripped sound remains; music transitions occur on musical boundaries without drift or stacked loops; gameplay SFX latency is independent of music timing; browser autoplay unlock, pause, tab suspension, death, boss transition, and repeated restart behave correctly; temporary chiptunes are excluded from release and selected CC0 SFX are trimmed/processed or replaced with original synth sounds.
- **Depends on:** Phases 12, 22, and 24.

### Phase 26 — Compact narrative in motion

- **Goal:** Establish the Guardians' original identities, relationships, and the starfall stakes through a brief playable opening, sparse safe-moment exchanges, environmental consequences, The Tyrant's behavior, and a concise ending.
- **Files:** `content.fanmade.ts`, existing mission narrative/trigger modules, subtitle/transcript UI, environmental-state and boss-behavior accents, narrative trigger/save tests, any original synthesized dialogue assets with provenance records.
- **Acceptance checks:** No Marvel identity, location, plot beat, catchphrase, quoted dialogue, or actor imitation remains; story rarely removes control and never masks live combat audio or hazards; repeated lines have cooldowns and retry rules; subtitles and a transcript communicate every line; skipping, pausing, restarting, or revisiting cannot duplicate or permanently miss critical triggers; no branching dialogue, voiced cinematic, or lore campaign is added.
- **Depends on:** Phases 20–25.

### Phase 27 — Remapping and readability settings

- **Goal:** Add persistent keyboard/gamepad remapping, independent screen-shake and flash controls, and readable UI scaling through the existing settings screen and the feedback hooks established earlier.
- **Files:** Existing input binding and settings UI/persistence modules, camera/feedback configuration, HUD/menu layout and prompt rendering, settings and navigation tests; Kenney Game Icons only where already listed for temporary prompts/icons.
- **Acceptance checks:** Binding conflicts are identified and resolved without trapping menu navigation; prompts immediately reflect current device and bindings; settings persist across reload and versioned save migration; shake and flash reductions affect every relevant source including the boss; supported UI scales preserve focus, legibility, and access to every button without hiding gameplay-critical information.
- **Depends on:** Phases 23–26.

---

## Section E — Risks and what NOT to do

### What NOT to do

- Do not rewrite working systems; make scoped changes within the existing Phaser, input, combat, level, UI, save, and audio architecture unless a phase explicitly requires a localized refactor.
- Do not use trademarked or copyrighted franchise IP, including character identities, names, emblems, locations, dialogue, story beats, actor likenesses or imitations, music, or extracted assets; keep the game entirely within the original STARFALL GUARDIANS IP.
- Do not buy or require paid assets, and do not add a dependency without first checking its license, compatibility, necessity, and maintenance status.
- Do not add grid pathfinding, navigation meshes, or a new enemy-movement architecture; retain direct steering and line-of-sight checks within the validated side-view combat model.
- Do not build full adaptive or performance-reactive music; limit scoring to the planned compact exploration/combat crossfade and one boss-phase layer.
- Do not ship unverified AI-generated or otherwise generated assets; review their visual quality, originality, provenance, license terms, and release eligibility before use.
- Do not wholesale replace the art direction or discard validated visual layers; iterate in scoped passes while preserving collision alignment, choreography, silhouettes, and readability.
- Do not add lengthy cutscenes, branching dialogue, voiced cinematics, or control-stopping lore sequences; deliver narrative briefly in motion and safe moments.
- Do not add online leaderboards, accounts, networking, telemetry, or backend services.
- Do not distribute placeholders or third-party material without verified license permission and complete provenance records; temporary assets must be replaced or cleared before release.
- **Do not treat a successful typecheck as gameplay validation.**

### Top 5 risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Scoped combat, boss, or progression changes regress previously validated behavior. | Medium | High | Change one phase-scoped system at a time, preserve existing contracts, run focused regression tests, and manually replay affected encounters and restart paths. |
| Franchise material, unclear provenance, or incompatible asset/dependency licenses survive into a release candidate. | Medium | High | Maintain the asset manifest and provenance records, audit every source and visible/audible asset, perform dependency license checks, and block release on unresolved material. |
| Art, effects, UI, or audio polish obscures hazards, actors, prompts, or combat timing. | Medium | High | Validate at representative viewport and UI scales, preserve silhouettes and collision alignment, cap effects, test reduced shake/flash settings, and review gameplay captures rather than isolated assets. |
| Pause, death, restart, remapping, save migration, or browser audio lifecycle changes create stuck or duplicated state. | Medium | High | Exercise transition matrices and repeated restarts, test keyboard/gamepad navigation and conflict recovery, verify persistence and migrations, and automate lifecycle invariants where practical. |
| Automated checks pass while real gameplay remains broken, unbalanced, or incomplete. | High | High | Require clean-console browser playthroughs of every hero and level, boss and results verification, performance checks, and explicit human sign-off against the release gate. |

### Release gate

The re-developed game ships only when every item passes on the exact release candidate:

- [ ] Typecheck, automated tests, and the production build complete successfully with no release-blocking warnings or errors.
- [ ] Human browser playthroughs verify every hero, level, boss phase, upgrade/results flow, pause, death, and repeated restart with a clean console.
- [ ] Keyboard/gamepad controls, remapping, prompts, save migration, audio unlock, UI scaling, and reduced shake/flash settings work at supported viewports.
- [ ] Combat readability, frame rate, memory cleanup, music transitions, and gameplay SFX latency remain acceptable during the heaviest encounters.
- [ ] The complete IP, provenance, and dependency-license audit passes; no franchise material, unlicensed placeholder, or unverified generated asset remains.
- [ ] The release contains no known progression blocker, unwinnable state, data-loss defect, or other release-blocking issue, and a reviewer records explicit sign-off.
