export interface SpriteActionConfig {
  imageUrl: string;
  totalFrames: number;
  startFrame?: number;
  frameWidth: number;
  frameHeight: number;
  fps: number;
  loop?: boolean;
}

export interface SpriteAnimationState {
  currentAction: string;
  currentFrame: number;
  timer: number;
}

export class SpriteRenderer {
  private configs: Record<string, SpriteActionConfig>;

  constructor(configs: Record<string, SpriteActionConfig>) {
    this.configs = configs;
  }

  /**
   * Advances the animation state based on delta time (seconds).
   */
  getNextState(
    currentState: SpriteAnimationState,
    deltaTime: number,
  ): SpriteAnimationState {
    const config = this.configs[currentState.currentAction];
    if (!config) return currentState;
    if (config.totalFrames <= 1) {
      if (currentState.currentFrame === 0 && currentState.timer === 0) {
        return currentState;
      }
      return {...currentState, currentFrame: 0, timer: 0};
    }

    const nextState = {...currentState};
    nextState.timer += deltaTime;
    const frameDuration = 1 / config.fps;

    if (nextState.timer >= frameDuration) {
      const framesToAdvance = Math.floor(nextState.timer / frameDuration);
      nextState.timer %= frameDuration;
      const rawNext = nextState.currentFrame + framesToAdvance;
      if (config.loop === false && rawNext >= config.totalFrames) {
        nextState.currentFrame = config.totalFrames - 1;
      } else {
        nextState.currentFrame = rawNext % config.totalFrames;
      }
    }
    return nextState;
  }

  /**
   * Draws the current frame of the spritesheet to the canvas.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    state: SpriteAnimationState,
    x: number,
    y: number,
    width: number,
    height: number,
    loadedImages: Record<string, HTMLImageElement | null>,
  ) {
    const config = this.configs[state.currentAction];
    if (!config) return;

    const img = loadedImages[config.imageUrl];

    if (!img || !img.complete || img.naturalWidth === 0) {
      ctx.fillStyle = '#2CE8F5';
      ctx.fillRect(x, y, width, height);
      return;
    }

    const framesPerRow = Math.max(1, Math.floor(img.naturalWidth / config.frameWidth));
    const safeFrame = Math.max(
      0,
      Math.min(config.totalFrames - 1, state.currentFrame),
    );
    const frameIndex = (config.startFrame ?? 0) + safeFrame;
    const sourceX = (frameIndex % framesPerRow) * config.frameWidth;
    const sourceY = Math.floor(frameIndex / framesPerRow) * config.frameHeight;

    ctx.drawImage(
      img,
      sourceX,
      sourceY,
      config.frameWidth,
      config.frameHeight,
      x,
      y,
      width,
      height,
    );
  }
}
