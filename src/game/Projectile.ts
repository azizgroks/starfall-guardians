import Phaser from 'phaser';
import type { ProjectileOptions } from './LevelApi';

interface ProjectileOwner {
  active: boolean;
  isDead?: boolean;
}

interface OwnedProjectileOptions extends ProjectileOptions {
  owner?: ProjectileOwner;
  projectileId?: number;
}

interface ProjectilePool {
  all: Set<Projectile>;
  free: Projectile[];
  closed: boolean;
}

const pools = new WeakMap<Phaser.Scene, ProjectilePool>();
const liveProjectiles = new Set<Projectile>();

function getPool(scene: Phaser.Scene): ProjectilePool {
  const existing = pools.get(scene);
  if (existing) return existing;

  const pool: ProjectilePool = { all: new Set(), free: [], closed: false };
  const close = (): void => {
    if (pool.closed) return;
    pool.closed = true;
    for (const projectile of [...pool.all]) projectile.destroy(true);
    pool.all.clear();
    pool.free.length = 0;
    pools.delete(scene);
  };
  pools.set(scene, pool);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, close);
  scene.events.once(Phaser.Scenes.Events.DESTROY, close);
  return pool;
}

export class Projectile extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  public damage = 0;
  public fromPlayer = false;
  public projectileId = 0;

  private static nextProjectileId = 1;
  private static readonly maxFreePerScene = 32;
  private life = 0;
  private owner?: ProjectileOwner;
  private pooled = false;

  constructor(scene: Phaser.Scene, options: ProjectileOptions) {
    super(scene, options.x, options.y, options.texture ?? 'fx_bolt');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    getPool(scene).all.add(this);
    this.configure(options as OwnedProjectileOptions);
  }

  /** Reuse a retired projectile without changing the existing constructor API. */
  public static acquire(scene: Phaser.Scene, options: ProjectileOptions): Projectile {
    const pool = getPool(scene);
    const projectile = pool.free.pop();
    if (projectile) {
      projectile.configure(options as OwnedProjectileOptions);
      return projectile;
    }
    return new Projectile(scene, options);
  }

  public static retireOwned(owner: ProjectileOwner): void {
    for (const projectile of [...liveProjectiles]) {
      if (projectile.owner === owner) projectile.retire();
    }
  }

  public static retireAll(scene: Phaser.Scene): void {
    for (const projectile of [...liveProjectiles]) {
      if (projectile.scene === scene) projectile.retire();
    }
  }

  public get isDead(): boolean {
    return !this.active || this.pooled || !this.body?.enable;
  }

  public update(delta: number): boolean {
    if (this.isDead) return false;

    const player = (this.scene as any).player;
    if (
      this.owner && (!this.owner.active || this.owner.isDead)
      || player && (!player.active || player.isDead)
    ) {
      this.retire();
      return false;
    }

    this.life -= Math.max(0, delta);
    if (this.life <= 0) {
      this.retire();
      return false;
    }
    return true;
  }

  /** Atomically consume a collision so a projectile can damage only one target. */
  public consume(): boolean {
    if (this.isDead) return false;
    this.retire();
    return true;
  }

  public retire(): void {
    if (this.pooled || !this.scene) return;
    this.pooled = true;
    liveProjectiles.delete(this);
    this.owner = undefined;
    if (this.body) {
      this.body.enable = false;
      this.body.setVelocity(0, 0);
    }
    this.setActive(false).setVisible(false);

    const pool = pools.get(this.scene);
    if (!pool || pool.closed) {
      this.destroy(true);
    } else if (pool.free.length < Projectile.maxFreePerScene) {
      pool.free.push(this);
    } else {
      this.destroy();
    }
  }

  public override destroy(fromScene?: boolean): void {
    const scene = this.scene;
    const pool = scene ? pools.get(scene) : undefined;
    if (pool) {
      pool.all.delete(this);
      const index = pool.free.indexOf(this);
      if (index >= 0) pool.free.splice(index, 1);
    }
    liveProjectiles.delete(this);
    this.owner = undefined;
    this.pooled = false;
    if (this.body) this.body.enable = false;
    super.destroy(fromScene);
  }

  private configure(options: OwnedProjectileOptions): void {
    this.pooled = false;
    this.owner = options.owner;
    this.projectileId = options.projectileId ?? Projectile.nextProjectileId++;
    this.damage = options.damage;
    this.fromPlayer = options.fromPlayer;
    this.life = Math.max(0, options.life ?? 4000);

    this.setTexture(options.texture ?? 'fx_bolt');
    this.setPosition(options.x, options.y);
    this.setActive(true).setVisible(true).setDepth(40).setAlpha(1);
    this.setScale(options.scale ?? 1);
    this.clearTint();
    if (options.tint !== undefined) this.setTint(options.tint);

    this.body.enable = true;
    this.body.reset(options.x, options.y);
    this.body.setSize(options.width ?? 24, options.height ?? 24);
    this.body.setAllowGravity(false);
    this.body.setVelocity(options.vx, options.vy);
    liveProjectiles.add(this);
  }
}
