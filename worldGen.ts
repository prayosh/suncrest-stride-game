import {
  BEETLE_HITBOX,
  GALE_BAT_HITBOX,
  getConfig,
  SENTINEL_HITBOX,
  WITCH_HITBOX,
} from './constants';
import {SpriteAnimationState} from './SpriteRenderer';

export type PlatformKind = 'steady' | 'moving_h' | 'moving_v' | 'crumbling';

export interface Platform {
  id: number;
  kind: PlatformKind;
  x: number;
  y: number;
  width: number;
  height: number;
  // Ground platforms extend visually to bottom of canvas
  isGround?: boolean;
  // Moving platform kinematics
  originX: number;
  originY: number;
  moveRange: number;
  moveSpeed: number;
  movePhase: number;
  dx: number;
  dy: number;
  // Crumbling platform state
  crumbleState: 'intact' | 'shaking' | 'broken';
  crumbleTimer: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
}

export type EnemyKind = 'beetle' | 'sentinel' | 'witch' | 'gale_bat';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  facingRight: boolean;
  patrolMinX: number;
  patrolMaxX: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  hurtTimer: number;
  hitFlashTimer: number;
  walkBobPhase: number;
  // Sentinel / Witch / Gale Bat AI state
  aiState:
    | 'idle'
    | 'patrol'
    | 'charging'
    | 'casting'
    | 'telegraph'
    | 'diving'
    | 'cooldown'
    | 'hurt';
  stateTimer: number;
  attackPattern: 'spark' | 'boulder' | 'hex_orb';
  animState: SpriteAnimationState;
  // Aerial flight / dive kinematics (used by gale_bat)
  originY?: number;
  swoopStartX?: number;
  swoopStartY?: number;
  swoopTargetX?: number;
  swoopTargetY?: number;
  swoopT?: number;
  diveCooldown?: number;
}

export interface GemItem {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  collected: boolean;
  bobPhase: number;
}

export interface EnergyDisc {
  id: number;
  x: number;
  y: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  life: number;
  trailTimer: number;
}

export interface MuzzleFlash {
  x: number;
  y: number;
  facingRight: boolean;
  life: number;
  maxLife: number;
}

export interface EnemyHazard {
  id: number;
  kind: 'spark' | 'boulder' | 'hex_orb';
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  rotation: number;
  life: number;
  grounded: boolean;
  baseY?: number;
  wavePhase?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'square' | 'ring' | 'shard';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MidgroundProp {
  id: number;
  worldX: number;
  baseY: number;
  scale: number;
  flipX: boolean;
}

export interface WorldGeneratorState {
  nextId: number;
  frontierX: number;
  lastGroundY: number;
  chunkCount: number;
  lastChunkType: number;
  midgroundFrontierX: number;
}

export interface WorldEntities {
  platforms: Platform[];
  enemies: Enemy[];
  gems: GemItem[];
  midgroundProps: MidgroundProp[];
  gen: WorldGeneratorState;
}

const GROUND_MIN_Y = 500;
const GROUND_MAX_Y = 620;
const DEFAULT_GROUND_Y = 580;

/**
 * Computes conservative reachable jump bounds from CONFIG physics
 * so every generated chasm and step-up is 100% fair and reachable.
 */
function getJumpBounds() {
  const v0 = Math.abs(getConfig('playerJumpForce'));
  const gRise = Math.max(400, getConfig('gravityRising'));
  const gFall = Math.max(400, getConfig('gravityFalling'));
  const runSpeed = Math.max(200, getConfig('playerMaxSpeedX'));

  const maxJumpHeight = (v0 * v0) / (2 * gRise);
  const riseTime = v0 / gRise;
  const fallTime = Math.sqrt((2 * maxJumpHeight) / gFall);
  const maxHorizontalSpan = runSpeed * (riseTime + fallTime);

  return {
    safeGapMin: 115,
    safeGapMax: Math.min(235, Math.floor(maxHorizontalSpan * 0.58)),
    safeStepUpMax: Math.min(118, Math.floor(maxJumpHeight * 0.64)),
  };
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(randRange(min, max + 0.999));
}

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function addPlatform(
  world: WorldEntities,
  params: {
    kind: PlatformKind;
    x: number;
    y: number;
    width: number;
    height?: number;
    isGround?: boolean;
    moveRange?: number;
    moveSpeed?: number;
    movePhase?: number;
  },
): Platform {
  const steadyH = getConfig('assetSteadyStoneHeight');
  const movingH = 42;
  const crumbleH = getConfig('assetCrumblingStoneHeight');
  const defaultH =
    params.kind === 'steady'
      ? steadyH
      : params.kind === 'crumbling'
        ? crumbleH
        : movingH;

  const plat: Platform = {
    id: world.gen.nextId++,
    kind: params.kind,
    x: params.x,
    y: params.y,
    width: params.width,
    height: params.height ?? defaultH,
    isGround: params.isGround ?? false,
    originX: params.x,
    originY: params.y,
    moveRange: params.moveRange ?? 0,
    moveSpeed: params.moveSpeed ?? 1.6,
    movePhase: params.movePhase ?? Math.random() * Math.PI * 2,
    dx: 0,
    dy: 0,
    crumbleState: 'intact',
    crumbleTimer: 0,
    shakeOffsetX: 0,
    shakeOffsetY: 0,
  };
  world.platforms.push(plat);
  return plat;
}

function addGem(world: WorldEntities, centerX: number, centerY: number) {
  const gw = getConfig('assetGemWidth');
  const gh = getConfig('assetGemHeight');
  world.gems.push({
    id: world.gen.nextId++,
    x: centerX - gw / 2,
    y: centerY - gh / 2,
    width: gw,
    height: gh,
    collected: false,
    bobPhase: centerX * 0.015,
  });
}

function addGemArc(
  world: WorldEntities,
  startX: number,
  endX: number,
  baseY: number,
  arcHeight: number,
  count: number,
) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const gx = startX + (endX - startX) * t;
    const parabola = 4 * t * (1 - t);
    const gy = baseY - parabola * arcHeight;
    addGem(world, gx, gy);
  }
}

function addBeetleOnPlatform(world: WorldEntities, plat: Platform) {
  if (plat.width < BEETLE_HITBOX.width + 80) return;
  const margin = 18;
  const minX = plat.x + margin;
  const maxX = plat.x + plat.width - BEETLE_HITBOX.width - margin;
  const spawnX = minX + (maxX - minX) * 0.55;
  const speed = getConfig('beetleSpeed');

  world.enemies.push({
    id: world.gen.nextId++,
    kind: 'beetle',
    x: spawnX,
    y: plat.y - BEETLE_HITBOX.height,
    width: BEETLE_HITBOX.width,
    height: BEETLE_HITBOX.height,
    vx: -speed,
    facingRight: false,
    patrolMinX: minX,
    patrolMaxX: maxX,
    alive: true,
    hp: 1,
    maxHp: 1,
    hurtTimer: 0,
    hitFlashTimer: 0,
    walkBobPhase: Math.random() * Math.PI * 2,
    aiState: 'idle',
    stateTimer: 0,
    attackPattern: 'spark',
    animState: {currentAction: 'idle', currentFrame: 0, timer: 0},
  });
}

function addSentinelOnPlatform(
  world: WorldEntities,
  plat: Platform,
  attackPattern: 'spark' | 'boulder',
  offsetRatio = 0.65,
) {
  const spawnX = clampNum(
    plat.x + plat.width * offsetRatio - SENTINEL_HITBOX.width / 2,
    plat.x + 16,
    plat.x + plat.width - SENTINEL_HITBOX.width - 16,
  );
  const maxHp = Math.max(1, Math.round(getConfig('sentinelMaxHp')));

  world.enemies.push({
    id: world.gen.nextId++,
    kind: 'sentinel',
    x: spawnX,
    y: plat.y - SENTINEL_HITBOX.height,
    width: SENTINEL_HITBOX.width,
    height: SENTINEL_HITBOX.height,
    vx: 0,
    facingRight: false,
    patrolMinX: plat.x,
    patrolMaxX: plat.x + plat.width,
    alive: true,
    hp: maxHp,
    maxHp,
    hurtTimer: 0,
    hitFlashTimer: 0,
    walkBobPhase: 0,
    aiState: 'idle',
    stateTimer: randRange(0.4, 1.1),
    attackPattern,
    animState: {currentAction: 'idle', currentFrame: 0, timer: 0},
  });
}

function addWitchOnPlatform(
  world: WorldEntities,
  plat: Platform,
  offsetRatio = 0.65,
) {
  if (plat.width < WITCH_HITBOX.width + 48) return;
  const margin = 20;
  const minX = plat.x + margin;
  const maxX = Math.max(
    minX,
    plat.x + plat.width - WITCH_HITBOX.width - margin,
  );
  const spawnX = clampNum(
    plat.x + plat.width * offsetRatio - WITCH_HITBOX.width / 2,
    minX,
    maxX,
  );
  const maxHp = Math.max(1, Math.round(getConfig('witchMaxHp')));
  const speed = getConfig('witchSpeed');

  world.enemies.push({
    id: world.gen.nextId++,
    kind: 'witch',
    x: spawnX,
    y: plat.y - WITCH_HITBOX.height,
    width: WITCH_HITBOX.width,
    height: WITCH_HITBOX.height,
    vx: -speed,
    facingRight: false,
    patrolMinX: minX,
    patrolMaxX: maxX,
    alive: true,
    hp: maxHp,
    maxHp,
    hurtTimer: 0,
    hitFlashTimer: 0,
    walkBobPhase: 0,
    aiState: 'patrol',
    stateTimer: randRange(0.55, 1.15),
    attackPattern: 'hex_orb',
    animState: {currentAction: 'walk', currentFrame: 0, timer: 0},
  });
}

function addGaleBatInSky(
  world: WorldEntities,
  centerX: number,
  hoverY: number,
  patrolHalfWidth = 135,
) {
  const safeY = clampNum(hoverY, 170, 385);
  const speed = getConfig('galeBatFlySpeed');
  const minX = centerX - patrolHalfWidth;
  const maxX = centerX + patrolHalfWidth;

  world.enemies.push({
    id: world.gen.nextId++,
    kind: 'gale_bat',
    x: centerX - GALE_BAT_HITBOX.width / 2,
    y: safeY,
    width: GALE_BAT_HITBOX.width,
    height: GALE_BAT_HITBOX.height,
    vx: -speed,
    facingRight: false,
    patrolMinX: minX,
    patrolMaxX: maxX,
    alive: true,
    hp: 1,
    maxHp: 1,
    hurtTimer: 0,
    hitFlashTimer: 0,
    walkBobPhase: Math.random() * Math.PI * 2,
    aiState: 'patrol',
    stateTimer: 0,
    attackPattern: 'spark',
    animState: {currentAction: 'bird_fly', currentFrame: 0, timer: 0},
    originY: safeY,
    diveCooldown: randRange(0.35, 0.9),
  });
}

function ensureMidgroundProps(world: WorldEntities, targetX: number) {
  const canvasH = getConfig('baseCanvasHeight');
  while (world.gen.midgroundFrontierX < targetX) {
    const scale = randRange(0.72, 1.08);
    world.midgroundProps.push({
      id: world.gen.nextId++,
      worldX: world.gen.midgroundFrontierX,
      baseY: canvasH - randRange(40, 95),
      scale,
      flipX: Math.random() < 0.5,
    });
    world.gen.midgroundFrontierX += randRange(460, 760);
  }
}

/**
 * Seeds a brand-new procedural run with a safe, inviting opening courtyard.
 */
export function createInitialWorld(
  difficultyTier = 0,
  initialLookaheadX = 3600,
): WorldEntities {
  const world: WorldEntities = {
    platforms: [],
    enemies: [],
    gems: [],
    midgroundProps: [],
    gen: {
      nextId: 1,
      frontierX: 0,
      lastGroundY: DEFAULT_GROUND_Y,
      chunkCount: 0,
      lastChunkType: -1,
      midgroundFrontierX: 180,
    },
  };

  // Safe starting courtyard (wide steady ground, no immediate enemies)
  addPlatform(world, {
    kind: 'steady',
    x: -120,
    y: DEFAULT_GROUND_Y,
    width: 780,
    height: 220,
    isGround: true,
  });

  // Inviting trail of 3 glowing gems on opening stretch
  addGemArc(world, 340, 560, DEFAULT_GROUND_Y - 58, 42, 3);

  // Friendly low elevated bonus ledge on right side of start
  const introLedge = addPlatform(world, {
    kind: 'steady',
    x: 420,
    y: DEFAULT_GROUND_Y - 110,
    width: 190,
  });
  addGem(world, introLedge.x + introLedge.width * 0.5, introLedge.y - 42);

  world.gen.frontierX = 660;
  world.gen.lastGroundY = DEFAULT_GROUND_Y;
  world.gen.chunkCount = 1;

  // Pre-populate comfortably ahead of wide landscape / ultrawide viewports
  extendWorldAhead(world, Math.max(3600, initialLookaheadX), difficultyTier);
  return world;
}

/**
 * Procedurally appends validated, reachable chunks ahead of the camera frontier.
 */
export function extendWorldAhead(
  world: WorldEntities,
  targetWorldX: number,
  difficultyTier: number,
) {
  const bounds = getJumpBounds();
  const movingW = getConfig('assetMovingSlateWidth');
  const crumbleW = getConfig('assetCrumblingStoneWidth');
  const steadyTileW = getConfig('assetSteadyStoneWidth');

  while (world.gen.frontierX < targetWorldX) {
    const chunkIdx = world.gen.chunkCount;
    // Gradually increase hazard & dynamic platform density with distance
    const diff = clampNum(difficultyTier + Math.floor(chunkIdx / 4), 0, 10);

    // Choose a fresh chunk archetype (never repeat the same chunk twice in a row).
    // Introduce Gale Ruin Wing right away on chunk 1 and Suncrest Hex Witch on chunk 2!
    let chunkType: number;
    if (chunkIdx === 1) {
      chunkType = 0; // Sunlit Ruin Terrace + guaranteed aerial Gale Ruin Wing
    } else if (chunkIdx === 2) {
      chunkType = 7; // Arcane Witch Terrace — introduces Suncrest Hex Witch immediately!
    } else {
      const availableTypes = [0, 1, 2, 3, 4, 5, 6, 7];
      chunkType = availableTypes[randInt(0, availableTypes.length - 1)];
      if (chunkType === world.gen.lastChunkType) {
        chunkType =
          availableTypes[
            (availableTypes.indexOf(chunkType) + 1) % availableTypes.length
          ];
      }
    }
    world.gen.lastChunkType = chunkType;

    let x = world.gen.frontierX;
    let y = world.gen.lastGroundY;

    if (chunkType === 0) {
      // Chunk 0: Sunlit Ruin Terrace — chasm + patrol beetle + elevated bonus ledge
      const gap = randRange(bounds.safeGapMin, bounds.safeGapMax * 0.85);
      const nextY = clampNum(
        y + randRange(-bounds.safeStepUpMax * 0.7, 70),
        GROUND_MIN_Y,
        GROUND_MAX_Y,
      );
      addGemArc(
        world,
        x + 12,
        x + gap - 12,
        Math.min(y, nextY) - 60,
        58,
        3,
      );
      x += gap;

      const platW = Math.round(steadyTileW * randRange(2.1, 3.1));
      const ground = addPlatform(world, {
        kind: 'steady',
        x,
        y: nextY,
        width: platW,
        height: 240,
        isGround: true,
      });

      addBeetleOnPlatform(world, ground);

      // Upper bonus stone ledge above patrol
      const upperW = Math.round(steadyTileW * 1.15);
      const upperX = x + platW * 0.28;
      const upperY = nextY - 115;
      addPlatform(world, {
        kind: 'steady',
        x: upperX,
        y: upperY,
        width: upperW,
      });
      addGemArc(world, upperX + 36, upperX + upperW - 36, upperY - 40, 26, 3);

      // Guaranteed Gale Ruin Wing overhead on chunk 1, and recurring on later terrace chunks
      if (chunkIdx === 1 || Math.random() < 0.55) {
        addGaleBatInSky(world, x + platW * 0.62, upperY - 125, 130);
      }

      x += platW;
      y = nextY;
    } else if (chunkType === 1) {
      // Chunk 1: Horizontal Rune Crossing — smooth horizontal moving platform across canyon
      const moveRange = randRange(75, 115);
      const moverY = clampNum(y - randRange(0, 65), 440, 560);
      const entryGap = randRange(95, 130);
      const moverCenterStart = x + entryGap + moveRange;

      addPlatform(world, {
        kind: 'moving_h',
        x: moverCenterStart,
        y: moverY,
        width: movingW,
        moveRange,
        moveSpeed: randRange(1.35, 1.75) + diff * 0.06,
      });

      addGemArc(
        world,
        moverCenterStart - 30,
        moverCenterStart + movingW + 30,
        moverY - 68,
        34,
        4,
      );

      // Landing ground after mover's rightmost reach
      const exitGap = randRange(95, 135);
      const landX = moverCenterStart + movingW + moveRange + exitGap;
      const landY = clampNum(
        moverY + randRange(-40, 65),
        GROUND_MIN_Y,
        GROUND_MAX_Y,
      );
      const landW = Math.round(steadyTileW * randRange(1.7, 2.4));
      const landGround = addPlatform(world, {
        kind: 'steady',
        x: landX,
        y: landY,
        width: landW,
        height: 240,
        isGround: true,
      });

      if (diff >= 1 && Math.random() < 0.7) {
        addBeetleOnPlatform(world, landGround);
      }
      // Aerial Gale Ruin Wing patrolling over the canyon mover
      if (Math.random() < 0.65) {
        addGaleBatInSky(
          world,
          moverCenterStart + movingW * 0.5,
          moverY - 180,
          140,
        );
      }

      x = landX + landW;
      y = landY;
    } else if (chunkType === 2) {
      // Chunk 2: Crumbling Bridge Sprint — 2 or 3 fragile sandstone slabs
      const count = diff >= 3 ? 3 : 2;
      let curX = x;
      let curY = y;

      for (let i = 0; i < count; i++) {
        const gap = randRange(95, 145);
        curX += gap;
        curY = clampNum(curY + randRange(-55, 35), 420, 570);
        addPlatform(world, {
          kind: 'crumbling',
          x: curX,
          y: curY,
          width: crumbleW,
        });
        addGem(world, curX + crumbleW * 0.35, curY - 46);
        addGem(world, curX + crumbleW * 0.65, curY - 46);
        curX += crumbleW;
      }

      const landGap = randRange(100, 145);
      curX += landGap;
      const landY = clampNum(curY + randRange(-30, 65), GROUND_MIN_Y, GROUND_MAX_Y);
      const landW = Math.round(steadyTileW * randRange(1.7, 2.5));
      const landPlat = addPlatform(world, {
        kind: 'steady',
        x: curX,
        y: landY,
        width: landW,
        height: 240,
        isGround: true,
      });

      if (diff >= 1) {
        if (Math.random() < 0.5) {
          addWitchOnPlatform(world, landPlat, 0.72);
        } else {
          addSentinelOnPlatform(
            world,
            landPlat,
            Math.random() < 0.5 ? 'spark' : 'boulder',
            0.72,
          );
        }
      }
      if (Math.random() < 0.5) {
        addGaleBatInSky(world, curX - landGap * 0.5, curY - 165, 130);
      }

      x = curX + landW;
      y = landY;
    } else if (chunkType === 3) {
      // Chunk 3: Sentinel Overlook — wide courtyard with raised turret plinth & rolling boulder/spark
      const gap = randRange(bounds.safeGapMin, bounds.safeGapMax * 0.8);
      const nextY = clampNum(y + randRange(-60, 60), GROUND_MIN_Y, GROUND_MAX_Y);
      addGemArc(world, x + 15, x + gap - 15, Math.min(y, nextY) - 55, 48, 3);
      x += gap;

      const platW = Math.round(steadyTileW * randRange(2.8, 3.6));
      const ground = addPlatform(world, {
        kind: 'steady',
        x,
        y: nextY,
        width: platW,
        height: 240,
        isGround: true,
      });

      // Lower patrol beetle on front section
      addBeetleOnPlatform(world, {
        ...ground,
        width: platW * 0.55,
      });

      // Elevated plinth for Ember Sentinel on back section
      const plinthW = Math.round(steadyTileW * 0.95);
      const plinthX = x + platW - plinthW - 35;
      const plinthY = nextY - 92;
      const plinth = addPlatform(world, {
        kind: 'steady',
        x: plinthX,
        y: plinthY,
        width: plinthW,
      });

      const pattern = Math.random() < 0.55 ? 'spark' : 'boulder';
      addSentinelOnPlatform(world, plinth, pattern, 0.58);

      // Gems rewarding jump over sentinel's shot
      addGemArc(
        world,
        x + 80,
        plinthX - 25,
        nextY - 125,
        36,
        3,
      );

      x += platW;
      y = nextY;
    } else if (chunkType === 4) {
      // Chunk 4: Vertical Lift Ruins — vertical moving rune platform lifting to high sunlit terrace
      const gap1 = randRange(100, 140);
      const liftX = x + gap1;
      const liftOriginY = clampNum(y - 75, 410, 500);
      const liftRange = 68;

      addPlatform(world, {
        kind: 'moving_v',
        x: liftX,
        y: liftOriginY,
        width: movingW,
        moveRange: liftRange,
        moveSpeed: randRange(1.5, 2.0) + diff * 0.05,
      });

      addGem(world, liftX + movingW * 0.5, liftOriginY - liftRange - 44);
      addGem(world, liftX + movingW * 0.5, liftOriginY - liftRange - 96);

      // High stone landing terrace reachable at lift apex
      const gap2 = randRange(105, 145);
      const highX = liftX + movingW + gap2;
      const highY = clampNum(liftOriginY - 35, 360, 490);
      const highW = Math.round(steadyTileW * randRange(2.0, 2.7));
      const highTerrace = addPlatform(world, {
        kind: 'steady',
        x: highX,
        y: highY,
        width: highW,
        height: 410,
        isGround: true,
      });

      addGemArc(world, highX + 40, highX + highW * 0.5, highY - 52, 24, 3);
      if (Math.random() < 0.5) {
        addWitchOnPlatform(world, highTerrace, 0.74);
      } else {
        addSentinelOnPlatform(
          world,
          highTerrace,
          Math.random() < 0.5 ? 'boulder' : 'spark',
          0.74,
        );
      }

      // Step-down back toward normal ground elevation on next chunk
      x = highX + highW;
      y = highY;
    } else if (chunkType === 5) {
      // Chunk 5: Twin-Route Ruin — safe lower road vs high-reward upper crumbling & gem expressway
      const gap = randRange(bounds.safeGapMin, bounds.safeGapMax * 0.8);
      x += gap;
      const lowY = clampNum(y + randRange(-40, 70), GROUND_MIN_Y, GROUND_MAX_Y);
      const lowW = Math.round(steadyTileW * randRange(3.2, 3.9));

      const lowGround = addPlatform(world, {
        kind: 'steady',
        x,
        y: lowY,
        width: lowW,
        height: 240,
        isGround: true,
      });
      addBeetleOnPlatform(world, lowGround);

      // Upper high-reward path: steady ledge -> crumbling bridge -> steady ledge
      const upY1 = lowY - 112;
      const up1 = addPlatform(world, {
        kind: 'steady',
        x: x + 45,
        y: upY1,
        width: Math.round(steadyTileW * 0.9),
      });
      addGem(world, up1.x + up1.width * 0.5, upY1 - 42);

      const upCrumbleX = up1.x + up1.width + 88;
      const upCrumbleY = upY1 - 44;
      addPlatform(world, {
        kind: 'crumbling',
        x: upCrumbleX,
        y: upCrumbleY,
        width: crumbleW,
      });
      addGemArc(
        world,
        upCrumbleX + 18,
        upCrumbleX + crumbleW - 18,
        upCrumbleY - 46,
        24,
        3,
      );

      const up2X = upCrumbleX + crumbleW + 88;
      const up2 = addPlatform(world, {
        kind: 'steady',
        x: up2X,
        y: upY1 - 12,
        width: Math.round(steadyTileW * 0.95),
      });
      addGem(world, up2.x + up2.width * 0.35, up2.y - 42);
      addGem(world, up2.x + up2.width * 0.65, up2.y - 42);

      if (Math.random() < 0.6) {
        addGaleBatInSky(world, upCrumbleX + crumbleW * 0.5, upCrumbleY - 140, 145);
      }

      x += lowW;
      y = lowY;
    } else if (chunkType === 6) {
      // Chunk 6: Dynamic Canyon Combo — steady stepping stone + rolling boulder sentinel + gem fountain
      const gap1 = randRange(bounds.safeGapMin, bounds.safeGapMax * 0.85);
      x += gap1;
      const midY = clampNum(y + randRange(-75, 40), 450, 575);
      const midW = Math.round(steadyTileW * 1.25);

      addPlatform(world, {
        kind: 'steady',
        x,
        y: midY,
        width: midW,
      });
      addGemArc(world, x + 28, x + midW - 28, midY - 48, 22, 3);
      x += midW;

      const gap2 = randRange(bounds.safeGapMin, bounds.safeGapMax * 0.85);
      addGemArc(world, x + 15, x + gap2 - 15, midY - 65, 52, 3);
      x += gap2;

      const endY = clampNum(midY + randRange(-55, 65), GROUND_MIN_Y, GROUND_MAX_Y);
      const endW = Math.round(steadyTileW * randRange(2.2, 2.9));
      const endPlat = addPlatform(world, {
        kind: 'steady',
        x,
        y: endY,
        width: endW,
        height: 240,
        isGround: true,
      });

      addSentinelOnPlatform(world, endPlat, 'boulder', 0.78);
      if (diff >= 3) {
        addBeetleOnPlatform(world, {
          ...endPlat,
          width: endW * 0.58,
        });
      }

      x += endW;
      y = endY;
    } else {
      // Chunk 7: Arcane Witch Courtyard — patrolling Hex Witch + elevated gem ledge + Gale Ruin Wing
      const gap = randRange(bounds.safeGapMin, bounds.safeGapMax * 0.8);
      const nextY = clampNum(
        y + randRange(-55, 55),
        GROUND_MIN_Y,
        GROUND_MAX_Y,
      );
      addGemArc(
        world,
        x + 14,
        x + gap - 14,
        Math.min(y, nextY) - 56,
        50,
        3,
      );
      x += gap;

      const platW = Math.round(steadyTileW * randRange(2.6, 3.4));
      const ground = addPlatform(world, {
        kind: 'steady',
        x,
        y: nextY,
        width: platW,
        height: 240,
        isGround: true,
      });

      // Patrolling Suncrest Hex Witch on the stone courtyard
      addWitchOnPlatform(world, ground, 0.7);

      // Optional upper bonus stone ledge for jumping over hex orbs
      const ledgeW = Math.round(steadyTileW * 1.15);
      const ledgeX = x + platW * 0.16;
      const ledgeY = nextY - 112;
      addPlatform(world, {
        kind: 'steady',
        x: ledgeX,
        y: ledgeY,
        width: ledgeW,
      });
      addGemArc(
        world,
        ledgeX + 28,
        ledgeX + ledgeW - 28,
        ledgeY - 42,
        24,
        3,
      );

      // Aerial Gale Ruin Wing patrolling above the courtyard exit
      if (chunkIdx >= 3 || Math.random() < 0.7) {
        addGaleBatInSky(world, x + platW * 0.78, ledgeY - 135, 135);
      }

      x += platW;
      y = nextY;
    }

    world.gen.frontierX = x;
    world.gen.lastGroundY = y;
    world.gen.chunkCount += 1;
  }

  // Midground parallax factor is 0.36; keep plenty of arches ahead of ultrawide screens
  ensureMidgroundProps(world, targetWorldX * 0.36 + 2400);
}

/**
 * Removes entities that have scrolled far behind the camera to keep endless runs fast.
 */
export function pruneWorldBehind(world: WorldEntities, minKeepX: number) {
  world.platforms = world.platforms.filter((p) => p.x + p.width > minKeepX);
  world.enemies = world.enemies.filter((e) => e.x + e.width > minKeepX && (e.alive || e.hurtTimer > 0));
  world.gems = world.gems.filter((g) => !g.collected && g.x + g.width > minKeepX);
  world.midgroundProps = world.midgroundProps.filter(
    (m) => m.worldX > minKeepX * 0.36 - 900,
  );
}
