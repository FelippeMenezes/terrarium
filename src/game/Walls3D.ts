import type { Door, Layout } from '../sim/layout';
import type { Activity } from '../sim/types';
import { RED_COLOR } from './characters';
import { type Color, COLOR_FRAGMENT, hex } from './ColorMesh';
import type { Doors } from './Doors';
import {
  createBuffer, createProgram, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { isUnlit } from './roomLights';
import {
  BOARD_THICKNESS, DOOR_DEPTH, DOOR_HALF, DOOR_HEIGHT, FLOOR_HEIGHT, floorY, GLASS_RECESS, GLASS_THICKNESS, PIPE_DEPTH, ROOM_INNER, SHAFT_WIDTH, WALL_WIDTH,
} from './rooms';

// Paredes entre as salas e o vão do elevador, com as portas de correr. O lado da parede
// virado para a sala faz parte da malha da sala (tools/bake); aqui fica o resto.
//
// Há um molde só, o da parede esquerda de uma sala. A direita é ele espelhado.
// Os pontos são: distância até o meio do vão do elevador (existindo ou não), altura a partir do piso e profundidade.

const VERTEX = `
  attribute vec3 aPoint;
  attribute float aSlide;  // quanto recua com a porta aberta
  attribute vec4 aColor;   // opacidade 0 = luz própria, que não recebe o tom da sala
  uniform vec3 uPlace;     // meio do vão, altura do piso e espelhamento (-1 ou 1)
  uniform float uOpen;
  uniform vec3 uTint;      // só o vão do elevador não é escurecido em uma sala trancada
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    float depth = aPoint.z + aSlide * uOpen;
    gl_Position = project(vec3(uPlace.x + aPoint.x * uPlace.z, uPlace.y - aPoint.y, depth), depth);
    vColor = vec4(aColor.rgb * mix(vec3(1), uTint, aColor.a), 1.);
  }`;
/** Ponto e recuo (4 x Float32) e cor (4 x Uint8). */
const STRIDE = 20;

/** Lado do vão, onde o vidro avança sobre a casa do elevador, e lado da sala. */
const INNER = (SHAFT_WIDTH - GLASS_THICKNESS) / 2;
const OUTER = SHAFT_WIDTH / 2 + WALL_WIDTH;
/** Entre os dois: do lado do vão, o vidro; do lado da sala, a tábua. */
const SEAM = INNER + GLASS_THICKNESS;
const GLASS = hex('#5fa9ab');
const NEAR = DOOR_DEPTH - DOOR_HALF;
const FAR = DOOR_DEPTH + DOOR_HALF;
const TOP = ROOM_INNER.height;
/** Parte de baixo da laje, a partir do piso. */
const SLAB = TOP - FLOOR_HEIGHT;
/** O elevador não tem tábuas: o vão dele vai de um vidro ao outro. */
const FLOOR = -BOARD_THICKNESS;
const CEILING = TOP + BOARD_THICKNESS;
/** Fundo do vão, logo atrás do cano. */
const BACK = PIPE_DEPTH + 60;
/** A folha corre para dentro da parede e deixa só uma beirada. */
const SLIDE = DOOR_HALF * 2 - 3;

const TINT: Record<Activity, Color> = {
  sleep: [0.7, 0.74, 0.96], party: [0.96, 0.74, 0.86], eat: [1, 0.93, 0.82], cook: [1, 0.93, 0.82], idle: [0.9, 0.86, 0.8], generate: [0.9, 0.86, 0.8],
  glass: [1, 1, 1], water: [0.86, 0.92, 0.95], drink: [0.86, 0.92, 0.95], toilet: [0.86, 0.92, 0.95],
};

/** Quanto da luz sobra na porta de uma sala trancada, que fica apagada. */
const UNLIT: Color = [0.4, 0.43, 0.52];

type Point = [x: number, height: number, depth: number];
interface Part { first: number; count: number }

export class Walls3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly triangles: number[] = [];
  /** Metade do vão do elevador. */
  private readonly niche: Part;
  private readonly board: Part;
  private readonly hole: Part;
  private readonly door: Part;
  /** O batente do lado da sala: de madeira, ou de vidro na sala de vidro. */
  private readonly frames: Record<'board' | 'glass', Part>;
  private readonly lamps: Record<'free' | 'locked', Part>;
  /** O que a malha da sala já desenha, para refazer só a profundidade. */
  private readonly shell: Part;
  /** A profundidade do piso e do teto de cada lado da porta: diante de um elevador, ficam no vidro. */
  private readonly levels: Record<'room' | 'elevator', Part>;

  constructor(
    private readonly gl: WebGLRenderingContext, private readonly layout: Layout, private readonly doors: Doors,
  ) {
    this.niche = this.part(() => this.addNiche());
    this.board = this.part(() => this.addBoard());
    this.hole = this.part(() => this.addHole());
    this.door = this.part(() => this.addDoor());
    this.frames = {
      board: this.part(() => this.addFrame(SEAM, OUTER, hex('#a88a6a'))),
      glass: this.part(() => this.addFrame(SEAM, OUTER, GLASS)),
    };
    this.lamps = {
      free: this.part(() => this.addLamp(hex('#7dff8a'))),
      locked: this.part(() => this.addLamp(hex('#ff4a38'))),
    };
    this.shell = this.part(() => this.addShell());
    this.levels = {
      room: this.part(() => this.addLevels(0, SLAB)),
      elevator: this.part(() => this.addLevels(FLOOR, SLAB + BOARD_THICKNESS)),
    };

    const total = this.points.length / 4;
    const data = new ArrayBuffer(total * STRIDE);
    const floats = new Float32Array(data);
    const bytes = new Uint8Array(data);
    for (let i = 0; i < total; i++) {
      floats.set(this.points.slice(i * 4, i * 4 + 4), i * 5);
      bytes.set(this.colors.slice(i * 4, i * 4 + 4), i * STRIDE + 16);
    }
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aSlide', 'aColor']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.triangles));
  }

  draw(view: View): void {
    const { gl, program: { uniforms } } = this;
    this.each(view, ({ leadsTo, locked, room, floor }, shaft) => {
      if (leadsTo === 'elevator') {
        if (floor > 0 && !this.layout.elevatorAt(shaft, floor - 1)) this.cut();
        this.drawPart(this.niche);
        if (!this.layout.elevatorAt(shaft, floor + 1)) this.drawPart(this.board);
      }
      if (isUnlit(room)) gl.uniform3f(uniforms.uTint!, ...UNLIT);
      this.drawPart(this.door);
      this.drawPart(room.activity === 'glass' ? this.frames.glass : this.frames.board);
      this.drawPart(locked ? this.lamps.locked : this.lamps.free);
    });
  }

  /**
   * Se há uma sala em cima do elevador, a tábua do piso dela passa pelo teto dele, na mesma malha. Isto
   * a apaga ali, na cor e na profundidade, para o vão e o cano aparecerem.
   */
  private cut(): void {
    const { gl } = this;
    gl.depthRange(1, 1);
    gl.depthFunc(gl.ALWAYS);
    this.drawPart(this.hole);
    gl.depthFunc(gl.LEQUAL);
    gl.depthRange(0, 1);
  }

  /**
   * A foto da visão de longe não guarda a profundidade. Isto a devolve para as paredes e
   * lajes, senão o cano apareceria na frente delas.
   */
  drawDepth(view: View): void {
    const { gl } = this;
    gl.colorMask(false, false, false, false);
    this.each(view, ({ leadsTo }) => {
      this.drawPart(this.shell);
      this.drawPart(this.levels[leadsTo === 'elevator' ? 'elevator' : 'room']);
    });
    gl.colorMask(true, true, true, true);
  }

  /** `shaft`: o meio do vão do elevador, exista ele ou não. */
  private each(view: View, draw: (door: Door, shaft: number) => void): void {
    const { gl, program: { uniforms } } = this;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [
      [3, gl.FLOAT, false, 0], [1, gl.FLOAT, false, 12], [4, gl.UNSIGNED_BYTE, true, 16],
    ]);
    this.layout.doors.forEach((door, index) => {
      const { room, side, x, floor } = door;
      if (Math.abs(x - view.x) > view.width / 2 + SHAFT_WIDTH * 1.5) return;
      if (Math.abs((floor + 0.5) * FLOOR_HEIGHT - view.y) > (view.height + FLOOR_HEIGHT) / 2) return;
      // O molde é o da parede esquerda de uma sala; a direita é ele espelhado.
      const mirror = side ? -1 : 1;
      const shaft = x - mirror * (SHAFT_WIDTH + WALL_WIDTH) / 2;
      gl.uniform3f(uniforms.uPlace!, shaft, floorY(floor), mirror);
      gl.uniform1f(uniforms.uOpen!, this.doors.openness(index));
      gl.uniform3f(uniforms.uTint!, ...TINT[room.activity]);
      draw(door, shaft);
    });
  }

  private drawPart({ first, count }: Part): void {
    this.gl.drawElements(this.gl.TRIANGLES, count, this.gl.UNSIGNED_SHORT, first * 2);
  }

  private part(build: () => void): Part {
    const first = this.triangles.length;
    build();
    return { first, count: this.triangles.length - first };
  }

  /** Quatro cantos em volta. `light`: claridade de cada um, ou uma só para todos. */
  private quad(
    corners: [Point, Point, Point, Point], color: Color, light: number | number[] = 1, slide = 0, glow = false,
  ): void {
    const at = this.points.length / 4;
    corners.forEach((corner, i) => {
      const lit = typeof light === 'number' ? light : light[i]!;
      this.points.push(...corner, slide);
      this.colors.push(...color.map((c) => Math.min(255, c * lit)), glow ? 0 : 255);
    });
    this.triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /** Face lateral, de uma profundidade a outra. */
  private side(x: number, from: number, to: number, bottom: number, top: number, color: Color, light: number | number[] = 1, slide = 0): void {
    this.quad([[x, bottom, from], [x, bottom, to], [x, top, to], [x, top, from]], color, light, slide);
  }

  /** Por dentro do vão: a parede, com a abertura, e o fundo. Quanto mais fundo, mais escuro. */
  private addNiche(): void {
    const plaster = hex('#8b8378');
    // Do lado do elevador não há madeira: a parede é o próprio vidro
    const shade = (depth: number) => 0.85 - (0.6 * depth) / BACK;
    const face = (from: number, to: number, bottom: number, top = CEILING) => {
      const [a, b] = [shade(from), shade(to)];
      this.side(INNER, from, to, bottom, top, GLASS, [a, b, b * 0.7, a * 0.7]);
    };
    face(GLASS_RECESS, NEAR, FLOOR);
    face(NEAR, FAR, DOOR_HEIGHT);
    face(NEAR, FAR, FLOOR, 0);
    face(FAR, BACK, FLOOR);
    this.quad([[0, FLOOR, BACK], [INNER, FLOOR, BACK], [INNER, CEILING, BACK], [0, CEILING, BACK]], plaster, 0.22);
    // Sem madeira: em cima e embaixo, o próprio vidro dos andares
    this.quad([[0, FLOOR, GLASS_RECESS], [INNER, FLOOR, GLASS_RECESS], [INNER, FLOOR, BACK], [0, FLOOR, BACK]], GLASS, [0.8, 0.8, 0.25, 0.25]);
    this.quad([[0, CEILING, 0], [INNER, CEILING, 0], [INNER, CEILING, BACK], [0, CEILING, BACK]], GLASS, [0.6, 0.6, 0.18, 0.18]);
    // A soleira da porta, em cima do vidro em pé
    this.quad([[INNER, 0, NEAR], [SHAFT_WIDTH / 2, 0, NEAR], [SHAFT_WIDTH / 2, 0, FAR], [INNER, 0, FAR]], GLASS, 0.5);
  }

  /** Onde o elevador termina e há uma sala embaixo, a tábua do teto dela continua. */
  private addBoard(): void {
    // Da cor que `boardEdge` (rooms.glsl) dá às tábuas das salas, e como lá, sem o tom da luz da sala
    const wood = hex('#a88a6a');
    const [end, top] = [SHAFT_WIDTH / 2, SLAB + BOARD_THICKNESS];
    this.quad([[0, SLAB, 0], [end, SLAB, 0], [end, top, 0], [0, top, 0]], wood, [0.89, 0.89, 1.03, 1.03], 0, true);
    this.quad([[0, top, 0], [end, top, 0], [end, top, GLASS_RECESS], [0, top, GLASS_RECESS]], wood, 0.62, 0, true);
  }

  /** O pedaço da tábua do andar de cima que ficaria no teto do elevador: ver `cut`. */
  private addHole(): void {
    this.quad([[0, TOP, 0], [INNER, TOP, 0], [INNER, CEILING, 0], [0, CEILING, 0]], [20, 30, 32]);
    this.quad([[0, CEILING, 0], [INNER, CEILING, 0], [INNER, CEILING, GLASS_RECESS], [0, CEILING, GLASS_RECESS]], [20, 30, 32]);
  }

  /** Batente: a grossura da parede. */
  private addFrame(from: number, to: number, frame: Color): void {
    this.quad([[from, 0, NEAR], [to, 0, NEAR], [to, DOOR_HEIGHT, NEAR], [from, DOOR_HEIGHT, NEAR]], frame, 0.5);
    this.quad([[from, 0, FAR], [to, 0, FAR], [to, DOOR_HEIGHT, FAR], [from, DOOR_HEIGHT, FAR]], frame, 0.8);
    this.quad([[from, DOOR_HEIGHT, NEAR], [to, DOOR_HEIGHT, NEAR], [to, DOOR_HEIGHT, FAR], [from, DOOR_HEIGHT, FAR]], frame, 0.35);
  }

  private addDoor(): void {
    this.addFrame(INNER, SEAM, GLASS);

    const [red, rubber, stripe] = [hex(RED_COLOR), hex('#33383b'), hex('#fff0cf')];
    const seal = NEAR + 4;
    for (const [x, out, light] of [[OUTER - 6, 0.3, 0.95], [OUTER - 14, -0.3, 0.5]] as const) {
      this.side(x, NEAR, seal, 0, DOOR_HEIGHT, rubber, light, SLIDE);
      this.side(x, seal, FAR, 0, DOOR_HEIGHT, red, [light, light * 0.85, light * 0.75, light * 0.9], SLIDE);
      this.side(x + out, seal, FAR, 44, 48, stripe, light, SLIDE);
    }
    this.quad([
      [OUTER - 14, 0, NEAR], [OUTER - 6, 0, NEAR], [OUTER - 6, DOOR_HEIGHT, NEAR], [OUTER - 14, DOOR_HEIGHT, NEAR],
    ], rubber, 1, SLIDE);
  }

  /** Luzinha em cima da porta, do lado da sala: verde = livre, vermelha = trancada. */
  private addLamp(color: Color): void {
    const [x, from, to, bottom, top] = [OUTER + 3, DOOR_DEPTH - 9, DOOR_DEPTH + 9, DOOR_HEIGHT + 9, DOOR_HEIGHT + 15];
    this.quad([[x, bottom, from], [x, bottom, to], [x, top, to], [x, top, from]], color, 1, 0, true);
    this.quad([[OUTER, bottom, from], [x, bottom, from], [x, top, from], [OUTER, top, from]], color, 0.8, 0, true);
    this.quad([[OUTER, bottom, from], [x, bottom, from], [x, bottom, to], [OUTER, bottom, to]], color, 0.6, 0, true);
  }

  private addShell(): void {
    const none: Color = [0, 0, 0];
    this.side(OUTER, 0, NEAR, 0, TOP, none);
    this.side(OUTER, NEAR, FAR, DOOR_HEIGHT, TOP, none);
    this.side(OUTER, FAR, ROOM_INNER.depth, 0, TOP, none);
    this.quad([[SEAM, 0, 0], [OUTER, 0, 0], [OUTER, TOP, 0], [SEAM, TOP, 0]], none);
    this.quad([[INNER, 0, GLASS_RECESS], [SEAM, 0, GLASS_RECESS], [SEAM, TOP, GLASS_RECESS], [INNER, TOP, GLASS_RECESS]], none);
    // E o vidro de cima: onde o elevador termina, nenhuma parede do outro andar o protege.
    for (const below of [SLAB, TOP]) {
      const [bottom, top] = [below + BOARD_THICKNESS, below - SLAB - BOARD_THICKNESS];
      this.quad([
        [0, bottom, GLASS_RECESS], [OUTER, bottom, GLASS_RECESS], [OUTER, top, GLASS_RECESS], [0, top, GLASS_RECESS],
      ], none);
    }
  }

  /** O piso e o fundo da laje. A frente das tábuas não entra: a do elevador só é desenhada depois. */
  private addLevels(floor: number, below: number): void {
    const none: Color = [0, 0, 0];
    for (const [from, to, heights] of [[0, INNER, [floor, below]], [INNER, OUTER, [0, SLAB]]] as const) {
      for (const height of heights) {
        this.quad([[from, height, 0], [to, height, 0], [to, height, BACK], [from, height, BACK]], none);
      }
    }
  }
}
