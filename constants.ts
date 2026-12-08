import {SpriteConfig} from './utils/helper';

/**
 * Suncrest Stride — Central Configuration & Thematic Design System
 */
export const THEME = {
  colors: {
    skyTop: '#2498D6',
    skyMid: '#5FC6EC',
    skyHorizon: '#B8ECF7',
    sunGold: '#FFC83D',
    sunGoldDark: '#D98A16',
    sandstone: '#E3A466',
    sandstoneDark: '#8F5329',
    terracotta: '#7A371E',
    emerald: '#1FA368',
    emeraldDark: '#126341',
    cyanEnergy: '#2CE8F5',
    cyanGlow: '#A5FCFF',
    emberOrange: '#FF5A26',
    emberYellow: '#FFD24A',
    crimson: '#D92B4B',
    panelBg: '#1F1814',
    panelSurface: '#2E231D',
    panelBorder: '#C78A47',
    textLight: '#FFF8EB',
    textMuted: '#E5CFAF',
  },
  fonts: {
    display: "'Fredoka', 'Trebuchet MS', sans-serif",
    body: "'Nunito', system-ui, -apple-system, sans-serif",
  },
  ui: {
    borderRadius: '1rem',
    strokeWidth: 3,
  },
};

export const CONFIG = {
  // Template compatibility key
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },

  // GAME
  title: {
    value: 'Suncrest Stride',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // SYSTEM
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // THEME
  backgroundColor: {
    value: '#38A3D9',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#FFC83D',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Fredoka', 'Nunito', sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // AUDIO
  defaultMusicVolume: {
    value: 0.24,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // RULES (Win/Loss, Scoring, Combat)
  startingHearts: {
    value: 3,
    type: 'number',
    label: 'Starting Hearts',
    group: 'Rules',
  },
  gemScoreValue: {
    value: 50,
    type: 'number',
    label: 'Gem Score',
    group: 'Rules',
  },
  beetleScoreValue: {
    value: 100,
    type: 'number',
    label: 'Patrol Beetle Score',
    group: 'Rules',
  },
  sentinelScoreValue: {
    value: 150,
    type: 'number',
    label: 'Ember Sentinel Score',
    group: 'Rules',
  },
  boulderClearScore: {
    value: 50,
    type: 'number',
    label: 'Boulder Shatter Score',
    group: 'Rules',
  },
  sparkClearScore: {
    value: 25,
    type: 'number',
    label: 'Spark Clear Score',
    group: 'Rules',
  },
  pixelsPerMeter: {
    value: 26,
    type: 'number',
    label: 'Pixels Per Meter',
    group: 'Rules',
  },
  zoneDistanceMeters: {
    value: 200,
    type: 'number',
    label: 'Zone Length (m)',
    group: 'Rules',
  },
  invulnerabilityDuration: {
    value: 1.25,
    type: 'number',
    label: 'Invulnerability (s)',
    group: 'Rules',
  },
  discCooldown: {
    value: 0.3,
    type: 'number',
    label: 'Disc Throw Cooldown (s)',
    group: 'Rules',
  },
  discSpeed: {
    value: 860,
    type: 'number',
    label: 'Energy Disc Speed',
    group: 'Rules',
  },
  discLifetime: {
    value: 1.25,
    type: 'number',
    label: 'Energy Disc Range (s)',
    group: 'Rules',
  },
  crumbleDelay: {
    value: 0.55,
    type: 'number',
    label: 'Crumble Delay (s)',
    group: 'Rules',
  },
  crumbleRespawnDelay: {
    value: 4.0,
    type: 'number',
    label: 'Crumble Respawn (s)',
    group: 'Rules',
  },
  sentinelWindupDuration: {
    value: 0.8,
    type: 'number',
    label: 'Sentinel Telegraph (s)',
    group: 'Rules',
  },
  sentinelFireCooldown: {
    value: 2.35,
    type: 'number',
    label: 'Sentinel Attack Interval (s)',
    group: 'Rules',
  },
  beetleSpeed: {
    value: 125,
    type: 'number',
    label: 'Patrol Beetle Speed',
    group: 'Rules',
  },
  fireSparkSpeed: {
    value: 340,
    type: 'number',
    label: 'Fire Spark Speed',
    group: 'Rules',
  },
  boulderSpeed: {
    value: 270,
    type: 'number',
    label: 'Rolling Boulder Speed',
    group: 'Rules',
  },

  // PHYSICS (Platformer Feel — tuned for 1376x768 px/s physics)
  playerMaxSpeedX: {
    value: 430,
    type: 'number',
    label: 'Run Speed',
    group: 'Physics',
  },
  groundAccel: {
    value: 3200,
    type: 'number',
    label: 'Ground Acceleration',
    group: 'Physics',
  },
  groundDecel: {
    value: 3400,
    type: 'number',
    label: 'Ground Friction',
    group: 'Physics',
  },
  skidDecel: {
    value: 5200,
    type: 'number',
    label: 'Ground Skid Decel',
    group: 'Physics',
  },
  skidThreshold: {
    value: 85,
    type: 'number',
    label: 'Skid Threshold',
    group: 'Physics',
  },
  airAccel: {
    value: 2100,
    type: 'number',
    label: 'Air Acceleration',
    group: 'Physics',
  },
  airDecel: {
    value: 900,
    type: 'number',
    label: 'Air Drag',
    group: 'Physics',
  },
  playerJumpForce: {
    value: -760,
    type: 'number',
    label: 'Jump Impulse',
    group: 'Physics',
  },
  stompBounceForce: {
    value: -600,
    type: 'number',
    label: 'Stomp Bounce Impulse',
    group: 'Physics',
  },
  jumpCutMultiplier: {
    value: 0.48,
    type: 'number',
    label: 'Jump Release Cut',
    group: 'Physics',
  },
  gravityRising: {
    value: 1580,
    type: 'number',
    label: 'Rising Gravity',
    group: 'Physics',
  },
  gravityFalling: {
    value: 2450,
    type: 'number',
    label: 'Falling Gravity',
    group: 'Physics',
  },
  gravityApex: {
    value: 920,
    type: 'number',
    label: 'Apex Hang Gravity',
    group: 'Physics',
  },
  apexThreshold: {
    value: 120,
    type: 'number',
    label: 'Apex Velocity Threshold',
    group: 'Physics',
  },
  terminalVelocity: {
    value: 1120,
    type: 'number',
    label: 'Max Fall Speed',
    group: 'Physics',
  },
  coyoteTimeGracePeriod: {
    value: 0.1,
    type: 'number',
    label: 'Coyote Time (s)',
    group: 'Physics',
  },
  jumpBufferPeriod: {
    value: 0.12,
    type: 'number',
    label: 'Jump Buffer (s)',
    group: 'Physics',
  },
  cornerCorrectionThreshold: {
    value: 14,
    type: 'number',
    label: 'Corner Correction (px)',
    group: 'Physics',
  },
  enableDoubleJump: {
    value: false,
    type: 'boolean',
    label: 'Enable Double Jump',
    group: 'Physics',
  },
  playerDoubleJumpForce: {
    value: -650,
    type: 'number',
    label: 'Double Jump Impulse',
    group: 'Physics',
  },

  // CONTROLS (Analog Touch & Gamepad Shaping — constants.ts only)
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Stick Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.5,
    type: 'number',
    label: 'Touch Stick Curve',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 58,
    type: 'number',
    label: 'Touch Stick Radius',
    group: 'CONTROLS',
  },
  moveInputRate: {
    value: 18,
    type: 'number',
    label: 'Input Smooth Rate',
    group: 'CONTROLS',
  },
  moveReturnRate: {
    value: 24,
    type: 'number',
    label: 'Input Return Rate',
    group: 'CONTROLS',
  },
  touchCoyoteBonus: {
    value: 0.06,
    type: 'number',
    label: 'Touch Coyote Bonus (s)',
    group: 'CONTROLS',
  },
  touchJumpBufferBonus: {
    value: 0.06,
    type: 'number',
    label: 'Touch Jump Buffer Bonus (s)',
    group: 'CONTROLS',
  },
  touchDiscAimAssistDeg: {
    value: 10,
    type: 'number',
    label: 'Touch Disc Aim Assist (deg)',
    group: 'CONTROLS',
  },

  // ASSETS (Exact aspect ratios & proportional render sizes derived from read_assets_metadata)
  assetBgSkyAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Sky Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgSkyWidth: {
    value: 1376,
    type: 'number',
    label: 'Sky Background Width',
    group: 'ASSETS',
  },
  assetBgSkyHeight: {
    value: 768,
    type: 'number',
    label: 'Sky Background Height',
    group: 'ASSETS',
  },
  assetMidgroundArchAspectRatio: {
    value: 852 / 744,
    type: 'number',
    label: 'Midground Ruin Arch Aspect Ratio',
    group: 'ASSETS',
  },
  assetMidgroundArchHeight: {
    value: 340,
    type: 'number',
    label: 'Midground Ruin Arch Height',
    group: 'ASSETS',
  },
  assetMidgroundArchWidth: {
    value: Math.round(340 * (852 / 744)),
    type: 'number',
    label: 'Midground Ruin Arch Width',
    group: 'ASSETS',
  },
  assetSteadyStoneAspectRatio: {
    value: 868 / 356,
    type: 'number',
    label: 'Steady Stone Aspect Ratio',
    group: 'ASSETS',
  },
  assetSteadyStoneHeight: {
    value: 76,
    type: 'number',
    label: 'Steady Stone Tile Height',
    group: 'ASSETS',
  },
  assetSteadyStoneWidth: {
    value: Math.round(76 * (868 / 356)),
    type: 'number',
    label: 'Steady Stone Tile Width',
    group: 'ASSETS',
  },
  assetMovingSlateAspectRatio: {
    value: 910 / 294,
    type: 'number',
    label: 'Moving Slate Aspect Ratio',
    group: 'ASSETS',
  },
  assetMovingSlateHeight: {
    value: 62,
    type: 'number',
    label: 'Moving Slate Draw Height',
    group: 'ASSETS',
  },
  assetMovingSlateWidth: {
    value: Math.round(62 * (910 / 294)),
    type: 'number',
    label: 'Moving Slate Draw Width',
    group: 'ASSETS',
  },
  assetCrumblingStoneAspectRatio: {
    value: 860 / 226,
    type: 'number',
    label: 'Crumbling Stone Aspect Ratio',
    group: 'ASSETS',
  },
  assetCrumblingStoneHeight: {
    value: 44,
    type: 'number',
    label: 'Crumbling Stone Draw Height',
    group: 'ASSETS',
  },
  assetCrumblingStoneWidth: {
    value: Math.round(44 * (860 / 226)),
    type: 'number',
    label: 'Crumbling Stone Draw Width',
    group: 'ASSETS',
  },
  assetPlayerFrameAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Player Frame Aspect Ratio',
    group: 'ASSETS',
  },
  assetPlayerDrawWidth: {
    value: 112,
    type: 'number',
    label: 'Player Draw Width',
    group: 'ASSETS',
  },
  assetPlayerDrawHeight: {
    value: 112,
    type: 'number',
    label: 'Player Draw Height',
    group: 'ASSETS',
  },
  assetPatrolBeetleAspectRatio: {
    value: 700 / 405,
    type: 'number',
    label: 'Patrol Beetle Aspect Ratio',
    group: 'ASSETS',
  },
  assetPatrolBeetleHeight: {
    value: 48,
    type: 'number',
    label: 'Patrol Beetle Draw Height',
    group: 'ASSETS',
  },
  assetPatrolBeetleWidth: {
    value: Math.round(48 * (700 / 405)),
    type: 'number',
    label: 'Patrol Beetle Draw Width',
    group: 'ASSETS',
  },
  assetSentinelFrameAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Sentinel Frame Aspect Ratio',
    group: 'ASSETS',
  },
  assetSentinelDrawWidth: {
    value: 108,
    type: 'number',
    label: 'Sentinel Draw Width',
    group: 'ASSETS',
  },
  assetSentinelDrawHeight: {
    value: 108,
    type: 'number',
    label: 'Sentinel Draw Height',
    group: 'ASSETS',
  },
  assetEnergyDiscAspectRatio: {
    value: 852 / 337,
    type: 'number',
    label: 'Energy Disc Aspect Ratio',
    group: 'ASSETS',
  },
  assetEnergyDiscHeight: {
    value: 26,
    type: 'number',
    label: 'Energy Disc Draw Height',
    group: 'ASSETS',
  },
  assetEnergyDiscWidth: {
    value: Math.round(26 * (852 / 337)),
    type: 'number',
    label: 'Energy Disc Draw Width',
    group: 'ASSETS',
  },
  assetFireSparkAspectRatio: {
    value: 802 / 327,
    type: 'number',
    label: 'Fire Spark Aspect Ratio',
    group: 'ASSETS',
  },
  assetFireSparkHeight: {
    value: 28,
    type: 'number',
    label: 'Fire Spark Draw Height',
    group: 'ASSETS',
  },
  assetFireSparkWidth: {
    value: Math.round(28 * (802 / 327)),
    type: 'number',
    label: 'Fire Spark Draw Width',
    group: 'ASSETS',
  },
  assetBoulderAspectRatio: {
    value: 660 / 646,
    type: 'number',
    label: 'Rolling Boulder Aspect Ratio',
    group: 'ASSETS',
  },
  assetBoulderHeight: {
    value: 52,
    type: 'number',
    label: 'Rolling Boulder Draw Height',
    group: 'ASSETS',
  },
  assetBoulderWidth: {
    value: Math.round(52 * (660 / 646)),
    type: 'number',
    label: 'Rolling Boulder Draw Width',
    group: 'ASSETS',
  },
  assetGemAspectRatio: {
    value: 370 / 729,
    type: 'number',
    label: 'Glowing Gem Aspect Ratio',
    group: 'ASSETS',
  },
  assetGemHeight: {
    value: 46,
    type: 'number',
    label: 'Glowing Gem Draw Height',
    group: 'ASSETS',
  },
  assetGemWidth: {
    value: Math.round(46 * (370 / 729)),
    type: 'number',
    label: 'Glowing Gem Draw Width',
    group: 'ASSETS',
  },
  assetHeartAspectRatio: {
    value: 586 / 474,
    type: 'number',
    label: 'Heart Icon Aspect Ratio',
    group: 'ASSETS',
  },
  assetHeartHeight: {
    value: 24,
    type: 'number',
    label: 'Heart Icon Height',
    group: 'ASSETS',
  },
  assetHeartWidth: {
    value: Math.round(24 * (586 / 474)),
    type: 'number',
    label: 'Heart Icon Width',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/**
 * Type helper for reading values in game code.
 */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

export type CharacterId = 'adventurer' | 'ranger';

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  shortName: string;
  tagline: string;
  accentColor: string;
  badgeBg: string;
  idleAssetKey: string;
  previewFrameIndex: number;
}

export const CHARACTER_PROFILES: CharacterProfile[] = [
  {
    id: 'adventurer',
    name: 'Suncrest Adventurer',
    shortName: 'Adventurer',
    tagline: 'Cobalt Tunic & Teal Scarf',
    accentColor: '#2CE8F5',
    badgeBg: 'rgba(44, 232, 245, 0.16)',
    idleAssetKey: 'player_adventurer_idle',
    previewFrameIndex: 0,
  },
  {
    id: 'ranger',
    name: 'Suncrest Ranger',
    shortName: 'Ranger',
    tagline: 'Plum Tunic & Coral Scarf',
    accentColor: '#FF7096',
    badgeBg: 'rgba(255, 112, 150, 0.18)',
    idleAssetKey: 'player_ranger_idle',
    previewFrameIndex: 1,
  },
];

export const STORAGE_KEYS = {
  bestScore: 'suncrest_stride_best_score_v1',
  bestDistance: 'suncrest_stride_best_distance_v1',
  selectedCharacter: 'suncrest_stride_character_v1',
};

export const PLAYER_HITBOX = {
  width: 44,
  height: 82,
};

export const SENTINEL_HITBOX = {
  width: 50,
  height: 80,
};

export const BEETLE_HITBOX = {
  width: 68,
  height: 42,
};
