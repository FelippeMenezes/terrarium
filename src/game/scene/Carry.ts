import type { Resident } from '../../sim/types.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';

/** Altura em que o cursor segura o Red, em unidades dele, a partir dos pés: perto do topo da cabeça. */
export const GRIP = 60;
/** De longe um Red teria poucos pixels. A imagem carregada nunca fica menor que isto, em pixels da tela. */
const LEAST_HEIGHT = 90;

/** Pêndulo: força que o traz de volta, freio, quanto a velocidade o inclina e até onde. */
const PULL = 0.00011;
const BRAKE = 0.0055;
const DRAG = 0.55;
const MOST = 0.75;
/** Passo máximo da conta, em milissegundos: uma travada do jogo não pode disparar o balanço. */
const STEP = 16;

/**
 * A imagem vermelha de um Red, na ponta do cursor, enquanto o jogador escolhe para onde mandá-lo. É só
 * desenho: o Red de verdade segue com o que estava fazendo até ela ser solta.
 */
export class Carry {
  /** Onde o cursor segura, em unidades do mapa. */
  x = 0;
  y = 0;
  /** Tamanho em relação a um Red junto ao vidro. */
  scale = 1;
  /** Balanço, em radianos. Positivo: no sentido do relógio, com os pés para a esquerda. */
  angle = 0;
  /** Há uma sala aberta embaixo do cursor. */
  welcome = false;
  /** Tempo desde que foi pego, em milissegundos. */
  age = 0;
  private spin = 0;
  private screenX: number | null = null;

  constructor(readonly resident: Resident) {}

  /** Altura dos pés no mapa, para baixo. */
  get feet(): number {
    return this.y + GRIP * CHARACTER_SCALE * this.scale;
  }

  /** `screenX`: cursor, em pixels. `zoom`: pixels por unidade do mapa. */
  update(delta: number, x: number, y: number, screenX: number, zoom: number): void {
    this.x = x;
    this.y = y;
    this.age += delta;
    this.scale = Math.max(1, LEAST_HEIGHT / (GRIP * CHARACTER_SCALE * zoom));
    // O balanço segue a mão, e não o mapa: a câmera anda sozinha perto das bordas.
    const speed = delta > 0 ? (screenX - (this.screenX ?? screenX)) / delta : 0;
    this.screenX = screenX;
    const lean = Math.max(-MOST, Math.min(MOST, speed * DRAG));
    for (let left = Math.min(delta, 100); left > 0; left -= STEP) {
      const step = Math.min(left, STEP);
      this.spin += ((lean - this.angle) * PULL - this.spin * BRAKE) * step;
      this.angle += this.spin * step;
    }
  }
}
