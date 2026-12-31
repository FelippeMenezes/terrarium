import type Phaser from 'phaser';
import { createRandom } from '../../sim/random.ts';
import type { ResidentMotion } from '../residents/ResidentMotion.ts';
import { Footsteps, forceOf, pitchOf } from './footsteps.ts';
import { closeness, focus, INAUDIBLE, panOf } from './hearing.ts';
import { Speaker } from './Speaker.ts';
import { STEP_VARIANTS } from './stepFormat.ts';

/** Do pé ao meio do corpo: quem está no centro da tela é o Red, e não o chão. */
const BODY_MIDDLE = 45;

/** Os sons do jogo. A cada quadro, decide o que se ouve; o que não se ouviria nem chega ao sistema de som. */
export class Sounds {
  private readonly speaker = new Speaker();
  private readonly footsteps = new Footsteps();
  /** O sorteio daqui é só de som: não mexe no da simulação. */
  private readonly random = createRandom(1);
  private lastVariant = 0;

  /** `area`: o trecho do mapa na tela. `zoom`: pixels por unidade. `volume`: o do painel, de 0 a 1. */
  update(motions: Iterable<ResidentMotion>, area: Phaser.Geom.Rectangle, zoom: number, volume: number, delta: number): void {
    const near = volume > 0 ? closeness(zoom) : 0;
    const ready = this.speaker.update(near > INAUDIBLE, volume, delta);
    // De longe ou no mudo, nem se olha para os Reds: custo zero.
    if (!ready) return;
    for (const motion of motions) {
      if (this.footsteps.landed(motion)) this.step(motion, area, near);
    }
  }

  private step({ screen, clip, resident }: ResidentMotion, area: Phaser.Geom.Rectangle, near: number): void {
    const across = (screen.x - area.centerX) / (area.width / 2);
    const down = (screen.y - BODY_MIDDLE - area.centerY) / (area.height / 2);
    const loudness = near * focus(across, down) * forceOf(clip) * this.vary(0.12);
    if (loudness < INAUDIBLE) return;
    const { look } = resident;
    this.speaker.play(look.outfit.shoes.item, this.nextVariant(), loudness, panOf(across), pitchOf(look) * this.vary(0.05));
  }

  /** Um número perto de 1: ninguém pisa duas vezes igual. */
  private vary(amount: number): number {
    return 1 + (this.random() * 2 - 1) * amount;
  }

  /** Uma das gravações, nunca a mesma duas vezes seguidas. */
  private nextVariant(): number {
    this.lastVariant = (this.lastVariant + 1 + Math.floor(this.random() * (STEP_VARIANTS - 1))) % STEP_VARIANTS;
    return this.lastVariant;
  }
}
