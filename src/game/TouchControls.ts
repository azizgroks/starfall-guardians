import Phaser from 'phaser';
import type { InputManager, GameAction } from './InputManager';

export class TouchControls {
  private scene: Phaser.Scene;
  private input: InputManager;
  private container!: Phaser.GameObjects.Container;
  private joystickZone!: Phaser.GameObjects.Zone;
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickKnob!: Phaser.GameObjects.Arc;
  private jumpButton!: Phaser.GameObjects.Container;
  private attackButton!: Phaser.GameObjects.Container;
  private specialButton!: Phaser.GameObjects.Container;
  private ultimateButton!: Phaser.GameObjects.Container;
  private rotateOverlay!: Phaser.GameObjects.Container;

  private joystickActive = false;
  private pointerDownId: number | null = null;
  private actionPointers = new Map<GameAction, number>();

  constructor(scene: Phaser.Scene, input: InputManager) {
    this.scene = scene;
    this.input = input;
  }

  create(): void {
    this.container = this.scene.add.container(0, 0);
    this.container.setScrollFactor(0);
    this.container.setDepth(1000);

    this.createJoystick();
    this.createActionButtons();
    this.createRotateOverlay();

    this.setupPointerEvents();
    this.updateVisibility();
  }

  private createJoystick(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;

    this.joystickZone = this.scene.add.zone(0, 0, width * 0.45, height).setOrigin(0, 0);
    this.joystickZone.setInteractive();
    this.joystickZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.startJoystick(pointer);
    });
    this.container.add(this.joystickZone);

    this.joystickBase = this.scene.add.arc(0, 0, 64, 0x555555, 0.7);
    this.joystickKnob = this.scene.add.arc(0, 0, 28, 0xdddddd, 0.8);

    this.joystickBase.setInteractive({
      hitArea: new Phaser.Geom.Circle(64, 64, 64),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: true,
    });
    this.joystickKnob.setInteractive({
      hitArea: new Phaser.Geom.Circle(28, 28, 28),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: true,
    });

    this.joystickBase.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.startJoystick(pointer);
    });
    this.joystickKnob.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.startJoystick(pointer);
    });

    this.container.add(this.joystickBase);
    this.container.add(this.joystickKnob);
    this.joystickBase.setVisible(false);
    this.joystickKnob.setVisible(false);
  }

  private startJoystick(pointer: Phaser.Input.Pointer): void {
    if (this.joystickActive || pointer.x > this.scene.scale.width * 0.45) return;

    this.joystickActive = true;
    this.pointerDownId = pointer.id;
    this.joystickBase.setPosition(pointer.x, pointer.y).setVisible(true);
    this.joystickKnob.setPosition(pointer.x, pointer.y).setVisible(true);
    this.updateJoystick(pointer);
  }

  private updateJoystick(pointer: Phaser.Input.Pointer): void {
    const baseRadius = 64;
    const deadZone = 16;
    const maxKnobDist = baseRadius - 16;
    const localX = pointer.x - this.joystickBase.x;
    const localY = pointer.y - this.joystickBase.y;
    const dist = Math.sqrt(localX * localX + localY * localY);

    if (dist < deadZone) {
      this.setJoystickActions(false, false, false, false);
      this.joystickKnob.setPosition(this.joystickBase.x, this.joystickBase.y);
      return;
    }

    const clampedDist = Math.min(dist, maxKnobDist);
    const angle = Math.atan2(localY, localX);
    this.joystickKnob.setPosition(
      this.joystickBase.x + Math.cos(angle) * clampedDist,
      this.joystickBase.y + Math.sin(angle) * clampedDist,
    );

    this.setJoystickActions(
      localX < -baseRadius * 0.5,
      localX > baseRadius * 0.5,
      localY < -baseRadius * 0.5,
      localY > baseRadius * 0.5,
    );
  }

  private setJoystickActions(left: boolean, right: boolean, up: boolean, down: boolean): void {
    this.input.setActionDown('left', left);
    this.input.setActionDown('right', right);
    this.input.setActionDown('up', up);
    this.input.setActionDown('down', down);
  }

  private endJoystick(): void {
    this.setJoystickActions(false, false, false, false);
    this.joystickActive = false;
    this.pointerDownId = null;
    this.joystickBase.setVisible(false);
    this.joystickKnob.setVisible(false);
  }

  private createActionButtons(): void {
    const rightX = this.scene.scale.width - 80;

    this.jumpButton = this.createButton(rightX, 80, 72, 0xffd700, 'J', 'jump');
    this.attackButton = this.createButton(rightX, 180, 64, 0x00aaff, 'A', 'attack');
    this.specialButton = this.createButton(rightX, 260, 56, 0xaa00ff, 'S', 'special');
    this.ultimateButton = this.createButton(rightX, 340, 48, 0xff3355, 'U', 'ultimate');

    this.container.add(this.jumpButton);
    this.container.add(this.attackButton);
    this.container.add(this.specialButton);
    this.container.add(this.ultimateButton);
  }

  private createButton(
    x: number,
    y: number,
    radius: number,
    color: number,
    letter: string,
    action: GameAction,
  ): Phaser.GameObjects.Container {
    const container = this.scene.add.container(x, y);
    container.setScrollFactor(0);
    container.setDepth(1000);

    const bg = this.scene.add.circle(0, 0, radius, color, 0.7);
    const label = this.scene.add.text(0, 0, letter, {
      fontSize: `${radius * 0.5}px`,
      color: '#ffffff',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    container.add(bg);
    container.add(label);
    container.setInteractive({
      hitArea: new Phaser.Geom.Circle(0, 0, radius),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: true,
    });

    const release = (pointer?: Phaser.Input.Pointer) => {
      const pointerId = this.actionPointers.get(action);
      if (pointerId === undefined || (pointer && pointer.id !== pointerId)) return;
      this.actionPointers.delete(action);
      this.input.setActionDown(action, false);
    };

    container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.actionPointers.has(action)) return;
      this.actionPointers.set(action, pointer.id);
      this.input.setActionDown(action, true);
    });
    container.on('pointerup', release);
    container.on('pointerout', release);
    container.on('pointerupoutside', release);

    return container;
  }

  private createRotateOverlay(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;

    this.rotateOverlay = this.scene.add.container(0, 0);
    this.rotateOverlay.setScrollFactor(0);
    this.rotateOverlay.setDepth(1001);

    const rect = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7);
    const text = this.scene.add.text(width / 2, height / 2, 'Rotate your device for the best experience', {
      fontSize: '24px',
      color: '#ffffff',
      align: 'center',
    }).setOrigin(0.5);

    this.rotateOverlay.add(rect);
    this.rotateOverlay.add(text);
    this.rotateOverlay.setVisible(false);
  }

  private isLandscape = (): boolean => window.innerHeight < window.innerWidth;

  private showRotateOverlay = (): void => {
    if (!this.isLandscape()) {
      this.rotateOverlay.setVisible(true);
    } else {
      this.rotateOverlay.setVisible(false);
    }
  };

  private handlePointerMove = (pointer: Phaser.Input.Pointer): void => {
    if (this.joystickActive && this.pointerDownId === pointer.id) {
      this.updateJoystick(pointer);
    }
  };

  private handlePointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (this.joystickActive && this.pointerDownId === pointer.id) {
      this.endJoystick();
    }

    for (const [action, pointerId] of this.actionPointers) {
      if (pointerId === pointer.id) {
        this.actionPointers.delete(action);
        this.input.setActionDown(action, false);
      }
    }
  };

  private setupPointerEvents(): void {
    this.scene.input.addPointer(3);
    this.scene.input.on('pointermove', this.handlePointerMove);
    this.scene.input.on('pointerup', this.handlePointerUp);
    this.scene.input.on('pointerupoutside', this.handlePointerUp);

    window.addEventListener('orientationchange', this.showRotateOverlay);
    window.addEventListener('resize', this.showRotateOverlay);
    this.scene.scale.on('resize', this.showRotateOverlay);
  }

  private updateVisibility(): void {
    const landscape = this.isLandscape();
    this.container.setVisible(landscape);
    this.showRotateOverlay();
    if (!landscape) this.releaseControls();
  }

  private releaseControls(): void {
    this.endJoystick();
    for (const action of this.actionPointers.keys()) {
      this.input.setActionDown(action, false);
    }
    this.actionPointers.clear();
  }

  show(): void {
    this.updateVisibility();
  }

  hide(): void {
    this.releaseControls();
    this.container.setVisible(false);
    this.rotateOverlay.setVisible(false);
  }

  destroy(): void {
    this.releaseControls();
    this.scene.input.off('pointermove', this.handlePointerMove);
    this.scene.input.off('pointerup', this.handlePointerUp);
    this.scene.input.off('pointerupoutside', this.handlePointerUp);
    window.removeEventListener('orientationchange', this.showRotateOverlay);
    window.removeEventListener('resize', this.showRotateOverlay);
    this.scene.scale.off('resize', this.showRotateOverlay);
    this.container.destroy();
    this.rotateOverlay.destroy();
  }
}
