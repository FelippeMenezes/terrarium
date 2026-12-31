import type Phaser from 'phaser';
import type { Elevator, Layout } from '../../sim/aquarium/layout.ts';
import { TOILET } from '../../sim/furniture/index.ts';
import { type Outfit, PAJAMAS } from '../../sim/residents/wardrobe.ts';
import type { Look, Resident } from '../../sim/types.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import { hiddenStrip, isInToilet, type Toilet } from '../mechanisms/toilets.ts';
import { CHARACTER_SCALE, CLIPS, FRAME_WIDTH, ORIGIN_Y } from '../residents/characters.ts';
import type { Place, Project, ResidentMotion } from '../residents/ResidentMotion.ts';
import { isAsleep } from '../residents/snore.ts';
import type { Carry } from '../scene/Carry.ts';
import { WALL_WIDTH } from '../scenery/rooms.ts';
import { CarriedPhoto } from './CarriedPhoto.ts';
import { cropToPipe, cropToPlace } from './crop.ts';
import { FoodDrawings } from './FoodDrawings.ts';
import { ImagePool } from './ImagePool.ts';
import { affordable, loadResidentSheet, shadowKey } from './residentSheet.ts';
import { ResidentSprite } from './ResidentSprite.ts';
import { SelectionOutline } from './SelectionOutline.ts';
import { SnoreDrawings } from './SnoreDrawings.ts';
import { TOILET_LAYER } from './ToiletDrawings.ts';

/** O que alguém que vai trocar de roupa vestirá. */
const nextOutfit = ({ changing, dayOutfit }: Resident): Outfit => (changing === 'nightwear' ? PAJAMAS : dayOutfit);

/** Reds desenhados com imagens prontas, para PCs sem placa de vídeo. */
export class ResidentSprites {
  /** null = a imagem do Red ainda está carregando. */
  private readonly sprites = new Map<number, ResidentSprite | null>();
  /** O último visual da simulação que já foi pedido, e a última roupa do dia mostrada. */
  private readonly asked = new Map<number, { look: Look; day: Outfit | null }>();
  /** A roupa que cada um vai vestir no salto, já pedida. */
  private readonly expected = new Map<number, Outfit>();
  private readonly outline: SelectionOutline;
  private readonly carried: CarriedPhoto;
  private readonly snores: SnoreDrawings;
  private readonly foods: FoodDrawings;
  /** Sombras de quem está nos canos ou no banheiro. */
  private readonly shadows: ImagePool;
  /** Tudo o que é refeito a cada quadro com imagens reaproveitadas. */
  private readonly pools: ImagePool[];

  constructor(
    private readonly scene: Phaser.Scene, private readonly layout: Layout, private readonly doors: Doors,
    private readonly toilets: readonly Toilet[], private readonly project: Project,
  ) {
    this.outline = new SelectionOutline(scene, doors);
    this.carried = new CarriedPhoto(scene);
    this.snores = new SnoreDrawings(scene);
    this.foods = new FoodDrawings(scene, layout, project);
    this.shadows = new ImagePool(scene);
    this.pools = [this.shadows, this.snores.images, this.foods.images];
  }

  /** Desenha todos os que estão na tela. */
  draw(motions: ReadonlyMap<number, ResidentMotion>, selectedId: number | null): void {
    this.outline.hide();
    for (const pool of this.pools) pool.start();
    for (const motion of motions.values()) this.drawOne(motion, motion.resident.id === selectedId);
    this.foods.placePans();
    for (const pool of this.pools) pool.finish();
  }

  /** A imagem na ponta do cursor, enquanto o jogador carrega alguém. */
  drawCarried(carry: Carry | null): void {
    this.carried.draw(carry, (carry && this.sprites.get(carry.resident.id)) ?? null);
  }

  /** Um Red, com a sombra, o contorno, a comida e o "z z z" que tiver. */
  private drawOne(motion: ResidentMotion, selected: boolean): void {
    const { resident, clip } = motion;
    const sprite = this.sprites.get(resident.id);
    if (sprite === undefined) void this.create(motion);
    else if (sprite && this.asked.get(resident.id)!.look !== resident.look) void this.change(resident, sprite);
    if (resident.changing && this.expected.get(resident.id) !== nextOutfit(resident)) this.expect(resident);
    if (!sprite?.update(selected)) return;

    const { image } = sprite;
    const toilet = isInToilet(resident, motion.depth)
      ? this.toilets.find(({ x, floor }) => floor === resident.targetFloor && Math.abs(x - resident.targetX) < 1) : undefined;
    if (toilet) {
      this.drawInToilet(motion, sprite, toilet, selected);
      return;
    }
    const shaft = this.layout.elevatorAt(motion.x, Math.round(motion.floor), WALL_WIDTH / 2);
    if (shaft) {
      // Quem só atravessa o cano usa a silhueta parada.
      const pose = clip === 'ride' ? image.frame.name : String(CLIPS.ride.start);
      this.drawShadow(resident, sprite.look, pose, motion.screen, shaft);
    }
    if (selected) this.outline.draw(resident, sprite, motion.screen, shaft);
    if (resident.meal) this.foods.drawMeal(resident.meal, motion, sprite);
    if (isAsleep(clip)) this.snores.draw(motion, image.depth);
  }

  /**
   * Sombra na parte fechada do cano. Pelas portas abertas se vê o próprio Red,
   * então a sombra é recortada para não cair sobre elas.
   */
  private drawShadow({ personality }: Resident, look: Look, frame: string, place: Place, shaft: Elevator): void {
    // Na frente do cano (20) e atrás da moldura do aquário (30).
    const shadow = this.takeShadow(shadowKey(look, personality), frame, place).setDepth(21).setAlpha(0.5).setFlipX(false);
    cropToPipe(shadow, shaft, this.doors);
  }

  /** Uma sombra neste lugar, na pose de `frame`. */
  private takeShadow(key: string, frame: string, { x, y, scale }: Place): Phaser.GameObjects.Image {
    const shadow = this.shadows.take(key, frame).setOrigin(0.5, ORIGIN_Y).setPosition(x, y);
    return shadow.setScale((FRAME_WIDTH * CHARACTER_SCALE * scale) / shadow.width);
  }

  /** Quem está no banheiro: a sombra, e o contorno vermelho sob ela, só onde a garrafa e a porta o escondem. */
  private drawInToilet({ resident, screen }: ResidentMotion, sprite: ResidentSprite, toilet: Toilet, selected: boolean): void {
    const { image, look } = sprite;
    const strip = hiddenStrip(toilet.open);
    const [from, to] = [strip.from, strip.to].map(
      (x) => this.project(toilet.x + x, toilet.floor, TOILET.depth, 0).x,
    ) as [number, number];
    if (selected) {
      this.outline.draw(resident, sprite, { ...screen, from, to }, null)?.setDepth(TOILET_LAYER + 0.002).setAlpha(0.8);
    }
    const key = shadowKey(look, resident.personality);
    const frame = this.scene.textures.get(key).has(image.frame.name) ? image.frame.name : String(CLIPS.ride.start);
    const shadow = this.takeShadow(key, frame, screen).setDepth(TOILET_LAYER + 0.003).setAlpha(0.68).setFlipX(image.flipX);
    cropToPlace(shadow, { ...screen, from, to }, null);
  }

  /** As imagens chegam aos poucos, e cada Red aparece quando a sua fica pronta. */
  private async create(motion: ResidentMotion): Promise<void> {
    const { resident } = motion;
    this.sprites.set(resident.id, null);
    try {
      const look = this.ask(resident);
      const sheet = await loadResidentSheet(this.scene, look, resident.personality);
      this.sprites.set(resident.id, new ResidentSprite(this.scene, motion, look, sheet));
    } catch (error) {
      console.error(`Não foi possível carregar a imagem de ${resident.name}`, error);
    }
  }

  /** Trocou de roupa. Até as fotos novas ficarem prontas, segue com as antigas. */
  private async change(resident: Resident, sprite: ResidentSprite): Promise<void> {
    const wanted = resident.look;
    try {
      const look = this.ask(resident);
      const sheet = await loadResidentSheet(this.scene, look, resident.personality);
      // Em um PC lento, ele pode já ter trocado outra vez.
      if (this.asked.get(resident.id)!.look === wanted) sprite.wear(look, sheet);
    } catch (error) {
      console.error(`Não foi possível trocar a roupa de ${resident.name}`, error);
    }
  }

  /** Fotografa a próxima roupa antes da troca, para ela aparecer no meio do salto, e não depois. */
  private expect(resident: Resident): void {
    const { id, look, personality } = resident;
    const outfit = nextOutfit(resident);
    this.expected.set(id, outfit);
    const shown = affordable({ ...look, outfit }, personality, this.asked.get(id)?.day ?? null);
    loadResidentSheet(this.scene, shown, personality)
      .catch((error: unknown) => console.error(`Não foi possível preparar a roupa de ${resident.name}`, error));
  }

  /** Anota o visual pedido e devolve o que será mostrado: ver `affordable`. */
  private ask({ id, look, personality }: Resident): Look {
    const day = this.asked.get(id)?.day ?? null;
    const shown = affordable(look, personality, day);
    this.asked.set(id, { look, day: shown.outfit.cap ? day : shown.outfit });
    return shown;
  }
}
