import type Phaser from 'phaser';
import {
  CHARACTER_SCALE, CLIPS, FRAME_WIDTH, LIE_HIP, LIE_ROLL, LIE_SHIFT, lieFall, ORIGIN_Y,
} from './characters';
import type { Place, ResidentMotion } from './ResidentMotion';
import { floorY } from './rooms';

/** Duração da fusão entre uma animação e outra, em milissegundos. */
const FADE = 150;
/** Ao inverter a direção, passa este tempo de frente: ninguém vira do avesso num instante. */
const TURN = 120;

interface Drawn { frame: number; flipX: boolean }

/** Um Red desenhado com imagens. Ver ResidentSprites. */
export class ResidentSprite {
  readonly image: Phaser.GameObjects.Image;
  /** Tamanho na tela, conforme a distância: 1 = junto ao vidro. */
  scale = 1;
  /** Altura da borda do piso, quando ela pode esconder o Red. */
  edge: number | null = null;

  /** Segunda imagem, com a pose anterior, só enquanto há fusão. */
  private ghost: Phaser.GameObjects.Image | null = null;
  private previous: Drawn | null = null;
  private last: Drawn | null = null;
  private clip: ResidentMotion['clip'] | null = null;
  private changedAt = 0;
  private turnedAt = -Infinity;
  private facesLeft = false;

  constructor(
    private readonly scene: Phaser.Scene, private readonly motion: ResidentMotion, sheet: string,
  ) {
    this.image = scene.add.image(0, 0, sheet, 0).setOrigin(0.5, ORIGIN_Y);
  }

  /** Devolve false, sem gastar mais nada, quando o Red está fora da tela. */
  update(selected: boolean): boolean {
    const { image, motion } = this;
    this.ghost?.setVisible(false);
    image.setVisible(motion.visible);
    if (!motion.visible) {
      this.previous = null;
      this.last = null;
      return false;
    }
    const { depth, screen: { x, y, scale } } = motion;
    this.scale = scale;
    this.edge = depth > 0 ? floorY(motion.floor) : null;
    // Quem está mais perto do vidro cobre quem está atrás. No empate, ganha o selecionado.
    image.setDepth(10 - depth / 100 + (selected ? 0.002 : 0));

    const now = this.scene.time.now;
    this.face(now);
    const clip = motion.clip === 'walk' && now - this.turnedAt < TURN ? 'toward' : motion.clip;
    const { start, length } = CLIPS[clip];
    const lying = clip === 'lie';
    const index = lying
      ? Math.round(motion.cycle * (length - 1)) : Math.floor((motion.cycle % 1) * length);
    if (clip !== this.clip) {
      this.clip = clip;
      this.previous = this.last;
      this.changedAt = now;
    } else if (now - this.changedAt >= FADE) {
      this.previous = null;
    }

    // Deitado, o desenho não pode ser espelhado: o travesseiro fica à esquerda.
    image.setFrame(start + index).setFlipX(this.facesLeft && !lying && clip !== 'sleep');
    image.setPosition(x, y).setScale((FRAME_WIDTH * CHARACTER_SCALE * scale) / image.width);
    image.setRotation(0);
    if (lying) this.tilt(motion.cycle, index / (length - 1));
    cropToPlace(image, this.motion.screen, this.edge);
    if (this.previous) this.drawGhost(this.previous, 1 - (now - this.changedAt) / FADE);
    this.last = { frame: start + index, flipX: image.flipX };
    return true;
  }

  private face(now: number): void {
    const { x, previousX } = this.motion.resident;
    if (x === previousX || x < previousX === this.facesLeft) return;
    this.facesLeft = x < previousX;
    this.turnedAt = now;
  }

  /**
   * Completa o tombo entre dois quadros: gira a imagem, em volta do quadril, o que falta
   * do quadro desenhado (`drawn`) até o ponto exato do movimento (`exact`).
   */
  private tilt(exact: number, drawn: number): void {
    const unit = CHARACTER_SCALE * this.scale;
    const [to, from] = [lieFall(exact), lieFall(drawn)];
    const angle = (from - to) * LIE_ROLL;
    const hip = { x: from * LIE_SHIFT * unit, y: -LIE_HIP * unit };
    this.image.setRotation(angle);
    this.image.x += to * LIE_SHIFT * unit - (hip.x * Math.cos(angle) - hip.y * Math.sin(angle));
    this.image.y += hip.y - (hip.x * Math.sin(angle) + hip.y * Math.cos(angle));
  }

  private drawGhost({ frame, flipX }: Drawn, alpha: number): void {
    const { image } = this;
    const ghost = this.ghost ??= this.scene.add.image(0, 0, image.texture.key).setOrigin(0.5, ORIGIN_Y);
    ghost.setFrame(frame).setFlipX(flipX).setAlpha(alpha).setVisible(true);
    ghost.setPosition(image.x, image.y).setScale(image.scaleX).setDepth(image.depth + 0.0005);
    cropToPlace(ghost, this.motion.screen, this.edge);
  }
}

/**
 * Visto de baixo, quem está no fundo da sala fica em parte escondido pela borda do piso; e
 * quem passa por uma porta, pela parede. As fotos não têm profundidade, então o corte é aqui.
 */
export function cropToPlace(
  image: Phaser.GameObjects.Image, { from = -Infinity, to = Infinity }: Place, edge: number | null,
): void {
  const start = image.x - image.displayWidth * image.originX;
  const left = Math.max(0, (from - start) / image.scaleX);
  const right = Math.min(image.width, (to - start) / image.scaleX);
  // Folga para a sombra dos pés, que passa um pouco do chão.
  const visible = edge === null ? Infinity
    : (edge + 4 - (image.y - image.displayHeight * image.originY)) / image.scaleY;
  // Deitado, a imagem está girada, e longe de qualquer parede.
  if (image.rotation !== 0 || (left === 0 && right === image.width && visible >= image.height)) image.setCrop();
  else image.setCrop(left, 0, Math.max(0, right - left), Math.max(0, Math.min(image.height, visible)));
}
