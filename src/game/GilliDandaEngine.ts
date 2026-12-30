import * as THREE from 'three';
import { SoundManager } from '../audio/SoundManager';
import {
  CAMPAIGN_LEVELS,
  loadPlayerProgress,
  savePlayerProgress,
  type CampaignLevel,
  type PlayerProgress,
} from './CampaignData';
import {
  DANDA_LENGTH_M,
  type GameMode,
  type GameSettings,
  type HudSnapshot,
  type PlayerStats,
  type ShotResult,
  type TurnPhase,
} from '../types/game';
import { CameraController } from './CameraController';
import { Character } from './Character';
import { Danda } from './Danda';
import { Gilli } from './Gilli';
import { InputController } from './InputController';
import { ensureRapierInit, PhysicsWorld } from './PhysicsWorld';
import { createInitialPlayers, evaluateShot, getMaxRounds, resolveWinner } from './RulesEngine';
import { createVillageTextures, type VillageTextures } from './Textures';
import { VillageEnvironment } from './VillageEnvironment';

export class GilliDandaEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraCtrl: CameraController;
  private readonly input: InputController;
  public readonly sound: SoundManager;

  private physics!: PhysicsWorld;
  private textures!: VillageTextures;
  private village!: VillageEnvironment;
  private gilli!: Gilli;
  private danda!: Danda;
  private batterChar!: Character;
  private fielderChar!: Character;
  private extraFielders: { char: Character; pos: THREE.Vector3; homeX: number; homeZ: number }[] = [];

  private settings: GameSettings;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private progress: PlayerProgress = loadPlayerProgress();
  private activeCampaignLevel: CampaignLevel = CAMPAIGN_LEVELS[0];
  private campaignHeartsLeft = 4;
  private campaignTotalDistM = 0;
  private campaignStarsEarned = 0;
  private campaignCoinsEarned = 0;
  private timingCallout: string | null = null;
  private bestShotPos = new THREE.Vector3();

  private mode: GameMode = 'vs-ai';
  private phase: TurnPhase = 'menu';
  private activePlayerIndex: 0 | 1 = 0;
  private players: [PlayerStats, PlayerStats] = createInitialPlayers('vs-ai', 'classic-kutti');
  private round = 1;
  private maxRounds = 6;
  private currentAttemptsInTurn = 0;
  private readonly maxAttemptsPerTurn = 3;
  private lastShot: ShotResult | null = null;
  private winnerIndex: 0 | 1 | 'draw' | null = null;

  // Juice, timing & wind state
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private phaseTimer = 0;
  private hitStopTimer = 0;
  private gilliTouchedGround = false;
  private strikeChecked = false;
  private hasStruckAirborne = false;
  private timingMeter = 0;
  private footstepAccum = 0;
  private aiFlickDelay = 0;
  private aiHasSwung = false;
  private comboStreaks: [number, number] = [0, 0];
  private windSpeedKmh = 6;
  private windAngleDeg = 45;
  private windVecX = 0;
  private windVecZ = 0;

  // FPS & Adaptive quality
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private lowFpsSeconds = 0;
  private effectiveQuality: 'low' | 'medium' | 'high' = 'medium';
  private isMobile = false;

  // Reusable math vectors
  private readonly tmpVec1 = new THREE.Vector3();
  private readonly tmpVec2 = new THREE.Vector3();
  private readonly aimDir = new THREE.Vector3();
  private readonly batterPos = new THREE.Vector3(-0.65, 0, 0.55);
  private readonly fielderPos = new THREE.Vector3(1.5, 0, -22);
  private trickBonusPoints = 0;
  private trickBounceUsed = false;
  private fielderFetchStage: 'none' | 'running' | 'picking' | 'throwing' | 'done' = 'none';
  private fielderFetchTimer = 0;
  private fielderYaw = Math.PI;
  private disposed = false;
  private initialized = false;
  private pendingMode: GameMode | null = null;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.onHudUpdate = onHudUpdate;
    this.isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth < 900);

    this.effectiveQuality =
      settings.graphicsQuality === 'auto'
        ? this.isMobile
          ? 'low'
          : 'medium'
        : settings.graphicsQuality;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: this.effectiveQuality === 'high',
        powerPreference: 'high-performance',
      });
    } catch {
      this.renderer = new THREE.WebGLRenderer({ antialias: false });
    }
    this.renderer.shadowMap.enabled = this.effectiveQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.applyPixelRatio();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.cameraCtrl = new CameraController(width / height);
    this.input = new InputController(this.renderer.domElement);
    this.sound = new SoundManager();
    this.sound.setVolume(settings.masterVolume);
    this.sound.setAmbientEnabled(settings.ambientEnabled);
    this.randomizeWind();
  }

  public async init(): Promise<void> {
    await ensureRapierInit();
    if (this.disposed) return;

    this.physics = new PhysicsWorld();
    this.textures = createVillageTextures();
    this.village = new VillageEnvironment(this.scene, this.physics, this.textures);
    this.village.setTimeOfDay(this.settings.timeOfDay);
    this.village.setShadowQuality(this.effectiveQuality);

    this.gilli = new Gilli(this.physics, this.textures.gilliWood, this.scene);
    this.gilli.setSkin(this.settings.gilliSkin);
    this.danda = new Danda(this.textures.woodGrain, this.settings.dandaStyle);

    this.batterChar = new Character(
      { kurta: 0xf5ebd6, dhoti: 0xe3d8c3, gamcha: 0xd94e28, skin: 0xa66e46, turban: 0xf59e0b },
      this.scene
    );
    this.fielderChar = new Character(
      { kurta: 0x3b6f8c, dhoti: 0xded5c5, gamcha: 0xe8a331, skin: 0x9c643c },
      this.scene
    );
    for (let i = 0; i < 3; i++) {
      const c = new Character(
        { kurta: 0x4b5563, dhoti: 0xd6d3d1, gamcha: 0xf59e0b, skin: 0x9c643c },
        this.scene
      );
      c.group.visible = false;
      this.extraFielders.push({
        char: c,
        pos: new THREE.Vector3((i - 1) * 9, 0, -24 - i * 4),
        homeX: (i - 1) * 9,
        homeZ: -24 - i * 4,
      });
    }

    this.attachDandaToActiveBatter();
    this.resetTurnPositions();
    this.initialized = true;

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    if (this.pendingMode) {
      const m = this.pendingMode;
      this.pendingMode = null;
      this.startMatch(m);
    } else {
      this.emitHud();
    }
    this.loop(this.lastTime);
  }

  private randomizeWind(): void {
    this.windSpeedKmh = Math.round(3 + Math.random() * 14);
    this.windAngleDeg = Math.round(Math.random() * 360);
    const rad = (this.windAngleDeg * Math.PI) / 180;
    const strength = this.windSpeedKmh / 10;
    this.windVecX = Math.cos(rad) * strength;
    this.windVecZ = Math.sin(rad) * strength;
  }

  private attachDandaToActiveBatter(): void {
    const activeChar =
      this.activePlayerIndex === 0 ? this.batterChar : this.fielderChar;
    activeChar.rightHandSocket.add(this.danda.group);
  }

  public reloadProgress(): void {
    this.progress = loadPlayerProgress();
  }

  public startCampaignLevel(levelId: number): void {
    this.sound.init();
    this.progress = loadPlayerProgress();
    const lvl = CAMPAIGN_LEVELS.find((l) => l.id === levelId) ?? CAMPAIGN_LEVELS[0];
    this.activeCampaignLevel = lvl;
    if (!this.initialized) {
      this.pendingMode = 'campaign';
      return;
    }

    this.mode = 'campaign';
    this.players = createInitialPlayers('practice', 'classic-kutti');
    this.players[0].name = 'You';
    this.players[1].name = lvl.rivalName;
    this.activePlayerIndex = 0;
    this.round = 1;
    this.maxRounds = lvl.hearts;
    this.campaignHeartsLeft = lvl.hearts;
    this.campaignTotalDistM = 0;
    this.campaignStarsEarned = 0;
    this.campaignCoinsEarned = 0;
    this.currentAttemptsInTurn = 0;
    this.comboStreaks = [0, 0];
    this.lastShot = null;
    this.timingCallout = null;
    this.winnerIndex = null;
    this.village.setBestDistanceFlag(false);

    // Wind & time of day for this level
    this.windSpeedKmh = lvl.windSpeedKmh;
    this.windAngleDeg = lvl.windSpeedKmh > 0 ? (lvl.id * 73) % 360 : 0;
    const rad = (this.windAngleDeg * Math.PI) / 180;
    this.windVecX = Math.cos(rad) * (this.windSpeedKmh / 10);
    this.windVecZ = Math.sin(rad) * (this.windSpeedKmh / 10);
    this.village.setTimeOfDay(lvl.timeOfDay);

    // Configure fielders, pond & matkas
    this.village.configureLevelProps(lvl.hasPond, lvl.matkaCount);
    this.fielderChar.group.visible = lvl.fielders >= 1;
    this.extraFielders.forEach((ef, idx) => {
      ef.char.group.visible = idx + 2 <= lvl.fielders;
      ef.pos.set(ef.homeX, 0, ef.homeZ);
      ef.char.setPosition(ef.pos.x, 0, ef.pos.z);
    });

    this.attachDandaToActiveBatter();
    this.beginPositioning();
  }

  public startMatch(mode: GameMode): void {
    if (mode === 'campaign') {
      this.startCampaignLevel(this.activeCampaignLevel.id);
      return;
    }
    this.sound.init();
    if (!this.initialized) {
      this.pendingMode = mode;
      return;
    }
    this.mode = mode;
    this.players = createInitialPlayers(mode, this.settings.ruleset, this.settings.difficulty);
    this.maxRounds = getMaxRounds(this.settings.ruleset);
    this.activePlayerIndex = 0;
    this.round = 1;
    this.currentAttemptsInTurn = 0;
    this.comboStreaks = [0, 0];
    this.lastShot = null;
    this.timingCallout = null;
    this.winnerIndex = null;
    this.village.setBestDistanceFlag(false);
    this.village.configureLevelProps(false, 0);
    this.fielderChar.group.visible = true;
    this.extraFielders.forEach((ef) => {
      ef.char.group.visible = false;
    });
    this.randomizeWind();

    this.attachDandaToActiveBatter();
    this.beginPositioning();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.village?.updateAimArc(false);
    this.village?.updateLandingMarker(false);
    this.gilli?.placeAtPit(0);
    this.emitHud();
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.sound.setVolume(next.masterVolume);
    this.sound.setAmbientEnabled(next.ambientEnabled);
    if (this.danda) {
      this.danda.setStyle(next.dandaStyle);
    }
    if (this.gilli) {
      this.gilli.setSkin(next.gilliSkin);
    }
    if (this.village) {
      this.village.setTimeOfDay(next.timeOfDay);
    }
    if (next.graphicsQuality !== 'auto') {
      this.applyQuality(next.graphicsQuality);
    }
    this.emitHud();
  }

  public cycleCameraMode(): void {
    const order = ['follow', 'broadcast', 'gilli-cam'] as const;
    const idx = order.indexOf(this.cameraCtrl.mode);
    this.cameraCtrl.mode = order[(idx + 1) % order.length];
    this.emitHud();
  }

  public toggleTimeOfDay(): void {
    const isCurrentlyEvening =
      this.village?.currentTimeLabel === 'Golden Evening' ||
      this.settings.timeOfDay === 'evening';
    const next = isCurrentlyEvening ? 'day' : 'evening';
    this.updateSettings({ ...this.settings, timeOfDay: next });
  }

  public setMobileJoystick(x: number, y: number): void {
    this.input.setMobileJoystick(x, y);
  }

  public addMobileLookDelta(dx: number, dy: number): void {
    this.input.addMobileLookDelta(dx, dy);
  }

  public triggerMobileAction(held: boolean): void {
    this.sound.init();
    this.input.triggerMobileAction(held);
  }

  private applyQuality(q: 'low' | 'medium' | 'high'): void {
    if (this.effectiveQuality === q) return;
    this.effectiveQuality = q;
    this.applyPixelRatio();
    this.renderer.shadowMap.enabled = q !== 'low';
    if (this.village) {
      this.village.setShadowQuality(q);
    }
  }

  private applyPixelRatio(): void {
    const cap =
      this.effectiveQuality === 'low' ? 1.0 : this.effectiveQuality === 'medium' ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  private beginPositioning(): void {
    this.phase = 'positioning';
    this.phaseTimer = 0;
    this.gilliTouchedGround = false;
    this.strikeChecked = false;
    this.hasStruckAirborne = false;
    this.trickBonusPoints = 0;
    this.trickBounceUsed = false;
    this.timingMeter = 0;
    this.aiFlickDelay = 0.75 + Math.random() * 0.45;
    this.aiHasSwung = false;

    this.village.updateLandingMarker(false);
    this.attachDandaToActiveBatter();
    this.resetTurnPositions();
    this.danda.setIdlePose();
    this.emitHud();
  }

  private resetTurnPositions(): void {
    this.cameraCtrl.yaw = (Math.random() - 0.5) * 0.16;
    if (this.isAITurn()) {
      if (this.settings.difficulty === 'hard') {
        // Hard AI aims toward the 2x (-4.5, -26) or 3x (3.5, -36) target zones
        this.cameraCtrl.yaw = Math.random() > 0.45 ? 0.17 : -0.1;
      } else if (this.settings.difficulty === 'medium') {
        this.cameraCtrl.yaw = (Math.random() - 0.5) * 0.22;
      }
    }
    this.batterPos.set(-0.65, 0, 0.55);
    this.fielderPos.set((Math.random() - 0.5) * 6, 0, -21 - Math.random() * 5);

    const activeBatter =
      this.activePlayerIndex === 0 ? this.batterChar : this.fielderChar;
    const activeFielder =
      this.activePlayerIndex === 0 ? this.fielderChar : this.batterChar;

    activeBatter.setPosition(this.batterPos.x, 0, this.batterPos.z);
    activeBatter.setRotationY(0.15);
    this.fielderYaw = Math.PI;
    activeFielder.setPosition(this.fielderPos.x, 0, this.fielderPos.z);
    activeFielder.setRotationY(this.fielderYaw);
    activeFielder.setMoving(false);
    this.fielderFetchStage = 'none';
    this.fielderFetchTimer = 0;

    this.gilli.placeAtPit(this.cameraCtrl.yaw);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    // Brief 45ms impact hit-stop freeze on a crisp strike
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= rawDt;
      this.renderer.render(this.scene, this.cameraCtrl.camera);
      return;
    }

    // Subtle slow-motion around the apex of the flick so timing the smash feels great
    const inSweetSpotSlowMo =
      this.phase === 'airborne-flick' &&
      !this.isAITurn() &&
      this.gilli.position.y > 0.72;
    const slowMoFactor = Math.max(0.32, 0.52 - this.progress.upgrades.slowFlip * 0.06);
    const dt = inSweetSpotSlowMo ? rawDt * slowMoFactor : rawDt;

    this.elapsed += rawDt;

    // FPS tracking & adaptive quality
    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      this.checkAdaptiveQuality();
    }

    this.updateGame(dt, rawDt);
    this.renderer.render(this.scene, this.cameraCtrl.camera);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private checkAdaptiveQuality(): void {
    if (this.settings.graphicsQuality !== 'auto') return;
    if (this.currentFps < 40) {
      this.lowFpsSeconds += 0.5;
      if (this.lowFpsSeconds >= 2.0) {
        this.lowFpsSeconds = 0;
        if (this.effectiveQuality === 'high') this.applyQuality('medium');
        else if (this.effectiveQuality === 'medium') this.applyQuality('low');
      }
    } else {
      this.lowFpsSeconds = 0;
    }
  }

  private isAITurn(): boolean {
    return (
      (this.mode === 'vs-ai' || this.mode === 'traditional') &&
      this.activePlayerIndex === 1
    );
  }

  private updateGame(dt: number, rawDt: number): void {
    const { dx, dy } = this.input.consumeLookDelta();
    if (dx !== 0 || dy !== 0) {
      this.cameraCtrl.addOrbit(dx, dy);
    }

    if (this.phase !== 'menu') {
      this.gilli.applyAerodynamics(dt, this.windVecX, this.windVecZ);
      this.physics.step(dt, (h1, h2, started) => {
        if (!started) return;
        const gHandle = this.gilli.collider.handle;
        if (h1 === gHandle || h2 === gHandle) {
          const speed = this.gilli.getSpeed();
          if (speed > 1.2) {
            this.sound.playGroundImpact(Math.min(1, speed / 14));
            if (this.gilli.position.y < 0.45) {
              this.gilliTouchedGround = true;
              this.village.spawnDustBurst(this.gilli.position, 6, Math.min(1.4, speed / 10));
            }
          }
        }
      });
      this.gilli.syncFromPhysics();
    }

    this.danda.update(rawDt);
    this.village.update(rawDt, this.elapsed);

    const activeBatter =
      this.activePlayerIndex === 0 ? this.batterChar : this.fielderChar;
    const activeFielder =
      this.activePlayerIndex === 0 ? this.fielderChar : this.batterChar;

    if (this.phase === 'menu') {
      this.village.updateAimArc(false);
      this.cameraCtrl.yaw += rawDt * 0.08;
      this.cameraCtrl.updateBatterFollow(new THREE.Vector3(0, 0.4, 0), rawDt);
      activeBatter.update(rawDt, true);
      activeFielder.update(rawDt, false);
      return;
    }

    this.phaseTimer += dt;

    if (this.phase === 'positioning') {
      this.village.updateStrikeRing(false);
      this.updatePositioningPhase(dt, activeBatter, activeFielder);
    } else if (this.phase === 'airborne-flick') {
      this.village.updateAimArc(false);
      const sweetRadius = 0.34 + this.progress.upgrades.sweetSpot * 0.08;
      this.village.updateStrikeRing(!this.isAITurn(), this.gilli.position.y, sweetRadius);
      this.updateAirborneFlickPhase(dt, activeBatter);
    } else if (this.phase === 'flight' || this.phase === 'settling') {
      this.village.updateStrikeRing(false);
      this.updateFlightAndSettling(dt, activeBatter, activeFielder);
    } else if (this.phase === 'turn-result') {
      this.village.updateStrikeRing(false);
      this.village.updateLandingMarker(false);
      this.cameraCtrl.updateGilliFollow(this.gilli.position, rawDt);
      activeBatter.update(rawDt, true);
      this.updateFielderFetchSequence(rawDt, activeFielder);
      if (this.phaseTimer >= 3.2 || (this.fielderFetchStage === 'done' && this.phaseTimer >= 2.0)) {
        this.advanceAfterShot();
      }
    } else if (this.phase === 'match-over') {
      this.village.updateStrikeRing(false);
      this.cameraCtrl.yaw += rawDt * 0.15;
      this.cameraCtrl.updateBatterFollow(this.batterPos, rawDt);
      activeBatter.update(rawDt, true);
      activeFielder.update(rawDt, false);
    }
  }

  private updatePositioningPhase(
    dt: number,
    activeBatter: Character,
    activeFielder: Character
  ): void {
    if (this.isAITurn()) {
      this.village.updateAimArc(false);
      activeBatter.setMoving(false);
      activeBatter.update(dt, true);
      activeFielder.update(dt, false);
      this.cameraCtrl.updateBatterFollow(this.batterPos, dt);

      if (this.phaseTimer >= this.aiFlickDelay) {
        this.performFlick();
      }
      return;
    }

    this.cameraCtrl.getAimDirection(this.aimDir);
    this.village.updateAimArc(true, this.aimDir);

    this.input.sampleMovement();
    const mx = this.input.moveX;
    const mz = this.input.moveZ;
    const moving = Math.abs(mx) > 0.08 || Math.abs(mz) > 0.08;

    if (moving) {
      const right = this.tmpVec1.set(-this.aimDir.z, 0, this.aimDir.x);
      this.tmpVec2
        .set(0, 0, 0)
        .addScaledVector(this.aimDir, -mz)
        .addScaledVector(right, mx)
        .normalize()
        .multiplyScalar(2.8 * dt);

      this.batterPos.add(this.tmpVec2);
      const dist = Math.hypot(this.batterPos.x, this.batterPos.z);
      if (dist > 2.0) {
        this.batterPos.multiplyScalar(2.0 / dist);
      }
      activeBatter.setPosition(this.batterPos.x, 0, this.batterPos.z);
      activeBatter.setRotationY(this.cameraCtrl.yaw + 0.15);

      this.footstepAccum += dt;
      if (this.footstepAccum > 0.34) {
        this.footstepAccum = 0;
        this.sound.playFootstep();
        this.village.spawnDustBurst(this.batterPos, 3, 0.45);
      }
    } else {
      activeBatter.setRotationY(this.cameraCtrl.yaw + 0.15);
    }

    activeBatter.setMoving(moving);
    activeBatter.update(dt, true);
    activeFielder.update(dt, false);
    this.cameraCtrl.updateBatterFollow(this.batterPos, dt);

    if (this.input.consumeActionPressed()) {
      this.performFlick();
    }
  }

  private performFlick(): void {
    this.sound.init();
    this.phase = 'airborne-flick';
    this.phaseTimer = 0;
    this.strikeChecked = false;
    this.hasStruckAirborne = false;
    this.gilliTouchedGround = false;

    this.cameraCtrl.getAimDirection(this.aimDir);
    this.danda.triggerFlick();
    this.sound.playFlick();
    this.gilli.applyFlickImpulse(this.aimDir, 1.0);
    this.village.spawnDustBurst(new THREE.Vector3(0, 0.05, 0), 6, 0.7);
    this.emitHud();
  }

  private updateAirborneFlickPhase(dt: number, activeBatter: Character): void {
    activeBatter.setMoving(false);
    activeBatter.update(dt, true);
    this.cameraCtrl.updateBatterFollow(this.batterPos, dt);

    const h = this.gilli.position.y;
    this.timingMeter = Math.max(0, Math.min(1, h / 1.95));

    if (this.isAITurn() && !this.aiHasSwung) {
      // Strike based on actual 3D gilli height (sweet spot is y = 1.25m)
      const shouldSwing =
        this.settings.difficulty === 'hard'
          ? h >= 1.18 && h <= 1.34
          : this.settings.difficulty === 'medium'
            ? h >= 0.96 && h <= 1.48
            : h >= 0.72;
      if (shouldSwing) {
        this.aiHasSwung = true;
        this.performStrike();
      }
    } else if (!this.isAITurn() && this.input.consumeActionPressed() && !this.strikeChecked) {
      this.performStrike();
    }

    if (this.gilliTouchedGround && this.phaseTimer > 0.25 && !this.hasStruckAirborne) {
      this.comboStreaks[this.activePlayerIndex] = 0;
      this.finishShot(
        evaluateShot('missed-strike', 0, 0, 0, 'miss', this.settings.ruleset, 0)
      );
    }
  }

  private performStrike(): void {
    this.strikeChecked = true;
    this.danda.triggerSwing();
    this.sound.playSwingWhoosh();

    const distToOrigin = Math.hypot(
      this.gilli.position.x - this.batterPos.x,
      this.gilli.position.z - this.batterPos.z
    );
    const height = this.gilli.position.y;

    if (height > 0.28 && height < 2.4 && distToOrigin < 2.05) {
      this.hasStruckAirborne = true;
      this.gilliTouchedGround = false;

      const sweetWindow = 0.28 + this.progress.upgrades.sweetSpot * 0.08;
      const armMult = 1 + this.progress.upgrades.strongArm * 0.09;
      const heightError = Math.abs(height - 1.25);
      let timingQuality: 'perfect' | 'good' | 'glancing' = 'glancing';
      let force = 2.85 * armMult;

      if (heightError < sweetWindow) {
        timingQuality = 'perfect';
        force = 4.65 * armMult;
        this.timingCallout = 'PERFECT HIT!';
        this.hitStopTimer = 0.045;
        this.cameraCtrl.triggerImpactPunch(0.32);
        this.village.triggerShockwave(this.gilli.position, this.cameraCtrl.camera.quaternion);
        this.village.cheerSpectators();
        this.batterChar.triggerReaction('happy', 1.8);
        this.sound.playCrowdCheer();
        this.sound.playDholakBeat();
      } else if (heightError < sweetWindow + 0.28) {
        timingQuality = 'good';
        force = 3.7 * armMult;
        this.timingCallout = 'GOOD HIT!';
        this.cameraCtrl.triggerImpactPunch(0.16);
      } else {
        this.timingCallout = this.gilli.velocity.y > 0 ? 'TOO EARLY!' : 'TOO LATE!';
      }

      this.cameraCtrl.getAimDirection(this.aimDir);
      const launchDir = this.tmpVec1
        .copy(this.aimDir)
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.56, (Math.random() - 0.5) * 0.08))
        .normalize();

      this.gilli.applyStrikeImpulse(launchDir, force);
      this.sound.playDandaHit(timingQuality === 'perfect' ? 1.15 : 0.85);
      this.sound.playGilliFlyWhir(force * 7);
      this.village.spawnDustBurst(this.gilli.position, 8, 1.1);

      this.phase = 'flight';
      this.phaseTimer = 0;
      this.emitHud();
    }
  }

  private updateFlightAndSettling(
    dt: number,
    activeBatter: Character,
    activeFielder: Character
  ): void {
    activeBatter.setMoving(false);
    activeBatter.update(dt, true);

    this.cameraCtrl.updateGilliFollow(this.gilli.position, dt);

    // Show predicted landing spot while airborne & sprint fielder toward intercept
    let targetX = this.gilli.position.x;
    let targetZ = this.gilli.position.z;
    if (this.phase === 'flight' && !this.gilliTouchedGround && this.gilli.velocity.y > -20) {
      const vy = this.gilli.velocity.y;
      const y = Math.max(0.05, this.gilli.position.y);
      const disc = Math.max(0, vy * vy + 2 * 9.81 * y);
      const tLand = (vy + Math.sqrt(disc)) / 9.81;
      const predX = this.gilli.position.x + this.gilli.velocity.x * tLand * 0.92;
      const predZ = this.gilli.position.z + this.gilli.velocity.z * tLand * 0.92;
      targetX = predX;
      targetZ = predZ;
      this.village.updateLandingMarker(true, predX, predZ);
    } else {
      this.village.updateLandingMarker(false);
    }

    // Check Roof / Charpai trick bounces!
    if (!this.trickBounceUsed) {
      const trick = this.village.checkTrickBounce(
        this.gilli.position.x,
        this.gilli.position.y,
        this.gilli.position.z
      );
      if (trick === 'roof') {
        this.trickBounceUsed = true;
        this.trickBonusPoints += 100;
        this.timingCallout = 'ROOF BOUNCE! +100';
        this.sound.playCrowdCheer();
      } else if (trick === 'charpai') {
        this.trickBounceUsed = true;
        this.trickBonusPoints += 75;
        this.timingCallout = 'CHARPAI BOUNCE! +75';
        this.gilli.body.applyImpulse({ x: 0, y: 0.95, z: -0.6 }, true);
        this.sound.playCrowdCheer();
      }
    }

    // Check breakable matkas on the maidan!
    if (this.mode === 'campaign' && this.village.checkMatkaSmash(this.gilli.position.x, this.gilli.position.y, this.gilli.position.z)) {
      this.players[0].score += 250;
      this.sound.playDandaHit(1.2);
      this.sound.playCrowdCheer();
      this.timingCallout = 'MATKA SMASH! +250';
    }

    const toTargetX = targetX - this.fielderPos.x;
    const toTargetZ = targetZ - this.fielderPos.z;
    const targetDist = Math.hypot(toTargetX, toTargetZ);
    const toGilliX = this.gilli.position.x - this.fielderPos.x;
    const toGilliZ = this.gilli.position.z - this.fielderPos.z;
    const horizDist = Math.hypot(toGilliX, toGilliZ);

    const fielderSpeed =
      this.settings.difficulty === 'hard'
        ? 8.4
        : this.settings.difficulty === 'medium'
          ? 6.4
          : 4.5;

    if (activeFielder.group.visible && targetDist > 0.45) {
      const step = Math.min(targetDist, fielderSpeed * dt);
      this.fielderPos.x += (toTargetX / targetDist) * step;
      this.fielderPos.z += (toTargetZ / targetDist) * step;
      const desiredYaw = Math.atan2(toTargetX, toTargetZ);
      this.fielderYaw = this.lerpAngle(this.fielderYaw, desiredYaw, Math.min(1, dt * 10));
      activeFielder.setPosition(this.fielderPos.x, 0, this.fielderPos.z);
      activeFielder.setRotationY(this.fielderYaw);
      activeFielder.setMoving(true, true);

      // Subtle dust puffs under sprinting fielder
      if (Math.random() < dt * 8) {
        this.village.spawnDustBurst(this.fielderPos, 1, 0.35);
      }
    } else {
      activeFielder.setMoving(false, false);
    }
    activeFielder.update(dt, false);

    if (
      this.phase === 'flight' &&
      !this.gilliTouchedGround &&
      this.phaseTimer > 0.25 &&
      this.gilli.position.y > 0.32 &&
      this.gilli.position.y < 2.15 &&
      activeFielder.group.visible
    ) {
      const catchRadius =
        this.settings.difficulty === 'hard'
          ? 1.38
          : this.settings.difficulty === 'medium'
            ? 1.1
            : 0.85;
      let caught = horizDist < catchRadius;
      if (!caught && this.mode === 'campaign') {
        for (const ef of this.extraFielders) {
          if (!ef.char.group.visible) continue;
          const d = Math.hypot(this.gilli.position.x - ef.pos.x, this.gilli.position.z - ef.pos.z);
          if (d < catchRadius) {
            ef.char.triggerCatchPose();
            caught = true;
            break;
          }
        }
      }
      if (caught) {
        activeFielder.triggerCatchPose();
        this.sound.playCatchOut();
        this.players[this.activePlayerIndex === 0 ? 1 : 0].catchesMade += 1;
        this.comboStreaks[this.activePlayerIndex] = 0;
        this.timingCallout = 'CAUGHT OUT!';
        this.finishShot(
          evaluateShot('caught-out', 0, 0, 0, 'miss', this.settings.ruleset, 0)
        );
        return;
      }
    }

    // Extra fielders patrol & chase in campaign mode
    if (this.mode === 'campaign') {
      for (const ef of this.extraFielders) {
        if (!ef.char.group.visible) continue;
        const dx = this.gilli.position.x - ef.pos.x;
        const dz = this.gilli.position.z - ef.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.6 && d < 18) {
          ef.pos.x += (dx / d) * 3.8 * dt;
          ef.pos.z += (dz / d) * 3.8 * dt;
          ef.char.setPosition(ef.pos.x, 0, ef.pos.z);
          ef.char.setRotationY(Math.atan2(dx, dz));
          ef.char.setMoving(true);
        } else {
          ef.char.setMoving(false);
        }
        ef.char.update(dt, false);
      }
    }

    if (this.gilliTouchedGround && this.phase === 'flight') {
      this.phase = 'settling';
      this.phaseTimer = 0;
    }

    const speed = this.gilli.getSpeed();
    if (
      (this.phase === 'settling' && speed < 0.24 && this.phaseTimer > 0.4) ||
      this.phaseTimer > 6.2
    ) {
      const finalDist = this.gilli.getHorizontalDistanceFromOrigin();
      const quality = finalDist > 26 ? 'perfect' : finalDist > 12 ? 'good' : 'glancing';
      if (finalDist >= 1.2) {
        this.comboStreaks[this.activePlayerIndex] += 1;
      } else {
        this.comboStreaks[this.activePlayerIndex] = 0;
      }
      this.finishShot(
        evaluateShot(
          'hit',
          finalDist,
          this.gilli.position.x,
          this.gilli.position.z,
          quality,
          this.settings.ruleset,
          this.comboStreaks[this.activePlayerIndex]
        )
      );
    }
  }

  private finishShot(result: ShotResult): void {
    this.lastShot = result;
    this.gilli.clearTrail();

    const p = this.players[this.activePlayerIndex];
    p.attemptsUsed += 1;

    if (this.mode === 'campaign') {
      this.campaignHeartsLeft = Math.max(0, this.campaignHeartsLeft - 1);
      if (result.outcome === 'hit') {
        const inPond = this.village.isPointInPond(this.gilli.position.x, this.gilli.position.z);
        if (inPond) {
          this.timingCallout = 'SPLASH! IN THE POND!';
          result.message = 'Splash! Gilli landed in the village pond (0m).';
          result.pointsAwarded = 0;
        } else {
          const pts =
            Math.round(result.distanceM * 10) +
            (result.timingQuality === 'perfect' ? 50 : 0) +
            this.trickBonusPoints;
          result.pointsAwarded = pts;
          p.score += pts;
          p.totalDistanceM += result.distanceM;
          this.campaignTotalDistM += result.distanceM;
          if (result.distanceM > p.bestDistanceM) {
            p.bestDistanceM = result.distanceM;
            this.bestShotPos.copy(this.gilli.position);
            this.village.setBestDistanceFlag(true, this.bestShotPos.x, this.bestShotPos.z);
          }
        }
      }
    } else if (this.mode !== 'practice') {
      if (result.outcome === 'hit') {
        p.score += result.pointsAwarded + this.trickBonusPoints;
        p.totalDistanceM += result.distanceM;
        if (result.distanceM > p.bestDistanceM) {
          p.bestDistanceM = result.distanceM;
        }
      } else if (result.outcome === 'caught-out') {
        p.outs += 1;
        this.batterChar.triggerReaction('frustrated', 1.8);
      } else if (result.outcome === 'missed-strike') {
        this.batterChar.triggerReaction('surprised', 1.4);
        this.currentAttemptsInTurn += 1;
        if (this.currentAttemptsInTurn >= this.maxAttemptsPerTurn) {
          p.outs += 1;
        }
      }
    } else if (result.outcome === 'hit') {
      p.score += result.pointsAwarded + this.trickBonusPoints;
      p.totalDistanceM += result.distanceM;
      if (result.distanceM > p.bestDistanceM) {
        p.bestDistanceM = result.distanceM;
      }
    }

    if (result.zoneBonusLabel) {
      this.sound.playCrowdCheer();
    }

    this.phase = 'turn-result';
    this.phaseTimer = 0;
    const activeFielderObj = this.activePlayerIndex === 0 ? this.fielderChar : this.batterChar;
    this.fielderFetchStage =
      result.outcome === 'hit' && activeFielderObj.group.visible
        ? 'running'
        : 'done';
    this.fielderFetchTimer = 0;
    this.emitHud();
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private updateFielderFetchSequence(dt: number, activeFielder: Character): void {
    if (!activeFielder.group.visible || this.fielderFetchStage === 'done' || this.fielderFetchStage === 'none') {
      activeFielder.setMoving(false, false);
      activeFielder.update(dt, false);
      return;
    }

    if (this.fielderFetchStage === 'running') {
      const dx = this.gilli.position.x - this.fielderPos.x;
      const dz = this.gilli.position.z - this.fielderPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.85) {
        const step = Math.min(dist, 6.2 * dt);
        this.fielderPos.x += (dx / dist) * step;
        this.fielderPos.z += (dz / dist) * step;
        this.fielderYaw = this.lerpAngle(this.fielderYaw, Math.atan2(dx, dz), Math.min(1, dt * 12));
        activeFielder.setPosition(this.fielderPos.x, 0, this.fielderPos.z);
        activeFielder.setRotationY(this.fielderYaw);
        activeFielder.setMoving(true, true);
      } else {
        activeFielder.setMoving(false, false);
        activeFielder.triggerPickupPose();
        this.fielderFetchStage = 'picking';
        this.fielderFetchTimer = 0;
      }
    } else if (this.fielderFetchStage === 'picking') {
      this.fielderFetchTimer += dt;
      // Turn smoothly toward the pit while picking up
      const toPitYaw = Math.atan2(-this.fielderPos.x, -this.fielderPos.z);
      this.fielderYaw = this.lerpAngle(this.fielderYaw, toPitYaw, Math.min(1, dt * 8));
      activeFielder.setRotationY(this.fielderYaw);

      if (this.fielderFetchTimer >= 0.55) {
        activeFielder.triggerThrowPose();
        this.fielderFetchStage = 'throwing';
        this.fielderFetchTimer = 0;
        // Real 3D toss back toward the guchchi pit!
        const toPit = new THREE.Vector3(-this.fielderPos.x, 4.5, -this.fielderPos.z);
        const horiz = Math.hypot(toPit.x, toPit.z);
        if (horiz > 0.5) {
          this.gilli.body.setTranslation(
            { x: this.fielderPos.x, y: 1.35, z: this.fielderPos.z },
            true
          );
          toPit.y = Math.min(7.5, 2.5 + horiz * 0.22);
          this.gilli.applyStrikeImpulse(toPit, Math.min(3.2, 0.9 + horiz * 0.08));
          this.sound.playSwingWhoosh();
        }
      }
    } else if (this.fielderFetchStage === 'throwing') {
      this.fielderFetchTimer += dt;
      if (this.fielderFetchTimer >= 0.5) {
        this.fielderFetchStage = 'done';
      }
    }

    activeFielder.update(dt, false);
  }

  private advanceAfterShot(): void {
    this.timingCallout = null;
    if (this.mode === 'campaign') {
      const targetMet = this.campaignTotalDistM >= this.activeCampaignLevel.targetDistanceM;
      if (targetMet || this.campaignHeartsLeft <= 0) {
        if (targetMet) {
          const ratio = this.campaignTotalDistM / this.activeCampaignLevel.targetDistanceM;
          const stars = ratio >= 1.35 || this.campaignHeartsLeft >= 2 ? 3 : ratio >= 1.12 ? 2 : 1;
          const coins = 80 + stars * 45;
          this.campaignStarsEarned = stars;
          this.campaignCoinsEarned = coins;
          this.winnerIndex = 0;

          this.progress.coins += coins;
          this.progress.unlockedLevel = Math.max(
            this.progress.unlockedLevel,
            Math.min(CAMPAIGN_LEVELS.length, this.activeCampaignLevel.id + 1)
          );
          this.progress.starsByLevel[this.activeCampaignLevel.id] = Math.max(
            this.progress.starsByLevel[this.activeCampaignLevel.id] ?? 0,
            stars
          );
          this.progress.bestScoreByLevel[this.activeCampaignLevel.id] = Math.max(
            this.progress.bestScoreByLevel[this.activeCampaignLevel.id] ?? 0,
            this.players[0].score
          );
          savePlayerProgress(this.progress);
          this.sound.playVictory();
        } else {
          this.campaignStarsEarned = 0;
          this.campaignCoinsEarned = 20;
          this.progress.coins += 20;
          savePlayerProgress(this.progress);
          this.winnerIndex = 1;
          this.sound.playDefeat();
        }
        this.phase = 'match-over';
        this.emitHud();
        return;
      }
      this.round = this.activeCampaignLevel.hearts - this.campaignHeartsLeft + 1;
      this.beginPositioning();
      return;
    }

    if (this.mode === 'practice') {
      this.currentAttemptsInTurn = 0;
      this.randomizeWind();
      this.beginPositioning();
      return;
    }

    const activeP = this.players[this.activePlayerIndex];
    const shouldSwitchTurn =
      this.lastShot?.outcome === 'hit' ||
      this.lastShot?.outcome === 'caught-out' ||
      this.currentAttemptsInTurn >= this.maxAttemptsPerTurn;

    if (!shouldSwitchTurn && activeP.outs < activeP.maxOuts) {
      this.beginPositioning();
      return;
    }

    this.currentAttemptsInTurn = 0;
    if (this.activePlayerIndex === 0) {
      this.activePlayerIndex = 1;
    } else {
      this.activePlayerIndex = 0;
      this.round += 1;
    }

    const bothOut =
      this.players[0].outs >= this.players[0].maxOuts &&
      this.players[1].outs >= this.players[1].maxOuts;
    const roundsDone = this.round > this.maxRounds;

    if (bothOut || roundsDone) {
      this.winnerIndex = resolveWinner(this.players, this.settings.ruleset);
      this.phase = 'match-over';
      if (this.winnerIndex === 0) this.sound.playVictory();
      else if (this.winnerIndex === 1 && this.mode !== 'local-2p') this.sound.playDefeat();
      else this.sound.playVictory();
      this.emitHud();
      return;
    }

    if (this.players[this.activePlayerIndex].outs >= this.players[this.activePlayerIndex].maxOuts) {
      this.activePlayerIndex = this.activePlayerIndex === 0 ? 1 : 0;
      if (this.activePlayerIndex === 0) this.round += 1;
    }

    this.randomizeWind();
    this.beginPositioning();
  }

  private emitHud(): void {
    const liveDist = this.gilli ? this.gilli.getHorizontalDistanceFromOrigin() : 0;
    this.onHudUpdate({
      mode: this.mode,
      ruleset: this.settings.ruleset,
      phase: this.phase,
      activePlayerIndex: this.activePlayerIndex,
      players: [{ ...this.players[0] }, { ...this.players[1] }],
      round: Math.min(this.round, this.maxRounds),
      maxRounds: this.maxRounds,
      currentAttemptsInTurn: this.currentAttemptsInTurn,
      maxAttemptsPerTurn: this.maxAttemptsPerTurn,
      liveDistanceM: liveDist,
      timingMeter: this.timingMeter,
      timingActive: this.phase === 'airborne-flick' && !this.isAITurn(),
      powerCharge: Math.max(0, 1 - Math.abs(this.timingMeter - 0.56) * 2),
      comboStreak: this.comboStreaks[this.activePlayerIndex],
      windSpeedKmh: this.windSpeedKmh,
      windAngleDeg: this.windAngleDeg,
      campaignLevelId: this.activeCampaignLevel.id,
      campaignLevelName: this.activeCampaignLevel.name,
      campaignSubtitle: this.activeCampaignLevel.subtitle,
      campaignTargetM: this.activeCampaignLevel.targetDistanceM,
      campaignHeartsLeft: this.campaignHeartsLeft,
      campaignHeartsMax: this.activeCampaignLevel.hearts,
      campaignTotalDistM: this.campaignTotalDistM,
      campaignRivalName: this.activeCampaignLevel.rivalName,
      campaignRivalScore: this.activeCampaignLevel.rivalScore,
      campaignStarsEarned: this.campaignStarsEarned,
      campaignCoinsEarned: this.campaignCoinsEarned,
      timingCallout: this.timingCallout,
      cameraMode: this.cameraCtrl.mode,
      lastShot: this.lastShot,
      fps: this.currentFps,
      effectiveQuality: this.effectiveQuality,
      isMobile: this.isMobile,
      winnerIndex: this.winnerIndex,
      timeOfDayLabel: this.village ? this.village.currentTimeLabel : 'Afternoon',
    });
  }

  public getDandasFromMeters(m: number): number {
    return Math.floor(m / DANDA_LENGTH_M);
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.cameraCtrl.resize(width, height);
    this.isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth < 900);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.input.dispose();
    this.sound.dispose();
    if (this.gilli) this.gilli.dispose();
    if (this.physics) this.physics.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
