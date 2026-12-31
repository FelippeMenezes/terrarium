import type { Room } from '../../sim/aquarium/layout.ts';
import { type Modules, ROOMS } from '../../sim/furniture/index.ts';
import { loadBinary, loadImage } from '../files.ts';
import { isUnlit } from '../scenery/roomLights.ts';
import { BOARD_THICKNESS, floorY } from '../scenery/rooms.ts';
import { createBuffer, createProgram, PROJECT, useAttributes, useProgram, type Program, type View } from '../webgl/gl.ts';
import { createTexture } from '../webgl/textures.ts';

// As salas com os móveis. A forma e a pintura, já com a luz das lâmpadas, vêm prontas de public/rooms, feitas por
// `npm run bake:rooms`: aqui não se calcula luz nenhuma, e é isso que deixa o cenário leve.

/** Uma sala na memória da placa de vídeo. */
interface RoomMesh { vertices: WebGLBuffer; indices: WebGLBuffer; count: number; texture: WebGLTexture }

const SIZES: Modules[] = [1, 2, 3];
/** Uma malha para cada ambiente e tamanho de sala. Salas iguais usam a mesma. */
const KINDS = ROOMS.flatMap((activity) => SIZES.map((modules) => ({ activity, modules, name: `${activity}-${modules}` })));
/** Bytes por ponto: x, y, profundidade (Int16) e u, v (Uint16). Ver bake-rooms.mjs. */
const STRIDE = 10;
/** Os números inteiros do arquivo valem 1/16 de unidade do mapa cada. */
const SCALE = 1 / 16;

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

/** Baixa as salas e desenha as que estão na tela. */
export class RoomMeshes {
  private readonly program: Program;
  private readonly meshes = new Map<string, RoomMesh>();

  /** `onLoad` é chamado a cada sala que chega: o cenário precisa ser refeito. */
  constructor(private readonly gl: WebGLRenderingContext, onLoad: () => void) {
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUv']);
    for (const { name } of KINDS) {
      this.load(name).then(onLoad).catch((error: unknown) => {
        console.error(`Não foi possível carregar a sala ${name}`, error);
      });
    }
  }

  /** Quantas já chegaram. */
  get loaded(): number {
    return this.meshes.size;
  }

  /** Desenha as salas de `rooms`. */
  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, program: { uniforms } } = this;
    useProgram(gl, this.program, view);
    // Agrupadas por tipo: trocar de malha e de textura custa mais que desenhar de novo a mesma
    for (const kind of KINDS) {
      const mesh = this.meshes.get(kind.name);
      if (!mesh) continue;
      let bound = false;
      for (const room of rooms) {
        if (room.activity !== kind.activity || room.modules !== kind.modules) continue;
        if (!bound) this.bind(mesh);
        bound = true;
        gl.uniform1f(uniforms.uUnlit!, isUnlit(room) ? 1 : 0);
        this.place(mesh, room, room.floor);
        // A de vidro não tem tábua: o Tank3D desenha o teto dela
        if (room.floor === 0 && room.activity !== 'glass') this.drawCeilingBoard(view, mesh, room);
      }
    }
  }

  /** Desenha a malha ligada no lugar desta sala. */
  private place(mesh: RoomMesh, { left, width }: Room, floor: number): void {
    const { gl } = this;
    gl.uniform3f(this.program.uniforms.uRoom!, left + width / 2, floorY(floor), SCALE);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  /**
   * A tábua do teto de uma sala faz parte da malha da sala de cima. No primeiro andar não há nenhuma: a própria
   * malha é repetida um andar acima, recortada na altura da tábua, que ali cobre tudo o que está atrás.
   */
  private drawCeilingBoard(view: View, mesh: RoomMesh, room: Room): void {
    const { gl } = this;
    const { width, height } = gl.canvas;
    const row = (y: number) => Math.round((0.5 + (view.y - y) / view.height) * height);
    const [bottom, top] = [row(0), row(-BOARD_THICKNESS)];
    if (bottom >= height || top <= 0) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, bottom, width, top - bottom);
    this.place(mesh, room, -1);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Liga a malha e a imagem de um tipo de sala, para os próximos desenhos. */
  private bind(mesh: RoomMesh): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, mesh.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    useAttributes(gl, STRIDE, [[3, gl.SHORT, false, 0], [2, gl.UNSIGNED_SHORT, true, 6]]);
  }

  /** Baixa e guarda um tipo de sala. O formato do arquivo é o de bake-rooms.mjs. */
  private async load(name: string): Promise<void> {
    const [image, file] = await Promise.all([loadImage(`rooms/${name}.webp`), loadBinary(`rooms/${name}.mesh`)]);
    const { gl } = this;
    // O arquivo começa com dois números: quantos pontos e quantos índices vêm depois
    const [vertices, indices] = new Uint32Array(file, 0, 2) as unknown as [number, number];
    const texture = createTexture(gl, image, gl.RGB, { mipmap: true });
    // Deixa nítido o piso, que é visto muito inclinado.
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.meshes.set(name, {
      vertices: createBuffer(gl, gl.ARRAY_BUFFER, new Uint8Array(file, 8, vertices * STRIDE)),
      indices: createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(file, 8 + vertices * STRIDE, indices)),
      count: indices,
      texture,
    });
  }
}
