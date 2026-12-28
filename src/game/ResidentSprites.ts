import type Phaser from 'phaser';
import { ELEVATORS } from '../sim/map';
import type { Resident } from '../sim/types';
import { CHARACTER_SCALE, CLIPS, FRAME_WIDTH, ORIGIN_Y } from './characters';
import type { Place, ResidentMotion } from './ResidentMotion';
import { loadOutline, loadResidentSheet, outlineKey, shadowKey } from './residentSheet';
import { cropToPlace, ResidentSprite } from './ResidentSprite';
import type { ElevatorDoors } from './ElevatorDoors';
import { NICHE_HALF, PIPE_RADIUS, STRIP_HALF } from './rooms';

/** Reds desenhados com imagens prontas, para PCs sem placa de vídeo. */
export class ResidentSprites {
  /** null = a imagem do Red ainda está carregando. */
  private readonly sprites = new Map<number, ResidentSprite | null>();
  /** Contorno do Red selecionado. Existe um só, refeito quando a seleção muda. */
  private outline: Phaser.GameObjects.Image | null = null;
  private outlineScale = 1;
  private wantedOutline: string | null = null;
  /** Sombras de quem está nos canos, reaproveitadas a cada quadro. */
  private readonly shadows: Phaser.GameObjects.Image[] = [];
  private usedShadows = 0;
  /** Andar de quem está sendo desenhado: diz quais portas escondem a silhueta. */
  private floor = 0;

  constructor(
    private readonly scene: Phaser.Scene, private readonly doors: ElevatorDoors,
  ) {}

  draw(motions: Iterable<ResidentMotion>, selectedId: number | null): void {
    this.outline?.setVisible(false);
    for (const shadow of this.shadows) shadow.setVisible(false);
    this.usedShadows = 0;
    for (const motion of motions) this.drawOne(motion, motion.resident.id === selectedId);
  }

  private drawOne(motion: ResidentMotion, selected: boolean): void {
    const { resident, clip } = motion;
    const sprite = this.sprites.get(resident.id);
    if (sprite === undefined) void this.create(motion);
    if (!sprite?.update(selected)) return;

    const { image } = sprite;
    this.floor = motion.floor;
    const shaft = ELEVATORS.find((center) => Math.abs(center - motion.x) < NICHE_HALF);
    if (shaft !== undefined) {
      // Quem só atravessa o cano usa a silhueta parada.
      const pose = clip === 'ride' ? image.frame.name : String(CLIPS.ride.start);
      this.drawShadow(resident, pose, motion.screen, shaft);
    }
    if (selected) this.drawOutline(resident, sprite, motion.screen, shaft);
  }

  /**
   * Sombra na parte fechada do cano. Pelas portas abertas se vê o próprio Red,
   * então a sombra é recortada para não cair sobre elas.
   */
  private drawShadow(resident: Resident, frame: string, { x, y, scale }: Place, shaft: number): void {
    let shadow = this.shadows[this.usedShadows];
    if (!shadow) {
      // Na frente do cano (20) e atrás da moldura do aquário (30).
      shadow = this.scene.add.image(0, 0, '__DEFAULT').setDepth(21).setAlpha(0.5);
      this.shadows.push(shadow);
    }
    this.usedShadows++;
    shadow.setTexture(shadowKey(resident.look, resident.personality), frame);
    shadow.setOrigin(0.5, ORIGIN_Y).setPosition(x, y).setVisible(true);
    shadow.setScale((FRAME_WIDTH * CHARACTER_SCALE * scale) / shadow.width);
    this.cropToStrip(shadow, shaft);
  }

  /** Mostra só a parte da imagem que está sobre a faixa fechada do cano ou sobre porta fechada. */
  private cropToStrip(image: Phaser.GameObjects.Image, shaft: number): void {
    const left = image.x - image.displayWidth / 2;
    const elevator = ELEVATORS.indexOf(shaft);
    const reach = (side: 0 | 1) =>
      this.doors.openness(elevator, Math.round(this.floor), side) > 0 ? STRIP_HALF : PIPE_RADIUS;
    const from = Math.max(left, shaft - reach(0));
    const to = Math.min(left + image.displayWidth, shaft + reach(1));
    if (to <= from) {
      image.setVisible(false);
      return;
    }
    image.setCrop((from - left) / image.scaleX, 0, (to - from) / image.scaleX, image.height);
  }

  private drawOutline(
    resident: Resident, { image, scale, edge }: ResidentSprite, place: Place, shaft: number | undefined,
  ): void {
    const key = outlineKey(resident.look, resident.personality);
    if (this.wantedOutline !== key) {
      this.wantedOutline = key;
      void this.createOutline(resident, key);
    }
    if (this.outline?.texture.key !== key) return;
    this.outline.setFrame(image.frame.name).setPosition(image.x, image.y);
    this.outline.setRotation(image.rotation);
    this.outline.setFlipX(image.flipX).setScale(this.outlineScale * scale).setVisible(true);
    // Dentro do cano, a silhueta amarela aparece sob a sombra, para não perdê-lo de vista.
    this.outline.setDepth(shaft === undefined ? image.depth - 0.001 : 20.5).setAlpha(shaft === undefined ? 1 : 0.8);
    if (shaft === undefined) cropToPlace(this.outline, place, edge);
    else this.cropToStrip(this.outline, shaft);
  }

  private async createOutline(resident: Resident, key: string): Promise<void> {
    try {
      const { scale, originY } = await loadOutline(
        this.scene, resident.look, resident.personality,
      );
      // Se a seleção mudou durante a espera, este contorno não serve mais.
      if (this.wantedOutline !== key) {
        if (this.outline?.texture.key !== key) this.scene.textures.remove(key);
        return;
      }
      const previous = this.outline;
      this.outline = this.scene.add.image(0, 0, key, 0).setOrigin(0.5, originY).setDepth(11);
      this.outlineScale = CHARACTER_SCALE / scale;
      this.outline.setVisible(false);
      if (previous) {
        const previousKey = previous.texture.key;
        previous.destroy();
        if (previousKey !== key) this.scene.textures.remove(previousKey);
      }
    } catch (error) {
      console.error(`Não foi possível criar o contorno de ${resident.name}`, error);
    }
  }

  /** As imagens chegam aos poucos, e cada Red aparece quando a sua fica pronta. */
  private async create(motion: ResidentMotion): Promise<void> {
    const { resident } = motion;
    this.sprites.set(resident.id, null);
    try {
      const sheet = await loadResidentSheet(this.scene, resident.look, resident.personality);
      this.sprites.set(resident.id, new ResidentSprite(this.scene, motion, sheet));
    } catch (error) {
      console.error(`Não foi possível carregar a imagem de ${resident.name}`, error);
    }
  }
}
