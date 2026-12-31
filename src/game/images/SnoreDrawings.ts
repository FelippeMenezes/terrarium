import type Phaser from 'phaser';
import { TILT } from '../residents/characters.ts';
import type { ResidentMotion } from '../residents/ResidentMotion.ts';
import { drawLetter, type Letter, letterAt, LETTERS, mouthOf, SNORE_ZOOM, snoreSide } from '../residents/snore.ts';
import { ImagePool } from './ImagePool.ts';
import { addPhotoFrom } from './photo.ts';

const LETTER_SHEET = 'snore';

/** O "z z z z" que sai da boca de quem dorme. O caminho das letras é o mesmo do 3D (snore.ts). */
export class SnoreDrawings {
  readonly images: ImagePool;
  /** Reaproveitada: `letterAt` escreve nela em vez de criar outra. */
  private readonly letter: Letter = { x: 0, y: 0, size: 0, turn: 0, alpha: 0 };

  constructor(private readonly scene: Phaser.Scene) {
    this.images = new ImagePool(scene);
    addPhotoFrom(scene, LETTER_SHEET, drawLetter(64));
  }

  /**
   * `depth`: a ordem de pintura do Red. As fotos são vistas um pouco de cima (TILT), e por isso a cabeça, lá no fundo,
   * aparece mais alta.
   */
  draw({ resident, clip, cycle, asleepSince, screen: { x, y, scale } }: ResidentMotion, depth: number): void {
    // De longe, as letras teriam um ou dois pixels
    if (this.scene.cameras.main.zoom < SNORE_ZOOM) return;
    const { letter } = this;
    const [aside, up, front] = mouthOf(resident.look, clip);
    const top = up * Math.cos(TILT) - front * Math.sin(TILT);
    for (let i = 0; i < LETTERS; i++) {
      if (!letterAt(letter, i, cycle, asleepSince, snoreSide(clip))) continue;
      const image = this.images.take(LETTER_SHEET);
      image.setPosition(x + (aside + letter.x) * scale, y - (top + letter.y) * scale).setRotation(letter.turn);
      image.setDisplaySize(letter.size * scale, letter.size * scale).setAlpha(letter.alpha);
      image.setDepth(depth + 0.001);
    }
  }
}
