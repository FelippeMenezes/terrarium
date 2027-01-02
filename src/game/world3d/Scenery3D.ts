import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { KITCHEN, KITCHEN_POSTS, RANGE_TASKS } from '../../sim/furniture/index.ts';
import { moodOf } from '../../sim/residents/mood.ts';
import type { AtelierUnit } from '../mechanisms/atelierMachines.ts';
import { AtelierShapes } from '../mechanisms/atelierShapes.ts';
import type { CardioUnit } from '../mechanisms/cardioMachines.ts';
import { CardioShapes } from '../mechanisms/cardioShapes.ts';
import type { CircuitUnit } from '../mechanisms/circuitMachines.ts';
import { CircuitShapes } from '../mechanisms/circuitShapes.ts';
import { type Stove, stovesOf } from '../mechanisms/cooking.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import type { GymUnit } from '../mechanisms/gymMachines.ts';
import { GymShapes } from '../mechanisms/gymShapes.ts';
import { type RangeUnit, viewOf } from '../mechanisms/rangeMachines.ts';
import { RangeShapes } from '../mechanisms/rangeShapes.ts';
import type { Machinery } from '../mechanisms/Machinery.ts';
import type { Actor } from '../residents/Actor.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import { figureOf, WORK_YAW } from '../residents/poses/index.ts';
import { ResidentModels } from '../residents/ResidentModels.ts';
import { POSE_SIZE, restingPan, samplePose, tiltPose } from '../residents/skeleton.ts';
import { type Carry, GRIP } from '../scene/Carry.ts';
import { lightAt, LIGHT_SIZE } from '../scenery/roomLights.ts';
import { FLOOR_HEIGHT, floorY } from '../scenery/rooms.ts';
import type { View } from '../webgl/gl.ts';
import { Closets3D } from './Closets3D.ts';
import { Curtains3D } from './Curtains3D.ts';
import { Elevators3D } from './Elevators3D.ts';
import { FactoryMachines3D } from './FactoryMachines3D.ts';
import { FarPhoto } from './FarPhoto.ts';
import { GrowthRay3D } from './GrowthRay3D.ts';
import { Hatch3D } from './Hatch3D.ts';
import { House3D } from './House3D.ts';
import { Machinery3D } from './Machinery3D.ts';
import { RoomMeshes } from './RoomMeshes.ts';
import { Shadows } from './Shadows.ts';
import { Solids3D } from './Solids3D.ts';
import { Storage3D } from './Storage3D.ts';
import { Tank3D } from './Tank3D.ts';
import { Toilets3D } from './Toilets3D.ts';
import { Walls3D } from './Walls3D.ts';

/** Com mais módulos que isto na tela, o cenário parado vira uma foto, refeita ao mover a câmera. */
const MANY_MODULES = 36;
/** Abaixo deste zoom (pixels por unidade), os Reds usam o modelo de longe. */
const FAR_ZOOM = 0.75;
/** Bit do estêncil ligado onde o cano do elevador ou o banheiro aparece. */
const PIPE_MARK = 8;

/** Milissegundos de um balanço das pernas de quem está pendurado no cursor. */
const DANGLE_MS = 1100;
/** A imagem carregada tem uma cor só, e não recebe luz. */
const NO_LIGHT = new Float32Array(LIGHT_SIZE);

/**
 * O mundo em 3D: casa, salas, canos e Reds, em um canvas próprio atrás do canvas do
 * Phaser. A luz das salas já vem pronta na textura; a dos Reds é calculada na hora.
 */
export class Scenery3D {
  private readonly canvas = document.createElement('canvas');
  private readonly gl: WebGLRenderingContext;
  private house!: House3D;
  private roomMeshes!: RoomMeshes;
  private farPhoto!: FarPhoto;
  private tank!: Tank3D;
  private walls!: Walls3D;
  private closets!: Closets3D;
  private machinery3D!: Machinery3D;
  private toilets!: Toilets3D;
  private curtains!: Curtains3D;
  private storage!: Storage3D;
  private growthRay!: GrowthRay3D;
  private factories!: FactoryMachines3D;
  private ateliers!: Solids3D<AtelierUnit>;
  private gyms!: Solids3D<GymUnit>;
  private ranges!: Solids3D<RangeUnit>;
  private cardios!: Solids3D<CardioUnit>;
  private circuits!: Solids3D<CircuitUnit>;
  private hatch!: Hatch3D;
  private readonly stoves: Stove[];
  private readonly panPose = restingPan();
  private readonly panLight = new Float32Array(LIGHT_SIZE);
  private elevators!: Elevators3D;
  private shadows!: Shadows;
  private models!: ResidentModels;
  /** As salas na tela. O conjunto é reaproveitado, para não criar outro a cada quadro. */
  private readonly visible = new Set<Room>();
  /** Quem está em um cano ou no banheiro. Também reaproveitada. */
  private readonly inHiding: Actor[] = [];
  /** Câmera e tamanho da tela do último quadro, em um texto só, para saber se algo mudou. */
  private lastState = '';
  private readonly carriedPose = new Float32Array(POSE_SIZE);
  private hadActors = false;
  /** Quantas vezes maior que a tela a cena é desenhada, para suavizar as bordas. */
  private oversize = 2;
  private slowFrames = 0;

  constructor(
    front: HTMLCanvasElement, private readonly layout: Layout, private readonly doors: Doors,
    private readonly machinery: Machinery,
  ) {
    const { canvas } = this;
    this.stoves = stovesOf(layout);
    // Sem o antialias da placa: no OpenGL da NVIDIA (Linux) ele faz as salas sumirem em
    // alguns quadros. As bordas são suavizadas desenhando maior e reduzindo.
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, stencil: true });
    if (!gl) throw new Error('WebGL indisponível para o cenário');
    this.gl = gl;
    canvas.className = 'scenery';
    front.before(canvas);
    // A placa pode reiniciar (driver, suspensão do PC): recarrega tudo quando ela volta.
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => this.prepare());
    this.prepare();
  }

  /** `screenWidth` e `screenHeight`: tamanho da tela do jogo, em pixels. */
  draw(view: View, screenWidth: number, screenHeight: number, fps: number, actors: Actor[], carry: Carry | null): void {
    const { gl, canvas } = this;
    // Uns 2 segundos lentos: abre mão das bordas suaves.
    if (this.oversize > 1 && this.slowFrames > 80) this.oversize = 1;
    const width = screenWidth * this.oversize;
    const height = screenHeight * this.oversize;
    const state = `${view.x},${view.y},${view.width},${view.distance},${width},${height}`;
    const still = state === this.lastState;
    const quiet = still && !actors.length && !carry && !this.hadActors && !this.doors.moving
      && !this.machinery.moving;
    if (quiet || gl.isContextLost()) return;
    this.lastState = state;
    this.hadActors = actors.length > 0 || !!carry;
    this.slowFrames = fps < 45 ? this.slowFrames + 1 : 0;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const { visible } = this;
    visible.clear();
    let modules = 0;
    for (const room of this.layout.rooms) {
      if (!isVisible(room, view)) continue;
      visible.add(room);
      modules += room.width / MODULE_WIDTH;
    }
    const far = screenWidth / view.width < FAR_ZOOM;
    if (still && modules > MANY_MODULES) {
      this.farPhoto.paste(`${state},${this.roomMeshes.loaded},${this.closets.loaded}`, () => this.drawRooms(view));
      this.walls.drawDepth(view, visible);
    } else this.drawRooms(view);
    // Fora da foto da visão de longe, porque giram; e depois da profundidade das paredes, que podem cobri-las.
    this.machinery3D.draw(view, visible);
    this.curtains.draw(view, visible);
    this.storage.draw(view, visible);
    this.factories.draw(view, visible);
    this.ateliers.draw(view, visible);
    this.gyms.draw(view, visible);
    this.ranges.draw(view, visible);
    this.cardios.draw(view, visible);
    this.circuits.draw(view, visible);
    this.hatch.draw(view);
    this.tank.drawFrame(view);
    this.walls.draw(view);
    this.drawHidingPlaces(view);
    this.drawShadows(view, actors);
    this.drawSilhouettes(view, actors, far);
    if (!far) this.toilets.drawShowers(view, visible);
    this.drawActors(view, actors, far);
    this.growthRay.draw(view, visible);
    if (carry) this.drawCarried(view, carry);
  }

  /** Tudo o que não se mexe: a casa, o cascalho, as salas e o vidro. */
  private drawRooms(view: View): void {
    const { gl } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.06, 0.14, 0.16, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.house.draw(view);
    this.tank.drawGravel(view);
    this.roomMeshes.draw(view, this.visible);
    this.closets.draw(view, this.visible);
    this.tank.drawGlass(view);
  }

  /** Marca no estêncil onde o cano ou a garrafa do banheiro aparecem, para drawSilhouettes. */
  private drawHidingPlaces(view: View): void {
    const { gl } = this;
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, PIPE_MARK, PIPE_MARK);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    this.elevators.draw(view);
    this.toilets.draw(view, this.visible);
    gl.disable(gl.STENCIL_TEST);
  }

  /** Manchas no chão, sob quem não está no elevador. */
  private drawShadows(view: View, actors: Actor[]): void {
    const { gl, shadows } = this;
    for (const { x, y, depth, riding, motion } of actors) {
      if (riding) continue;
      // Um pouco acima do piso, para os dois não disputarem o mesmo lugar.
      shadows.add(x, y + motion.aloft - 0.8, depth, 21 * CHARACTER_SCALE, 17 * CHARACTER_SCALE);
    }
    this.factories.addShadows(shadows, this.visible);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    shadows.draw(view);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }

  /** Os Reds, com o contorno do selecionado antes dele. */
  private drawActors(view: View, actors: Actor[], far: boolean): void {
    const { gl, models } = this;
    if (!models.begin(view, 'solid')) return;
    gl.enable(gl.CULL_FACE);
    for (const actor of actors) if (!actor.selected) models.draw(actor, far, false);
    this.drawPans(far);
    const selected = actors.find((actor) => actor.selected);
    if (selected) {
      // Marca onde ele aparece, e o contorno só pinta em volta.
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.ALWAYS, 1, 1);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      models.draw(selected, far, false);
      gl.stencilFunc(gl.EQUAL, 0, 1);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      models.begin(view, 'outline');
      models.draw(selected, far, false);
      gl.disable(gl.STENCIL_TEST);
    }
    gl.disable(gl.CULL_FACE);
  }

  /** As frigideiras, sempre em cima da chapa. */
  private drawPans(far: boolean): void {
    for (const { room, x, floor } of this.stoves) {
      if (!this.visible.has(room)) continue;
      const { depth } = KITCHEN_POSTS.stove;
      lightAt(this.panLight, room, x - room.left - room.width / 2, 0, KITCHEN.pan.depth);
      this.models.drawPan({ x, y: floorY(floor), depth, yaw: WORK_YAW.cook, pose: this.panPose, light: this.panLight }, far);
    }
  }

  /**
   * O cano é opaco, e a garrafa do banheiro também: de quem está dentro deles se vê só a silhueta. O teste de profundidade
   * ao contrário pinta exatamente o que o cano ou a porta dele escondem, e o estêncil deixa
   * de fora o que está atrás de uma parede. Vem antes de drawActors,
   * senão um braço na frente do corpo também contaria como "escondido".
   */
  private drawSilhouettes(view: View, actors: Actor[], far: boolean): void {
    const { gl, models } = this;
    const { inHiding } = this;
    inHiding.length = 0;
    for (const actor of actors) if (actor.shaft !== null) inHiding.push(actor);
    if (!inHiding.length) return;
    gl.depthMask(false);
    gl.depthFunc(gl.GREATER);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    // Ao pintar um ponto, liga a marca dele: sobrepor braço e corpo não escurece duas vezes.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
    for (const [pass, mark] of [['glow', 2], ['silhouette', 4]] as const) {
      gl.stencilFunc(gl.EQUAL, PIPE_MARK, PIPE_MARK | mark);
      gl.stencilMask(mark);
      // O brilho vermelho é só do selecionado
      if (pass === 'glow' && !inHiding.some(({ selected }) => selected)) continue;
      if (!models.begin(view, pass)) continue;
      for (const actor of inHiding) if (pass === 'silhouette' || actor.selected) models.draw(actor, far, true);
    }
    gl.stencilMask(0xff);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
  }

  /** A imagem que o cursor carrega, na frente de tudo e de uma cor só. */
  private drawCarried(view: View, carry: Carry): void {
    const { gl, models, carriedPose: pose } = this;
    const { resident, x, feet: y, scale } = carry;
    const mood = moodOf(resident);
    samplePose(pose, mood, figureOf(resident.look), 'dangle', carry.age / DANGLE_MS);
    tiltPose(pose, carry.angle, GRIP);
    if (!models.begin(view, carry.welcome ? 'carried' : 'refused')) return;
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    // Cada ponto é pintado uma vez só: um braço na frente do corpo não pode sair mais forte.
    gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    models.draw({ x, y, scale, depth: 0, yaw: 0, shaft: null, pose, light: NO_LIGHT, mood, resident }, false, false);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }

  /** Cria tudo o que vive na placa de vídeo. Roda ao abrir o jogo e sempre que ela reinicia. */
  private prepare(): void {
    const { gl } = this;
    const refresh = () => { this.lastState = ''; };
    this.roomMeshes = new RoomMeshes(gl, refresh);
    this.farPhoto = new FarPhoto(gl);
    this.house = new House3D(gl);
    this.tank = new Tank3D(gl, this.layout);
    this.walls = new Walls3D(gl, this.layout, this.doors);
    this.closets = new Closets3D(gl, this.layout, refresh);
    this.machinery3D = new Machinery3D(gl, this.machinery);
    this.toilets = new Toilets3D(gl, this.machinery.toilets, refresh);
    this.curtains = new Curtains3D(gl, this.machinery.curtains);
    this.storage = new Storage3D(gl, this.machinery.storage, refresh);
    this.growthRay = new GrowthRay3D(gl, this.machinery.rays);
    this.factories = new FactoryMachines3D(gl, this.machinery.factories);
    const [atelier, gym, range, cardio, circuit] = [new AtelierShapes(), new GymShapes(), new RangeShapes(), new CardioShapes(), new CircuitShapes()];
    this.ateliers = new Solids3D(gl, this.machinery.ateliers, atelier, (unit) => {
      const { scissors, machine, lights } = atelier.placed(unit);
      return [...scissors, ...machine, ...lights];
    });
    this.gyms = new Solids3D(gl, this.machinery.gyms, gym, (unit) => {
      const { bar, puller } = gym.placed(unit);
      return [...bar, ...puller];
    });
    this.ranges = new Solids3D(gl, this.machinery.ranges, range, ({ lanes }) => RANGE_TASKS.flatMap((task) => {
      const { target, thread, flash } = range.placed(task, viewOf(task, lanes[task]));
      return [...target, ...thread, ...flash];
    }));
    this.cardios = new Solids3D(gl, this.machinery.cardios, cardio, (unit) => {
      const { belt, bike } = cardio.placed(unit);
      return [...belt, ...bike];
    });
    this.circuits = new Solids3D(gl, this.machinery.circuits, circuit, (unit) => {
      const { ropes, tire } = circuit.placed(unit);
      return [...ropes, ...tire];
    });
    this.hatch = new Hatch3D(gl, this.machinery.lid);
    this.elevators = new Elevators3D(gl, this.layout, this.doors);
    this.shadows = new Shadows(gl);
    this.models = new ResidentModels(gl, refresh);
    refresh();
  }
}

/** Há algum pedaço da sala na tela, com uma folga para o que a perspectiva empurra para dentro. */
function isVisible({ left, width: roomWidth, floor }: Room, { x, y, width, height }: View): boolean {
  const top = floor * FLOOR_HEIGHT;
  return left < x + width / 2 + 60 && left + roomWidth > x - width / 2 - 60
    && top < y + height / 2 + 20 && top + FLOOR_HEIGHT > y - height / 2 - 20;
}
