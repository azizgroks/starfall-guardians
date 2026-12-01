# GDD Core Rules (Universal)

> Applies to ALL game archetypes. Config-First philosophy.

---

## Design Philosophy

1. **Config-Driven**: All numeric values in `gameConfig.json` — never hardcode
2. **Behavior-Based**: Use existing behaviors from module, not custom code
3. **Hook-Oriented**: Extend via hook overrides, not base class modification
4. **Template-First**: Copy templates, modify config — never write from scratch

---

## Output Structure (6 Sections)

The GDD is a **Technical Specification** — every section is a contract for one execution step:

| Section | Title                         | Downstream Consumer                                             |
| ------- | ----------------------------- | --------------------------------------------------------------- |
| **0**   | Technical Architecture        | `LevelManager.ts`, `main.ts` — scene registration               |
| **1**   | Visual Style & Asset Registry | `generate_game_assets` tool — asset generation                  |
| **2**   | Game Configuration            | `src/gameConfig.json` — config overwrite                        |
| **3**   | Entity/Scene Architecture     | Template files — behavior composition / hook implementation     |
| **4**   | Level/Content Design          | `generate_tilemap` tool (platformer) or content data (ui_heavy) |
| **5**   | Implementation Roadmap        | `todo_write` — file-level task list                             |

---

## Section Guidelines

### Section 0: Technical Architecture

- State archetype, base classes, resolution
- Draw the scene flow diagram: `TitleScreen -> SceneA -> SceneB -> ...`
- List `LevelManager.LEVEL_ORDER` as an exact array of strings
- List EVERY scene key string used in `scene.start()` calls

### Section 1: Asset Registry (CRITICAL — most important for downstream)

**Style Anchor**: One vivid sentence describing the art direction.

**Asset Table Format** (STRICT):
| type | key | description | params |
|------|-----|-------------|--------|
| background | xxx_bg | [vivid environment description for AI generation] | resolution: "1536\*1024" |
| tileset | xxx_tiles | [terrain style] | tileset_size: 3 |
| animation | player | [character desc, VIEW direction] | idle(2), run(2), jump(2), attack_1(2), attack_2(2), die(2) |
| image | xxx_portrait | [character desc, VIEW direction] | - |
| audio | xxx_sfx | [sound description] | audioType: "sfx" |
| audio | xxx_bgm | [music mood description] | audioType: "bgm", duration: 20 |

**View Direction by Archetype**:

- platformer: "SIDE VIEW facing RIGHT" (animation)
- top_down: "TOP-DOWN VIEW facing DOWN" (animation)
- ui_heavy: "FRONT VIEW, bust shot, portrait style" (image, NOT animation)

### Section 2: Game Configuration

Write the COMPLETE `gameConfig.json` content with exact numbers and comments.
Use the config schema from `design_rules.md` as the template. Fill every value.

### Section 3: Entity / Scene Architecture

See archetype-specific guidance in `template_api.md` for:

- Which base classes to extend
- Which behaviors/components to attach (with exact config params)
- Which hooks to override (with exact descriptions of what each does)
- animKeys mapping (for platformer characters)

### Section 4: Level / Content Design

See archetype-specific `design_rules.md` for:

- platformer: ASCII map blueprints (use predefined templates!)
- ui_heavy: Dialogue scripts, card decks, question banks

### Section 5: Implementation Roadmap

Numbered list of file-level operations:

```
1. UPDATE LevelManager.ts: LEVEL_ORDER = [...]
2. UPDATE main.ts: register scenes
3. UPDATE gameConfig.json: paste Section 2
4. COPY _TemplateX.ts -> NewFile.ts: override hooks [list them]
5. ...
```

---

## Balance Guidelines

### Entity Sizes (pixels)

| Entity             | Typical Height |
| ------------------ | -------------- |
| Player             | 64-128         |
| Small Enemy        | 48-80          |
| Large Enemy / Boss | 128-192        |
| Collectible        | 32-48          |

### Health/Damage (Action Games)

| Entity | Health  | Damage |
| ------ | ------- | ------ |
| Player | 100     | 20-40  |
| Enemy  | 20-80   | 10-30  |
| Boss   | 150-400 | 25-60  |

---

## Forbidden in GDD

Do NOT write:

- "Implement X from scratch"
- "Create custom physics/AI/UI system"
- "Write new behavior class"
- Any code snippets (pseudocode descriptions only)
- Unspecified numeric values ("appropriate amount", "some damage")

Instead write:

- "Use [BehaviorName] with config: param1=X, param2=Y"
- "Override [hookName]: [exact description of what it does]"
- "Set gameConfig.playerConfig.maxHealth = 100"
- "Use predefined template [A/B/C/D] with modification: add 2 coins at row 10"

---

# STARFALL GUARDIANS — Art Bible and Readability Contract

This section governs targeted art passes on the existing game. Preserve working sprites, animation, collision, backgrounds, and effects unless a named readability defect requires a local edit. Do not regenerate the environment or replace the background wholesale.

## Visual thesis and shape language

**Style anchor:** Graphic science-fantasy pixel art in which heroic, fractured-star light cuts through a low-value ruined city; broad silhouettes, stepped edges, and sparse cosmic inlays keep combat readable.

- **Fractured-star motif:** One four-point star split by an offset diagonal fissure is the Guardians' shared mark. Use the complete mark on chests and important interactables; use only one or two shards in attacks and effects. Avoid scattering decorative stars across terrain.
- **Heroes:** Upright, outward-facing contours with open negative space around hands and weapons. Arc is a forward wedge with a split-star chest; Tempest is a narrow swept-back lightning silhouette; Bulwark is a wide squared silhouette with a shield-like shoulder line. Recognition must survive a solid black fill.
- **Enemies:** Hunched or top-heavy masses, inward-pointing limbs, and broken asymmetric contours. Never reuse a hero's upright torso, chest emblem, or open heroic stance.
- **Hazards:** Repeated inward chevrons, teeth, cracks, and acute angles. Interactables use closed diamonds, brackets, or rings with a steady central star. Pickups are compact and symmetric; neither may borrow hazard teeth or enemy spikes.
- **Environment:** Large horizontal and vertical masses, chipped block edges, and restrained detail. Background fractures are wider, softer, and less saturated than gameplay fractures.

## Cosmic materials and color

Cosmic material is dark mineral glass containing a few bright fracture seams, not a uniform neon surface. Use opaque mid-value body planes, one cool shadow plane, and small emissive accents. Metal has hard rectangular highlights; energy has tapered shards; stone has clustered, matte pixels.

Color supports role recognition but never carries it alone. Hero accents may be cyan, gold, or violet; enemies use ember/magenta accents; hazards use warm coral; interactables use cool white/cyan. Every role also retains its assigned silhouette, pattern, and motion signature. Grayscale and protanopia, deuteranopia, and tritanopia simulations must preserve the same role boundaries through value and shape.

## Value hierarchy and effect priority

Use five practical value bands: near-black background voids, dark scenery, mid-value actors, light gameplay edges, and peak-white event cores. Actors must separate from the pixels immediately behind them by a visible value step or a one-pixel contrasting rim.

1. **Peak white:** Player damage, parry/impact contact, and the final instant of a dangerous telegraph only.
2. **Bright:** Hero/enemy bodies, active hazard edges, attack arcs, and objective prompts.
3. **Mid:** Platforms, noncritical debris, persistent pickups, and inactive interactables.
4. **Dark:** Background architecture, distant particles, and decorative cosmic seams.
5. **Suppressed during combat:** Ambient motes, background pulses, and noninteractive glows.

When effects overlap, draw in this order: background; terrain; interactables; actors; gameplay projectiles and hazards; telegraphs; contact/damage feedback; HUD. Cull decorative particles before reducing any telegraph, actor rim, projectile, or HUD element. Full-screen flashes may not hide actors or persist beyond the contact frame.

## Hazards, telegraphs, and motion

Danger always combines at least three channels: a warm accent, a directional shape/pattern, and anticipatory motion. A static red tint is never a sufficient warning.

- **Ground hazard:** Inward chevrons converge, then the toothed active edge rises.
- **Projectile/line attack:** A thin broken line contracts toward its source, then a solid core travels along it.
- **Area attack:** A cracked ring closes inward, then sharp radial shards fire outward.
- **Interactable:** A complete bracket/ring breathes slowly without contracting teeth, flashing white, or accelerating like an attack.

Standard enemy anticipation is 240 ms, the final 80 ms uses a solid peak-bright outline, and the damaging pose holds for 100 ms before recovery; boss/heavy anticipation is 420 ms. The Ruined City collapsing span retains its established 750 ms fuse and final-80 ms outline. Difficulty scaling never shortens an active telegraph. The active hit shape must match the persistent telegraph footprint while internal chevrons contract. Cooldown visuals collapse or fragment away and cannot resemble anticipation. Motion remains readable with color removed: converge/contract means imminent danger, while a slow steady pulse means interaction.

## Representative combat-frame slice

The representative frame is the busiest legal Level 1 ruined-city encounter: hero, multiple enemies, active hazards/projectiles, an interactable, impact feedback, ambient effects, and HUD visible together. The readability slice is limited to character emblems/rims, hazard and telegraph marks, effect-value restraint, and UI styling in the existing files.

At native gameplay scale and at 50% scale, verify: the hero is found first; enemies cannot be confused with the hero; the next damaging area and its direction are unambiguous; interactables remain distinct; HUD text does not cover the threat; and all critical information survives grayscale plus common color-vision simulations. Test the actual peak-overlap frame rather than an empty-stage mockup. If it fails, reduce background/effect detail first, then adjust local actor rims or telegraph shapes—never solve it with a wholesale background redo.

## UI typography

Use the established display face for short titles and the established UI sans-serif for controls, HUD, and body copy; do not introduce a new font dependency. Uppercase, tracked display text is reserved for titles and major alerts. HUD labels are short uppercase text with a dark backing or shadow; numeric values use stable widths to prevent jitter. Body text uses normal sentence case and a comfortable line height. Minimum critical HUD text is 14 CSS px at desktop scale. Never communicate health, cooldown, or danger through hue alone: pair color with text, icon shape, fill level, or motion.
