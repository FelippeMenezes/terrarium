import type Phaser from 'phaser';
import type { Elevator, Layout } from '../../sim/aquarium/layout.ts';
import { TOILET } from '../../sim/furniture/index.ts';
import { dislikes, energyMood } from '../../sim/residents/mood.ts';
import { pregnant } from '../../sim/residents/romance.ts';
import type { Look, Resident } from '../../sim/types.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import { hiddenStrip, isInToilet, type Toilet } from '../mechanisms/toilets.ts';
import { CHARACTER_SCALE, CLIPS, type ExtraPart, FRAME_WIDTH, isExtra, ORIGIN_Y } from '../residents/characters.ts';
import type { Place, Project, ResidentMotion } from '../residents/ResidentMotion.ts';
import type { Carry } from '../scene/Carry.ts';
import { WALL_WIDTH } from '../scenery/rooms.ts';
import { CarriedPhoto } from './CarriedPhoto.ts';
import { cropToPipe, cropToPlace } from './crop.ts';
import { FoodDrawings } from './FoodDrawings.ts';
import { ImagePool } from './ImagePool.ts';
import { loadResidentSheet, shadowKey } from './residentSheet.ts';
import { ResidentSprite, type Sheets } from './ResidentSprite.ts';
import { SelectionOutline } from './SelectionOutline.ts';
import { TOILET_LAYER } from './ToiletDrawings.ts';

/** As folhas que o trabalho dele pede: as da sala e a da mesa, que serve ao depósito e ao ambiente clínico. */
const extraFor = ({ activity }: Resident): ExtraPart[] =>
  activity === 'storage' || activity === 'clinic' ? [activity, 'desk'] : activity === 'lab' || activity === 'factory' || activity === 'atelier' || activity === 'gym' || activity === 'range' || activity === 'cardio' || activity === 'circuit' ? [activity] : [];

/** Reds desenhados com imagens prontas, para PCs sem placa de vídeo. */
export class ResidentSprites {
  /** null = a imagem do Red ainda está carregando. */
  private readonly sprites = new Map<number, ResidentSprite | null>();
  /** Reds que esperam a folha de um jeito novo. */
  private readonly asking = new Set<number>();
  /** De quem já se pediram as fotos de grávida: antes da hora (true) ou para valer (false). */
  private readonly expecting = new Map<number, boolean>();
  private readonly outline: SelectionOutline;
  private readonly carried: CarriedPhoto;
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
    this.foods = new FoodDrawings(scene, layout, project);
    this.shadows = new ImagePool(scene);
    this.pools = [this.shadows, this.foods.images];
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

  /** Um Red, com a sombra, o contorno, e a comida que tiver. */
  private drawOne(motion: ResidentMotion, selected: boolean): void {
    const { resident, clip } = motion;
    const sprite = this.sprites.get(resident.id);
    if (sprite === undefined) void this.create(motion);
    if (!sprite?.update(selected)) return;
    this.keepLook(resident, sprite);
    this.keepMood(resident, sprite);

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
      this.drawShadow(sprite, pose, motion.screen, shaft);
    }
    if (selected) this.outline.draw(sprite, motion.screen, shaft);
    if (resident.meal) this.foods.drawMeal(resident.meal, motion, sprite);
  }

  /**
   * Sombra na parte fechada do cano. Pelas portas abertas se vê o próprio Red,
   * então a sombra é recortada para não cair sobre elas.
   */
  private drawShadow({ look, sheets }: ResidentSprite, frame: string, place: Place, shaft: Elevator): void {
    // Na frente do cano (20) e atrás da moldura do aquário (30).
    const shadow = this.takeShadow(shadowKey(look, sheets.energy.mood), frame, place).setDepth(21).setAlpha(0.5).setFlipX(false);
    cropToPipe(shadow, shaft, this.doors);
  }

  /** Uma sombra neste lugar, na pose de `frame`. */
  private takeShadow(key: string, frame: string, { x, y, scale }: Place): Phaser.GameObjects.Image {
    const shadow = this.shadows.take(key, frame).setOrigin(0.5, ORIGIN_Y).setPosition(x, y);
    return shadow.setScale((FRAME_WIDTH * CHARACTER_SCALE * scale) / shadow.width);
  }

  /** Quem está no banheiro: a sombra, e o contorno vermelho sob ela, só onde a garrafa e a porta o escondem. */
  private drawInToilet({ screen }: ResidentMotion, sprite: ResidentSprite, toilet: Toilet, selected: boolean): void {
    const { image, look, part, sheets } = sprite;
    const strip = hiddenStrip(toilet.open);
    const [from, to] = [strip.from, strip.to].map(
      (x) => this.project(toilet.x + x, toilet.floor, TOILET.depth, 0).x,
    ) as [number, number];
    if (selected) {
      this.outline.draw(sprite, { ...screen, from, to }, null)?.setDepth(TOILET_LAYER + 0.002).setAlpha(0.8);
    }
    const { textures } = this.scene;
    const own = shadowKey(look, part);
    // Nem toda foto tem silhueta: nas outras, serve a de quem está parado
    const shadow = (textures.exists(own) && textures.get(own).has(image.frame.name)
      ? this.takeShadow(own, image.frame.name, screen)
      : this.takeShadow(shadowKey(look, sheets.energy.mood), String(CLIPS.ride.start), screen)).setDepth(TOILET_LAYER + 0.003).setAlpha(0.68).setFlipX(image.flipX);
    cropToPlace(shadow, { ...screen, from, to }, null);
  }

  /** As imagens chegam aos poucos, e cada Red aparece quando a sua fica pronta. */
  private async create(motion: ResidentMotion): Promise<void> {
    const { resident } = motion;
    this.sprites.set(resident.id, null);
    try {
      const { look } = resident;
      const sheets = await this.loadSheets(resident, look);
      this.sprites.set(resident.id, new ResidentSprite(this.scene, motion, look, sheets));
    } catch (error) {
      console.error(`Não foi possível carregar a imagem de ${resident.name}`, error);
    }
  }

  /** As folhas de que todo Red precisa: a comum e a do jeito dele. */
  private async loadSheets(resident: Resident, look: Look): Promise<Sheets> {
    const mood = energyMood(resident);
    const [common, key] = await Promise.all([
      loadResidentSheet(this.scene, look, 'common'), loadResidentSheet(this.scene, look, mood),
    ]);
    return { common, energy: { mood, key }, dissatisfied: null, romance: null, storage: null, clinic: null, lab: null, desk: null, factory: null, atelier: null, gym: null, range: null, cardio: null, circuit: null };
  }

  /**
   * A roupa não muda durante o jogo, mas a barriga, sim. As fotos com ela são pedidas assim que o casal se forma: quando a
   * cortina se abrir, já estarão prontas.
   */
  private keepLook(resident: Resident, sprite: ResidentSprite): void {
    const { look, romance } = resident;
    const expecting = romance && look.gender === 'female' && !look.pregnant;
    if (look === sprite.look && !expecting) return;
    const wanted = expecting ? pregnant(look) : look;
    if (this.expecting.get(resident.id) === !!expecting) return;
    this.expecting.set(resident.id, !!expecting);
    // A do casal também: ela desce da cama já com a barriga
    const romantic = romance ? loadResidentSheet(this.scene, wanted, 'romance') : null;
    Promise.all([this.loadSheets(resident, wanted), romantic]).then(([sheets, key]) => {
      // As primeiras só ficam guardadas: quem as mostra é o pedido seguinte, já com o visual novo
      if (expecting) return;
      sprite.look = wanted;
      sprite.sheets = { ...sheets, romance: key };
    }).catch((error: unknown) => console.error(`Não foi possível mudar o visual de ${resident.name}`, error));
  }

  /**
   * Pede a folha que falta quando a energia muda o jeito dele, ou quando ele vai a um trabalho de que não gosta, ao depósito, ao ambiente clínico ou ao laboratório, ou forma um casal. Só para
   * quem está na tela: fotografar custa caro. Até ela chegar, segue com as que tem.
   */
  private keepMood(resident: Resident, sprite: ResidentSprite): void {
    const { sheets } = sprite;
    const mood = energyMood(resident);
    const willComplain = mood !== 'exhausted' && dislikes(resident);
    const part = mood !== sheets.energy.mood ? mood : willComplain && !sheets.dissatisfied ? 'dissatisfied'
      : resident.romance && !sheets.romance ? 'romance' : extraFor(resident).find((extra) => !sheets[extra]) ?? null;
    if (!part || this.asking.has(resident.id)) return;
    this.asking.add(resident.id);
    loadResidentSheet(this.scene, resident.look, part).then((key) => {
      this.asking.delete(resident.id);
      if (part === 'dissatisfied' || isExtra(part)) sprite.sheets = { ...sprite.sheets, [part]: key };
      else sprite.sheets = { ...sprite.sheets, energy: { mood: part, key } };
      // Se falhar, o número dele continua em `asking`, para não tentar de novo a cada quadro.
    }).catch((error: unknown) => console.error(`Não foi possível mudar o jeito de ${resident.name}`, error));
  }
}
