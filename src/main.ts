import Phaser from 'phaser';
import { screenSize, debugConfig, renderConfig } from './gameConfig.json';
import './styles/tailwind.css';

// Import scenes
import { Preloader } from './scenes/Preloader';
import { TitleScreen } from './scenes/TitleScreen';
import { CharacterSelectScene } from './scenes/CharacterSelectScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import UIScene from './scenes/UIScene';
import { PauseUIScene } from './scenes/PauseUIScene';
import { VictoryUIScene } from './scenes/VictoryUIScene';
import { GameCompleteUIScene } from './scenes/GameCompleteUIScene';
import { GameOverUIScene } from './scenes/GameOverUIScene';
import { ShopScene } from './scenes/ShopScene';

// Import level scenes
import { Level1RuinedCity } from './scenes/Level1RuinedCity';
import { Level2SkyFortress } from './scenes/Level2SkyFortress';
import { Level3DeadMoon } from './scenes/Level3DeadMoon';
import { AudioSynth } from './game/AudioSynth';
import { Music } from './game/Music';
import { storage } from './game/storage';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: 960,
  height: 540,
  backgroundColor: '#1a1a2e',
  parent: 'game-container',
  dom: {
    createContainer: true,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  physics: {
    default: 'arcade',
    arcade: {
      fps: 120,
      debug: debugConfig.debug.value,
      debugShowBody: debugConfig.debug.value,
      debugShowStaticBody: debugConfig.debug.value,
      debugShowVelocity: debugConfig.debug.value,
      gravity: { x: 0, y: 1400 },
    },
  },
  pixelArt: true,
  roundPixels: true,
  fps: {
    target: 60,
    min: 30,
  },
  render: {
    antialias: false,
  },
};

const game = new Phaser.Game(config);
const audio = new AudioSynth();
const music = new Music(audio);
audio.setMuted(storage.get('starfall.audio.muted') === 'true');
game.registry.set('audio', audio);
game.registry.set('music', music);

const suspensionReasons = new Set<'pause' | 'hidden'>();
const suspendAudio = (reason: 'pause' | 'hidden'): void => {
  suspensionReasons.add(reason);
  void audio.suspend().catch(() => undefined);
};
const resumeAudio = (reason: 'pause' | 'hidden'): void => {
  suspensionReasons.delete(reason);
  if (suspensionReasons.size === 0 && audio.ctx && !document.hidden) {
    void audio.resume().catch(() => undefined);
  }
};
game.events.on(Phaser.Core.Events.PAUSE, () => suspendAudio('pause'));
game.events.on(Phaser.Core.Events.RESUME, () => resumeAudio('pause'));
game.events.on(Phaser.Core.Events.HIDDEN, () => suspendAudio('hidden'));
game.events.on(Phaser.Core.Events.VISIBLE, () => resumeAudio('hidden'));
const handleVisibilityChange = (): void => {
  if (document.hidden) suspendAudio('hidden');
  else resumeAudio('hidden');
};
document.addEventListener('visibilitychange', handleVisibilityChange);
game.events.once(Phaser.Core.Events.DESTROY, () => {
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  music.destroy();
  audio.destroy();
});

// Set canvas CSS touch-action: none
const canvas = game.canvas;
if (canvas) {
  canvas.style.touchAction = 'none';
}

// Preloader: Load all game resources
game.scene.add('Preloader', Preloader, true);

// TitleScreen
game.scene.add('TitleScreen', TitleScreen);

// Character Select
game.scene.add('CharacterSelectScene', CharacterSelectScene);

// Level Select
game.scene.add('LevelSelectScene', LevelSelectScene);

// Level scenes
game.scene.add('Level1Scene', Level1RuinedCity);
game.scene.add('Level2Scene', Level2SkyFortress);
game.scene.add('Level3Scene', Level3DeadMoon);

// UI-related scenes
game.scene.add('UIScene', UIScene);
game.scene.add('PauseUIScene', PauseUIScene);
game.scene.add('VictoryUIScene', VictoryUIScene);
game.scene.add('GameCompleteUIScene', GameCompleteUIScene);
game.scene.add('GameOverUIScene', GameOverUIScene);
game.scene.add('ShopScene', ShopScene);

const pauseScene = game.scene.getScene('PauseUIScene');
pauseScene.events.on(Phaser.Scenes.Events.START, () => suspendAudio('pause'));
pauseScene.events.on(Phaser.Scenes.Events.SHUTDOWN, () => resumeAudio('pause'));
for (const key of ['Level1Scene', 'Level2Scene', 'Level3Scene']) {
  game.scene.getScene(key).events.on(Phaser.Scenes.Events.START, () => music.startLevel());
}
for (const key of ['GameOverUIScene', 'VictoryUIScene', 'GameCompleteUIScene']) {
  game.scene.getScene(key).events.on(Phaser.Scenes.Events.START, () => music.stop());
}