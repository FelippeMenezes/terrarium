import type Phaser from 'phaser';
import type { Elevator } from '../../sim/aquarium/layout.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import { CHARACTER_SCALE, type SheetPart } from '../residents/characters.ts';
import type { Place } from '../residents/ResidentMotion.ts';
import { cropToPipe, cropToPlace } from './crop.ts';
import { loadOutline, type Outline, outlineKey } from './residentSheet.ts';
import type { ResidentSprite } from './ResidentSprite.ts';

/** O contorno vermelho do Red selecionado. Existe um só, refeito quando a seleção ou a roupa muda. */
export class SelectionOutline {
  private image: Phaser.GameObjects.Image | null = null;
  /** De quem é: a forma dele, sem a folha. */
  private owner = '';
  /** Os contornos dele, um por folha de fotos. null: ainda sendo desenhado. */
  private readonly outlines = new Map<string, Outline | null>();

  constructor(private readonly scene: Phaser.Scene, private readonly doors: Doors) {}

  /** Some com ele. É chamado no começo de cada quadro. */
  hide(): void {
    this.image?.setVisible(false);
  }

  /** Põe o contorno atrás do Red. `shaft`: o cano em que ele está. Devolve a imagem, se já estiver pronta. */
  draw(sprite: ResidentSprite, place: Place, shaft: Elevator | null): Phaser.GameObjects.Image | null {
    const { image, scale, edge, look, part } = sprite;
    const owner = outlineKey(look, 'common');
    if (owner !== this.owner) {
      this.owner = owner;
      this.clear();
    }
    const key = outlineKey(look, part);
    const outline = this.outlines.get(key);
    if (outline === undefined) void this.create(sprite, part, key);
    if (!outline) return null;
    this.image ??= this.scene.add.image(0, 0, key).setDepth(11);
    if (this.image.texture.key !== key) this.image.setTexture(key);
    this.image.setFrame(image.frame.name).setOrigin(0.5, outline.originY).setPosition(image.x, image.y);
    this.image.setFlipX(image.flipX).setScale((CHARACTER_SCALE / outline.scale) * scale).setVisible(true);
    // Dentro do cano, a silhueta vermelha aparece sob a sombra, para não perdê-lo de vista.
    this.image.setDepth(shaft ? 20.5 : image.depth - 0.001).setAlpha(shaft ? 0.8 : 1);
    if (shaft) cropToPipe(this.image, shaft, this.doors);
    else cropToPlace(this.image, place, edge);
    return this.image;
  }

  /** Libera a memória dos contornos de quem deixou de estar selecionado. */
  private clear(): void {
    // A imagem não pode ficar com uma textura apagada
    this.image?.destroy();
    this.image = null;
    for (const [key, outline] of this.outlines) if (outline) this.scene.textures.remove(key);
    this.outlines.clear();
  }

  /** Pinta o contorno de uma das folhas deste Red. */
  private async create({ look }: ResidentSprite, part: SheetPart, key: string): Promise<void> {
    this.outlines.set(key, null);
    try {
      const outline = await loadOutline(this.scene, look, part);
      if (this.outlines.has(key)) this.outlines.set(key, outline);
      // A seleção mudou durante a espera: este contorno não serve mais.
      else this.scene.textures.remove(key);
    } catch (error) {
      console.error('Não foi possível criar o contorno da seleção', error);
    }
  }
}
