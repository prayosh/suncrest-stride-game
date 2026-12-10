// tslint:disable
/* eslint-disable */
import {
  HelpCircle,
  Home,
  Pause,
  Play,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  CHARACTER_PROFILES,
  CharacterId,
  getConfig,
  PLAYER_HITBOX,
  STORAGE_KEYS,
  THEME,
} from './constants';
import {
  SpriteActionConfig,
  SpriteAnimationState,
  SpriteRenderer,
} from './SpriteRenderer';
import {
  approach,
  createTouchState,
  FloatingStick,
  HoldButton,
  shapeAxis,
  TapButton,
  TouchState,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  clamp,
  createFixedStepper,
  drawAsset,
  gameAudio,
  GameState,
  MenuOverlay,
  useAssets,
  useAutoFocus,
  useInput,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';
import {
  createInitialWorld,
  Enemy,
  EnemyHazard,
  EnergyDisc,
  extendWorldAhead,
  FloatingText,
  MuzzleFlash,
  Particle,
  Platform,
  pruneWorldBehind,
  WorldEntities,
} from './worldGen';

const BACKGROUND_MUSIC_URL = 'assets/audio/bgm_suncrest_adventure.mp3';

const ASSETS_MANIFEST: Record<string, string> = {
  bg_sky: 'assets/images/bg_daytime_sky_hills.png',
  env_arch: 'assets/images/env_midground_ruin_arch.png',
  plat_steady: 'assets/images/platform_steady_stone.png',
  plat_moving: 'assets/images/platform_moving_slate.png',
  plat_crumbling: 'assets/images/platform_crumbling_stone.png',
  player_adventurer_idle: 'assets/images/player_adventurer_idle.png',
  player_adventurer_run: 'assets/images/player_adventurer_run.png',
  player_adventurer_jump: 'assets/images/player_adventurer_jump.png',
  player_adventurer_shoot: 'assets/images/player_adventurer_shoot.png',
  player_adventurer_hurt: 'assets/images/player_adventurer_hurt.png',
  player_ranger_idle: 'assets/images/player_ranger_idle.png',
  player_ranger_run: 'assets/images/player_ranger_run.png',
  player_ranger_jump: 'assets/images/player_ranger_jump.png',
  player_ranger_shoot: 'assets/images/player_ranger_shoot.png',
  player_ranger_hurt: 'assets/images/player_ranger_hurt.png',
  player_aurora_idle: 'assets/images/player_aurora_idle.png',
  player_aurora_walk: 'assets/images/player_aurora_walk.png',
  player_aurora_run: 'assets/images/player_aurora_run.png',
  player_aurora_jump: 'assets/images/player_aurora_jump.png',
  player_aurora_shoot: 'assets/images/player_aurora_shoot.png',
  player_aurora_kick: 'assets/images/player_aurora_kick.png',
  player_aurora_hurt: 'assets/images/player_aurora_hurt.png',
  enemy_beetle: 'assets/images/enemy_patrol_beetle.png',
  sentinel_idle: 'assets/images/enemy_ember_sentinel_idle.png',
  sentinel_shoot: 'assets/images/enemy_ember_sentinel_shoot.png',
  sentinel_hurt: 'assets/images/enemy_ember_sentinel_hurt.png',
  witch_idle: 'assets/images/enemy_hex_witch_idle.png',
  witch_walk: 'assets/images/enemy_hex_witch_walk.png',
  witch_shoot: 'assets/images/enemy_hex_witch_shoot.png',
  witch_hurt: 'assets/images/enemy_hex_witch_hurt.png',
  gale_bat_idle: 'assets/images/enemy_gale_bat_avian_idle.png',
  gale_bat_fly: 'assets/images/enemy_gale_bat_bird_fly.png',
  gale_bat_dive: 'assets/images/enemy_gale_bat_bird_dive.png',
  proj_disc: 'assets/images/proj_energy_disc.png',
  hazard_spark: 'assets/images/hazard_fire_spark.png',
  hazard_boulder: 'assets/images/hazard_rolling_boulder.png',
  hazard_hex_orb: 'assets/images/hazard_hex_orb.png',
  item_gem: 'assets/images/item_glowing_gem.png',
  ui_heart: 'assets/images/ui_heart_full.png',
};

function createPlayerSpriteConfig(
  prefix: 'player_adventurer' | 'player_ranger' | 'player_aurora',
  overrides?: Partial<Record<string, Partial<SpriteActionConfig>>>,
): Record<string, SpriteActionConfig> {
  return {
    idle: {
      imageUrl: `${prefix}_idle`,
      totalFrames: 16,
      frameWidth: 512,
      frameHeight: 512,
      fps: 8,
      loop: true,
      ...overrides?.idle,
    },
    run: {
      imageUrl: `${prefix}_run`,
      totalFrames: 16,
      frameWidth: 512,
      frameHeight: 512,
      fps: 16,
      loop: true,
      ...overrides?.run,
    },
    jump: {
      imageUrl: `${prefix}_jump`,
      startFrame: 1,
      totalFrames: 8,
      frameWidth: 512,
      frameHeight: 512,
      fps: 16,
      loop: false,
      ...overrides?.jump,
    },
    fall: {
      imageUrl: `${prefix}_jump`,
      startFrame: 9,
      totalFrames: 6,
      frameWidth: 512,
      frameHeight: 512,
      fps: 16,
      loop: false,
      ...overrides?.fall,
    },
    shoot: {
      imageUrl: `${prefix}_shoot`,
      totalFrames: 16,
      frameWidth: 512,
      frameHeight: 512,
      fps: 16,
      loop: false,
      ...overrides?.shoot,
    },
    hurt: {
      imageUrl: `${prefix}_hurt`,
      totalFrames: 16,
      frameWidth: 512,
      frameHeight: 512,
      fps: 8,
      loop: true,
      ...overrides?.hurt,
    },
  };
}

const PLAYER_SPRITE_CONFIGS: Record<
  CharacterId,
  Record<string, SpriteActionConfig>
> = {
  adventurer: createPlayerSpriteConfig('player_adventurer'),
  // Regenerated player_ranger_idle.png still turns around across frames 1-15;
  // lock idle to frame 0 (steady upright right-facing pose) with subtle breathing.
  // Filter out the outlier wide-split frame 10 in player_ranger_jump.png so jump
  // and fall flow smoothly like the boy adventurer.
  ranger: createPlayerSpriteConfig('player_ranger', {
    idle: {
      startFrame: 0,
      totalFrames: 1,
      fps: 1,
      loop: true,
    },
    jump: {
      frames: [3, 4, 5, 6, 7, 8],
      totalFrames: 6,
      fps: 16,
      loop: false,
    },
    fall: {
      frames: [9, 11, 12, 13, 14],
      totalFrames: 5,
      fps: 16,
      loop: false,
    },
  }),
  // Visually inspected Aurora 7-action set:
  // - idle frames 0-7 stay steadily upright with zero turnaround
  // - jump frames 5-9 soar cleanly without ground-crouch lag; fall 9-13 descend smoothly
  // - shoot frames 4-12 trigger crisp immediate pistol recoil
  // - kick frames [0,1,6..13] deliver a snappy right-facing martial kick
  aurora: {
    ...createPlayerSpriteConfig('player_aurora', {
      idle: {
        frames: [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1],
        totalFrames: 14,
        fps: 8,
        loop: true,
      },
      jump: {
        frames: [5, 6, 7, 8, 9],
        totalFrames: 5,
        fps: 16,
        loop: false,
      },
      fall: {
        frames: [9, 10, 11, 12, 13],
        totalFrames: 5,
        fps: 16,
        loop: false,
      },
      shoot: {
        frames: [4, 5, 6, 7, 8, 9, 10, 11, 12],
        totalFrames: 9,
        fps: 16,
        loop: false,
      },
    }),
    walk: {
      imageUrl: 'player_aurora_walk',
      totalFrames: 16,
      frameWidth: 512,
      frameHeight: 512,
      fps: 10,
      loop: true,
    },
    kick: {
      imageUrl: 'player_aurora_kick',
      frames: [0, 1, 6, 7, 8, 9, 10, 11, 12, 13],
      totalFrames: 10,
      frameWidth: 512,
      frameHeight: 512,
      fps: 18,
      loop: false,
    },
  },
};

const SENTINEL_SPRITE_CONFIG: Record<string, SpriteActionConfig> = {
  idle: {
    imageUrl: 'sentinel_idle',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 7,
    loop: true,
  },
  shoot: {
    imageUrl: 'sentinel_shoot',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: true,
  },
  hurt: {
    imageUrl: 'sentinel_hurt',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 10,
    loop: false,
  },
};

// Visually inspected Hex Witch: frames 8 and 12 in enemy_hex_witch_idle turn
// her back to the camera, so lock idle to poised front-3/4 frames 0-7.
const WITCH_SPRITE_CONFIG: Record<string, SpriteActionConfig> = {
  idle: {
    imageUrl: 'witch_idle',
    frames: [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1],
    totalFrames: 14,
    frameWidth: 512,
    frameHeight: 512,
    fps: 8,
    loop: true,
  },
  walk: {
    imageUrl: 'witch_walk',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 10,
    loop: true,
  },
  shoot: {
    imageUrl: 'witch_shoot',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: false,
  },
  hurt: {
    imageUrl: 'witch_hurt',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 10,
    loop: false,
  },
};

// Visually inspected Gale Ruin Wing (base facing RIGHT / 3 o'clock):
// Skip front-facing frame 0 and vertical pitch frames 9-11 in bird_fly for crisp right-facing flight.
const GALE_BAT_SPRITE_CONFIG: Record<string, SpriteActionConfig> = {
  avian_idle: {
    imageUrl: 'gale_bat_idle',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 10,
    loop: true,
  },
  bird_fly: {
    imageUrl: 'gale_bat_fly',
    frames: [1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15],
    totalFrames: 12,
    frameWidth: 512,
    frameHeight: 512,
    fps: 12,
    loop: true,
  },
  bird_dive: {
    imageUrl: 'gale_bat_dive',
    frames: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    totalFrames: 14,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: true,
  },
};

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

interface PlayerSim {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  isGrounded: boolean;
  groundedPlatformId: number | null;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpCount: number;
  invulnTimer: number;
  hurtAnimTimer: number;
  shootAnimTimer: number;
  kickAnimTimer: number;
  kickCooldown: number;
  discCooldown: number;
  squashX: number;
  squashY: number;
  hearts: number;
  maxHearts: number;
  animState: SpriteAnimationState;
}

interface SimulationState {
  player: PlayerSim;
  world: WorldEntities;
  discs: EnergyDisc[];
  muzzleFlashes: MuzzleFlash[];
  hazards: EnemyHazard[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  cameraX: number;
  startX: number;
  furthestX: number;
  distanceOffsetM: number;
  distanceM: number;
  gemsCollected: number;
  baseScore: number;
  bonusScore: number;
  totalScore: number;
  level: number;
  elapsed: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeMagnitude: number;
  smoothedMoveX: number;
  wasJumpHeld: boolean;
  wasThrowHeld: boolean;
  wasKickHeld: boolean;
  wasGamepadPause: boolean;
  nextProjId: number;
}

interface HudSnapshot {
  hearts: number;
  maxHearts: number;
  gems: number;
  distanceM: number;
  bestScore: number;
  bestDistance: number;
  newBestScore: boolean;
  zoneBanner: string | null;
}

function readStoredInt(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredInt(key: string, val: number) {
  try {
    window.localStorage.setItem(key, String(Math.floor(val)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function readStoredCharacter(): CharacterId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.selectedCharacter);
    if (raw === 'aurora' || raw === 'ranger' || raw === 'adventurer') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'adventurer';
}

function writeStoredCharacter(id: CharacterId) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.selectedCharacter, id);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function detectPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth || document.documentElement?.clientWidth || 1;
  const h = window.innerHeight || document.documentElement?.clientHeight || 1;
  return h > w;
}

function computeInitialViewWidth(worldHeight: number): number {
  if (typeof window === 'undefined') {
    return getConfig('baseCanvasWidth') as number;
  }
  const w = Math.max(1, window.innerWidth || 1376);
  const h = Math.max(1, window.innerHeight || 768);
  const aspect = clamp(w / h, 0.5, 4.0);
  return worldHeight * aspect;
}

function requestLandscapeLock() {
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & {lock?: (orientation: string) => Promise<void>})
      | undefined;
    const promise = orientation?.lock?.('landscape');
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {});
    }
  } catch {
    // Ignore unsupported browsers (desktop, iOS Safari, non-fullscreen)
  }
}

/**
 * Renders a steady right-facing standing frame (512x512) of a character's IDLE
 * spritesheet at an exact 1:1 aspect ratio without distortion or rotation.
 */
function CharacterPreviewCanvas({
  image,
  accentColor,
  frameIndex = 0,
  size = 56,
}: {
  image: HTMLImageElement | null | undefined;
  accentColor: string;
  frameIndex?: number;
  size?: number;
}) {
  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(size * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    if (image && image.complete && image.naturalWidth > 0) {
      const frameSize = Math.min(512, image.naturalHeight);
      const maxFrame = Math.max(
        0,
        Math.floor(image.naturalWidth / Math.max(1, frameSize)) - 1,
      );
      const safeFrame = Math.max(0, Math.min(maxFrame, frameIndex));
      const sourceX = safeFrame * frameSize;
      ctx.drawImage(image, sourceX, 0, frameSize, frameSize, 0, 0, size, size);
    } else {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, Math.max(0, size * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
  }, [image, accentColor, frameIndex, size]);

  return (
    <canvas
      ref={previewRef}
      style={{width: size, height: size, aspectRatio: '1 / 1'}}
      className="block shrink-0"
      aria-hidden="true"
    />
  );
}

function CharacterSelector({
  selected,
  onSelect,
  assets,
  compact = false,
}: {
  selected: CharacterId;
  onSelect: (id: CharacterId) => void;
  assets: Record<string, HTMLImageElement | null>;
  compact?: boolean;
}) {
  return (
    <div className="w-full flex flex-col gap-1.5">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-300/85">
          Choose Adventurer
        </span>
        <span className="text-[10px] text-[#E5CFAF]/75 font-semibold">
          Switch anytime
        </span>
      </div>
      <div className="w-full grid grid-cols-3 gap-1.5 sm:gap-2">
        {CHARACTER_PROFILES.map((profile) => {
          const isSelected = selected === profile.id;
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => onSelect(profile.id)}
              aria-pressed={isSelected}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl border-2 transition active:scale-[0.98] text-center ${
                compact
                  ? 'px-1.5 py-1.5 [@media(max-height:450px)]:py-1'
                  : 'px-2 py-2 [@media(max-height:450px)]:px-1.5 [@media(max-height:450px)]:py-1'
              } ${
                isSelected
                  ? 'bg-[#36261C] border-amber-300 shadow-[0_0_14px_rgba(255,200,61,0.3)]'
                  : 'bg-[#19120E] border-[#C78A47]/40 hover:border-amber-300/65 hover:bg-[#241A14]'
              }`}>
              <div
                className="rounded-lg flex items-center justify-center shrink-0 overflow-hidden border"
                style={{
                  backgroundColor: profile.badgeBg,
                  borderColor: isSelected
                    ? profile.accentColor
                    : 'rgba(199,138,71,0.35)',
                }}>
                <CharacterPreviewCanvas
                  image={assets[profile.idleAssetKey]}
                  accentColor={profile.accentColor}
                  frameIndex={profile.previewFrameIndex}
                  size={compact ? 38 : 44}
                />
              </div>
              <div className="w-full min-w-0 flex flex-col items-center">
                <span className="text-[11px] sm:text-xs font-black text-[#FFF8EB] truncate max-w-full leading-tight">
                  {profile.shortName}
                </span>
                <span className="text-[9px] text-[#E5CFAF]/75 truncate max-w-full [@media(max-height:450px)]:hidden">
                  {profile.tagline}
                </span>
                <span
                  className={`mt-0.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-black uppercase tracking-wide leading-none ${
                    isSelected
                      ? 'bg-amber-400 text-[#1F1814]'
                      : 'bg-[#2C2019] text-[#E5CFAF]/70'
                  }`}>
                  {isSelected ? 'Selected' : 'Select'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function createSimulation(
  startLevel: number,
  startScore: number,
  initialViewWidth = 1376,
): SimulationState {
  const maxHearts = Math.max(1, Math.round(getConfig('startingHearts')));
  const difficultyTier = Math.max(0, startLevel - 1);
  const world = createInitialWorld(
    difficultyTier,
    Math.max(3600, initialViewWidth + 1800),
  );
  const spawnX = 140;
  const groundY = 580;
  const zoneDist = getConfig('zoneDistanceMeters');
  const distOffset = Math.max(0, (startLevel - 1) * zoneDist);

  return {
    player: {
      x: spawnX,
      y: groundY - PLAYER_HITBOX.height,
      width: PLAYER_HITBOX.width,
      height: PLAYER_HITBOX.height,
      vx: 0,
      vy: 0,
      facingRight: true,
      isGrounded: true,
      groundedPlatformId: world.platforms[0]?.id ?? null,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpCount: 0,
      invulnTimer: 0,
      hurtAnimTimer: 0,
      shootAnimTimer: 0,
      kickAnimTimer: 0,
      kickCooldown: 0,
      discCooldown: 0,
      squashX: 1,
      squashY: 1,
      hearts: maxHearts,
      maxHearts,
      animState: {currentAction: 'idle', currentFrame: 0, timer: 0},
    },
    world,
    discs: [],
    muzzleFlashes: [],
    hazards: [],
    particles: [],
    floatingTexts: [],
    cameraX: 0,
    startX: spawnX,
    furthestX: spawnX,
    distanceOffsetM: distOffset,
    distanceM: distOffset,
    gemsCollected: 0,
    baseScore: startScore,
    bonusScore: 0,
    totalScore: startScore,
    level: startLevel,
    elapsed: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeMagnitude: 0,
    smoothedMoveX: 0,
    wasJumpHeld: false,
    wasThrowHeld: false,
    wasKickHeld: false,
    wasGamepadPause: false,
    nextProjId: 1,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const playerRenderersRef = useRef<Record<CharacterId, SpriteRenderer> | null>(
    null,
  );
  const sentinelSpriteRef = useRef<SpriteRenderer | null>(null);
  const witchSpriteRef = useRef<SpriteRenderer | null>(null);
  const galeBatSpriteRef = useRef<SpriteRenderer | null>(null);

  if (!playerRenderersRef.current) {
    playerRenderersRef.current = {
      adventurer: new SpriteRenderer(PLAYER_SPRITE_CONFIGS.adventurer),
      ranger: new SpriteRenderer(PLAYER_SPRITE_CONFIGS.ranger),
      aurora: new SpriteRenderer(PLAYER_SPRITE_CONFIGS.aurora),
    };
  }
  if (!sentinelSpriteRef.current) {
    sentinelSpriteRef.current = new SpriteRenderer(SENTINEL_SPRITE_CONFIG);
  }
  if (!witchSpriteRef.current) {
    witchSpriteRef.current = new SpriteRenderer(WITCH_SPRITE_CONFIG);
  }
  if (!galeBatSpriteRef.current) {
    galeBatSpriteRef.current = new SpriteRenderer(GALE_BAT_SPRITE_CONFIG);
  }

  // --- GLOBAL PAUSE STATE (Do not remove) ---
  const lastCancelRef = useRef(false);

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);

  // Constant logical world height; dynamic virtual viewWidth matches live container aspect ratio
  const worldHeight = getConfig('baseCanvasHeight') as number;
  const viewWidthRef = useRef<number>(computeInitialViewWidth(worldHeight));

  if (!stepperRef.current) {
    const stepMs = getConfig('stepMs');
    const maxSubSteps = getConfig('maxSubSteps');
    stepperRef.current = createFixedStepper(stepMs, maxSubSteps);
  }

  // Touch & Device Mode
  const touchRef = useRef<TouchState>(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // Selectable Adventurer Character (persisted in localStorage)
  const [selectedCharacter, setSelectedCharacter] =
    useState<CharacterId>(readStoredCharacter);
  const selectedCharacterRef = useRef<CharacterId>(selectedCharacter);
  selectedCharacterRef.current = selectedCharacter;

  const handleSelectCharacter = useCallback((id: CharacterId) => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    selectedCharacterRef.current = id;
    if (simRef.current?.player) {
      const currentAct = simRef.current.player.animState.currentAction;
      const safeAct =
        id !== 'aurora' && (currentAct === 'walk' || currentAct === 'kick')
          ? 'idle'
          : currentAct;
      simRef.current.player.kickAnimTimer = 0;
      simRef.current.player.animState = {
        currentAction: safeAct,
        currentFrame: 0,
        timer: 0,
      };
    }
    setSelectedCharacter(id);
    writeStoredCharacter(id);
  }, []);

  // Strict Landscape Mode Enforcement (pauses & covers gameplay in Portrait)
  const [isPortrait, setIsPortrait] = useState<boolean>(detectPortrait);
  const isPortraitRef = useRef<boolean>(isPortrait);
  isPortraitRef.current = isPortrait;

  useEffect(() => {
    const onOrientationCheck = () => {
      const portrait = detectPortrait();
      isPortraitRef.current = portrait;
      setIsPortrait(portrait);
      const w = Math.max(
        1,
        canvasRef.current?.clientWidth || window.innerWidth || 1376,
      );
      const h = Math.max(
        1,
        canvasRef.current?.clientHeight || window.innerHeight || 768,
      );
      viewWidthRef.current = worldHeight * clamp(w / h, 0.5, 4.0);
    };
    onOrientationCheck();
    window.addEventListener('resize', onOrientationCheck);
    window.addEventListener('orientationchange', onOrientationCheck);
    const screenOrientation = window.screen?.orientation;
    screenOrientation?.addEventListener?.('change', onOrientationCheck);
    return () => {
      window.removeEventListener('resize', onOrientationCheck);
      window.removeEventListener('orientationchange', onOrientationCheck);
      screenOrientation?.removeEventListener?.('change', onOrientationCheck);
    };
  }, [worldHeight]);

  // Load Google Fonts (Fredoka + Nunito)
  useEffect(() => {
    const id = 'suncrest-google-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Nunito:wght@600;700;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Apply configured default SFX volume once
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = initialLevel;
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
    lives: getConfig('startingHearts'),
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  // Separate overlay state variables (per html_shared_features)
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  // Outcome Assist toggle (OFF by default, shown in Game Menu on every device)
  const [assistOn, setAssistOn] = useState(false);

  const isGameMenuOpenRef = useRef(isGameMenuOpen);
  isGameMenuOpenRef.current = isGameMenuOpen;
  const isSettingsOpenRef = useRef(isSettingsOpen);
  isSettingsOpenRef.current = isSettingsOpen;
  const isHowToPlayOpenRef = useRef(isHowToPlayOpen);
  isHowToPlayOpenRef.current = isHowToPlayOpen;
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  // CRITICAL: Call useTouchReset AFTER gameState & isGameMenuOpen declarations
  useTouchReset(
    touchRef,
    gameState.status,
    showTouchControls,
    isGameMenuOpen || isSettingsOpen || isPortrait,
  );

  // HUD snapshot state (only updates when numbers actually change)
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    hearts: getConfig('startingHearts'),
    maxHearts: getConfig('startingHearts'),
    gems: 0,
    distanceM: 0,
    bestScore: readStoredInt(STORAGE_KEYS.bestScore),
    bestDistance: readStoredInt(STORAGE_KEYS.bestDistance),
    newBestScore: false,
    zoneBanner: null,
  }));

  const bestScoreRef = useRef(hud.bestScore);
  const bestDistanceRef = useRef(hud.bestDistance);
  const zoneBannerTimeoutRef = useRef<number | null>(null);

  // Mutable high-frequency simulation ref
  const simRef = useRef<SimulationState>(
    createSimulation(startLevel, startScore, viewWidthRef.current),
  );

  // Additional keyboard bindings (J / K / F / Shift for shoot, E / L for Aurora kick, P for pause, Space for jump)
  const extraKeysRef = useRef({
    throwHeld: false,
    kickHeld: false,
    spaceHeld: false,
    pausePressed: false,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPortraitRef.current) return;
      const code = e.code;
      const key = e.key.toLowerCase();
      if ((code === 'KeyP' || key === 'p') && !e.repeat) {
        if (gameStateRef.current.status === 'PLAYING') {
          if (isHowToPlayOpenRef.current) {
            setIsHowToPlayOpen(false);
          } else {
            setIsGameMenuOpen((prev) => !prev);
          }
        }
        return;
      }
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpenRef.current ||
        isSettingsOpenRef.current ||
        isHowToPlayOpenRef.current
      ) {
        return;
      }
      if (
        code === 'KeyJ' ||
        code === 'KeyK' ||
        code === 'KeyF' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        key === 'j' ||
        key === 'k' ||
        key === 'f'
      ) {
        extraKeysRef.current.throwHeld = true;
      }
      if (code === 'KeyE' || code === 'KeyL' || key === 'e' || key === 'l') {
        extraKeysRef.current.kickHeld = true;
      }
      if (code === 'Space' || e.key === ' ') {
        extraKeysRef.current.spaceHeld = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key.toLowerCase();
      if (
        code === 'KeyJ' ||
        code === 'KeyK' ||
        code === 'KeyF' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        key === 'j' ||
        key === 'k' ||
        key === 'f'
      ) {
        extraKeysRef.current.throwHeld = false;
      }
      if (code === 'KeyE' || code === 'KeyL' || key === 'e' || key === 'l') {
        extraKeysRef.current.kickHeld = false;
      }
      if (code === 'Space' || e.key === ' ') {
        extraKeysRef.current.spaceHeld = false;
      }
    };
    const onBlur = () => {
      extraKeysRef.current.throwHeld = false;
      extraKeysRef.current.kickHeld = false;
      extraKeysRef.current.spaceHeld = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  // Game Over audio stinger
  useEffect(() => {
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  // Cleanup zone banner timer on unmount
  useEffect(() => {
    return () => {
      if (zoneBannerTimeoutRef.current !== null) {
        window.clearTimeout(zoneBannerTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const canHandleBackKey =
      gameState.status !== 'START' ||
      isGameMenuOpen ||
      isSettingsOpen ||
      isHowToPlayOpen;
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status, isGameMenuOpen, isSettingsOpen, isHowToPlayOpen]);

  const inputRef = useInput(canvasRef, true);

  const triggerZoneBanner = useCallback((label: string) => {
    if (zoneBannerTimeoutRef.current !== null) {
      window.clearTimeout(zoneBannerTimeoutRef.current);
    }
    setHud((prev) => ({...prev, zoneBanner: label}));
    zoneBannerTimeoutRef.current = window.setTimeout(() => {
      setHud((prev) => ({...prev, zoneBanner: null}));
      zoneBannerTimeoutRef.current = null;
    }, 2200);
  }, []);

  // --- Centralized Reset & Run Start ---
  const startRun = useCallback(
    (level: number, score: number) => {
      requestLandscapeLock();
      gameAudio.resume();
      gameAudio.playConfirmSelect();
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;

      if (zoneBannerTimeoutRef.current !== null) {
        window.clearTimeout(zoneBannerTimeoutRef.current);
        zoneBannerTimeoutRef.current = null;
      }

      extraKeysRef.current.throwHeld = false;
      extraKeysRef.current.kickHeld = false;
      extraKeysRef.current.spaceHeld = false;
      const freshSim = createSimulation(level, score, viewWidthRef.current);
      simRef.current = freshSim;

      setIsGameMenuOpen(false);
      setIsSettingsOpen(false);
      setIsHowToPlayOpen(false);
      setHud({
        hearts: freshSim.player.hearts,
        maxHearts: freshSim.player.maxHearts,
        gems: 0,
        distanceM: freshSim.distanceM,
        bestScore: bestScoreRef.current,
        bestDistance: bestDistanceRef.current,
        newBestScore: false,
        zoneBanner: null,
      });

      setGameState({
        status: 'PLAYING',
        level,
        score,
        lives: freshSim.player.hearts,
      });

      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk],
  );

  // START and TRY AGAIN
  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  // Fresh Run from Level 1
  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  // Quit cleanly to Start Menu
  const quitToMenu = useCallback(() => {
    gameAudio.playCrispClick();
    setIsGameMenuOpen(false);
    setIsSettingsOpen(false);
    setIsHowToPlayOpen(false);
    const freshPreview = createSimulation(1, 0, viewWidthRef.current);
    simRef.current = freshPreview;
    setGameState((prev) => ({
      ...prev,
      status: 'START',
      level: 1,
      score: 0,
      lives: freshPreview.player.hearts,
    }));
  }, []);

  const isAudioMuted = sfxMuted && isMusicMuted;
  const handleToggleQuickMute = useCallback(() => {
    const nextMuted = !(sfxMuted && isMusicMuted);
    gameAudio.setMuted(nextMuted);
    setSfxMuted(nextMuted);
    setIsMusicMuted(nextMuted);
    if (!nextMuted) {
      gameAudio.resume();
      gameAudio.playCrispClick();
    }
  }, [sfxMuted, isMusicMuted]);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // --- Simulation Helpers (Pure JS, no React hooks inside) ---
  const spawnBurst = (
    sim: SimulationState,
    x: number,
    y: number,
    color: string,
    count: number,
    speedMin: number,
    speedMax: number,
    gravity = 520,
    shape: Particle['shape'] = 'circle',
  ) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const maxLife = 0.28 + Math.random() * 0.34;
      sim.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 5,
        color,
        alpha: 1,
        life: maxLife,
        maxLife,
        gravity,
        shape,
      });
    }
  };

  const spawnFloatingText = (
    sim: SimulationState,
    x: number,
    y: number,
    text: string,
    color: string,
  ) => {
    sim.floatingTexts.push({
      x,
      y,
      vy: -78,
      text,
      color,
      life: 0.8,
      maxLife: 0.8,
    });
  };

  const setPlayerAnim = (player: PlayerSim, action: string) => {
    if (player.animState.currentAction !== action) {
      player.animState = {currentAction: action, currentFrame: 0, timer: 0};
    }
  };

  const setEnemyAnim = (enemy: Enemy, action: string) => {
    if (enemy.animState.currentAction !== action) {
      enemy.animState = {currentAction: action, currentFrame: 0, timer: 0};
    }
  };

  const damageEnemy = (
    sim: SimulationState,
    enemy: Enemy,
    damage: number,
    source: 'bullet' | 'stomp' | 'kick',
    hitX: number,
    hitY: number,
  ) => {
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hitFlashTimer = 0.18;

    if (enemy.hp > 0) {
      // Non-lethal hit (e.g. hits 1 & 2 on 3-HP Ember Sentinel or Suncrest Hex Witch)
      enemy.hurtTimer = 0.3;
      if (enemy.kind === 'sentinel' || enemy.kind === 'witch') {
        enemy.aiState = 'hurt';
        enemy.stateTimer = 0.3;
        enemy.animState = {currentAction: 'hurt', currentFrame: 0, timer: 0};
      }
      sim.shakeTimer = Math.max(sim.shakeTimer, 0.08);
      sim.shakeMagnitude = Math.max(sim.shakeMagnitude, 3);
      gameAudio.playShieldBlock();
      const sparkColor =
        enemy.kind === 'witch' ? '#E879F9' : THEME.colors.emberYellow;
      spawnBurst(sim, hitX, hitY, sparkColor, 11, 75, 230, 340, 'shard');
      spawnFloatingText(
        sim,
        enemy.x + enemy.width / 2,
        enemy.y - 10,
        `-${damage}`,
        sparkColor,
      );
      return;
    }

    // Lethal knockout hit
    enemy.alive = false;
    enemy.hurtTimer =
      enemy.kind === 'sentinel' || enemy.kind === 'witch' ? 0.44 : 0;
    if (enemy.kind === 'sentinel' || enemy.kind === 'witch') {
      enemy.aiState = 'hurt';
      enemy.animState = {currentAction: 'hurt', currentFrame: 0, timer: 0};
    }
    sim.hitStopTimer = 0.045;
    sim.shakeTimer = 0.15;
    sim.shakeMagnitude = 5.5;

    const pts =
      enemy.kind === 'beetle'
        ? getConfig('beetleScoreValue')
        : enemy.kind === 'sentinel'
          ? getConfig('sentinelScoreValue')
          : enemy.kind === 'witch'
            ? getConfig('witchScoreValue')
            : getConfig('galeBatScoreValue');
    sim.bonusScore += pts;
    if (source === 'stomp' || source === 'kick') {
      gameAudio.playMeleePunch();
    } else {
      gameAudio.playChiptuneExplosion();
    }

    const burstColor =
      enemy.kind === 'witch'
        ? '#D946EF'
        : enemy.kind === 'gale_bat'
          ? '#FF6B57'
          : source === 'stomp' || source === 'kick'
            ? THEME.colors.sunGold
            : THEME.colors.emberYellow;

    spawnBurst(
      sim,
      enemy.x + enemy.width / 2,
      enemy.y + enemy.height / 2,
      burstColor,
      18,
      105,
      300,
      enemy.kind === 'gale_bat' ? 240 : 360,
      enemy.kind === 'gale_bat' ? 'shard' : 'circle',
    );
    if (enemy.kind === 'witch') {
      spawnBurst(
        sim,
        enemy.x + enemy.width / 2,
        enemy.y + enemy.height * 0.4,
        '#C4B5FD',
        10,
        60,
        190,
        120,
        'circle',
      );
    } else if (enemy.kind === 'gale_bat') {
      spawnBurst(
        sim,
        enemy.x + enemy.width / 2,
        enemy.y + enemy.height / 2,
        THEME.colors.sunGold,
        8,
        80,
        220,
        180,
        'circle',
      );
    }
    spawnFloatingText(
      sim,
      enemy.x + enemy.width / 2,
      enemy.y,
      `+${pts}`,
      enemy.kind === 'witch' ? '#F0ABFC' : THEME.colors.sunGold,
    );
  };

  const syncScoreAndHud = (sim: SimulationState, forceGameOver = false) => {
    const newDistM =
      sim.distanceOffsetM +
      Math.floor(Math.max(0, sim.furthestX - sim.startX) / getConfig('pixelsPerMeter'));
    sim.distanceM = Math.max(sim.distanceM, newDistM);
    sim.totalScore = sim.baseScore + sim.bonusScore + (sim.distanceM - sim.distanceOffsetM);

    let newBest = false;
    if (sim.totalScore > bestScoreRef.current) {
      bestScoreRef.current = sim.totalScore;
      writeStoredInt(STORAGE_KEYS.bestScore, sim.totalScore);
      newBest = true;
    }
    if (sim.distanceM > bestDistanceRef.current) {
      bestDistanceRef.current = sim.distanceM;
      writeStoredInt(STORAGE_KEYS.bestDistance, sim.distanceM);
    }

    const zoneDist = Math.max(50, getConfig('zoneDistanceMeters'));
    const nextLevel = 1 + Math.floor(sim.distanceM / zoneDist);
    if (nextLevel > sim.level) {
      sim.level = nextLevel;
      gameAudio.playPowerupChime();
      triggerZoneBanner(`ZONE ${nextLevel}`);
    }

    setHud((prev) => {
      if (
        prev.hearts === sim.player.hearts &&
        prev.gems === sim.gemsCollected &&
        prev.distanceM === sim.distanceM &&
        prev.bestScore === bestScoreRef.current &&
        prev.bestDistance === bestDistanceRef.current &&
        (!newBest || prev.newBestScore)
      ) {
        return prev;
      }
      return {
        ...prev,
        hearts: sim.player.hearts,
        maxHearts: sim.player.maxHearts,
        gems: sim.gemsCollected,
        distanceM: sim.distanceM,
        bestScore: bestScoreRef.current,
        bestDistance: bestDistanceRef.current,
        newBestScore: prev.newBestScore || newBest,
      };
    });

    setGameState((prev) => {
      const nextStatus = forceGameOver ? 'GAME_OVER' : prev.status;
      if (
        prev.score === sim.totalScore &&
        prev.level === sim.level &&
        prev.lives === sim.player.hearts &&
        prev.status === nextStatus
      ) {
        return prev;
      }
      return {
        ...prev,
        score: sim.totalScore,
        level: sim.level,
        lives: sim.player.hearts,
        status: nextStatus,
      };
    });
  };

  const damagePlayer = (sim: SimulationState, knockFromX: number) => {
    const p = sim.player;
    if (p.invulnTimer > 0) return;

    p.hearts = Math.max(0, p.hearts - 1);
    p.invulnTimer = getConfig('invulnerabilityDuration');
    p.hurtAnimTimer = 0.35;
    p.vx = p.x + p.width / 2 >= knockFromX ? 280 : -280;
    p.vy = -340;
    p.isGrounded = false;
    p.groundedPlatformId = null;
    p.squashX = 1.24;
    p.squashY = 0.78;
    sim.hitStopTimer = 0.055;
    sim.shakeTimer = 0.24;
    sim.shakeMagnitude = 9;

    gameAudio.playGeneralDamage();
    spawnBurst(
      sim,
      p.x + p.width / 2,
      p.y + p.height / 2,
      THEME.colors.emberOrange,
      14,
      100,
      300,
      460,
    );

    if (p.hearts <= 0) {
      syncScoreAndHud(sim, true);
    } else {
      syncScoreAndHud(sim, false);
    }
  };

  const handleChasmFall = (sim: SimulationState) => {
    const p = sim.player;
    p.hearts = Math.max(0, p.hearts - 1);
    gameAudio.playGeneralDamage();
    sim.shakeTimer = 0.28;
    sim.shakeMagnitude = 11;

    if (p.hearts <= 0) {
      syncScoreAndHud(sim, true);
      return;
    }

    // Find safest steady platform in or near dynamic camera viewport
    const viewWidth = viewWidthRef.current;
    const candidates = sim.world.platforms.filter(
      (plat) =>
        plat.kind === 'steady' &&
        plat.x + plat.width > sim.cameraX + 40 &&
        plat.x < sim.cameraX + viewWidth - 60,
    );

    let targetPlat: Platform | undefined = candidates[0];
    let bestDist = Infinity;
    for (const c of candidates) {
      const center = c.x + c.width * 0.5;
      const dist = Math.abs(center - p.x);
      if (dist < bestDist) {
        bestDist = dist;
        targetPlat = c;
      }
    }

    if (targetPlat) {
      p.x = clamp(
        targetPlat.x + targetPlat.width * 0.35,
        sim.cameraX + 36,
        targetPlat.x + targetPlat.width - p.width - 12,
      );
      p.y = targetPlat.y - p.height - 16;
    } else {
      p.x = sim.cameraX + 180;
      p.y = 220;
    }
    p.vx = 0;
    p.vy = 0;
    p.isGrounded = false;
    p.groundedPlatformId = null;
    p.invulnTimer = getConfig('invulnerabilityDuration') + 0.45;
    p.hurtAnimTimer = 0.3;
    p.squashX = 0.82;
    p.squashY = 1.2;

    spawnBurst(
      sim,
      p.x + p.width / 2,
      p.y + p.height / 2,
      THEME.colors.sunGold,
      16,
      80,
      240,
      220,
    );
    spawnFloatingText(
      sim,
      p.x + p.width / 2,
      p.y - 12,
      'SAVED!',
      THEME.colors.sunGold,
    );
    syncScoreAndHud(sim, false);
  };

  // --- MAIN FIXED-STEP UPDATE ---
  const update = (dt: number) => {
    if (isPortraitRef.current) {
      return;
    }

    const sim = simRef.current;
    const status = gameStateRef.current.status;
    const viewWidth = viewWidthRef.current;
    const activePlayerRenderer =
      playerRenderersRef.current?.[selectedCharacterRef.current];

    // Gentle living preview animation while on Start screen
    if (status === 'START') {
      sim.elapsed += dt;
      extendWorldAhead(sim.world, sim.cameraX + viewWidth + 1800, 0);
      if (activePlayerRenderer) {
        sim.player.animState = activePlayerRenderer.getNextState(
          sim.player.animState,
          dt,
        );
      }
      for (const plat of sim.world.platforms) {
        if (plat.kind === 'moving_h') {
          plat.x =
            plat.originX +
            Math.sin(sim.elapsed * plat.moveSpeed + plat.movePhase) *
              plat.moveRange;
        } else if (plat.kind === 'moving_v') {
          plat.y =
            plat.originY +
            Math.sin(sim.elapsed * plat.moveSpeed + plat.movePhase) *
              plat.moveRange;
        }
      }
      return;
    }

    if (
      status !== 'PLAYING' ||
      isGameMenuOpenRef.current ||
      isSettingsOpenRef.current ||
      isHowToPlayOpenRef.current
    ) {
      return;
    }

    // Micro hit-stop freeze for juicy combat impacts
    if (sim.hitStopTimer > 0) {
      sim.hitStopTimer = Math.max(0, sim.hitStopTimer - dt);
      if (sim.shakeTimer > 0) sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
      return;
    }

    sim.elapsed += dt;
    if (sim.shakeTimer > 0) {
      sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
    }

    const p = sim.player;
    const input = inputRef.current;
    const touch = touchRef.current;
    const usingTouch = touch.usingTouch;
    const extraAssist = assistOnRef.current;

    // Poll Gamepad (if connected)
    let gpMoveX = 0;
    let gpJump = false;
    let gpThrow = false;
    let gpKick = false;
    let gpPause = false;
    const isAurora = selectedCharacterRef.current === 'aurora';
    try {
      const pads = navigator.getGamepads?.() ?? [];
      for (const pad of pads) {
        if (!pad) continue;
        const ax = pad.axes[0] ?? 0;
        if (Math.abs(ax) > 0.16) gpMoveX = ax;
        if (pad.buttons[14]?.pressed) gpMoveX = -1;
        if (pad.buttons[15]?.pressed) gpMoveX = 1;
        if (pad.buttons[0]?.pressed) gpJump = true;
        if (pad.buttons[2]?.pressed) gpThrow = true;
        if (pad.buttons[1]?.pressed) {
          if (isAurora) gpKick = true;
          else gpThrow = true;
        }
        if (pad.buttons[9]?.pressed) gpPause = true;
        break;
      }
    } catch {
      // Ignore restricted gamepad permissions
    }

    if (gpPause && !sim.wasGamepadPause) {
      setIsGameMenuOpen(true);
      sim.wasGamepadPause = true;
      return;
    }
    sim.wasGamepadPause = gpPause;

    // 1. Update Dynamic Platforms first (so player rides moving platforms seamlessly)
    const crumbleDelay =
      getConfig('crumbleDelay') * (extraAssist ? 1.45 : 1.0);
    const crumbleRespawn = getConfig('crumbleRespawnDelay');

    for (const plat of sim.world.platforms) {
      const prevX = plat.x;
      const prevY = plat.y;

      if (plat.kind === 'moving_h') {
        plat.x =
          plat.originX +
          Math.sin(sim.elapsed * plat.moveSpeed + plat.movePhase) *
            plat.moveRange;
      } else if (plat.kind === 'moving_v') {
        plat.y =
          plat.originY +
          Math.sin(sim.elapsed * plat.moveSpeed + plat.movePhase) *
            plat.moveRange;
      } else if (plat.kind === 'crumbling') {
        if (plat.crumbleState === 'shaking') {
          plat.crumbleTimer -= dt;
          const intensity = 4.5 * (1 - Math.max(0, plat.crumbleTimer) / crumbleDelay) + 1.8;
          plat.shakeOffsetX = (Math.random() * 2 - 1) * intensity;
          plat.shakeOffsetY = (Math.random() * 2 - 1) * intensity * 0.6;
          // Shed sandstone dust pebbles while shaking
          if (Math.random() < 0.45) {
            sim.particles.push({
              x: plat.x + Math.random() * plat.width,
              y: plat.y + plat.height - 4,
              vx: (Math.random() - 0.5) * 45,
              vy: 30 + Math.random() * 70,
              size: 3 + Math.random() * 3.5,
              color: THEME.colors.sandstone,
              alpha: 0.9,
              life: 0.45,
              maxLife: 0.45,
              gravity: 540,
              shape: 'square',
            });
          }
          if (plat.crumbleTimer <= 0) {
            plat.crumbleState = 'broken';
            plat.crumbleTimer = crumbleRespawn;
            plat.shakeOffsetX = 0;
            plat.shakeOffsetY = 0;
            gameAudio.playJumpLandingThud();
            spawnBurst(
              sim,
              plat.x + plat.width * 0.5,
              plat.y + plat.height * 0.5,
              THEME.colors.sandstone,
              14,
              70,
              210,
              680,
              'shard',
            );
          }
        } else if (plat.crumbleState === 'broken') {
          plat.crumbleTimer -= dt;
          if (plat.crumbleTimer <= 0) {
            plat.crumbleState = 'intact';
          }
        }
      }

      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;

      // Carry player seamlessly if riding this platform
      if (
        p.isGrounded &&
        p.groundedPlatformId === plat.id &&
        plat.crumbleState !== 'broken'
      ) {
        p.x += plat.dx;
        p.y += plat.dy;
      }
    }

    // 2. Unified Analog Horizontal Input (Keyboard + Touch Stick + Gamepad)
    const keyMoveX =
      (input.actions.right ? 1 : 0) - (input.actions.left ? 1 : 0);
    const stickShaped = touch.stickActive
      ? shapeAxis(
          touch.stickX,
          getConfig('touchDeadZone'),
          getConfig('touchSteerExpo'),
        )
      : 0;
    const rawTargetX =
      Math.abs(keyMoveX) > 0.01
        ? keyMoveX
        : Math.abs(stickShaped) > 0.01
          ? stickShaped
          : shapeAxis(
              gpMoveX,
              getConfig('touchDeadZone'),
              getConfig('touchSteerExpo'),
            );

    sim.smoothedMoveX = approach(
      sim.smoothedMoveX,
      rawTargetX,
      rawTargetX === 0
        ? getConfig('moveReturnRate')
        : getConfig('moveInputRate'),
      dt,
    );
    if (Math.abs(sim.smoothedMoveX) < 0.01 && rawTargetX === 0) {
      sim.smoothedMoveX = 0;
    }

    const maxSpeedX = getConfig('playerMaxSpeedX');
    const accel = p.isGrounded
      ? getConfig('groundAccel')
      : getConfig('airAccel');
    const decel = p.isGrounded
      ? getConfig('groundDecel')
      : getConfig('airDecel');
    const skidDecel = getConfig('skidDecel');
    const skidThresh = getConfig('skidThreshold');

    if (Math.abs(sim.smoothedMoveX) > 0.02) {
      const dir = Math.sign(sim.smoothedMoveX);
      const targetVx = sim.smoothedMoveX * maxSpeedX;
      const isReversingOnGround =
        p.isGrounded && Math.abs(p.vx) > skidThresh && Math.sign(p.vx) !== dir;
      const stepAccel = (isReversingOnGround ? skidDecel : accel) * dt;

      if (p.vx < targetVx) {
        p.vx = Math.min(targetVx, p.vx + stepAccel);
      } else if (p.vx > targetVx) {
        p.vx = Math.max(targetVx, p.vx - stepAccel);
      }

      if (isReversingOnGround && Math.random() < 0.35) {
        sim.particles.push({
          x: p.x + p.width * 0.5,
          y: p.y + p.height - 2,
          vx: -dir * (30 + Math.random() * 50),
          vy: -25 - Math.random() * 35,
          size: 3 + Math.random() * 3,
          color: '#F5E7CE',
          alpha: 0.75,
          life: 0.25,
          maxLife: 0.25,
          gravity: 160,
          shape: 'circle',
        });
      }
    } else {
      const friction = decel * dt;
      if (Math.abs(p.vx) <= friction) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * friction;
      }
    }

    p.vx = clamp(p.vx, -maxSpeedX, maxSpeedX);
    if (p.vx > 8) p.facingRight = true;
    else if (p.vx < -8) p.facingRight = false;

    // 3. Jump Input with Coyote Time, Jump Buffering & Variable Jump Height
    const jumpHeld =
      input.actions.up ||
      extraKeysRef.current.spaceHeld ||
      Boolean(touch.held.jump) ||
      gpJump;
    const jumpTapEdge =
      (jumpHeld && !sim.wasJumpHeld) || (touch.taps.jump ?? 0) > 0;
    if ((touch.taps.jump ?? 0) > 0) touch.taps.jump = 0;

    const coyoteWindow =
      getConfig('coyoteTimeGracePeriod') +
      (usingTouch ? getConfig('touchCoyoteBonus') : 0);
    const bufferWindow =
      getConfig('jumpBufferPeriod') +
      (usingTouch ? getConfig('touchJumpBufferBonus') : 0);

    if (p.isGrounded) {
      p.coyoteTimer = 0;
      p.jumpCount = 0;
    } else {
      p.coyoteTimer += dt;
    }

    if (jumpTapEdge) {
      p.jumpBufferTimer = bufferWindow;
    } else if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    const canGroundOrCoyoteJump =
      p.isGrounded || (p.coyoteTimer <= coyoteWindow && p.jumpCount === 0);
    const doubleJumpEnabled = getConfig('enableDoubleJump');

    if (p.jumpBufferTimer > 0) {
      if (canGroundOrCoyoteJump) {
        p.vy = getConfig('playerJumpForce');
        p.isGrounded = false;
        p.groundedPlatformId = null;
        p.jumpCount = 1;
        p.jumpBufferTimer = 0;
        p.coyoteTimer = coyoteWindow + 1;
        p.squashX = 0.78;
        p.squashY = 1.24;
        gameAudio.playRetroJump();
        spawnBurst(
          sim,
          p.x + p.width / 2,
          p.y + p.height,
          '#FFF5DC',
          7,
          40,
          130,
          240,
        );
      } else if (doubleJumpEnabled && p.jumpCount < 2) {
        p.vy = getConfig('playerDoubleJumpForce');
        p.jumpCount = 2;
        p.jumpBufferTimer = 0;
        p.squashX = 0.8;
        p.squashY = 1.22;
        gameAudio.playRetroJump();
        spawnBurst(
          sim,
          p.x + p.width / 2,
          p.y + p.height,
          THEME.colors.cyanGlow,
          8,
          50,
          150,
          120,
        );
      }
    }

    // Variable jump height cut on early release
    if (!jumpHeld && sim.wasJumpHeld && p.vy < -120) {
      p.vy *= getConfig('jumpCutMultiplier');
    }
    sim.wasJumpHeld = jumpHeld;

    // 4. Asymmetric Gravity + Apex Hang Time
    let grav = getConfig('gravityFalling');
    if (p.vy < 0) {
      if (Math.abs(p.vy) < getConfig('apexThreshold')) {
        grav = getConfig('gravityApex');
      } else {
        grav = getConfig('gravityRising');
      }
    } else if (Math.abs(p.vy) < getConfig('apexThreshold') && !p.isGrounded) {
      grav = getConfig('gravityApex');
    }
    p.vy = Math.min(getConfig('terminalVelocity'), p.vy + grav * dt);

    // 5. Pistol Bullet Fire Action
    if (p.discCooldown > 0) p.discCooldown = Math.max(0, p.discCooldown - dt);
    const throwHeld = extraKeysRef.current.throwHeld || gpThrow;
    const throwTriggered =
      (throwHeld && !sim.wasThrowHeld) || (touch.taps.throw ?? 0) > 0;
    if ((touch.taps.throw ?? 0) > 0) touch.taps.throw = 0;
    sim.wasThrowHeld = throwHeld;

    if (throwTriggered && p.discCooldown <= 0) {
      p.discCooldown = getConfig('discCooldown');
      p.shootAnimTimer = 0.26;
      const bulletW = getConfig('assetEnergyDiscWidth');
      const bulletH = getConfig('assetEnergyDiscHeight');
      const dir = p.facingRight ? 1 : -1;
      const spawnX = p.facingRight ? p.x + p.width + 2 : p.x - bulletW - 2;
      const spawnY = p.y + p.height * 0.36 - bulletH / 2;
      const bulletSpeed = getConfig('discSpeed');
      let bulletVx = dir * bulletSpeed;
      let bulletVy = 0;

      // Ergonomic vertical aim-assist cone on touch only
      if (usingTouch) {
        const maxAngleRad =
          (getConfig('touchDiscAimAssistDeg') * Math.PI) / 180;
        let bestEnemy: Enemy | null = null;
        let bestDist = 560;
        for (const e of sim.world.enemies) {
          if (!e.alive) continue;
          const dx = e.x + e.width / 2 - (spawnX + bulletW / 2);
          if (Math.sign(dx) !== dir || Math.abs(dx) < 20) continue;
          const dy = e.y + e.height / 2 - (spawnY + bulletH / 2);
          const ang = Math.atan2(dy, Math.abs(dx));
          const dist = Math.hypot(dx, dy);
          if (Math.abs(ang) <= maxAngleRad && dist < bestDist) {
            bestDist = dist;
            bestEnemy = e;
          }
        }
        if (bestEnemy) {
          const dx =
            bestEnemy.x + bestEnemy.width / 2 - (spawnX + bulletW / 2);
          const dy =
            bestEnemy.y + bestEnemy.height / 2 - (spawnY + bulletH / 2);
          const len = Math.max(1, Math.hypot(dx, dy));
          bulletVx = (dx / len) * bulletSpeed;
          bulletVy = (dy / len) * bulletSpeed;
        }
      }

      const muzzleX = dir > 0 ? p.x + p.width + 6 : p.x - 6;
      const muzzleY = spawnY + bulletH / 2;

      sim.discs.push({
        id: sim.nextProjId++,
        x: spawnX,
        y: spawnY,
        originX: muzzleX,
        originY: muzzleY,
        width: bulletW,
        height: bulletH,
        vx: bulletVx,
        vy: bulletVy,
        life: getConfig('discLifetime'),
        trailTimer: 0,
      });

      sim.muzzleFlashes.push({
        x: muzzleX,
        y: muzzleY,
        facingRight: p.facingRight,
        life: 0.085,
        maxLife: 0.085,
      });

      gameAudio.playGunshotBlast();
      spawnBurst(
        sim,
        muzzleX,
        muzzleY,
        THEME.colors.emberYellow,
        5,
        65,
        175,
        140,
        'shard',
      );
    }

    // 5b. Aurora Close-Range Kick Action (Keyboard E / L or Gamepad B)
    if (p.kickCooldown > 0) p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    const kickHeld = extraKeysRef.current.kickHeld || gpKick;
    const kickTriggered = kickHeld && !sim.wasKickHeld;
    sim.wasKickHeld = kickHeld;

    if (isAurora && kickTriggered && p.kickCooldown <= 0) {
      p.kickCooldown = getConfig('auroraKickCooldown');
      p.kickAnimTimer = 0.34;
      p.animState = {currentAction: 'kick', currentFrame: 0, timer: 0};
      p.squashX = 1.16;
      p.squashY = 0.88;
      gameAudio.playMeleePunch();

      const dir = p.facingRight ? 1 : -1;
      const strikeW = 68;
      const strikeH = p.height - 4;
      const strikeX = p.facingRight ? p.x + p.width - 8 : p.x - strikeW + 8;
      const strikeY = p.y + 4;
      const fxX = p.facingRight ? p.x + p.width + 20 : p.x - 20;
      const fxY = p.y + p.height * 0.48;

      spawnBurst(sim, fxX, fxY, '#FF7EB6', 8, 90, 220, 180, 'shard');
      spawnBurst(sim, fxX, fxY, '#FFF3C4', 5, 60, 170, 100, 'circle');

      // Knock back & damage adjacent enemies in kick reach
      for (const enemy of sim.world.enemies) {
        if (!enemy.alive) continue;
        if (
          rectsOverlap(
            strikeX,
            strikeY,
            strikeW,
            strikeH,
            enemy.x,
            enemy.y,
            enemy.width,
            enemy.height,
          )
        ) {
          if (enemy.kind !== 'gale_bat') {
            enemy.x = clamp(
              enemy.x + dir * 28,
              enemy.patrolMinX,
              enemy.patrolMaxX,
            );
          }
          damageEnemy(
            sim,
            enemy,
            1,
            'kick',
            enemy.x + enemy.width / 2,
            enemy.y + enemy.height * 0.45,
          );
        }
      }

      // Deflect / clear nearby enemy projectiles in kick reach
      for (let hIdx = sim.hazards.length - 1; hIdx >= 0; hIdx--) {
        const hz = sim.hazards[hIdx];
        if (
          rectsOverlap(
            strikeX - 8,
            strikeY - 8,
            strikeW + 16,
            strikeH + 16,
            hz.x,
            hz.y,
            hz.width,
            hz.height,
          )
        ) {
          const pts =
            hz.kind === 'boulder'
              ? getConfig('boulderClearScore')
              : hz.kind === 'hex_orb'
                ? getConfig('hexOrbClearScore')
                : getConfig('sparkClearScore');
          sim.bonusScore += pts;
          gameAudio.playShieldBlock();
          spawnBurst(
            sim,
            hz.x + hz.width / 2,
            hz.y + hz.height / 2,
            hz.kind === 'hex_orb' ? '#E879F9' : '#FF7EB6',
            12,
            95,
            250,
            240,
            'shard',
          );
          spawnFloatingText(
            sim,
            hz.x + hz.width / 2,
            hz.y - 8,
            `DEFLECT +${pts}`,
            '#FF9BD2',
          );
          sim.hazards.splice(hIdx, 1);
        }
      }
    }

    // 6. Separate X and Y Solid 4-Sided AABB Collision Resolution
    const activePlatforms = sim.world.platforms.filter(
      (pl) => pl.crumbleState !== 'broken',
    );

    // --- X-Axis step ---
    p.x += p.vx * dt;
    // Left camera boundary clamp (player cannot walk off left edge of viewport)
    if (p.x < sim.cameraX + 10) {
      p.x = sim.cameraX + 10;
      if (p.vx < 0) p.vx = 0;
    }

    for (const plat of activePlatforms) {
      if (
        rectsOverlap(
          p.x,
          p.y,
          p.width,
          p.height,
          plat.x,
          plat.y,
          plat.width,
          plat.height,
        )
      ) {
        const dxCenter = p.x + p.width / 2 - (plat.x + plat.width / 2);
        const pushDir = dxCenter >= 0 ? 1 : -1;
        if (pushDir > 0) {
          p.x = plat.x + plat.width;
        } else {
          p.x = plat.x - p.width;
        }
        p.vx = 0;
      }
    }

    // --- Y-Axis step ---
    const wasGrounded = p.isGrounded;
    const preLandVy = p.vy;
    p.y += p.vy * dt;
    p.isGrounded = false;
    p.groundedPlatformId = null;

    const cornerThresh = getConfig('cornerCorrectionThreshold');
    for (const plat of activePlatforms) {
      if (
        rectsOverlap(
          p.x,
          p.y,
          p.width,
          p.height,
          plat.x,
          plat.y,
          plat.width,
          plat.height,
        )
      ) {
        if (p.vy >= 0) {
          // Land smoothly on top
          p.y = plat.y - p.height;
          p.vy = 0;
          p.isGrounded = true;
          p.groundedPlatformId = plat.id;

          if (!wasGrounded && preLandVy > 220) {
            p.squashX = 1.2;
            p.squashY = 0.82;
            gameAudio.playJumpLandingThud();
            spawnBurst(
              sim,
              p.x + p.width / 2,
              p.y + p.height,
              '#F0DEC1',
              6,
              30,
              110,
              260,
            );
          }

          if (plat.kind === 'crumbling' && plat.crumbleState === 'intact') {
            plat.crumbleState = 'shaking';
            plat.crumbleTimer = crumbleDelay;
          }
        } else {
          // Moving upward: try corner correction before halting jump cleanly
          const overlapLeft = p.x + p.width - plat.x;
          const overlapRight = plat.x + plat.width - p.x;
          if (overlapLeft > 0 && overlapLeft <= cornerThresh) {
            p.x -= overlapLeft;
          } else if (overlapRight > 0 && overlapRight <= cornerThresh) {
            p.x += overlapRight;
          } else {
            p.y = plat.y + plat.height;
            p.vy = 0;
          }
        }
      }
    }

    // Recover squash & stretch smoothly
    p.squashX = approach(p.squashX, 1, 16, dt);
    p.squashY = approach(p.squashY, 1, 16, dt);

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hurtAnimTimer > 0) p.hurtAnimTimer = Math.max(0, p.hurtAnimTimer - dt);
    if (p.shootAnimTimer > 0) p.shootAnimTimer = Math.max(0, p.shootAnimTimer - dt);
    if (p.kickAnimTimer > 0) p.kickAnimTimer = Math.max(0, p.kickAnimTimer - dt);

    // Chasm fall check
    if (p.y > worldHeight + 90) {
      handleChasmFall(sim);
      return;
    }

    // 7. Forward-Advancing Smooth Camera (consistent forward sightline across all aspect ratios)
    if (p.x > sim.furthestX) {
      sim.furthestX = p.x;
    }
    const leadOffset = Math.min(viewWidth * 0.33, 520);
    const desiredCamX = Math.max(sim.cameraX, p.x - leadOffset);
    sim.cameraX = approach(sim.cameraX, desiredCamX, 7.5, dt);

    // Stream fresh procedural chunks comfortably ahead of dynamic viewWidth & prune far behind
    extendWorldAhead(
      sim.world,
      sim.cameraX + viewWidth + 1800,
      Math.max(0, sim.level - 1),
    );
    pruneWorldBehind(sim.world, sim.cameraX - 900);

    // 8. Update Player Sprite Animation (idle, walk, run, jump, fall, shoot, kick, hurt)
    if (p.hurtAnimTimer > 0) {
      setPlayerAnim(p, 'hurt');
    } else if (isAurora && p.kickAnimTimer > 0) {
      setPlayerAnim(p, 'kick');
    } else if (p.shootAnimTimer > 0) {
      setPlayerAnim(p, 'shoot');
    } else if (!p.isGrounded) {
      setPlayerAnim(p, p.vy > 60 ? 'fall' : 'jump');
    } else if (
      isAurora &&
      Math.abs(p.vx) > 18 &&
      Math.abs(p.vx) < maxSpeedX * 0.58
    ) {
      setPlayerAnim(p, 'walk');
    } else if (Math.abs(p.vx) > 25) {
      setPlayerAnim(p, 'run');
    } else {
      setPlayerAnim(p, 'idle');
    }
    if (activePlayerRenderer) {
      p.animState = activePlayerRenderer.getNextState(p.animState, dt);
    }

    // 9. Update Collectible Gems
    const gemRadiusBonus = extraAssist ? 14 : 4;
    for (const gem of sim.world.gems) {
      if (gem.collected) continue;
      if (
        rectsOverlap(
          p.x - gemRadiusBonus,
          p.y - gemRadiusBonus,
          p.width + gemRadiusBonus * 2,
          p.height + gemRadiusBonus * 2,
          gem.x,
          gem.y,
          gem.width,
          gem.height,
        )
      ) {
        gem.collected = true;
        sim.gemsCollected += 1;
        const pts = getConfig('gemScoreValue');
        sim.bonusScore += pts;
        gameAudio.playCoinPickup();
        spawnBurst(
          sim,
          gem.x + gem.width / 2,
          gem.y + gem.height / 2,
          THEME.colors.cyanEnergy,
          10,
          70,
          210,
          180,
        );
        spawnFloatingText(
          sim,
          gem.x + gem.width / 2,
          gem.y,
          `+${pts}`,
          THEME.colors.sunGold,
        );
      }
    }

    // 10. Update Enemies (Patrol Beetles, Ember Sentinels, Hex Witches & Gale Ruin Wings)
    const speedScale = extraAssist ? 0.82 : 1.0;
    const windupTime =
      getConfig('sentinelWindupDuration') * (extraAssist ? 1.35 : 1.0);
    const fireCooldown =
      getConfig('sentinelFireCooldown') * (extraAssist ? 1.25 : 1.0);
    const witchWindupTime =
      getConfig('witchWindupDuration') * (extraAssist ? 1.3 : 1.0);
    const witchFireCooldown =
      getConfig('witchFireCooldown') * (extraAssist ? 1.25 : 1.0);
    const batTelegraphTime =
      getConfig('galeBatTelegraphDuration') * (extraAssist ? 1.35 : 1.0);
    const batSwoopDuration =
      getConfig('galeBatSwoopDuration') * (extraAssist ? 1.2 : 1.0);

    for (const enemy of sim.world.enemies) {
      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      }
      if (!enemy.alive) {
        if (enemy.hurtTimer > 0) {
          enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dt);
          if (enemy.kind === 'sentinel' && sentinelSpriteRef.current) {
            enemy.animState = sentinelSpriteRef.current.getNextState(
              enemy.animState,
              dt,
            );
          } else if (enemy.kind === 'witch' && witchSpriteRef.current) {
            enemy.animState = witchSpriteRef.current.getNextState(
              enemy.animState,
              dt,
            );
          }
        }
        continue;
      }

      if (enemy.hurtTimer > 0) {
        enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dt);
      }

      const dxToPlayer = p.x + p.width / 2 - (enemy.x + enemy.width / 2);
      const distToPlayer = Math.abs(dxToPlayer);
      const inActiveView =
        enemy.x > sim.cameraX - 80 &&
        enemy.x < sim.cameraX + viewWidth + 120;

      if (enemy.kind === 'beetle') {
        const patrolSpeed = getConfig('beetleSpeed') * speedScale;
        const dir = enemy.vx >= 0 ? 1 : -1;
        enemy.vx = dir * patrolSpeed;
        enemy.x += enemy.vx * dt;
        enemy.walkBobPhase += dt * 11;

        if (enemy.x <= enemy.patrolMinX) {
          enemy.x = enemy.patrolMinX;
          enemy.vx = Math.abs(patrolSpeed);
        } else if (enemy.x >= enemy.patrolMaxX) {
          enemy.x = enemy.patrolMaxX;
          enemy.vx = -Math.abs(patrolSpeed);
        }
        enemy.facingRight = enemy.vx > 0;
      } else if (enemy.kind === 'sentinel') {
        // Ember Sentinel ranged AI
        if (enemy.aiState === 'hurt') {
          setEnemyAnim(enemy, 'hurt');
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.aiState = 'idle';
            enemy.stateTimer = 0.45;
            setEnemyAnim(enemy, 'idle');
          }
        } else if (enemy.aiState === 'idle') {
          setEnemyAnim(enemy, 'idle');
          enemy.stateTimer -= dt;
          if (inActiveView && distToPlayer < 880 && enemy.stateTimer <= 0) {
            enemy.aiState = 'charging';
            enemy.stateTimer = windupTime;
            enemy.facingRight = dxToPlayer >= 0;
            setEnemyAnim(enemy, 'shoot');
          }
        } else if (enemy.aiState === 'charging') {
          enemy.facingRight = dxToPlayer >= 0;
          enemy.stateTimer -= dt;
          if (Math.random() < 0.45) {
            const handX = enemy.facingRight
              ? enemy.x + enemy.width + 8
              : enemy.x - 8;
            const handY = enemy.y + enemy.height * 0.44;
            sim.particles.push({
              x: handX + (Math.random() - 0.5) * 26,
              y: handY + (Math.random() - 0.5) * 26,
              vx: (Math.random() - 0.5) * 40,
              vy: -35 - Math.random() * 55,
              size: 3 + Math.random() * 3.5,
              color:
                Math.random() < 0.5
                  ? THEME.colors.emberOrange
                  : THEME.colors.emberYellow,
              alpha: 1,
              life: 0.3,
              maxLife: 0.3,
              gravity: -40,
              shape: 'circle',
            });
          }
          if (enemy.stateTimer <= 0) {
            const dir = enemy.facingRight ? 1 : -1;
            if (enemy.attackPattern === 'spark') {
              const sw = getConfig('assetFireSparkWidth');
              const sh = getConfig('assetFireSparkHeight');
              const speed = getConfig('fireSparkSpeed') * speedScale;
              sim.hazards.push({
                id: sim.nextProjId++,
                kind: 'spark',
                x: dir > 0 ? enemy.x + enemy.width : enemy.x - sw,
                y: enemy.y + enemy.height * 0.42 - sh / 2,
                width: sw,
                height: sh,
                vx: dir * speed,
                vy: 0,
                rotation: 0,
                life: 3.4,
                grounded: false,
              });
            } else {
              const bw = getConfig('assetBoulderWidth');
              const bh = getConfig('assetBoulderHeight');
              const speed = getConfig('boulderSpeed') * speedScale;
              sim.hazards.push({
                id: sim.nextProjId++,
                kind: 'boulder',
                x: dir > 0 ? enemy.x + enemy.width : enemy.x - bw,
                y: enemy.y + enemy.height - bh,
                width: bw,
                height: bh,
                vx: dir * speed,
                vy: -80,
                rotation: 0,
                life: 4.2,
                grounded: false,
              });
            }
            gameAudio.playJumpLandingThud();
            enemy.aiState = 'cooldown';
            enemy.stateTimer = fireCooldown;
            setEnemyAnim(enemy, 'idle');
          }
        } else if (enemy.aiState === 'cooldown') {
          setEnemyAnim(enemy, 'idle');
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.aiState = 'idle';
            enemy.stateTimer = 0.25;
          }
        }

        if (sentinelSpriteRef.current) {
          enemy.animState = sentinelSpriteRef.current.getNextState(
            enemy.animState,
            dt,
          );
        }
      } else if (enemy.kind === 'witch') {
        // Suncrest Hex Witch AI: patrols with WALK -> pauses in IDLE with violet wind-up -> casts SHOOT + undulating Hex Orb
        const walkSpeed = getConfig('witchSpeed') * speedScale;
        if (enemy.aiState === 'hurt') {
          setEnemyAnim(enemy, 'hurt');
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.aiState = 'patrol';
            enemy.stateTimer = 0.65;
            setEnemyAnim(enemy, 'walk');
          }
        } else if (enemy.aiState === 'patrol') {
          const canWalk = enemy.patrolMaxX - enemy.patrolMinX > 20;
          if (canWalk) {
            const dir = enemy.vx >= 0 ? 1 : -1;
            enemy.vx = dir * walkSpeed;
            enemy.x += enemy.vx * dt;
            if (enemy.x <= enemy.patrolMinX) {
              enemy.x = enemy.patrolMinX;
              enemy.vx = Math.abs(walkSpeed);
            } else if (enemy.x >= enemy.patrolMaxX) {
              enemy.x = enemy.patrolMaxX;
              enemy.vx = -Math.abs(walkSpeed);
            }
            enemy.facingRight = enemy.vx > 0;
            setEnemyAnim(enemy, 'walk');
          } else {
            enemy.facingRight = dxToPlayer >= 0;
            setEnemyAnim(enemy, 'idle');
          }

          enemy.stateTimer -= dt;
          if (inActiveView && distToPlayer < 820 && enemy.stateTimer <= 0) {
            enemy.aiState = 'charging';
            enemy.stateTimer = witchWindupTime;
            enemy.facingRight = dxToPlayer >= 0;
            setEnemyAnim(enemy, 'idle');
          }
        } else if (enemy.aiState === 'charging') {
          enemy.facingRight = dxToPlayer >= 0;
          setEnemyAnim(enemy, 'idle');
          enemy.stateTimer -= dt;
          // Violet-magenta arcane charge particles around staff tip
          if (Math.random() < 0.5) {
            const staffX = enemy.facingRight
              ? enemy.x + enemy.width + 10
              : enemy.x - 10;
            const staffY = enemy.y + enemy.height * 0.36;
            sim.particles.push({
              x: staffX + (Math.random() - 0.5) * 28,
              y: staffY + (Math.random() - 0.5) * 28,
              vx: (Math.random() - 0.5) * 45,
              vy: -30 - Math.random() * 50,
              size: 2.8 + Math.random() * 3.2,
              color: Math.random() < 0.5 ? '#E879F9' : '#A855F7',
              alpha: 1,
              life: 0.32,
              maxLife: 0.32,
              gravity: -35,
              shape: 'circle',
            });
          }

          if (enemy.stateTimer <= 0) {
            // Cast undulating Arcane Hex Orb!
            const dir = enemy.facingRight ? 1 : -1;
            const ow = getConfig('assetHexOrbWidth');
            const oh = getConfig('assetHexOrbHeight');
            const orbSpeed = getConfig('hexOrbSpeed') * speedScale;
            const spawnY = enemy.y + enemy.height * 0.36 - oh / 2;
            sim.hazards.push({
              id: sim.nextProjId++,
              kind: 'hex_orb',
              x: dir > 0 ? enemy.x + enemy.width + 4 : enemy.x - ow - 4,
              y: spawnY,
              baseY: spawnY,
              wavePhase: 0,
              width: ow,
              height: oh,
              vx: dir * orbSpeed,
              vy: 0,
              rotation: 0,
              life: 4.0,
              grounded: false,
            });
            gameAudio.playArcadeLaser();
            spawnBurst(
              sim,
              dir > 0 ? enemy.x + enemy.width + 8 : enemy.x - 8,
              enemy.y + enemy.height * 0.36,
              '#E879F9',
              10,
              60,
              180,
              60,
            );
            enemy.aiState = 'casting';
            enemy.stateTimer = 0.62;
            enemy.animState = {
              currentAction: 'shoot',
              currentFrame: 0,
              timer: 0,
            };
          }
        } else if (enemy.aiState === 'casting') {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.aiState = 'patrol';
            enemy.stateTimer = witchFireCooldown;
            setEnemyAnim(enemy, 'walk');
          }
        }

        if (witchSpriteRef.current) {
          enemy.animState = witchSpriteRef.current.getNextState(
            enemy.animState,
            dt,
          );
        }
      } else if (enemy.kind === 'gale_bat') {
        // Gale Ruin Wing aerial AI: sine-wave BIRD_FLY patrol -> AVIAN_IDLE amber telegraph -> curved BIRD_DIVE swoop
        const baseFlyY = enemy.originY ?? enemy.y;
        const flySpeed = getConfig('galeBatFlySpeed') * speedScale;
        if ((enemy.diveCooldown ?? 0) > 0) {
          enemy.diveCooldown = Math.max(0, (enemy.diveCooldown ?? 0) - dt);
        }

        if (enemy.aiState === 'patrol') {
          setEnemyAnim(enemy, 'bird_fly');
          const dir = enemy.vx >= 0 ? 1 : -1;
          enemy.vx = dir * flySpeed;
          enemy.x += enemy.vx * dt;
          enemy.walkBobPhase += dt * 4.4;
          enemy.y = baseFlyY + Math.sin(enemy.walkBobPhase) * 28;

          if (enemy.x <= enemy.patrolMinX) {
            enemy.x = enemy.patrolMinX;
            enemy.vx = Math.abs(flySpeed);
          } else if (enemy.x >= enemy.patrolMaxX) {
            enemy.x = enemy.patrolMaxX;
            enemy.vx = -Math.abs(flySpeed);
          }
          enemy.facingRight = enemy.vx > 0;

          // Trigger aerial swoop warning when player approaches within range
          if (
            inActiveView &&
            distToPlayer < 410 &&
            distToPlayer > 48 &&
            (enemy.diveCooldown ?? 0) <= 0
          ) {
            enemy.aiState = 'telegraph';
            enemy.stateTimer = batTelegraphTime;
            enemy.facingRight = dxToPlayer >= 0;
            enemy.swoopStartX = enemy.x;
            enemy.swoopStartY = enemy.y;
            setEnemyAnim(enemy, 'avian_idle');
          }
        } else if (enemy.aiState === 'telegraph') {
          setEnemyAnim(enemy, 'avian_idle');
          enemy.facingRight = dxToPlayer >= 0;
          enemy.stateTimer -= dt;
          // Crisp hover shudder before swoop
          enemy.y =
            (enemy.swoopStartY ?? baseFlyY) + Math.sin(sim.elapsed * 22) * 3;
          if (enemy.stateTimer <= 0) {
            const dir = enemy.facingRight ? 1 : -1;
            const span = clamp(Math.abs(dxToPlayer) * 1.45, 220, 410);
            enemy.swoopStartX = enemy.x;
            enemy.swoopStartY = enemy.y;
            enemy.swoopTargetX = enemy.x + dir * span;
            enemy.swoopTargetY = clamp(
              p.y + 6,
              Math.min(baseFlyY + 75, worldHeight - 170),
              worldHeight - 155,
            );
            enemy.swoopT = 0;
            enemy.aiState = 'diving';
            setEnemyAnim(enemy, 'bird_dive');
          }
        } else if (enemy.aiState === 'diving') {
          setEnemyAnim(enemy, 'bird_dive');
          const nextT = (enemy.swoopT ?? 0) + dt / Math.max(0.3, batSwoopDuration);
          enemy.swoopT = nextT;
          const tClamped = clamp(nextT, 0, 1);
          const startX = enemy.swoopStartX ?? enemy.x;
          const targetX = enemy.swoopTargetX ?? enemy.x;
          const startY = enemy.swoopStartY ?? baseFlyY;
          const dipY = enemy.swoopTargetY ?? baseFlyY + 120;

          // Smooth curved swoop arc dipping toward player altitude then pulling back up
          enemy.x = startX + (targetX - startX) * tClamped;
          const arcDip = Math.sin(tClamped * Math.PI);
          const returnY = startY + (baseFlyY - startY) * tClamped;
          enemy.y = returnY + (dipY - returnY) * arcDip;

          if (Math.random() < 0.35) {
            sim.particles.push({
              x: enemy.x + enemy.width / 2,
              y: enemy.y + enemy.height / 2,
              vx: (enemy.facingRight ? -1 : 1) * 40,
              vy: -15,
              size: 2.5 + Math.random() * 2,
              color: '#FBBF24',
              alpha: 0.8,
              life: 0.2,
              maxLife: 0.2,
              gravity: 40,
              shape: 'circle',
            });
          }

          if (nextT >= 1) {
            enemy.aiState = 'patrol';
            enemy.y = baseFlyY;
            enemy.patrolMinX = enemy.x - 140;
            enemy.patrolMaxX = enemy.x + 140;
            enemy.vx = (enemy.facingRight ? 1 : -1) * flySpeed;
            enemy.diveCooldown = 2.15;
            setEnemyAnim(enemy, 'bird_fly');
          }
        }

        if (galeBatSpriteRef.current) {
          enemy.animState = galeBatSpriteRef.current.getNextState(
            enemy.animState,
            dt,
          );
        }
      }

      // Player vs Enemy collision (Stomp from above OR take damage)
      if (
        rectsOverlap(
          p.x,
          p.y,
          p.width,
          p.height,
          enemy.x,
          enemy.y,
          enemy.width,
          enemy.height,
        )
      ) {
        const playerBottom = p.y + p.height;
        const stompRatio = enemy.kind === 'gale_bat' ? 0.68 : 0.56;
        const enemyMidY = enemy.y + enemy.height * stompRatio;
        const isStomp = p.vy > 0 && playerBottom - p.vy * dt <= enemyMidY + 16;

        if (isStomp) {
          // Bounce safely upward above enemy before applying damage
          p.y = Math.min(p.y, enemy.y - p.height - 2);
          const bounceBase =
            enemy.kind === 'gale_bat'
              ? getConfig('playerJumpForce') * 0.88
              : getConfig('stompBounceForce');
          const bounce = jumpHeld
            ? getConfig('playerJumpForce') * 0.94
            : bounceBase;
          p.vy = bounce;
          p.isGrounded = false;
          p.groundedPlatformId = null;
          p.jumpCount = 1;
          p.squashX = 1.25;
          p.squashY = 0.78;
          // Aurora performs her signature mid-air KICK with crisp strike particles on every stomp!
          if (isAurora) {
            p.kickAnimTimer = 0.34;
            p.animState = {currentAction: 'kick', currentFrame: 0, timer: 0};
            spawnBurst(
              sim,
              enemy.x + enemy.width / 2,
              enemy.y + 6,
              '#FF7EB6',
              10,
              85,
              220,
              200,
              'shard',
            );
          }
          damageEnemy(
            sim,
            enemy,
            1,
            'stomp',
            enemy.x + enemy.width / 2,
            enemy.y + 8,
          );
        } else if (enemy.hurtTimer <= 0) {
          damagePlayer(sim, enemy.x + enemy.width / 2);
        }
      }
    }

    // 11. Update Pistol Bullets & Muzzle Flashes
    for (let i = sim.muzzleFlashes.length - 1; i >= 0; i--) {
      sim.muzzleFlashes[i].life -= dt;
      if (sim.muzzleFlashes[i].life <= 0) {
        sim.muzzleFlashes.splice(i, 1);
      }
    }

    for (let i = sim.discs.length - 1; i >= 0; i--) {
      const bullet = sim.discs[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      bullet.trailTimer -= dt;

      if (bullet.trailTimer <= 0) {
        bullet.trailTimer = 0.045;
        const tailX = bullet.vx >= 0 ? bullet.x : bullet.x + bullet.width;
        sim.particles.push({
          x: tailX,
          y: bullet.y + bullet.height / 2 + (Math.random() - 0.5) * 4,
          vx: -bullet.vx * 0.06,
          vy: (Math.random() - 0.5) * 18,
          size: 1.8 + Math.random() * 1.5,
          color: THEME.colors.emberYellow,
          alpha: 0.75,
          life: 0.14,
          maxLife: 0.14,
          gravity: 25,
          shape: 'circle',
        });
      }

      let removeBullet =
        bullet.life <= 0 ||
        bullet.x < sim.cameraX - 150 ||
        bullet.x > sim.cameraX + viewWidth + 200;

      // Hit solid platform walls
      if (!removeBullet) {
        for (const plat of activePlatforms) {
          if (
            rectsOverlap(
              bullet.x,
              bullet.y,
              bullet.width,
              bullet.height,
              plat.x,
              plat.y,
              plat.width,
              plat.height,
            )
          ) {
            removeBullet = true;
            spawnBurst(
              sim,
              bullet.x + bullet.width / 2,
              bullet.y + bullet.height / 2,
              THEME.colors.emberYellow,
              7,
              65,
              180,
              260,
              'shard',
            );
            break;
          }
        }
      }

      // Damage / defeat enemies (1 hit for Beetles, 3 hits for Ember Sentinels)
      if (!removeBullet) {
        for (const enemy of sim.world.enemies) {
          if (!enemy.alive) continue;
          if (
            rectsOverlap(
              bullet.x,
              bullet.y,
              bullet.width,
              bullet.height,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
            )
          ) {
            removeBullet = true;
            damageEnemy(
              sim,
              enemy,
              1,
              'bullet',
              bullet.x + bullet.width / 2,
              bullet.y + bullet.height / 2,
            );
            break;
          }
        }
      }

      // Clear incoming enemy hazards (Fire Sparks, Rolling Boulders & Arcane Hex Orbs)
      if (!removeBullet) {
        for (let hIdx = sim.hazards.length - 1; hIdx >= 0; hIdx--) {
          const hz = sim.hazards[hIdx];
          if (
            rectsOverlap(
              bullet.x,
              bullet.y,
              bullet.width,
              bullet.height,
              hz.x,
              hz.y,
              hz.width,
              hz.height,
            )
          ) {
            const pts =
              hz.kind === 'boulder'
                ? getConfig('boulderClearScore')
                : hz.kind === 'hex_orb'
                  ? getConfig('hexOrbClearScore')
                  : getConfig('sparkClearScore');
            sim.bonusScore += pts;
            gameAudio.playChiptuneExplosion();
            spawnBurst(
              sim,
              hz.x + hz.width / 2,
              hz.y + hz.height / 2,
              hz.kind === 'boulder'
                ? THEME.colors.emberOrange
                : hz.kind === 'hex_orb'
                  ? '#E879F9'
                  : THEME.colors.emberYellow,
              14,
              90,
              260,
              hz.kind === 'hex_orb' ? 180 : 380,
              hz.kind === 'boulder' ? 'shard' : 'circle',
            );
            spawnFloatingText(
              sim,
              hz.x + hz.width / 2,
              hz.y,
              `+${pts}`,
              hz.kind === 'hex_orb' ? '#F0ABFC' : THEME.colors.sunGold,
            );
            sim.hazards.splice(hIdx, 1);
            removeBullet = true;
            break;
          }
        }
      }

      if (removeBullet) {
        sim.discs.splice(i, 1);
      }
    }

    // 12. Update Enemy Hazards (Fire Sparks, Arcane Hex Orbs & Rolling Boulders)
    for (let i = sim.hazards.length - 1; i >= 0; i--) {
      const hz = sim.hazards[i];
      hz.life -= dt;

      if (hz.kind === 'spark') {
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
        if (Math.random() < 0.4) {
          sim.particles.push({
            x: hz.x + hz.width * 0.5,
            y: hz.y + hz.height * 0.5,
            vx: -hz.vx * 0.15,
            vy: (Math.random() - 0.5) * 40,
            size: 3 + Math.random() * 3.5,
            color: THEME.colors.emberOrange,
            alpha: 0.9,
            life: 0.22,
            maxLife: 0.22,
            gravity: -20,
            shape: 'circle',
          });
        }
      } else if (hz.kind === 'hex_orb') {
        hz.x += hz.vx * dt;
        hz.wavePhase = (hz.wavePhase ?? 0) + dt * 5.2;
        hz.y = (hz.baseY ?? hz.y) + Math.sin(hz.wavePhase) * 26;
        if (Math.random() < 0.45) {
          sim.particles.push({
            x: hz.x + hz.width * 0.5,
            y: hz.y + hz.height * 0.5 + (Math.random() - 0.5) * 10,
            vx: -hz.vx * 0.12,
            vy: (Math.random() - 0.5) * 35,
            size: 2.5 + Math.random() * 3,
            color: Math.random() < 0.5 ? '#E879F9' : '#A855F7',
            alpha: 0.9,
            life: 0.25,
            maxLife: 0.25,
            gravity: -15,
            shape: 'circle',
          });
        }
      } else {
        // Rolling Boulder with gravity & ground rolling
        hz.vy = Math.min(950, hz.vy + 1650 * dt);
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
        hz.rotation += (hz.vx / Math.max(12, hz.width * 0.5)) * dt;

        for (const plat of activePlatforms) {
          if (
            hz.vy >= 0 &&
            rectsOverlap(
              hz.x,
              hz.y,
              hz.width,
              hz.height,
              plat.x,
              plat.y,
              plat.width,
              plat.height,
            )
          ) {
            if (hz.y + hz.height - hz.vy * dt <= plat.y + 18) {
              hz.y = plat.y - hz.height;
              hz.vy = 0;
              hz.grounded = true;
            }
          }
        }
      }

      // Check hazard hitting player (inset hitbox slightly for fair grazing)
      if (
        rectsOverlap(
          p.x + 5,
          p.y + 5,
          p.width - 10,
          p.height - 10,
          hz.x + 6,
          hz.y + 6,
          hz.width - 12,
          hz.height - 12,
        )
      ) {
        damagePlayer(sim, hz.x + hz.width / 2);
        spawnBurst(
          sim,
          hz.x + hz.width / 2,
          hz.y + hz.height / 2,
          THEME.colors.emberOrange,
          10,
          80,
          200,
          280,
        );
        sim.hazards.splice(i, 1);
        continue;
      }

      if (
        hz.life <= 0 ||
        hz.y > worldHeight + 140 ||
        hz.x < sim.cameraX - 240 ||
        hz.x > sim.cameraX + viewWidth + 320
      ) {
        sim.hazards.splice(i, 1);
      }
    }

    // 13. Update Particles & Floating Texts
    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        sim.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = clamp(pt.life / pt.maxLife, 0, 1);
    }

    for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
      const ft = sim.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        sim.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }

    syncScoreAndHud(sim, false);
  };

  // --- MAIN CANVAS RENDER ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    // Size backing buffer to live full-viewport CSS dimensions with capped DPR (no stretching)
    const canvasEl = ctx.canvas;
    const rect = canvasEl.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || window.innerWidth || 1376);
    const cssH = Math.max(1, rect.height || window.innerHeight || 768);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingW = Math.max(1, Math.round(cssW * dpr));
    const backingH = Math.max(1, Math.round(cssH * dpr));

    if (canvasEl.width !== backingW || canvasEl.height !== backingH) {
      canvasEl.width = backingW;
      canvasEl.height = backingH;
    }

    const uniformScale = backingH / worldHeight;
    const viewWidth = backingW / uniformScale;
    viewWidthRef.current = viewWidth;

    ctx.setTransform(uniformScale, 0, 0, uniformScale, 0, 0);
    ctx.clearRect(0, 0, viewWidth, worldHeight);

    const sim = simRef.current;
    if (!sim) return;

    // 1. Layer 0: Seamless Far-Parallax Daytime Sky & Rolling Hills across full dynamic viewWidth
    const bgImg = assets['bg_sky'];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      // Crop the clean seamless upper 65% sky+clouds+hills band (zero horizontal seam)
      const srcW = bgImg.naturalWidth;
      const srcH = Math.floor(bgImg.naturalHeight * 0.648);
      const drawW = Math.ceil(worldHeight * (srcW / srcH));
      const parallaxX = ((sim.cameraX * 0.16) % drawW + drawW) % drawW;
      const stepW = Math.max(1, drawW - 1);

      for (let drawX = -parallaxX; drawX < viewWidth + 4; drawX += stepW) {
        ctx.drawImage(bgImg, 0, 0, srcW, srcH, drawX, 0, drawW, worldHeight);
      }
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, worldHeight);
      grad.addColorStop(0, THEME.colors.skyTop);
      grad.addColorStop(0.62, THEME.colors.skyMid);
      grad.addColorStop(1, THEME.colors.skyHorizon);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewWidth, worldHeight);
    }

    // Subtle sunlit radiance in upper sky
    const sunGrad = ctx.createRadialGradient(
      viewWidth * 0.82,
      110,
      10,
      viewWidth * 0.82,
      110,
      260,
    );
    sunGrad.addColorStop(0, 'rgba(255, 246, 198, 0.38)');
    sunGrad.addColorStop(1, 'rgba(255, 246, 198, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, viewWidth, worldHeight);

    // 2. Layer 1: Midground Parallax Ruin Arches & Trees (Zero Collision)
    const archImg = assets['env_arch'];
    const archBaseW = getConfig('assetMidgroundArchWidth');
    const archBaseH = getConfig('assetMidgroundArchHeight');
    ctx.save();
    ctx.globalAlpha = 0.72;
    for (const prop of sim.world.midgroundProps) {
      const screenX = prop.worldX - sim.cameraX * 0.36;
      const w = archBaseW * prop.scale;
      const h = archBaseH * prop.scale;
      if (screenX + w < -80 || screenX > viewWidth + 80) continue;

      const drawY = prop.baseY - h;
      if (prop.flipX) {
        ctx.save();
        ctx.translate(screenX + w / 2, drawY);
        ctx.scale(-1, 1);
        drawAsset(ctx, archImg, -w / 2, 0, w, h, (c) => {
          c.fillStyle = 'rgba(181, 134, 102, 0.45)';
          c.fillRect(-w / 2, 0, w, h);
        });
        ctx.restore();
      } else {
        drawAsset(ctx, archImg, screenX, drawY, w, h, (c) => {
          c.fillStyle = 'rgba(181, 134, 102, 0.45)';
          c.fillRect(screenX, drawY, w, h);
        });
      }
    }
    ctx.restore();

    // 3. World Space Camera Transform (with subtle screen shake)
    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (sim.shakeTimer > 0) {
      shakeX = (Math.random() * 2 - 1) * sim.shakeMagnitude;
      shakeY = (Math.random() * 2 - 1) * sim.shakeMagnitude;
    }
    ctx.translate(-Math.round(sim.cameraX) + shakeX, shakeY);

    // 4. Layer 2: Solid Foreground Platforms
    const steadyImg = assets['plat_steady'];
    const steadyTileW = getConfig('assetSteadyStoneWidth');
    const steadyTileH = getConfig('assetSteadyStoneHeight');
    const movingImg = assets['plat_moving'];
    const movingDrawW = getConfig('assetMovingSlateWidth');
    const movingDrawH = getConfig('assetMovingSlateHeight');
    const crumbleImg = assets['plat_crumbling'];
    const crumbleDrawW = getConfig('assetCrumblingStoneWidth');
    const crumbleDrawH = getConfig('assetCrumblingStoneHeight');

    for (const plat of sim.world.platforms) {
      if (
        plat.x + plat.width < sim.cameraX - 100 ||
        plat.x > sim.cameraX + viewWidth + 100
      ) {
        continue;
      }

      if (plat.kind === 'steady') {
        // Deep earthy stone foundation beneath ground stretches
        if (plat.isGround) {
          const fillTop = plat.y + steadyTileH - 12;
          const fillH = Math.max(0, worldHeight - fillTop + 60);
          if (fillH > 0) {
            const g = ctx.createLinearGradient(0, fillTop, 0, worldHeight);
            g.addColorStop(0, '#A56436');
            g.addColorStop(1, '#5B311B');
            ctx.fillStyle = g;
            ctx.fillRect(plat.x + 4, fillTop, Math.max(0, plat.width - 8), fillH);

            // Subtle stone brick course lines on foundation
            ctx.strokeStyle = 'rgba(54, 24, 11, 0.35)';
            ctx.lineWidth = 2;
            const rowH = 38;
            for (let ry = fillTop + rowH; ry < worldHeight + 20; ry += rowH) {
              ctx.beginPath();
              ctx.moveTo(plat.x + 6, ry);
              ctx.lineTo(plat.x + plat.width - 6, ry);
              ctx.stroke();
            }
          }
        }

        // Tile mossy sandstone blocks cleanly preserving natural aspect ratio
        ctx.save();
        ctx.beginPath();
        ctx.rect(plat.x, plat.y - 12, plat.width, steadyTileH + 16);
        ctx.clip();
        const tiles = Math.max(1, Math.ceil(plat.width / steadyTileW));
        for (let t = 0; t < tiles; t++) {
          const tx = plat.x + t * steadyTileW;
          drawAsset(
            ctx,
            steadyImg,
            tx,
            plat.y - 6,
            steadyTileW,
            steadyTileH,
            (c) => {
              c.fillStyle = THEME.colors.sandstone;
              c.fillRect(tx, plat.y, steadyTileW, steadyTileH - 6);
              c.fillStyle = THEME.colors.emerald;
              c.fillRect(tx, plat.y, steadyTileW, 14);
            },
          );
        }
        ctx.restore();
      } else if (plat.kind === 'moving_h' || plat.kind === 'moving_v') {
        // Pulsing cyan levitation glow underneath rune slab
        const pulse = 0.55 + Math.sin(sim.elapsed * 5 + plat.movePhase) * 0.2;
        const glowGrad = ctx.createRadialGradient(
          plat.x + plat.width / 2,
          plat.y + plat.height + 6,
          4,
          plat.x + plat.width / 2,
          plat.y + plat.height + 6,
          Math.max(1, plat.width * 0.46),
        );
        glowGrad.addColorStop(0, `rgba(44, 232, 245, ${pulse * 0.5})`);
        glowGrad.addColorStop(1, 'rgba(44, 232, 245, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(plat.x - 10, plat.y + plat.height - 8, plat.width + 20, 34);

        const drawX = plat.x + (plat.width - movingDrawW) / 2;
        const drawY = plat.y - 16; // align walkable slab top with collision box top
        drawAsset(
          ctx,
          movingImg,
          drawX,
          drawY,
          movingDrawW,
          movingDrawH,
          (c) => {
            c.fillStyle = '#4B6B73';
            c.fillRect(plat.x, plat.y, plat.width, plat.height);
            c.strokeStyle = THEME.colors.cyanEnergy;
            c.lineWidth = 3;
            c.strokeRect(plat.x, plat.y, plat.width, plat.height);
          },
        );
      } else if (plat.kind === 'crumbling') {
        if (plat.crumbleState === 'broken') {
          // Faint dotted ghost outline hinting where ledge will reform
          ctx.save();
          ctx.strokeStyle = 'rgba(227, 164, 102, 0.32)';
          ctx.setLineDash([7, 7]);
          ctx.lineWidth = 2;
          ctx.strokeRect(plat.x + 4, plat.y + 4, plat.width - 8, plat.height - 8);
          ctx.restore();
        } else {
          const drawX =
            plat.x + (plat.width - crumbleDrawW) / 2 + plat.shakeOffsetX;
          const drawY = plat.y + plat.shakeOffsetY;
          drawAsset(
            ctx,
            crumbleImg,
            drawX,
            drawY,
            crumbleDrawW,
            crumbleDrawH,
            (c) => {
              c.fillStyle = '#E6B778';
              c.fillRect(drawX, drawY, plat.width, plat.height);
            },
          );
          if (plat.crumbleState === 'shaking') {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 90, 38, 0.72)';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(drawX + 2, drawY + 2, crumbleDrawW - 4, crumbleDrawH - 4);
            ctx.restore();
          }
        }
      }
    }

    // 5. Layer 3: Collectible Glowing Gems
    const gemImg = assets['item_gem'];
    for (const gem of sim.world.gems) {
      if (gem.collected) continue;
      if (
        gem.x + gem.width < sim.cameraX - 60 ||
        gem.x > sim.cameraX + viewWidth + 60
      ) {
        continue;
      }
      const bobY = Math.sin(sim.elapsed * 4.2 + gem.bobPhase) * 6;
      const cx = gem.x + gem.width / 2;
      const cy = gem.y + gem.height / 2 + bobY;

      // Soft pulsing halo
      const haloR = Math.max(0, 26 + Math.sin(sim.elapsed * 5 + gem.bobPhase) * 4);
      const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, haloR);
      halo.addColorStop(0, 'rgba(165, 252, 255, 0.55)');
      halo.addColorStop(0.6, 'rgba(255, 200, 61, 0.22)');
      halo.addColorStop(1, 'rgba(44, 232, 245, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      drawAsset(
        ctx,
        gemImg,
        gem.x,
        gem.y + bobY,
        gem.width,
        gem.height,
        (c) => {
          c.fillStyle = THEME.colors.cyanEnergy;
          c.beginPath();
          c.moveTo(cx, gem.y + bobY);
          c.lineTo(gem.x + gem.width, cy);
          c.lineTo(cx, gem.y + gem.height + bobY);
          c.lineTo(gem.x, cy);
          c.closePath();
          c.fill();
        },
      );
    }

    // 6. Layer 4: Enemies (Patrol Beetles, Ember Sentinels, Suncrest Hex Witches & Gale Ruin Wings)
    const beetleImg = assets['enemy_beetle'];
    const beetleDrawW = getConfig('assetPatrolBeetleWidth');
    const beetleDrawH = getConfig('assetPatrolBeetleHeight');
    const sentinelDrawW = getConfig('assetSentinelDrawWidth');
    const sentinelDrawH = getConfig('assetSentinelDrawHeight');
    const witchDrawW = getConfig('assetWitchDrawWidth');
    const witchDrawH = getConfig('assetWitchDrawHeight');
    const galeBatDrawW = getConfig('assetGaleBatDrawWidth');
    const galeBatDrawH = getConfig('assetGaleBatDrawHeight');

    for (const enemy of sim.world.enemies) {
      if (!enemy.alive && enemy.hurtTimer <= 0) continue;
      if (
        enemy.x + enemy.width < sim.cameraX - 120 ||
        enemy.x > sim.cameraX + viewWidth + 120
      ) {
        continue;
      }

      if (enemy.kind === 'beetle') {
        const bob = Math.abs(Math.sin(enemy.walkBobPhase)) * 3.5;
        const tilt = Math.sin(enemy.walkBobPhase) * 0.045;
        const cx = enemy.x + enemy.width / 2;
        const bottomY = enemy.y + enemy.height;

        ctx.save();
        ctx.translate(cx, bottomY - bob);
        if (!enemy.facingRight) ctx.scale(-1, 1);
        ctx.rotate(tilt);
        drawAsset(
          ctx,
          beetleImg,
          -beetleDrawW / 2,
          -beetleDrawH + 3,
          beetleDrawW,
          beetleDrawH,
          (c) => {
            c.fillStyle = THEME.colors.crimson;
            c.fillRect(-enemy.width / 2, -enemy.height, enemy.width, enemy.height);
          },
        );
        ctx.restore();
      } else if (enemy.kind === 'gale_bat') {
        const cx = enemy.x + enemy.width / 2;
        const cy = enemy.y + enemy.height / 2;

        // Bright amber telegraph glint & contracting warning ring before dive
        if (enemy.alive && enemy.aiState === 'telegraph') {
          const warnMax = Math.max(0.1, getConfig('galeBatTelegraphDuration'));
          const ratio = clamp(1 - enemy.stateTimer / warnMax, 0, 1);
          const glintX = cx + (enemy.facingRight ? 14 : -14);
          const glintY = cy - 6;
          const glintR = Math.max(0, 12 + ratio * 22);

          const glint = ctx.createRadialGradient(
            glintX,
            glintY,
            2,
            glintX,
            glintY,
            glintR,
          );
          glint.addColorStop(0, 'rgba(255, 252, 204, 0.96)');
          glint.addColorStop(0.55, 'rgba(255, 196, 36, 0.72)');
          glint.addColorStop(1, 'rgba(255, 130, 30, 0)');
          ctx.fillStyle = glint;
          ctx.beginPath();
          ctx.arc(glintX, glintY, glintR, 0, Math.PI * 2);
          ctx.fill();

          const ringR = Math.max(0, 34 * (1 - ratio) + 8);
          ctx.strokeStyle = '#FFD24A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(glintX, glintY, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Subtle wind trail while swooping
        if (enemy.alive && enemy.aiState === 'diving') {
          ctx.save();
          const trailDir = enemy.facingRight ? -1 : 1;
          ctx.strokeStyle = 'rgba(255, 210, 74, 0.5)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx + trailDir * 12, cy - 8);
          ctx.lineTo(cx + trailDir * 44, cy - 22);
          ctx.moveTo(cx + trailDir * 10, cy + 6);
          ctx.lineTo(cx + trailDir * 38, cy - 4);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(cx, cy);
        if (!enemy.facingRight) ctx.scale(-1, 1);
        galeBatSpriteRef.current?.draw(
          ctx,
          enemy.animState,
          -galeBatDrawW / 2,
          -galeBatDrawH / 2,
          galeBatDrawW,
          galeBatDrawH,
          assets,
        );
        ctx.restore();
      } else {
        // Humanoid ranged foes: Ember Sentinel & Suncrest Hex Witch
        const isWitch = enemy.kind === 'witch';
        const drawW = isWitch ? witchDrawW : sentinelDrawW;
        const drawH = isWitch ? witchDrawH : sentinelDrawH;
        const renderer = isWitch
          ? witchSpriteRef.current
          : sentinelSpriteRef.current;
        const cx = enemy.x + enemy.width / 2;
        const bottomY = enemy.y + enemy.height;

        // Distinct telegraph charge aura (violet-magenta for Hex Witch, orange-gold for Sentinel)
        if (enemy.alive && enemy.aiState === 'charging') {
          const windupMax = Math.max(
            0.1,
            isWitch
              ? getConfig('witchWindupDuration')
              : getConfig('sentinelWindupDuration'),
          );
          const chargeRatio = clamp(1 - enemy.stateTimer / windupMax, 0, 1);
          const handX = enemy.facingRight
            ? enemy.x + enemy.width + (isWitch ? 10 : 6)
            : enemy.x - (isWitch ? 10 : 6);
          const handY = enemy.y + enemy.height * (isWitch ? 0.36 : 0.44);
          const outerR = Math.max(0, 14 + chargeRatio * 28);

          const aura = ctx.createRadialGradient(
            handX,
            handY,
            2,
            handX,
            handY,
            outerR,
          );
          if (isWitch) {
            aura.addColorStop(0, 'rgba(252, 231, 255, 0.96)');
            aura.addColorStop(0.5, 'rgba(217, 70, 239, 0.78)');
            aura.addColorStop(1, 'rgba(147, 51, 234, 0)');
          } else {
            aura.addColorStop(0, 'rgba(255, 250, 190, 0.95)');
            aura.addColorStop(0.5, 'rgba(255, 90, 38, 0.72)');
            aura.addColorStop(1, 'rgba(255, 90, 38, 0)');
          }
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(handX, handY, outerR, 0, Math.PI * 2);
          ctx.fill();

          const ringR = Math.max(0, 36 * (1 - chargeRatio) + 8);
          ctx.strokeStyle = isWitch ? '#F0ABFC' : THEME.colors.emberYellow;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(handX, handY, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        const hitRecoilX =
          enemy.hitFlashTimer > 0
            ? (enemy.facingRight ? -3.5 : 3.5) * (enemy.hitFlashTimer / 0.18)
            : 0;

        ctx.save();
        if (!enemy.alive) {
          ctx.globalAlpha = clamp(enemy.hurtTimer / 0.42, 0, 1);
        }
        ctx.translate(cx + hitRecoilX, bottomY);
        if (!enemy.facingRight) ctx.scale(-1, 1);
        renderer?.draw(
          ctx,
          enemy.animState,
          -drawW / 2,
          -drawH + 6,
          drawW,
          drawH,
          assets,
        );
        // Bright additive hit-flash pass on damage (CORS-safe)
        if (enemy.hitFlashTimer > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(enemy.hitFlashTimer / 0.18, 0, 1) * 0.7;
          renderer?.draw(
            ctx,
            enemy.animState,
            -drawW / 2,
            -drawH + 6,
            drawW,
            drawH,
            assets,
          );
        }
        ctx.restore();

        // Crisp 3-segment HP pip bar above alive humanoid villains (Ember Sentinel & Hex Witch)
        if (enemy.alive && enemy.maxHp > 1) {
          const segCount = enemy.maxHp;
          const segW = 14;
          const segH = 6;
          const segGap = 3;
          const pad = 3;
          const barW = segCount * segW + (segCount - 1) * segGap + pad * 2;
          const barH = segH + pad * 2;
          const barX = Math.round(cx - barW / 2);
          const barY = Math.round(enemy.y - (isWitch ? 28 : 24));
          const isDamaged = enemy.hp < enemy.maxHp;

          ctx.save();
          ctx.globalAlpha = isDamaged || enemy.hitFlashTimer > 0 ? 1 : 0.88;
          ctx.fillStyle = isWitch
            ? 'rgba(24, 14, 34, 0.92)'
            : 'rgba(26, 18, 14, 0.9)';
          ctx.fillRect(barX, barY, barW, barH);
          ctx.strokeStyle =
            enemy.hitFlashTimer > 0
              ? '#FFF5C2'
              : isWitch
                ? isDamaged
                  ? '#F0ABFC'
                  : 'rgba(216, 180, 254, 0.8)'
                : isDamaged
                  ? THEME.colors.emberYellow
                  : 'rgba(227, 164, 102, 0.78)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(barX, barY, barW, barH);

          for (let s = 0; s < segCount; s++) {
            const sx = barX + pad + s * (segW + segGap);
            const sy = barY + pad;
            if (s < enemy.hp) {
              if (isWitch) {
                ctx.fillStyle =
                  enemy.hp === 1
                    ? '#F43F5E'
                    : enemy.hp === 2
                      ? '#E879F9'
                      : '#C084FC';
              } else {
                ctx.fillStyle =
                  enemy.hp === 1
                    ? '#FF4B3E'
                    : enemy.hp === 2
                      ? '#FFA62B'
                      : '#FFD24A';
              }
            } else {
              ctx.fillStyle = 'rgba(255, 248, 235, 0.16)';
            }
            ctx.fillRect(sx, sy, segW, segH);
          }
          ctx.restore();
        }
      }
    }

    // 7. Layer 5: Player Adventurer (SpriteRenderer + Squash & Stretch)
    const p = sim.player;
    const pDrawW = getConfig('assetPlayerDrawWidth');
    const pDrawH = getConfig('assetPlayerDrawHeight');
    const blinkHide =
      p.invulnTimer > 0 && Math.floor(sim.elapsed * 18) % 2 === 0;

    if (!blinkHide) {
      ctx.save();
      const footX = p.x + p.width / 2;
      const footY = p.y + p.height;

      // Ground shadow for crisp spatial reading
      if (p.isGrounded) {
        ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
        ctx.beginPath();
        ctx.ellipse(footX, footY + 1, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle foot-anchored idle breathing for ranger's single steady idle frame
      const isRangerIdle =
        selectedCharacterRef.current === 'ranger' &&
        p.animState.currentAction === 'idle';
      const breathWave = isRangerIdle ? Math.sin(sim.elapsed * 3.4) : 0;
      const idleBreathScaleY = 1 + breathWave * 0.024;
      const idleBreathScaleX = 1 - breathWave * 0.014;

      ctx.translate(footX, footY);
      ctx.scale(
        (p.facingRight ? 1 : -1) * p.squashX * idleBreathScaleX,
        p.squashY * idleBreathScaleY,
      );
      const activeRenderer =
        playerRenderersRef.current?.[selectedCharacterRef.current];
      activeRenderer?.draw(
        ctx,
        p.animState,
        -pDrawW / 2,
        -pDrawH + 6,
        pDrawW,
        pDrawH,
        assets,
      );
      ctx.restore();
    }

    // 8. Layer 6: Pistol Bullets & Muzzle Flashes
    const bulletImg = assets['proj_disc'];

    // Brief crisp muzzle flashes at barrel tip
    for (const mf of sim.muzzleFlashes) {
      const t = clamp(mf.life / mf.maxLife, 0, 1);
      const dir = mf.facingRight ? 1 : -1;
      ctx.save();
      ctx.translate(mf.x, mf.y);
      ctx.scale(dir, 1);
      ctx.globalAlpha = t;

      // Outer golden-amber directional flash cone
      const flashLen = 22 + (1 - t) * 10;
      const flashH = 11 * t + 3;
      const grad = ctx.createLinearGradient(0, 0, flashLen, 0);
      grad.addColorStop(0, 'rgba(255, 252, 224, 0.95)');
      grad.addColorStop(0.45, 'rgba(255, 208, 66, 0.85)');
      grad.addColorStop(1, 'rgba(255, 132, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-2, -flashH * 0.4);
      ctx.lineTo(flashLen, 0);
      ctx.lineTo(-2, flashH * 0.4);
      ctx.closePath();
      ctx.fill();

      // Hot bright flash core
      const coreR = Math.max(0, 8 * t + 2);
      ctx.fillStyle = '#FFFCE6';
      ctx.beginPath();
      ctx.arc(3, 0, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const bullet of sim.discs) {
      const cx = bullet.x + bullet.width / 2;
      const cy = bullet.y + bullet.height / 2;
      const speed = Math.max(1, Math.hypot(bullet.vx, bullet.vy));
      const ux = bullet.vx / speed;
      const uy = bullet.vy / speed;
      const traveled = Math.hypot(cx - bullet.originX, cy - bullet.originY);
      const streakLen = Math.min(54, Math.max(12, traveled));
      const tailX = cx - ux * (bullet.width * 0.42);
      const tailY = cy - uy * (bullet.width * 0.42);
      const streakEndX = tailX - ux * streakLen;
      const streakEndY = tailY - uy * streakLen;

      // Sleek subtle golden-amber bullet tracer streak behind casing
      ctx.save();
      const tracerGrad = ctx.createLinearGradient(
        tailX,
        tailY,
        streakEndX,
        streakEndY,
      );
      tracerGrad.addColorStop(0, 'rgba(255, 232, 138, 0.78)');
      tracerGrad.addColorStop(0.5, 'rgba(255, 178, 56, 0.36)');
      tracerGrad.addColorStop(1, 'rgba(255, 140, 30, 0)');
      ctx.strokeStyle = tracerGrad;
      ctx.lineWidth = Math.max(2, bullet.height * 0.36);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(streakEndX, streakEndY);
      ctx.stroke();

      // Inner bright tracer core
      ctx.strokeStyle = 'rgba(255, 250, 220, 0.55)';
      ctx.lineWidth = Math.max(1, bullet.height * 0.14);
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(
        tailX - ux * (streakLen * 0.55),
        tailY - uy * (streakLen * 0.55),
      );
      ctx.stroke();
      ctx.restore();

      // Render horizontal pistol bullet facing direction of travel (asset points RIGHT / 3 o'clock)
      ctx.save();
      ctx.translate(cx, cy);
      if (bullet.vx < 0) ctx.scale(-1, 1);
      drawAsset(
        ctx,
        bulletImg,
        -bullet.width / 2,
        -bullet.height / 2,
        bullet.width,
        bullet.height,
        (c) => {
          const halfW = bullet.width / 2;
          const halfH = bullet.height / 2;
          c.fillStyle = '#F2B830';
          c.fillRect(-halfW, -halfH, bullet.width * 0.62, bullet.height);
          c.fillStyle = '#D97B34';
          c.beginPath();
          c.moveTo(halfW * 0.24, -halfH);
          c.quadraticCurveTo(halfW, -halfH * 0.65, halfW, 0);
          c.quadraticCurveTo(halfW, halfH * 0.65, halfW * 0.24, halfH);
          c.closePath();
          c.fill();
        },
      );
      ctx.restore();
    }

    // 9. Layer 7: Enemy Hazards (Fire Sparks, Arcane Hex Orbs & Rolling Boulders)
    const sparkImg = assets['hazard_spark'];
    const boulderImg = assets['hazard_boulder'];
    const hexOrbImg = assets['hazard_hex_orb'];
    for (const hz of sim.hazards) {
      const cx = hz.x + hz.width / 2;
      const cy = hz.y + hz.height / 2;

      // High-contrast pulsing hazard aura (violet-magenta for Hex Orb, fiery orange-gold for Sentinel)
      const pulseR = Math.max(
        0,
        Math.max(hz.width, hz.height) * 0.64 + Math.sin(sim.elapsed * 16) * 3,
      );
      const threatGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, pulseR);
      if (hz.kind === 'hex_orb') {
        threatGlow.addColorStop(0, 'rgba(250, 232, 255, 0.7)');
        threatGlow.addColorStop(0.55, 'rgba(217, 70, 239, 0.5)');
        threatGlow.addColorStop(1, 'rgba(147, 51, 234, 0)');
      } else {
        threatGlow.addColorStop(0, 'rgba(255, 210, 74, 0.55)');
        threatGlow.addColorStop(0.65, 'rgba(255, 90, 38, 0.42)');
        threatGlow.addColorStop(1, 'rgba(255, 90, 38, 0)');
      }
      ctx.fillStyle = threatGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      if (hz.kind === 'spark') {
        // Visual inspection: bright head on LEFT, tail on RIGHT -> flip when flying RIGHT
        if (hz.vx > 0) ctx.scale(-1, 1);
        drawAsset(
          ctx,
          sparkImg,
          -hz.width / 2,
          -hz.height / 2,
          hz.width,
          hz.height,
          (c) => {
            c.fillStyle = THEME.colors.emberOrange;
            c.beginPath();
            c.ellipse(0, 0, hz.width / 2, hz.height / 2, 0, 0, Math.PI * 2);
            c.fill();
          },
        );
      } else if (hz.kind === 'hex_orb') {
        // Visual inspection: glowing orb head on LEFT, sparkling tail on RIGHT -> flip when moving RIGHT
        if (hz.vx > 0) ctx.scale(-1, 1);
        drawAsset(
          ctx,
          hexOrbImg,
          -hz.width / 2,
          -hz.height / 2,
          hz.width,
          hz.height,
          (c) => {
            c.fillStyle = '#D946EF';
            c.beginPath();
            c.arc(0, 0, Math.max(0, hz.height / 2), 0, Math.PI * 2);
            c.fill();
          },
        );
      } else {
        ctx.rotate(hz.rotation);
        drawAsset(
          ctx,
          boulderImg,
          -hz.width / 2,
          -hz.height / 2,
          hz.width,
          hz.height,
          (c) => {
            c.fillStyle = '#57534E';
            c.beginPath();
            c.arc(0, 0, Math.max(0, hz.width / 2), 0, Math.PI * 2);
            c.fill();
          },
        );
      }
      ctx.restore();
    }

    // 10. Layer 8: Particles & Floating Score Popups
    for (const pt of sim.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0, pt.size), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.life * 8);
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of sim.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = `700 22px ${THEME.fonts.display}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1F1814';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  };

  // --- Ref-Cached Game Loop (Empty Dependency Array) ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      // --- GLOBAL PAUSE LOGIC (Escape key handling) ---
      if (inputRef.current && !isPortraitRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const currentStatus = gameStateRef.current.status;
          if (isHowToPlayOpenRef.current) {
            setIsHowToPlayOpen(false);
          } else if (isSettingsOpenRef.current) {
            setIsSettingsOpen(false);
          } else if (currentStatus === 'PLAYING') {
            setIsGameMenuOpen((prev) => !prev);
          } else if (currentStatus === 'START') {
            exitChat({}).catch(() => {});
          } else if (
            ['GAME_OVER', 'VICTORY', 'LEVEL_COMPLETE'].includes(currentStatus)
          ) {
            setGameState((prev) => ({...prev, status: 'START'}));
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      stepperRef.current?.(time, (dt) => updateRef.current(dt));

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const isMusicPlaying =
    gameState.status === 'PLAYING' &&
    !isGameMenuOpen &&
    !isSettingsOpen &&
    !isHowToPlayOpen &&
    !isPortrait;

  const startBtnRef = useAutoFocus<HTMLButtonElement>(
    gameState.status === 'START' &&
      !autoStartPending &&
      assetsReady &&
      !isSettingsOpen &&
      !isHowToPlayOpen &&
      !isPortrait,
  );
  const resumeBtnRef = useAutoFocus<HTMLButtonElement>(
    isGameMenuOpen && !isHowToPlayOpen && !isPortrait,
  );
  const settingsDoneBtnRef = useAutoFocus<HTMLButtonElement>(
    isSettingsOpen && !isHowToPlayOpen && !isPortrait,
  );
  const howToBackBtnRef = useAutoFocus<HTMLButtonElement>(
    isHowToPlayOpen && !isPortrait,
  );
  const gameOverBtnRef = useAutoFocus<HTMLButtonElement>(
    gameState.status === 'GAME_OVER' && !isSettingsOpen && !isPortrait,
  );

  return (
    <div
      className="fixed inset-0 w-full h-[100dvh] overflow-hidden touch-none bg-[#2498D6] text-[#FFF8EB]"
      style={{fontFamily: THEME.fonts.body}}>
      {/* Loading Splash */}
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#1F1814] text-[#FFF8EB] gap-3">
          <Sparkles size={34} className="text-amber-400 animate-pulse" />
          <div
            className="text-xl font-bold tracking-wide text-amber-300"
            style={{fontFamily: THEME.fonts.display}}>
            Loading Suncrest Ruins...
          </div>
        </div>
      )}

      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={getConfig('defaultMusicVolume')}
      />

      {/* FULL-DEVICE-SCREEN EDGE-TO-EDGE 2D CANVAS (Zero letterboxing or borders) */}
      <div className="absolute inset-0 w-full h-full overflow-hidden">
        {assetsReady && (
          <canvas ref={canvasRef} className="w-full h-full block" />
        )}
      </div>

      {/* FLOATING TOP HUD OVERLAY DIRECTLY OVER THE LIVE CANVAS */}
      <header
        className="pointer-events-none absolute top-0 left-0 right-0 z-20 w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1"
        style={{
          paddingTop: 'max(8px, env(safe-area-inset-top, 0px))',
          paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
          paddingBottom: '4px',
        }}>
        {/* Left & Center Translucent Live Stat Pills */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {/* Hearts (Lives) */}
          <div
            className="flex items-center gap-1 bg-[#1A120E]/75 backdrop-blur-sm border border-amber-400/50 rounded-full px-2 py-1 shadow-md whitespace-nowrap"
            aria-label={`Hearts: ${hud.hearts} of ${hud.maxHearts}`}>
            {Array.from({length: hud.maxHearts}).map((_, idx) => (
              <img
                key={idx}
                src="assets/images/ui_heart_full.png"
                alt=""
                className={`h-4 w-auto transition-all duration-200 ${
                  idx < hud.hearts
                    ? 'opacity-100 scale-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]'
                    : 'opacity-25 grayscale scale-90'
                }`}
                style={{aspectRatio: `${getConfig('assetHeartAspectRatio')}`}}
              />
            ))}
          </div>

          {/* Live Score */}
          <div className="flex items-center gap-1 bg-[#1A120E]/75 backdrop-blur-sm border border-amber-400/50 rounded-full px-2 py-1 text-[10px] sm:text-xs font-extrabold shadow-md whitespace-nowrap">
            <span className="text-amber-200/90 uppercase max-[480px]:hidden">
              Score
            </span>
            <span className="text-amber-300 tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
              {gameState.score}
            </span>
          </div>

          {/* Gems */}
          <div className="flex items-center gap-1 bg-[#1A120E]/75 backdrop-blur-sm border border-cyan-300/50 rounded-full px-2 py-1 text-[10px] sm:text-xs font-extrabold shadow-md whitespace-nowrap">
            <img
              src="assets/images/item_glowing_gem.png"
              alt=""
              className="h-3.5 w-auto"
              style={{aspectRatio: `${getConfig('assetGemAspectRatio')}`}}
            />
            <span className="text-cyan-200 tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
              {hud.gems}
            </span>
          </div>

          {/* Distance */}
          <div className="flex items-center gap-1 bg-[#1A120E]/75 backdrop-blur-sm border border-emerald-300/50 rounded-full px-2 py-1 text-[10px] sm:text-xs font-extrabold shadow-md whitespace-nowrap">
            <span className="text-emerald-200 tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
              {hud.distanceM}m
            </span>
          </div>

          {/* Best Score */}
          <div className="flex items-center gap-1 bg-[#1A120E]/75 backdrop-blur-sm border border-amber-200/45 rounded-full px-2 py-1 text-[10px] sm:text-xs font-bold shadow-md whitespace-nowrap">
            <Trophy size={12} className="text-amber-400 shrink-0" />
            <span className="text-amber-100/85 max-[680px]:hidden">Best</span>
            <span className="text-amber-100 tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
              {hud.bestScore}
            </span>
          </div>
        </div>

        {/* Top-Right Compact Mute & Pause/Settings Quick Controls */}
        <div className="pointer-events-auto shrink-0 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleQuickMute}
            aria-label={isAudioMuted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={isAudioMuted}
            className="min-w-[42px] min-h-[42px] w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1A120E]/80 backdrop-blur-sm border border-amber-300/55 text-[#FFF8EB] shadow-md hover:bg-[#2E2119]/90 active:scale-95 transition flex items-center justify-center">
            {isAudioMuted ? (
              <VolumeX size={18} className="text-red-300" />
            ) : (
              <Volume2 size={18} className="text-amber-300" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              if (gameState.status === 'PLAYING') {
                setIsGameMenuOpen((prev) => !prev);
              } else {
                setIsSettingsOpen((prev) => !prev);
              }
            }}
            aria-label={
              gameState.status === 'PLAYING'
                ? 'Pause and Settings'
                : 'Settings'
            }
            className="min-w-[42px] min-h-[42px] h-10 sm:h-11 px-2.5 sm:px-3 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-[#1F1814] font-black text-xs border border-amber-100 shadow-md hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-1.5">
            {gameState.status === 'PLAYING' ? (
              <Pause size={17} />
            ) : (
              <Settings size={17} />
            )}
            <span className="hidden sm:inline">
              {gameState.status === 'PLAYING' ? 'Pause' : 'Settings'}
            </span>
          </button>
        </div>
      </header>

      {/* Transient Zone Milestone Banner (auto-hides, clear of floating top HUD) */}
      {hud.zoneBanner && gameState.status === 'PLAYING' && !isPortrait && (
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 px-4 py-1 rounded-full bg-[#1F1814]/85 backdrop-blur-sm border-2 border-amber-400 shadow-lg"
          style={{top: 'calc(58px + env(safe-area-inset-top, 0px))'}}>
          <span
            className="text-xs sm:text-sm font-black tracking-wider text-amber-300"
            style={{fontFamily: THEME.fonts.display}}>
            {hud.zoneBanner}
          </span>
        </div>
      )}

      {/* TWO-THUMB TOUCH CONTROLS (DOM Siblings outside canvas, gated on useTouchMode) */}
      {showTouchControls &&
        gameState.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isSettingsOpen &&
        !isHowToPlayOpen &&
        !isPortrait && (
          <div className="fixed inset-0 z-30 pointer-events-none">
            <FloatingStick
              touch={touchRef}
              radius={getConfig('stickRadiusPx')}
              axis="x"
              className="left-8 w-[calc(50%-40px)] max-w-[240px] h-[45%] max-h-[200px] min-h-[120px]"
              style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}
            />
            <div
              className="absolute right-8 flex flex-wrap justify-end items-end gap-3 max-w-[calc(50%-40px)]"
              style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}>
              <TapButton
                touch={touchRef}
                name="throw"
                className="w-14 h-14 sm:w-16 sm:h-16 min-w-[48px] min-h-[48px] rounded-full border-2 border-orange-200 bg-orange-600/85 text-white text-[11px] font-black shadow-lg flex flex-col items-center justify-center shrink-0">
                <Zap size={18} className="text-amber-100" />
                <span>SHOOT</span>
              </TapButton>
              <HoldButton
                touch={touchRef}
                name="jump"
                className="w-16 h-16 sm:w-20 sm:h-20 min-w-[48px] min-h-[48px] rounded-full border-2 border-amber-100 bg-amber-500/85 text-[#1F1814] text-xs font-black shadow-lg flex flex-col items-center justify-center shrink-0">
                <span className="text-sm leading-none">JUMP</span>
              </HoldButton>
            </div>
          </div>
        )}

      {/* START OVERLAY */}
      {gameState.status === 'START' &&
        !autoStartPending &&
        assetsReady &&
        !isSettingsOpen &&
        !isHowToPlayOpen &&
        !isPortrait && (
          <MenuOverlay tone="neutral" zIndex={40}>
            <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#231A15] border-2 border-[#D9935B] rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <div className="[@media(max-height:450px)]:hidden flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-extrabold tracking-wider uppercase">
                <Sparkles size={14} />
                <span>Endless Sunlit Platformer</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-center tracking-wide bg-gradient-to-b from-amber-200 via-amber-400 to-orange-400 bg-clip-text text-transparent drop-shadow"
                style={{fontFamily: THEME.fonts.display}}>
                SUNCREST STRIDE
              </h1>

              <p className="[@media(max-height:450px)]:hidden text-xs sm:text-sm text-[#E8D5BA] text-center line-clamp-2 leading-snug">
                Leap shifting ruins, stomp foes, and fire pistol bullets across
                an endless sunlit course.
              </p>

              {/* Character Select Direct on Start Menu */}
              <CharacterSelector
                selected={selectedCharacter}
                onSelect={handleSelectCharacter}
                assets={assets}
              />

              {/* Personal Best Strip (hidden in ultra-short landscape to preserve CTA space) */}
              <div className="[@media(max-height:450px)]:hidden w-full grid grid-cols-2 gap-2 bg-[#17110E] border border-amber-500/25 rounded-xl px-3 py-1.5">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] uppercase tracking-wider text-amber-300/75 font-bold">
                    Best Score
                  </span>
                  <span className="text-sm sm:text-base font-black text-amber-300 tabular-nums">
                    {hud.bestScore}
                  </span>
                </div>
                <div className="flex flex-col items-center border-l border-amber-500/20">
                  <span className="text-[10px] uppercase tracking-wider text-emerald-300/75 font-bold">
                    Best Distance
                  </span>
                  <span className="text-sm sm:text-base font-black text-emerald-300 tabular-nums">
                    {hud.bestDistance}m
                  </span>
                </div>
              </div>

              {/* Primary CTA Always Prominent & Above Fold */}
              <button
                ref={startBtnRef}
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={initGame}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1F1814] font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm border-2 border-amber-100 shadow-lg hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-2">
                <Play size={20} />
                <span>PLAY NOW</span>
              </button>

              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsSettingsOpen(true);
                  }}
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/70 hover:bg-[#423026] active:scale-95 transition flex items-center justify-center gap-1.5">
                  <Settings size={17} className="text-amber-300 shrink-0" />
                  <span>Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(true);
                  }}
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/70 hover:bg-[#423026] active:scale-95 transition flex items-center justify-center gap-1.5">
                  <HelpCircle size={17} className="text-cyan-300 shrink-0" />
                  <span>How to Play</span>
                </button>
              </div>
            </div>
          </MenuOverlay>
        )}

      {/* SETTINGS OVERLAY (Accessible from Start Menu / Game Over) */}
      {isSettingsOpen &&
        gameState.status !== 'PLAYING' &&
        !isHowToPlayOpen &&
        !isPortrait && (
          <MenuOverlay tone="neutral" zIndex={45}>
            <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#231A15] border-2 border-[#D9935B] rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <h2
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-amber-300 text-center"
                style={{fontFamily: THEME.fonts.display}}>
                SETTINGS
              </h2>

              <CharacterSelector
                selected={selectedCharacter}
                onSelect={handleSelectCharacter}
                assets={assets}
              />

              <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const muted = gameAudio.toggleMute();
                    setSfxMuted(muted);
                    if (!muted) gameAudio.playCrispClick();
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                  {sfxMuted ? (
                    <VolumeX size={16} className="text-red-300 shrink-0" />
                  ) : (
                    <Volume2 size={16} className="text-emerald-300 shrink-0" />
                  )}
                  <span>SFX: {sfxMuted ? 'Off' : 'On'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsMusicMuted((prev) => !prev);
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                  {isMusicMuted ? (
                    <VolumeX size={16} className="text-red-300 shrink-0" />
                  ) : (
                    <Volume2 size={16} className="text-amber-300 shrink-0" />
                  )}
                  <span>Music: {isMusicMuted ? 'Off' : 'On'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setAssistOn((prev) => !prev);
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                  <Shield
                    size={16}
                    className={
                      assistOn
                        ? 'text-cyan-300 shrink-0'
                        : 'text-amber-200/60 shrink-0'
                    }
                  />
                  <span>Assist: {assistOn ? 'On' : 'Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(true);
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                  <HelpCircle size={16} className="text-cyan-300 shrink-0" />
                  <span>How to Play</span>
                </button>
              </div>

              <button
                ref={settingsDoneBtnRef}
                type="button"
                autoFocus
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsSettingsOpen(false);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1F1814] font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm border-2 border-amber-100 shadow-lg hover:brightness-110 active:scale-95 transition">
                Done
              </button>
            </div>
          </MenuOverlay>
        )}

      {/* GAME MENU / PAUSE & SETTINGS OVERLAY (Does not mutate gameState.status) */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && !isPortrait && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#231A15] border-2 border-[#D9935B] rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-amber-300 text-center"
              style={{fontFamily: THEME.fonts.display}}>
              SETTINGS &amp; PAUSE
            </h2>

            {/* ONLY Resume is full-width */}
            <button
              ref={resumeBtnRef}
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-[#0B1F16] font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm border-2 border-emerald-200 shadow-lg hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-2">
              <Play size={20} />
              <span>Resume</span>
            </button>

            {/* Live Mid-Run Character Switcher */}
            <CharacterSelector
              selected={selectedCharacter}
              onSelect={handleSelectCharacter}
              assets={assets}
              compact
            />

            {/* ALL Secondary Controls in compact grid */}
            <div className="w-full grid grid-cols-2 [@media(max-height:450px)]:grid-cols-3 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const muted = gameAudio.toggleMute();
                  setSfxMuted(muted);
                  if (!muted) gameAudio.playCrispClick();
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                {sfxMuted ? (
                  <VolumeX size={16} className="text-red-300 shrink-0" />
                ) : (
                  <Volume2 size={16} className="text-emerald-300 shrink-0" />
                )}
                <span>SFX: {sfxMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMusicMuted((prev) => !prev);
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                {isMusicMuted ? (
                  <VolumeX size={16} className="text-red-300 shrink-0" />
                ) : (
                  <Volume2 size={16} className="text-amber-300 shrink-0" />
                )}
                <span>Music: {isMusicMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((prev) => !prev);
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                <Shield
                  size={16}
                  className={
                    assistOn
                      ? 'text-cyan-300 shrink-0'
                      : 'text-amber-200/60 shrink-0'
                  }
                />
                <span>Assist: {assistOn ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-xs sm:text-sm border border-[#C78A47]/65 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                <HelpCircle size={16} className="text-cyan-300 shrink-0" />
                <span>How to Play</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsGameMenuOpen(false);
                  setIsHowToPlayOpen(false);
                  startRun(
                    gameStateRef.current.level,
                    levelStartScoreRef.current,
                  );
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#34261E] text-amber-200 font-bold text-xs sm:text-sm border border-amber-400/50 hover:bg-[#443227] active:scale-95 transition flex items-center justify-center gap-1.5">
                <RotateCw size={16} className="shrink-0" />
                <span>Try Level Again</span>
              </button>

              <button
                type="button"
                onClick={quitToMenu}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-[#3B1E1A] text-red-100 font-bold text-xs sm:text-sm border border-red-400/50 hover:bg-[#4F2621] active:scale-95 transition flex items-center justify-center gap-1.5">
                <Home size={16} className="shrink-0" />
                <span>Quit to Menu</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY OVERLAY (Stacks above Start OR heavily dims Game Menu at zIndex 50) */}
      {isHowToPlayOpen && !isPortrait && (
        <MenuOverlay tone="neutral" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1D1511] border-2 border-cyan-400/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-black text-cyan-300 text-center"
              style={{fontFamily: THEME.fonts.display}}>
              HOW TO PLAY
            </h2>

            <div className="w-full flex flex-col gap-2 text-xs sm:text-sm text-[#F5E6D0] bg-[#130E0B] border border-[#C78A47]/40 rounded-xl p-3">
              <div>
                <span className="font-black text-amber-300">Move:</span> A / D,
                Arrow Keys, Gamepad Stick, or Left Thumb Stick.
              </div>
              <div>
                <span className="font-black text-amber-300">Jump:</span> W / Up
                / Space, Gamepad A, or hold Right JUMP for higher arcs.
              </div>
              <div>
                <span className="font-black text-amber-300">
                  Pistol &amp; Aurora Kick:
                </span>{' '}
                J / K / F / Shift, Gamepad X, or tap SHOOT to defeat Beetles &amp;
                Gale Ruin Wings (1 hit), take down Ember Sentinels &amp; Hex
                Witches (3 hits), and clear sparks, boulders, or hex orbs. Press
                E / L (Gamepad B) as Aurora to kick foes &amp; deflect spells!
              </div>
              <div>
                <span className="font-black text-emerald-300">
                  Platforms &amp; Stomps:
                </span>{' '}
                Ride rune slabs, sprint across crumbling ledges, stomp ground or
                flying foes from above (Aurora triggers a mid-air bounce kick),
                and collect gems!
              </div>
            </div>

            <button
              ref={howToBackBtnRef}
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-gradient-to-b from-cyan-300 to-cyan-500 text-[#0B1E24] font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm border-2 border-cyan-100 shadow hover:brightness-110 active:scale-95 transition">
              Back
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* GAME OVER SUMMARY OVERLAY */}
      {gameState.status === 'GAME_OVER' && !isSettingsOpen && !isPortrait && (
        <MenuOverlay tone="danger" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#231614] border-2 border-amber-400/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            {hud.newBestScore && (
              <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400 text-[#1F1814] text-xs font-black tracking-wide">
                <Trophy size={13} />
                <span>NEW PERSONAL BEST!</span>
              </div>
            )}

            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-amber-300 text-center"
              style={{fontFamily: THEME.fonts.display}}>
              RUN COMPLETE
            </h2>

            {/* Summary Stats Grid */}
            <div className="w-full grid grid-cols-2 gap-2 bg-[#160E0D] border border-amber-500/30 rounded-xl p-3 [@media(max-height:450px)]:p-2">
              <div className="flex flex-col items-center">
                <span className="text-[10px] uppercase tracking-wider text-amber-300/75 font-bold">
                  Final Score
                </span>
                <span className="text-lg sm:text-xl font-black text-amber-300 tabular-nums">
                  {gameState.score}
                </span>
              </div>
              <div className="flex flex-col items-center border-l border-amber-500/20">
                <span className="text-[10px] uppercase tracking-wider text-amber-200/75 font-bold">
                  Best Score
                </span>
                <span className="text-lg sm:text-xl font-black text-white tabular-nums">
                  {hud.bestScore}
                </span>
              </div>
              <div className="flex flex-col items-center border-t border-amber-500/20 pt-1.5">
                <span className="text-[10px] uppercase tracking-wider text-cyan-300/75 font-bold">
                  Gems Collected
                </span>
                <span className="text-sm sm:text-base font-black text-cyan-300 tabular-nums">
                  {hud.gems}
                </span>
              </div>
              <div className="flex flex-col items-center border-t border-l border-amber-500/20 pt-1.5">
                <span className="text-[10px] uppercase tracking-wider text-emerald-300/75 font-bold">
                  Distance
                </span>
                <span className="text-sm sm:text-base font-black text-emerald-300 tabular-nums">
                  {hud.distanceM}m
                </span>
              </div>
            </div>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                ref={gameOverBtnRef}
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={resetGame}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1F1814] font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm border-2 border-amber-100 shadow-lg hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-2">
                <RotateCw size={20} />
                <span>PLAY AGAIN</span>
              </button>

              <button
                type="button"
                onClick={quitToMenu}
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-[#34261E] text-[#FFF5E4] font-bold text-sm sm:text-base [@media(max-height:450px)]:text-sm border border-[#C78A47]/70 hover:bg-[#423026] active:scale-95 transition flex items-center justify-center gap-2">
                <Home size={18} />
                <span>Main Menu</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* STRICT LANDSCAPE MODE GUARD (Covers & pauses gameplay whenever viewport is Portrait) */}
      {isPortrait && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rotate-landscape-heading"
          data-overlay-container=""
          data-playground-modal="true"
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-gradient-to-b from-[#231812] via-[#1A120E] to-[#120C09] p-6 text-center select-none">
          <div className="w-full max-w-xs flex flex-col items-center gap-5 bg-[#261B15]/95 border-2 border-[#D9935B] rounded-2xl p-6 shadow-2xl">
            {/* Animated Phone-to-Landscape SVG Icon */}
            <div className="relative w-28 h-24 flex items-center justify-center">
              <svg
                viewBox="0 0 120 96"
                className="w-28 h-24 overflow-visible"
                aria-hidden="true">
                {/* Ghost vertical portrait outline */}
                <rect
                  x="16"
                  y="14"
                  width="34"
                  height="60"
                  rx="6"
                  fill="rgba(227,164,102,0.08)"
                  stroke="rgba(227,164,102,0.45)"
                  strokeWidth="2.5"
                  strokeDasharray="4 4"
                />
                {/* Curved rotation arrow */}
                <path
                  d="M 52 20 A 26 26 0 0 1 82 34"
                  fill="none"
                  stroke="#FFC83D"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <polygon points="86,38 75,35 83,27" fill="#FFC83D" />
                {/* Highlighted target 16:9 landscape phone */}
                <g className="animate-pulse">
                  <rect
                    x="44"
                    y="44"
                    width="64"
                    height="38"
                    rx="7"
                    fill="#1F1814"
                    stroke="#FFC83D"
                    strokeWidth="3"
                  />
                  <rect
                    x="51"
                    y="49"
                    width="48"
                    height="28"
                    rx="3"
                    fill="#2498D6"
                    fillOpacity="0.45"
                    stroke="#2CE8F5"
                    strokeWidth="1.5"
                  />
                  <circle cx="103" cy="63" r="2.2" fill="#FFC83D" />
                </g>
              </svg>
            </div>

            <div className="flex flex-col items-center gap-2">
              <h2
                id="rotate-landscape-heading"
                className="text-2xl font-black tracking-wide text-amber-300 leading-tight"
                style={{fontFamily: THEME.fonts.display}}>
                Rotate Device to Landscape
              </h2>
              <p className="text-sm text-[#E8D5BA] leading-snug">
                Suncrest Stride plays in widescreen landscape mode. Turn your
                device sideways to continue.
              </p>
            </div>

            {gameState.status === 'PLAYING' && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-xs font-extrabold">
                <Sparkles size={13} />
                <span>Run Paused — Progress Saved</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
