import type { ClothesId } from '../../sim/residents/wardrobe.ts';
import type { Look } from '../../sim/types.ts';
import { loadBinary, loadImage } from '../files.ts';
import { createBuffer } from '../webgl/gl.ts';
import { createTexture } from '../webgl/textures.ts';
import { UNIFORM_SKIN } from './garments.ts';
import { VERTEX_BYTES } from './modelFormat.ts';

/** Um trecho do arquivo de modelos: onde começa e quantos índices tem. */
interface Part { first: number; count: number }
/** Peças de um arquivo, juntas em um só par de buffers (listas de números na memória da placa de vídeo). */
export interface Pack { parts: Map<string, Part>; vertices: WebGLBuffer; indices: WebGLBuffer }

/** O arquivo com corpos, cabeças, cabelos, pés e comidas. */
const RESIDENTS = 'residents';

/**
 * Tudo o que se baixa para desenhar os Reds. Cada roupa vem em um arquivo, só quando alguém a veste: o guarda-roupa pode
 * crescer sem pesar na abertura do jogo.
 */
export class Wardrobe3D {
  /** Corpos, cabeças e o resto que não é roupa. null = ainda está chegando. */
  residents: Pack | null = null;
  private readonly shoes = new Map<ClothesId, Pack>();
  private readonly skins = new Map<string, WebGLTexture>();
  private readonly loading = new Map<string, Promise<void>>();

  /** `onLoad` é chamado a cada arquivo que chega. */
  constructor(private readonly gl: WebGLRenderingContext, private readonly onLoad: () => void) {
    this.want(RESIDENTS);
  }

  /** O calçado, se já chegou. Se não, pede. */
  shoesOf(item: ClothesId): Pack | null {
    const pair = this.shoes.get(item);
    if (!pair) this.want(`shoes/${item}`);
    return pair ?? null;
  }

  /** A imagem da roupa, se já chegou. Se não, pede. */
  skinOf(name: string): WebGLTexture | null {
    const skin = this.skins.get(name);
    if (!skin) this.want(`skins/${name}`);
    return skin ?? null;
  }

  /** Espera tudo o que é preciso para desenhar alguém com este visual. */
  async ready({ outfit: { top, bottom, shoes }, noUniform }: Look): Promise<void> {
    const names = [RESIDENTS, `shoes/${shoes.item}`];
    if (!noUniform) names.push(`skins/${UNIFORM_SKIN}`);
    for (const worn of [top, bottom]) if (worn) names.push(`skins/${worn.item}`);
    await Promise.all(names.map((name) => this.load(name)));
  }

  /** Espera os corpos e as comidas, sem roupa nenhuma. */
  readyNaked(): Promise<void> {
    return this.load(RESIDENTS);
  }

  /** Pede um arquivo que alguém usa, sem esperar por ele. */
  private want(name: string): void {
    if (this.loading.has(name)) return;
    this.load(name).catch((error: unknown) => console.error(`Não foi possível carregar ${name}`, error));
  }

  /** Cada arquivo é baixado uma vez só. */
  private load(name: string): Promise<void> {
    let loaded = this.loading.get(name);
    if (!loaded) {
      loaded = this.fetch(name).then(this.onLoad);
      this.loading.set(name, loaded);
    }
    return loaded;
  }

  /** `name`: "residents", "skins/<peça>" ou "shoes/<calçado>". */
  private async fetch(name: string): Promise<void> {
    const { gl } = this;
    const [folder, item] = name.split('/') as [string, string | undefined];
    if (folder === 'skins') {
      // Só cinza e transparência: metade da memória de uma imagem colorida. Premultiplicar evita um risco na borda da roupa.
      const image = await loadImage(`${name}.webp`);
      this.skins.set(item!, createTexture(gl, image, gl.LUMINANCE_ALPHA, { mipmap: true, premultiply: true }));
      return;
    }
    const pack = readPack(gl, await loadBinary(`models/${name}.bin`), name);
    if (item) this.shoes.set(item as ClothesId, pack);
    else this.residents = pack;
  }
}

/** Lê um arquivo de modelos feito por `npm run bake:models` e o manda para a placa de vídeo. */
function readPack(gl: WebGLRenderingContext, file: ArrayBuffer, name: string): Pack {
  // Um índice em JSON, precedido do tamanho dele, e depois os pontos e os triângulos de cada peça
  const [size] = new Uint32Array(file, 0, 1) as unknown as [number];
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as {
    name: string; vertices: number; indices: number;
  }[];
  const total = (key: 'vertices' | 'indices') => header.reduce((sum, part) => sum + part[key], 0);
  if (total('vertices') > 65535) throw new Error(`${name}: vértices demais para índices de 16 bits`);
  const vertices = new Uint8Array(total('vertices') * VERTEX_BYTES);
  const indices = new Uint16Array(total('indices'));
  const parts = new Map<string, Part>();
  let [at, vertex, index] = [4 + size, 0, 0];
  for (const part of header) {
    const bytes = part.vertices * VERTEX_BYTES;
    vertices.set(new Uint8Array(file, at, bytes), vertex * VERTEX_BYTES);
    const own = new Uint16Array(file, at + bytes, part.indices);
    for (let i = 0; i < own.length; i++) indices[index + i] = own[i]! + vertex;
    parts.set(part.name, { first: index, count: part.indices });
    at += bytes + Math.ceil(part.indices / 2) * 4;
    vertex += part.vertices;
    index += part.indices;
  }
  return {
    parts,
    vertices: createBuffer(gl, gl.ARRAY_BUFFER, vertices),
    indices: createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, indices),
  };
}
