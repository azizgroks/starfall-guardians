/**
 * TextureFactory - bakes every sprite into a canvas texture at boot time.
 *
 * There are no image files in this project. Each texture is painted with the
 * PixelPainter and uploaded to the GPU as a nearest-filtered canvas texture so
 * the result stays crunchy, chunky and authentically 90s arcade.
 */

import Phaser from 'phaser';
import { PixelPainter } from './PixelPainter';
import {
  paintSwarmer,
  paintDrone,
  paintHealthShard,
  paintHydra,
  paintBulwark,
  paintArc,
  paintScoreShard,
  paintTyrant,
  paintTempest,
  type EnemyPose,
  type HeroPose,
} from './characterArt';

export type HeroId = 'arc' | 'tempest' | 'bulwark';
export type EnemyId = 'hydra' | 'swarmer' | 'drone';

const HERO_PAINTERS: Record<
  HeroId,
  (pose?: HeroPose) => PixelPainter
> = {
  arc: paintArc,
  tempest: paintTempest,
  bulwark: paintBulwark,
};

const HERO_SIZE: Record<HeroId, { width: number; height: number }> = {
  arc: { width: 32, height: 32 },
  tempest: { width: 32, height: 32 },
  bulwark: { width: 32, height: 32 },
};

const ENEMY_PAINTERS: Record<
  EnemyId,
  (pose?: EnemyPose) => PixelPainter
> = {
  hydra: paintHydra,
  swarmer: paintSwarmer,
  drone: paintDrone,
};

/** Paint a sprite into a canvas texture. */
export function createTextureFromPainter(
  scene: Phaser.Scene,
  key: string,
  painter: PixelPainter,
): void {
  if (scene.textures.exists(key)) return;

  const texture = scene.textures.createCanvas(
    key,
    painter.width,
    painter.height,
  );
  if (!texture) return;

  const context = texture.getContext();
  context.clearRect(0, 0, painter.width, painter.height);
  painter.forEachPixel((x, y, color) => {
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  });
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** Register a simple loop animation from a list of texture keys. */
function createAnim(
  scene: Phaser.Scene,
  key: string,
  frames: string[],
  frameRate: number,
): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({
    key,
    frames: frames.map((textureKey) => ({ key: textureKey })),
    frameRate,
    repeat: -1,
  });
}

/** Register a one-shot animation from a list of texture keys. */
function createOnceAnim(
  scene: Phaser.Scene,
  key: string,
  frames: string[],
  frameRate: number,
): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({
    key,
    frames: frames.map((textureKey) => ({ key: textureKey })),
    frameRate,
    repeat: 0,
  });
}

/**
 * Build every texture + animation used by the game.
 * Safe to call more than once (already created keys are skipped).
 */
export function buildAllTextures(scene: Phaser.Scene): void {
  (Object.keys(HERO_PAINTERS) as HeroId[]).forEach((id) => {
    const paint = HERO_PAINTERS[id];

    const idle0 = `${id}_idle_0`;
    const idle1 = `${id}_idle_1`;
    createTextureFromPainter(scene, idle0, paint({ bob: 0 }));
    createTextureFromPainter(scene, idle1, paint({ bob: 1 }));

    const walkFrames: string[] = [];
    for (let phase = 0; phase < 4; phase++) {
      const key = `${id}_walk_${phase}`;
      createTextureFromPainter(
        scene,
        key,
        paint({ legPhase: phase, bob: phase % 2 === 0 ? 0 : 1 }),
      );
      walkFrames.push(key);
    }

    // Jump: 2 frames (crouch launch, apex)
    const jump0 = `${id}_jump_0`;
    const jump1 = `${id}_jump_1`;
    createTextureFromPainter(scene, jump0, paint({ legPhase: 0, bob: 0, crouch: 0 }));
    createTextureFromPainter(scene, jump1, paint({ legPhase: 1, bob: 1, crouch: 1 }));

    // Attack: 3 frames (windup, swing, hit)
    const attack0 = `${id}_attack_0`;
    const attack1 = `${id}_attack_1`;
    const attack2 = `${id}_attack_2`;
    createTextureFromPainter(scene, attack0, paint({ attack: true, bob: 0, attackPhase: 0 }));
    createTextureFromPainter(scene, attack1, paint({ attack: true, bob: 1, attackPhase: 1 }));
    createTextureFromPainter(scene, attack2, paint({ attack: true, bob: 0, attackPhase: 2 }));

    const attackFrames = [attack0, attack1, attack2];
    createAnim(scene, `${id}_idle`, [idle0, idle1], 4);
    createAnim(scene, `${id}_walk`, walkFrames, 10);
    createAnim(scene, `${id}_run`, walkFrames, 10);
    createOnceAnim(scene, `${id}_jump`, [jump0, jump1], 12);
    createOnceAnim(scene, `${id}_jump_up`, [jump0], 12);
    createOnceAnim(scene, `${id}_jump_down`, [jump1], 12);
    createOnceAnim(scene, `${id}_attack`, attackFrames, 15);
    createOnceAnim(scene, `${id}_punch`, attackFrames, 15);
    createOnceAnim(scene, `${id}_kick`, attackFrames, 15);
    createOnceAnim(scene, `${id}_shoot`, attackFrames, 15);
    createOnceAnim(scene, `${id}_ultimate`, attackFrames, 15);
    createOnceAnim(scene, `${id}_die`, [jump1, idle0], 8);
    createAnim(scene, `${id}_hurt`, [idle0], 1);
  });

  createAnim(scene, 'player_idle_anim', ['arc_idle_0', 'arc_idle_1'], 4);
  createAnim(scene, 'player_walk_anim', ['arc_walk_0', 'arc_walk_1'], 10);
  createOnceAnim(scene, 'player_jump_up_anim', ['arc_jump_0'], 12);
  createOnceAnim(scene, 'player_jump_down_anim', ['arc_jump_1'], 12);
  createOnceAnim(scene, 'player_punch_anim', ['arc_attack_0', 'arc_attack_1'], 15);
  createOnceAnim(scene, 'player_kick_anim', ['arc_attack_1', 'arc_attack_2'], 15);
  createOnceAnim(scene, 'player_shoot_anim', ['arc_attack_0', 'arc_attack_1'], 15);
  createOnceAnim(scene, 'player_ultimate_anim', ['arc_attack_0', 'arc_attack_1', 'arc_attack_2'], 15);
  createOnceAnim(scene, 'player_die_anim', ['arc_jump_1', 'arc_idle_0'], 8);

  (Object.keys(ENEMY_PAINTERS) as EnemyId[]).forEach((id) => {
    const paint = ENEMY_PAINTERS[id];
    const idle0 = `${id}_idle_0`;
    const idle1 = `${id}_idle_1`;
    createTextureFromPainter(scene, idle0, paint({ bob: 0 }));
    createTextureFromPainter(scene, idle1, paint({ bob: 1 }));
    createAnim(scene, `${id}_idle`, [idle0, idle1], 4);

    if (id !== 'drone') {
      const walkFrames: string[] = [];
      for (let phase = 0; phase < 4; phase++) {
        const key = `${id}_walk_${phase}`;
        createTextureFromPainter(scene, key, paint({ legPhase: phase }));
        walkFrames.push(key);
      }
      createAnim(scene, `${id}_walk`, walkFrames, 8);
    }
  });

  createAnim(scene, 'swarmer_run', ['swarmer_walk_0', 'swarmer_walk_1', 'swarmer_walk_2', 'swarmer_walk_3'], 8);
  createOnceAnim(scene, 'swarmer_jump', ['swarmer_idle_0', 'swarmer_idle_1'], 8);

  for (let frame = 0; frame < 4; frame++) {
    createTextureFromPainter(scene, `sentinel_idle_${frame}`, paintDrone({ bob: frame % 2 }));
    createTextureFromPainter(scene, `ripper_idle_${frame}`, paintHydra({ bob: frame % 2 }));
  }
  const sentinelFrames = Array.from({ length: 4 }, (_, frame) => `sentinel_idle_${frame}`);
  const ripperFrames = Array.from({ length: 4 }, (_, frame) => `ripper_idle_${frame}`);
  createAnim(scene, 'sentinel_idle', sentinelFrames, 6);
  createAnim(scene, 'sentinel_fly', sentinelFrames, 8);
  createAnim(scene, 'ripper_idle', ripperFrames, 6);
  createAnim(scene, 'ripper_fly', ripperFrames, 10);
  createAnim(scene, 'ripper_dash', [...ripperFrames].reverse(), 16);

  // Tyrant
  const tyrantIdle0 = 'tyrant_idle_0';
  const tyrantIdle1 = 'tyrant_idle_1';
  createTextureFromPainter(scene, tyrantIdle0, paintTyrant({ bob: 0 }));
  createTextureFromPainter(scene, tyrantIdle1, paintTyrant({ bob: 1 }));
  createAnim(scene, 'tyrant_idle', [tyrantIdle0, tyrantIdle1], 4);

  const tyrantWalk: string[] = [];
  for (let phase = 0; phase < 4; phase++) {
    const key = `tyrant_walk_${phase}`;
    createTextureFromPainter(scene, key, paintTyrant({ legPhase: phase }));
    tyrantWalk.push(key);
  }
  createAnim(scene, 'tyrant_walk', tyrantWalk, 7);

  const tyrantAttack0 = 'tyrant_attack_0';
  const tyrantAttack1 = 'tyrant_attack_1';
  createTextureFromPainter(scene, tyrantAttack0, paintTyrant({ attack: true }));
  createTextureFromPainter(scene, tyrantAttack1, paintTyrant({ attack: true, bob: 1 }));
  createOnceAnim(scene, 'tyrant_attack', [tyrantAttack0, tyrantAttack1], 8);

  // Pickups
  createTextureFromPainter(scene, 'pickup_health', paintHealthShard());
  createTextureFromPainter(scene, 'pickup_score', paintScoreShard());

  // Projectiles
  const laser = new PixelPainter(10, 4);
  laser.rect(0, 1, 7, 2, '#49d6ff');
  laser.rect(7, 0, 3, 4, '#ffffff');
  createTextureFromPainter(scene, 'fx_laser', laser);

  const bolt = new PixelPainter(8, 8);
  bolt.circle(4, 4, 3, '#ff3b3b');
  bolt.circle(4, 4, 1, '#ffe0a0');
  createTextureFromPainter(scene, 'fx_bolt', bolt);

  const stone = new PixelPainter(10, 10);
  stone.circle(5, 5, 4, '#c04bff');
  stone.circle(5, 5, 2, '#f0c8ff');
  createTextureFromPainter(scene, 'fx_stone', stone);

  const shard = new PixelPainter(8, 8);
  shard.rect(3, 0, 2, 8, '#8cff3a');
  shard.rect(0, 3, 8, 2, '#8cff3a');
  createTextureFromPainter(scene, 'fx_shard', shard);
}

/** Hero display size (world pixels) for each hero. */
export function heroDisplaySize(id: HeroId): { width: number; height: number } {
  const size = HERO_SIZE[id];
  return { width: size.width * 4, height: size.height * 4 };
}
