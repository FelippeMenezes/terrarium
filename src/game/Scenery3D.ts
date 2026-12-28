import { ELEVATORS, FLOORS, ROOMS, type Room } from '../sim/map';
import type { Activity } from '../sim/types';
import type { Actor } from './Actor';
import { CHARACTER_SCALE } from './characters';
import { Decals } from './Decals';
import {
  createBuffer, createProgram, createTexture, loadBinary, loadImage, PROJECT, useAttributes, useProgram,
  type Program, type View,
} from './gl';
import { ResidentModels } from './ResidentModels';
import {
  ATLAS_SIZE, CAP_SIZE, CAP_SURFACE, FLOOR_HEIGHT, floorY, ROOM_WIDTH, SHAFT_WIDTH,
} from './rooms';

/** A parede da casa: imagem plana, atrás de tudo. */
export interface Wall {
  image: HTMLCanvasElement;
  left: number;
  top: number;
  width: number;
  height: number;
  depth: number;
}

interface Mesh {
  vertices: WebGLBuffer;
  indices: WebGLBuffer;
  count: number;
  texture: WebGLTexture;
}

const SCENES: Activity[] = ['sleep', 'party', 'eat'];
/** Bytes por vértice: x, y, profundidade (Int16) e u, v (Uint16). Ver bake-rooms.mjs. */
const STRIDE = 10;
/** Com mais salas que isto na tela, o cenário parado vira uma foto, refeita ao mover a câmera. */
const MANY_ROOMS = 12;
/** Abaixo deste zoom (pixels por unidade), os bonecos usam o modelo de longe. */
const FAR_ZOOM = 0.75;
/** O fundo do cano esconde quem está mais fundo que isto nas salas vizinhas. */
const SHAFT_BACK = 45;
/** Sobreposição entre peças vizinhas: evita riscos claros nas emendas. */
const OVERLAP = 0.7;

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec2 aUv;
  uniform vec3 uRoom;   // meio da sala, altura do piso, escala das coordenadas
  varying vec2 vUv;
  ${PROJECT}
  void main() {
    vec3 p = aPoint * uRoom.z;
    gl_Position = project(vec3(uRoom.x + p.x, uRoom.y - p.y, p.z), p.z);
    vUv = aUv;
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(texture2D(uTexture, vUv).rgb, 1.0); }`;
const COPY_VERTEX = `
  attribute vec2 aPoint;
  varying vec2 vUv;
  void main() { vUv = aPoint * .5 + .5; gl_Position = vec4(aPoint, 0., 1.); }`;

/**
 * O mundo em 3D: casa, salas, canos e moradores, em um canvas próprio atrás do canvas do
 * Phaser. A luz das salas já vem pronta na textura; a dos bonecos é calculada na hora.
 */
export class Scenery3D {
  private readonly canvas = document.createElement('canvas');
  private readonly gl: WebGLRenderingContext;
  private readonly meshes = new Map<Activity, Mesh>();
  private wallMesh!: Mesh;
  private rooms!: Program;
  private copy!: Program;
  private corners!: WebGLBuffer;
  private decals!: Decals;
  private models!: ResidentModels;
  /** Foto do cenário para a visão de longe. */
  private photo: { target: WebGLFramebuffer; texture: WebGLTexture; state: string } | null = null;
  private lastState = '';
  private hadActors = false;
  /** Quantas vezes maior que a tela a cena é desenhada, para suavizar as bordas. */
  private oversize = 2;
  private slowFrames = 0;

  constructor(front: HTMLCanvasElement, private readonly wall: Wall) {
    const { canvas } = this;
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
  draw(view: View, screenWidth: number, screenHeight: number, fps: number, actors: Actor[]): void {
    const { gl, canvas } = this;
    // Uns 2 segundos lentos: abre mão das bordas suaves.
    if (this.oversize > 1 && this.slowFrames > 80) this.oversize = 1;
    const width = screenWidth * this.oversize;
    const height = screenHeight * this.oversize;
    const state = `${view.x},${view.y},${view.width},${view.distance},${width},${height}`;
    const still = state === this.lastState;
    if ((still && !actors.length && !this.hadActors) || gl.isContextLost()) return;
    this.lastState = state;
    this.hadActors = actors.length > 0;
    this.slowFrames = fps < 45 ? this.slowFrames + 1 : 0;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const visible = ROOMS.filter((room) => isVisible(room, view));
    if (still && visible.length > MANY_ROOMS) this.pastePhoto(view, visible, state);
    else this.drawRooms(view, visible);
    const far = screenWidth / view.width < FAR_ZOOM;
    this.drawShaftsBehind(view, actors);
    this.drawActors(view, actors, far);
    this.drawShaftsInFront(view, actors, far);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  private drawRooms(view: View, visible: Room[]): void {
    const { gl, rooms: { uniforms } } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.06, 0.14, 0.16, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    useProgram(gl, this.rooms, view);
    const drawAt = (mesh: Mesh, x: number, y: number, scale: number) => {
      gl.uniform3f(uniforms.uRoom!, x, y, scale);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };
    gl.disable(gl.DEPTH_TEST);
    this.bind(this.wallMesh, gl.FLOAT, 20);
    drawAt(this.wallMesh, 0, 0, 1);
    gl.enable(gl.DEPTH_TEST);
    for (const scene of SCENES) {
      const mesh = this.meshes.get(scene);
      if (!mesh) continue;
      this.bind(mesh, gl.SHORT, STRIDE);
      for (const { activity, left, floor } of visible) {
        if (activity === scene) drawAt(mesh, left + ROOM_WIDTH / 2, floorY(floor), 1 / 16);
      }
    }
  }

  /**
   * De longe são dezenas de salas com milhares de triângulos cada. Com a câmera parada,
   * elas são desenhadas uma vez em uma textura, e só os bonecos se refazem a cada quadro.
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

  /** Fundo dos canos, tampinhas sob quem está no elevador e sombras no chão. */
  private drawShaftsBehind(view: View, actors: Actor[]): void {
    const { gl, decals } = this;
    gl.depthFunc(gl.ALWAYS);
    this.addShafts(view);
    decals.draw('shaft-back', view);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const [width, height] = CAP_SIZE;
    for (const { riding, x, y } of actors) {
      if (riding) decals.standing(x - width / 2, y - CAP_SURFACE, width, height, SHAFT_BACK - 5);
    }
    decals.draw('cap', view);
    for (const { x, y, ground, depth, asleep, riding } of actors) {
      if (riding) continue;
      // Quanto mais longe da superfície, menor a sombra.
      const size = CHARACTER_SCALE * Math.max(0.3, 1 - (ground - y) / 40);
      // Um pouco acima do piso, para os dois não disputarem o mesmo lugar.
      decals.lying(x, ground - 0.8, depth, (asleep ? 34 : 21) * size, 17 * size);
    }
    decals.draw('shadow', view);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }

  private drawActors(view: View, actors: Actor[], far: boolean): void {
    const { gl, models } = this;
    if (!models.begin(view, 'solid')) return;
    gl.enable(gl.CULL_FACE);
    for (const actor of actors) if (!actor.selected) models.draw(actor, far, false);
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

  /** Frente dos canos e, na faixa fechada, só a silhueta de quem está dentro. */
  private drawShaftsInFront(view: View, actors: Actor[], far: boolean): void {
    const { gl, models } = this;
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.depthFunc(gl.ALWAYS);
    this.addShafts(view);
    this.decals.draw('shaft-front', view);
    // O estêncil marca o que já foi pintado: sobrepor braço e corpo não escurece duas vezes.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    const inside = actors.filter(({ shaft }) => shaft !== null);
    for (const [pass, mark] of [['glow', 2], ['silhouette', 4]] as const) {
      gl.stencilFunc(gl.NOTEQUAL, mark, mark);
      gl.stencilMask(mark);
      const list = pass === 'glow' ? inside.filter(({ selected }) => selected) : inside;
      if (list.length && models.begin(view, pass)) for (const actor of list) models.draw(actor, far, true);
    }
    gl.stencilMask(0xff);
    gl.disable(gl.STENCIL_TEST);
    gl.depthFunc(gl.LEQUAL);
  }

  private addShafts({ x, y, width, height }: View): void {
    for (const center of ELEVATORS) {
      if (Math.abs(center - x) > (width + SHAFT_WIDTH) / 2) continue;
      const first = Math.max(0, Math.floor((y - height / 2) / FLOOR_HEIGHT));
      const last = Math.min(FLOORS - 1, Math.floor((y + height / 2) / FLOOR_HEIGHT));
      for (let floor = first; floor <= last; floor++) {
        this.decals.standing(
          center - SHAFT_WIDTH / 2, floor * FLOOR_HEIGHT, SHAFT_WIDTH + OVERLAP, FLOOR_HEIGHT + OVERLAP,
          SHAFT_BACK,
        );
      }
    }
  }

  private bind(mesh: Mesh, type: number, stride: number): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, mesh.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    const float = type === gl.FLOAT;
    useAttributes(gl, stride, [
      [3, type, false, 0], [2, float ? type : gl.UNSIGNED_SHORT, !float, float ? 12 : 6],
    ]);
  }

  private prepare(): void {
    const { gl, wall } = this;
    const refresh = () => { this.lastState = ''; };
    this.photo = null;
    this.rooms = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUv']);
    this.copy = createProgram(gl, COPY_VERTEX, FRAGMENT, ['aPoint']);
    this.corners = createBuffer(gl, gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]));
    this.decals = new Decals(gl, refresh);
    this.models = new ResidentModels(gl, refresh);

    this.meshes.clear();
    const { left, top, width, height, depth } = wall;
    // Na malha das salas o y cresce para cima.
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].flatMap(([u, v]) => (
      [left + u! * width, -(top + v! * height), depth, u!, v!]
    ));
    this.wallMesh = {
      vertices: createBuffer(gl, gl.ARRAY_BUFFER, new Float32Array(corners)),
      indices: createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3])),
      count: 6,
      texture: createTexture(gl, wall.image, gl.RGB),
    };
    for (const scene of SCENES) {
      this.load(scene).then(refresh).catch((error: unknown) => {
        console.error(`Não foi possível carregar a sala ${scene}`, error);
      });
    }
    refresh();
  }

  private async load(scene: Activity): Promise<void> {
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

function isVisible({ left, floor }: Room, { x, y, width, height }: View): boolean {
  const top = floor * FLOOR_HEIGHT;
  return left < x + width / 2 + 60 && left + ROOM_WIDTH > x - width / 2 - 60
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
    && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= ATLAS_SIZE[0]
    && gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) >= 64;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return enough;
}
