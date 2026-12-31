import { KITCHEN, KITCHEN_POSTS, type Modules, ROOMS } from '../sim/furniture';
import type { Layout, Room } from '../sim/layout';
import type { Actor } from './Actor';
import { type Carry, GRIP } from './Carry';
import { CHARACTER_SCALE } from './characters';
import type { ClosetDoors } from './ClosetDoors';
import { Closets3D } from './Closets3D';
import type { Doors } from './Doors';
import { Elevators3D } from './Elevators3D';
import {
  createBuffer, createProgram, createTexture, loadBinary, loadImage, PROJECT, useAttributes, useProgram,
  type Program, type View,
} from './gl';
import { House3D } from './House3D';
import { type Stove, stovesOf } from './Kitchen';
import { figureOf, WORK_YAW } from './poses';
import { ResidentModels } from './ResidentModels';
import { isUnlit, lightAt, LIGHT_SIZE } from './roomLights';
import { BOARD_THICKNESS, FLOOR_HEIGHT, floorY, MAX_TEXTURE } from './rooms';
import { Shadows } from './Shadows';
import { POSE_SIZE, restingPan, samplePose, tiltPose } from './skeleton';
import { SNORE_ZOOM } from './snore';
import { Snores3D } from './Snores3D';
import { Tank3D } from './Tank3D';
import { Toilets3D } from './Toilets3D';
import { Walls3D } from './Walls3D';
import type { Wheels } from './Wheels';
import { Wheels3D } from './Wheels3D';

interface Mesh {
  vertices: WebGLBuffer;
  indices: WebGLBuffer;
  count: number;
  texture: WebGLTexture;
}

const SIZES: Modules[] = [1, 2, 3];
/** Uma malha para cada ambiente e tamanho de sala. */
const SCENES = ROOMS.flatMap((activity) =>
  SIZES.map((modules) => ({ activity, modules, name: `${activity}-${modules}` })));
/** Bytes por vértice: x, y, profundidade (Int16) e u, v (Uint16). Ver bake-rooms.mjs. */
const STRIDE = 10;
/** Com mais módulos que isto na tela, o cenário parado vira uma foto, refeita ao mover a câmera. */
const MANY_MODULES = 36;
/** Abaixo deste zoom (pixels por unidade), os Reds usam o modelo de longe. */
const FAR_ZOOM = 0.75;
/** Bit do estêncil ligado onde o cano do elevador ou o banheiro aparece. */
const PIPE_MARK = 8;

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec2 aUv;
  uniform vec3 uRoom;   // meio da sala, altura do piso, escala das coordenadas
  uniform float uUnlit;  // 1 = sala trancada, de luz apagada
  varying vec2 vUv;
  varying vec3 vLight;
  varying vec2 vEdge;
  ${PROJECT}
  void main() {
    vec3 p = aPoint * uRoom.z;
    gl_Position = project(vec3(uRoom.x + p.x, uRoom.y - p.y, p.z), p.z);
    vUv = aUv;
    vEdge = p.yz;
    // Apagada, resta a luz da casa, que entra pelo vidro e se perde até o fundo
    vLight = mix(vec3(1), mix(vec3(.5, .53, .6), vec3(.17, .2, .29), clamp(p.z / 230., 0., 1.)), uUnlit);
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  varying vec3 vLight;
  varying vec2 vEdge;
  void main() {
    // Abaixo do piso ou na profundidade 0 só há a frente das tábuas, sempre na luz da casa
    gl_FragColor = vec4(texture2D(uTexture, vUv).rgb * (vEdge.x < -.1 || vEdge.y < .1 ? vec3(1) : vLight), 1.0);
  }`;
const COPY_VERTEX = `
  attribute vec2 aPoint;
  varying vec2 vUv;
  varying vec3 vLight;
  varying vec2 vEdge;
  void main() { vLight = vec3(1); vEdge = vec2(0); vUv = aPoint * .5 + .5; gl_Position = vec4(aPoint, 0., 1.); }`;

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
  private readonly meshes = new Map<string, Mesh>();
  private house!: House3D;
  private rooms!: Program;
  private copy!: Program;
  private corners!: WebGLBuffer;
  private tank!: Tank3D;
  private walls!: Walls3D;
  private closets!: Closets3D;
  private wheels3D!: Wheels3D;
  private toilets!: Toilets3D;
  private readonly stoves: Stove[];
  private readonly panPose = restingPan();
  private readonly panLight = new Float32Array(LIGHT_SIZE);
  private elevators!: Elevators3D;
  private shadows!: Shadows;
  private models!: ResidentModels;
  private snores!: Snores3D;
  /** Foto do cenário para a visão de longe. */
  private photo: { target: WebGLFramebuffer; texture: WebGLTexture; state: string } | null = null;
  private lastState = '';
  private readonly carriedPose = new Float32Array(POSE_SIZE);
  private hadActors = false;
  /** Quantas vezes maior que a tela a cena é desenhada, para suavizar as bordas. */
  private oversize = 2;
  private slowFrames = 0;

  constructor(
    front: HTMLCanvasElement, private readonly layout: Layout, private readonly doors: Doors,
    private readonly closetDoors: ClosetDoors, private readonly wheels: Wheels,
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
    const quiet = still && !actors.length && !carry && !this.hadActors && !this.doors.moving && !this.closetDoors.moving
      && !this.wheels.moving;
    if (quiet || gl.isContextLost()) return;
    this.lastState = state;
    this.hadActors = actors.length > 0 || !!carry;
    this.slowFrames = fps < 45 ? this.slowFrames + 1 : 0;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const visible = this.layout.rooms.filter((room) => isVisible(room, view));
    const modules = visible.reduce((sum, room) => sum + room.modules, 0);
    const far = screenWidth / view.width < FAR_ZOOM;
    if (still && modules > MANY_MODULES) {
      this.pastePhoto(view, visible, state);
      this.walls.drawDepth(view);
    } else this.drawRooms(view, visible);
    // Fora da foto da visão de longe, porque giram; e depois da profundidade das paredes, que podem cobri-las.
    this.closets.draw(view, visible);
    this.wheels3D.draw(view, visible);
    this.tank.drawFrame(view);
    this.walls.draw(view);
    this.drawHidingPlaces(view, visible);
    this.drawShadows(view, actors);
    this.drawSilhouettes(view, actors, far);
    if (!far) this.toilets.drawShowers(view, visible);
    this.drawActors(view, actors, far);
    if (screenWidth / view.width >= SNORE_ZOOM) this.snores.draw(view, actors);
    if (carry) this.drawCarried(view, carry);
  }

  private drawRooms(view: View, visible: Room[]): void {
    const { gl, rooms: { uniforms } } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.06, 0.14, 0.16, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.house.draw(view);
    this.tank.drawGravel(view);
    useProgram(gl, this.rooms, view);
    for (const scene of SCENES) {
      const mesh = this.meshes.get(scene.name);
      if (!mesh) continue;
      this.bind(mesh);
      for (const room of visible) {
        if (room.activity !== scene.activity || room.modules !== scene.modules) continue;
        gl.uniform1f(uniforms.uUnlit!, isUnlit(room) ? 1 : 0);
        gl.uniform3f(uniforms.uRoom!, room.left + room.width / 2, floorY(room.floor), 1 / 16);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        // A de vidro não tem tábua: o Tank3D desenha o teto dela
        if (room.floor === 0 && room.activity !== 'glass') this.drawCeilingBoard(view, mesh, room);
      }
    }
    this.tank.drawGlass(view);
  }

  /**
   * A tábua do teto de uma sala faz parte da malha da sala de cima. No primeiro andar não há nenhuma: a própria
   * malha é repetida um andar acima, recortada na altura da tábua, que ali cobre tudo o que está atrás.
   */
  private drawCeilingBoard(view: View, mesh: Mesh, room: Room): void {
    const { gl, canvas, rooms: { uniforms } } = this;
    const row = (y: number) => Math.round((0.5 + (view.y - y) / view.height) * canvas.height);
    const [bottom, top] = [row(0), row(-BOARD_THICKNESS)];
    if (bottom >= canvas.height || top <= 0) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, bottom, canvas.width, top - bottom);
    gl.uniform3f(uniforms.uRoom!, room.left + room.width / 2, floorY(-1), 1 / 16);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.SCISSOR_TEST);
  }

  /**
   * De longe são dezenas de salas com milhares de triângulos cada. Com a câmera parada,
   * elas são desenhadas uma vez em uma textura, e só os Reds se refazem a cada quadro.
   */
  private pastePhoto(view: View, visible: Room[], state: string): void {
    const { gl, canvas: { width, height } } = this;
    const key = `${state},${this.meshes.size}`;
    if (this.photo?.state !== key) {
      this.dropPhoto();
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
      }
      for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
        gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST);
      }
      const target = gl.createFramebuffer()!;
      const depth = gl.createRenderbuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      this.drawRooms(view, visible);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteRenderbuffer(depth);
      this.photo = { target, texture, state: key };
    }
    gl.viewport(0, 0, width, height);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.copy.program);
    gl.bindTexture(gl.TEXTURE_2D, this.photo.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    useAttributes(gl, 0, [[2, gl.FLOAT, false, 0]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  private dropPhoto(): void {
    if (!this.photo) return;
    this.gl.deleteFramebuffer(this.photo.target);
    this.gl.deleteTexture(this.photo.texture);
    this.photo = null;
  }

  /** Marca no estêncil onde o cano ou a garrafa do banheiro aparecem, para drawSilhouettes. */
  private drawHidingPlaces(view: View, visible: Room[]): void {
    const { gl } = this;
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, PIPE_MARK, PIPE_MARK);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    this.elevators.draw(view);
    this.toilets.draw(view, visible);
    gl.disable(gl.STENCIL_TEST);
  }

  /** Manchas no chão, sob quem não está no elevador. */
  private drawShadows(view: View, actors: Actor[]): void {
    const { gl, shadows } = this;
    for (const { x, y, ground, depth, asleep, riding } of actors) {
      if (riding) continue;
      // Quanto mais longe da superfície, menor a sombra.
      const size = CHARACTER_SCALE * Math.max(0.3, 1 - (ground - y) / 40);
      // Um pouco acima do piso, para os dois não disputarem o mesmo lugar.
      shadows.add(x, ground - 0.8, depth, 21 * size, (asleep ? 32 : 17) * size);
    }
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    shadows.draw(view);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }

  private drawActors(view: View, actors: Actor[], far: boolean): void {
    const { gl, models } = this;
    if (!models.begin(view, 'solid')) return;
    gl.enable(gl.CULL_FACE);
    for (const actor of actors) if (!actor.selected) models.draw(actor, far, false);
    this.drawPans(view, far);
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
  private drawPans(view: View, far: boolean): void {
    for (const { room, x, floor } of this.stoves) {
      if (!isVisible(room, view)) continue;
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
    const inside = actors.filter(({ shaft }) => shaft !== null);
    if (!inside.length) return;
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
      const list = pass === 'glow' ? inside.filter(({ selected }) => selected) : inside;
      if (list.length && models.begin(view, pass)) for (const actor of list) models.draw(actor, far, true);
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
    samplePose(pose, resident.personality, figureOf(resident.look), 'dangle', carry.age / DANGLE_MS);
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
    models.draw({ x, y, scale, depth: 0, yaw: 0, shaft: null, pose, light: NO_LIGHT, resident }, false, false);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }

  private bind(mesh: Mesh): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, mesh.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    useAttributes(gl, STRIDE, [[3, gl.SHORT, false, 0], [2, gl.UNSIGNED_SHORT, true, 6]]);
  }

  private prepare(): void {
    const { gl } = this;
    const refresh = () => { this.lastState = ''; };
    this.photo = null;
    this.rooms = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUv']);
    this.copy = createProgram(gl, COPY_VERTEX, FRAGMENT, ['aPoint']);
    this.corners = createBuffer(gl, gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]));
    this.house = new House3D(gl);
    this.tank = new Tank3D(gl, this.layout);
    this.walls = new Walls3D(gl, this.layout, this.doors);
    this.closets = new Closets3D(gl, this.closetDoors, refresh);
    this.wheels3D = new Wheels3D(gl, this.wheels);
    this.toilets = new Toilets3D(gl, this.wheels.toilets, refresh);
    this.elevators = new Elevators3D(gl, this.layout, this.doors);
    this.shadows = new Shadows(gl);
    this.models = new ResidentModels(gl, refresh);
    this.snores = new Snores3D(gl);

    this.meshes.clear();
    for (const { name } of SCENES) {
      this.load(name).then(refresh).catch((error: unknown) => {
        console.error(`Não foi possível carregar a sala ${name}`, error);
      });
    }
    refresh();
  }

  private async load(scene: string): Promise<void> {
    const [image, file] = await Promise.all([
      loadImage(`rooms/${scene}.webp`), loadBinary(`rooms/${scene}.mesh`),
    ]);
    const { gl } = this;
    const [vertices, indices] = new Uint32Array(file, 0, 2) as unknown as [number, number];
    const texture = createTexture(gl, image, gl.RGB);
    // Versões menores da textura, para as salas não cintilarem quando vistas de longe.
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // Deixa nítido o piso, que é visto muito inclinado.
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.meshes.set(scene, {
      vertices: createBuffer(gl, gl.ARRAY_BUFFER, new Uint8Array(file, 8, vertices * STRIDE)),
      indices: createBuffer(
        gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(file, 8 + vertices * STRIDE, indices),
      ),
      count: indices,
      texture,
    });
  }
}

function isVisible({ left, width: roomWidth, floor }: Room, { x, y, width, height }: View): boolean {
  const top = floor * FLOOR_HEIGHT;
  return left < x + width / 2 + 60 && left + roomWidth > x - width / 2 - 60
    && top < y + height / 2 + 20 && top + FLOOR_HEIGHT > y - height / 2 - 20;
}

/** Placas "de mentira", imitadas pelo processador: lentas demais para o 3D. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render/i;

/** Confere antes de escolher o modo: placa de verdade, com espaço para as salas e os ossos. */
export function supports3D(): boolean {
  const gl = document.createElement('canvas')
    .getContext('webgl', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const enough = !SOFTWARE.test(name)
    && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= MAX_TEXTURE
    && gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) >= 64;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return enough;
}
