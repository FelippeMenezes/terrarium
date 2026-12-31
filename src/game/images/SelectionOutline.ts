import type Phaser from 'phaser';
import type { Elevator } from '../../sim/aquarium/layout.ts';
import type { Look, Resident } from '../../sim/types.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import type { Place } from '../residents/ResidentMotion.ts';
import { cropToPipe, cropToPlace } from './crop.ts';
import { loadOutline, outlineKey } from './residentSheet.ts';
import type { ResidentSprite } from './ResidentSprite.ts';

/** O contorno vermelho do Red selecionado. Existe um só, refeito quando a seleção muda. */
export class SelectionOutline {
  private image: Phaser.GameObjects.Image | null = null;
  private imageScale = 1;
  /** O contorno pedido por último, que pode ainda não estar pronto. */
  private wanted: string | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly doors: Doors) {}

  /** Some com ele. É chamado no começo de cada quadro. */
  hide(): void {
    this.image?.setVisible(false);
  }

  /** Põe o contorno atrás do Red. `shaft`: o cano em que ele está. Devolve a imagem, se já estiver pronta. */
  draw(
    resident: Resident, { image, scale, edge, look }: ResidentSprite, place: Place, shaft: Elevator | null,
  ): Phaser.GameObjects.Image | null {
    const key = outlineKey(look, resident.personality);
    if (this.wanted !== key) {
      this.wanted = key;
      void this.create(resident, look, key);
    }
    // Ainda sendo desenhado
    if (this.image?.texture.key !== key) return null;
    this.image.setFrame(image.frame.name).setPosition(image.x, image.y);
    this.image.setFlipX(image.flipX).setScale(this.imageScale * scale).setVisible(true);
    // Dentro do cano, a silhueta vermelha aparece sob a sombra, para não perdê-lo de vista.
    this.image.setDepth(shaft ? 20.5 : image.depth - 0.001).setAlpha(shaft ? 0.8 : 1);
    if (shaft) cropToPipe(this.image, shaft, this.doors);
    else cropToPlace(this.image, place, edge);
    return this.image;
  }

  /** Pinta o contorno deste Red e troca o anterior por ele. */
  private async create(resident: Resident, look: Look, key: string): Promise<void> {
    try {
      const { scale, originY } = await loadOutline(this.scene, look, resident.personality);
      // Se a seleção mudou durante a espera, este contorno não serve mais.
      if (this.wanted !== key) {
        if (this.image?.texture.key !== key) this.scene.textures.remove(key);
        return;
      }
      const previous = this.image;
      this.image = this.scene.add.image(0, 0, key, 0).setOrigin(0.5, originY).setDepth(11);
      this.imageScale = CHARACTER_SCALE / scale;
      this.image.setVisible(false);
      if (previous) {
        const previousKey = previous.texture.key;
        previous.destroy();
        if (previousKey !== key) this.scene.textures.remove(previousKey);
      }
    } catch (error) {
      console.error(`Não foi possível criar o contorno de ${resident.name}`, error);
    }
  }
}
