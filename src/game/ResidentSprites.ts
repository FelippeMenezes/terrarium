import type Phaser from 'phaser';
import type { Elevator, Layout } from '../sim/layout';
import type { Food } from '../sim/food';
import type { Look, Resident } from '../sim/types';
import { type Outfit, PAJAMAS } from '../sim/wardrobe';
import { type Carry, GRIP } from './Carry';
import {
  CARRIED_ALPHA, CHARACTER_SCALE, CLIPS, frameAt, frameTime, FRAME_HEIGHT, FRAME_WIDTH, GROUND, ORIGIN_Y, SELECTION_COLOR, TILT,
} from './characters';
import { type Stove, stovesOf } from './Kitchen';
import { KITCHEN, KITCHEN_POSTS, TOILET } from '../sim/furniture';
import type { Place, Project, ResidentMotion } from './ResidentMotion';
import { affordable, foodKey, loadFoods, loadOutline, loadResidentSheet, outlineKey, PAN_KEY, shadowKey } from './residentSheet';
import { cropToPlace, ResidentSprite } from './ResidentSprite';
import type { Doors } from './Doors';
import { hiddenStrip, isInToilet, type Toilet } from './Toilet';
import { TOILET_LAYER } from './ToiletDrawings';
import { figureOf } from './poses';
import { handsAt } from './hands';
import { PIPE_RADIUS, STRIP_HALF, WALL_WIDTH } from './rooms';
import { drawLetter, isAsleep, type Letter, letterAt, LETTERS, mouthOf, SNORE_ZOOM, snoreSide } from './snore';

const LETTER_SHEET = 'snore';
const CARRIED_SHEET = 'carried';
/** Quanto menor a profundidade, mais na frente. */
const PAN_DEPTH = 10 - KITCHEN.pan.depth / 100;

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
  /** Contorno do Red selecionado. Existe um só, refeito quando a seleção muda. */
  private outline: Phaser.GameObjects.Image | null = null;
  private outlineScale = 1;
  private wantedOutline: string | null = null;
  private carried: Phaser.GameObjects.Image | null = null;
  /** De qual vez que foi pego é a imagem já pintada. */
  private painted: Carry | null = null;
  /** Sombras de quem está nos canos, reaproveitadas a cada quadro. */
  private readonly shadows: Phaser.GameObjects.Image[] = [];
  private usedShadows = 0;
  /** Os "z z z z" de quem dorme, também reaproveitados. */
  private readonly letters: Phaser.GameObjects.Image[] = [];
  private usedLetters = 0;
  /** As comidas nas mãos, também. */
  private readonly meals: Phaser.GameObjects.Image[] = [];
  private usedMeals = 0;
  private readonly stoves: Stove[];
  private pansPlaced = false;
  private readonly letter: Letter = { x: 0, y: 0, size: 0, turn: 0, alpha: 0 };

  constructor(
    private readonly scene: Phaser.Scene, private readonly layout: Layout, private readonly doors: Doors,
    private readonly toilets: Toilet[], private readonly project: Project,
  ) {
    this.stoves = stovesOf(layout);
    scene.textures.addCanvas(LETTER_SHEET, drawLetter(64));
    loadFoods(scene).catch((error: unknown) => console.error('Não foi possível carregar as comidas', error));
  }

  draw(motions: ReadonlyMap<number, ResidentMotion>, selectedId: number | null): void {
    this.outline?.setVisible(false);
    for (const shadow of this.shadows) shadow.setVisible(false);
    this.usedShadows = 0;
    this.usedLetters = 0;
    this.usedMeals = 0;
    for (const motion of motions.values()) this.drawOne(motion, motion.resident.id === selectedId);
    this.placePans();
    for (let i = this.usedLetters; i < this.letters.length; i++) this.letters[i]!.setVisible(false);
    for (let i = this.usedMeals; i < this.meals.length; i++) this.meals[i]!.setVisible(false);
  }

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
    if (selected) this.drawOutline(resident, sprite, motion.screen, shaft);
    if (resident.meal) this.drawMeal(resident.meal, motion, sprite);
    if (isAsleep(clip) && this.scene.cameras.main.zoom >= SNORE_ZOOM) this.drawSnore(motion, image.depth);
  }

  /** As frigideiras, sempre em cima da chapa: basta pô-las uma vez. */
  private placePans(): void {
    // A foto chega um pouco depois de o jogo abrir
    if (this.pansPlaced || !this.scene.textures.exists(PAN_KEY)) return;
    this.pansPlaced = true;
    for (const { x, floor } of this.stoves) {
      const place = this.project(x, floor, KITCHEN_POSTS.stove.depth, 0);
      const pan = this.scene.add.image(place.x, place.y, PAN_KEY).setOrigin(0.5, ORIGIN_Y);
      pan.setScale((FRAME_WIDTH * CHARACTER_SCALE * place.scale) / pan.width).setDepth(PAN_DEPTH);
    }
  }

  /** A comida não vai gravada na foto: seriam seis folhas por Red. Entra por cima, onde estão as mãos naquele quadro. */
  private drawMeal(meal: Food, { resident, cycle, screen: { x, y, scale } }: ResidentMotion, { clip, image, look }: ResidentSprite): void {
    const key = foodKey(meal, resident.cooked);
    if (!clip || !this.scene.textures.exists(key)) return;
    const held = handsAt(clip, frameTime(clip, frameAt(clip, cycle)), resident.personality, figureOf(look));
    if (!held) return;
    let food = this.meals[this.usedMeals];
    if (!food) this.meals.push(food = this.scene.add.image(0, 0, key));
    this.usedMeals++;
    const size = CHARACTER_SCALE * scale;
    food.setTexture(key).setVisible(true).setScale((FRAME_WIDTH * size) / food.width);
    food.setPosition(x + (image.flipX ? -held.x : held.x) * size, y - held.y * size);
    // De costas, o corpo esconde a comida
    food.setDepth(image.depth + (held.front ? 0.001 : -0.001));
  }

  /** As fotos são vistas um pouco de cima (TILT), e por isso a cabeça, lá no fundo, aparece mais alta. */
  private drawSnore({ resident, clip, cycle, asleepSince, screen: { x, y, scale } }: ResidentMotion, depth: number): void {
    const { letter } = this;
    const [aside, up, front] = mouthOf(resident.look, clip);
    const top = up * Math.cos(TILT) - front * Math.sin(TILT);
    for (let i = 0; i < LETTERS; i++) {
      if (!letterAt(letter, i, cycle, asleepSince, snoreSide(clip))) continue;
      let image = this.letters[this.usedLetters];
      if (!image) this.letters.push(image = this.scene.add.image(0, 0, LETTER_SHEET));
      this.usedLetters++;
      image.setPosition(x + (aside + letter.x) * scale, y - (top + letter.y) * scale).setRotation(letter.turn);
      image.setDisplaySize(letter.size * scale, letter.size * scale).setAlpha(letter.alpha);
      image.setDepth(depth + 0.001).setVisible(true);
    }
  }

  /**
   * Sombra na parte fechada do cano. Pelas portas abertas se vê o próprio Red,
   * então a sombra é recortada para não cair sobre elas.
   */
  private drawShadow({ personality }: Resident, look: Look, frame: string, place: Place, shaft: Elevator): void {
    // Na frente do cano (20) e atrás da moldura do aquário (30).
    this.cropToStrip(this.takeShadow(shadowKey(look, personality), frame, place).setDepth(21).setAlpha(0.5).setFlipX(false), shaft);
  }

  private takeShadow(key: string, frame: string, { x, y, scale }: Place): Phaser.GameObjects.Image {
    let shadow = this.shadows[this.usedShadows];
    if (!shadow) {
      shadow = this.scene.add.image(0, 0, '__DEFAULT');
      this.shadows.push(shadow);
    }
    this.usedShadows++;
    shadow.setTexture(key, frame);
    shadow.setOrigin(0.5, ORIGIN_Y).setPosition(x, y).setVisible(true);
    shadow.setScale((FRAME_WIDTH * CHARACTER_SCALE * scale) / shadow.width);
    return shadow;
  }

  /** Quem está no banheiro: a sombra, e o contorno vermelho sob ela, só onde a garrafa e a porta o escondem. */
  private drawInToilet({ resident, screen }: ResidentMotion, sprite: ResidentSprite, toilet: Toilet, selected: boolean): void {
    const { image, look } = sprite;
    const strip = hiddenStrip(toilet.open);
    const [from, to] = [strip.from, strip.to].map((x) => this.project(toilet.x + x, toilet.floor, TOILET.depth, 0).x) as [number, number];
    if (selected) {
      this.drawOutline(resident, sprite, { ...screen, from, to }, null);
      this.outline?.setDepth(TOILET_LAYER + 0.002).setAlpha(0.8);
    }
    const key = shadowKey(look, resident.personality);
    const frame = this.scene.textures.get(key).has(image.frame.name) ? image.frame.name : String(CLIPS.ride.start);
    const shadow = this.takeShadow(key, frame, screen).setDepth(TOILET_LAYER + 0.003).setAlpha(0.68).setFlipX(image.flipX);
    cropToPlace(shadow, { ...screen, from, to }, null);
  }

  /** Mostra só a parte da imagem que está sobre a faixa fechada do cano ou sobre porta fechada. */
  private cropToStrip(image: Phaser.GameObjects.Image, shaft: Elevator): void {
    const left = image.x - image.displayWidth / 2;
    // As portas do andar dizem que parte do cano esconde a silhueta.
    const reach = (side: 0 | 1) => (this.doors.openness(shaft.doors[side]) > 0 ? STRIP_HALF : PIPE_RADIUS);
    const from = Math.max(left, shaft.x - reach(0));
    const to = Math.min(left + image.displayWidth, shaft.x + reach(1));
    if (to <= from) {
      image.setVisible(false);
      return;
    }
    image.setCrop((from - left) / image.scaleX, 0, (to - from) / image.scaleX, image.height);
  }

  private drawOutline(
    resident: Resident, { image, scale, edge, look }: ResidentSprite, place: Place, shaft: Elevator | null,
  ): void {
    const key = outlineKey(look, resident.personality);
    if (this.wantedOutline !== key) {
      this.wantedOutline = key;
      void this.createOutline(resident, look, key);
    }
    if (this.outline?.texture.key !== key) return;
    this.outline.setFrame(image.frame.name).setPosition(image.x, image.y);
    this.outline.setFlipX(image.flipX).setScale(this.outlineScale * scale).setVisible(true);
    // Dentro do cano, a silhueta vermelha aparece sob a sombra, para não perdê-lo de vista.
    this.outline.setDepth(shaft ? 20.5 : image.depth - 0.001).setAlpha(shaft ? 0.8 : 1);
    if (shaft) this.cropToStrip(this.outline, shaft);
    else cropToPlace(this.outline, place, edge);
  }

  /** A imagem que o cursor carrega: a foto do Red pendurado, pintada toda de vermelho. */
  drawCarried(carry: Carry | null): void {
    const sprite = carry && this.sprites.get(carry.resident.id);
    if (!carry || !sprite) {
      this.carried?.setVisible(false);
      this.painted = null;
      return;
    }
    if (this.painted !== carry) this.paintCarried(sprite);
    this.painted = carry;
    this.carried!.setPosition(carry.x, carry.y).setRotation(carry.angle).setVisible(true)
      .setScale((FRAME_WIDTH * CHARACTER_SCALE * carry.scale) / this.carried!.width)
      .setAlpha(carry.welcome ? CARRIED_ALPHA.welcome : CARRIED_ALPHA.refused);
  }

  /** Só na hora em que é pego: uma foto pequena, que não pesa na memória nem espera carregar. */
  private paintCarried({ image }: ResidentSprite): void {
    const { textures } = this.scene;
    const photo = textures.getFrame(image.texture.key, CLIPS.dangle.start);
    if (!photo) return;
    const { realWidth: width, realHeight: height } = photo;
    const sheet = (textures.exists(CARRIED_SHEET) ? textures.get(CARRIED_SHEET) as Phaser.Textures.CanvasTexture
      : textures.createCanvas(CARRIED_SHEET, width, height))!;
    const { context } = sheet;
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, width, height);
    context.drawImage(
      photo.source.image as CanvasImageSource, photo.cutX, photo.cutY, photo.cutWidth, photo.cutHeight,
      photo.x, photo.y, photo.cutWidth, photo.cutHeight,
    );
    // Apaga a sombra do chão, que é quase transparente, e deixa o Red de uma cor só.
    const pixels = context.getImageData(0, 0, width, height);
    const [red, green, blue] = [1, 3, 5].map((at) => parseInt(SELECTION_COLOR.slice(at, at + 2), 16)) as [number, number, number];
    for (let i = 0; i < pixels.data.length; i += 4) {
      const alpha = pixels.data[i + 3]!;
      pixels.data.set([red, green, blue, Math.max(0, (alpha - 128) * 2)], i);
    }
    context.putImageData(pixels, 0, 0);
    sheet.refresh();
    // Na frente de tudo, até da moldura (30). Gira em volta de onde o cursor segura.
    this.carried ??= this.scene.add.image(0, 0, CARRIED_SHEET).setDepth(40).setOrigin(0.5, (GROUND - GRIP) / FRAME_HEIGHT);
  }

  private async createOutline(resident: Resident, look: Look, key: string): Promise<void> {
    try {
      const { scale, originY } = await loadOutline(
        this.scene, look, resident.personality,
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

  private ask({ id, look, personality }: Resident): Look {
    const day = this.asked.get(id)?.day ?? null;
    const shown = affordable(look, personality, day);
    this.asked.set(id, { look, day: shown.outfit.cap ? day : shown.outfit });
    return shown;
  }
}
