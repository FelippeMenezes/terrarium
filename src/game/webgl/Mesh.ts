import { createBuffer, useAttributes } from './gl.ts';

// Malha é o nome que se dá a um objeto 3D: uma lista de pontos (vértices) e uma lista que diz quais pontos, de três em
// três, formam cada triângulo. Aqui ficam as duas etapas de toda peça do cenário feita por código:
//
// 1. `MeshBuilder` junta os pontos e os triângulos em listas comuns, fáceis de montar;
// 2. `Mesh` empacota tudo no formato compacto que a placa de vídeo lê, e desenha.

/** Um pedaço da malha, para desenhá-lo sozinho: em que índice começa e quantos usa. */
export interface MeshPart { first: number; count: number }

/** Um índice tem 16 bits: é o que o WebGL 1 garante em qualquer placa. */
const MOST_VERTICES = 65535;

/**
 * Junta os pontos e os triângulos de uma malha, ainda na memória comum. Depois, `Mesh` os manda para a placa de vídeo.
 */
export class MeshBuilder {
  readonly numbers: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];

  /** `numbersPerVertex`: quantos números cada ponto leva, fora a cor. Posição são 3; luz, imagem e outros somam mais. */
  constructor(readonly numbersPerVertex: number) {}

  get vertexCount(): number {
    return this.colors.length / 4;
  }

  /** Acrescenta um ponto e devolve o número dele, que os triângulos usam. `alpha`: opacidade, de 0 a 255. */
  vertex(numbers: readonly number[], color: readonly number[], alpha = 255): number {
    this.numbers.push(...numbers);
    for (const channel of color) this.colors.push(Math.min(255, channel));
    this.colors.push(alpha);
    return this.vertexCount - 1;
  }

  /** Liga três pontos já criados, pelo número que `vertex` devolveu. */
  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /** Quatro pontos em volta de uma face: dois triângulos. */
  quad(a: number, b: number, c: number, d: number): void {
    this.indices.push(a, b, c, a, c, d);
  }

  /** Marca como uma peça tudo o que `build` acrescentar. */
  part(build: () => void): MeshPart {
    const first = this.indices.length;
    build();
    return { first, count: this.indices.length - first };
  }
}

/** Uma malha já na memória da placa de vídeo. */
export class Mesh {
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly count: number;
  private readonly stride: number;
  private readonly attributes: Parameters<typeof useAttributes>[2];

  /** `sizes`: como os números de cada ponto se dividem entre os atributos do shader. A cor é sempre o último. */
  constructor(private readonly gl: WebGLRenderingContext, builder: MeshBuilder, sizes: readonly number[]) {
    const { numbers, colors, indices, vertexCount, numbersPerVertex } = builder;
    if (vertexCount > MOST_VERTICES) throw new Error('Vértices demais para índices de 16 bits');
    if (numbers.length !== vertexCount * numbersPerVertex) throw new Error('Há um ponto com números a mais ou a menos');

    // Cada ponto fica inteiro em um trecho seguido: os números (4 bytes cada) e, no fim, a cor (4 bytes ao todo).
    // `floats` e `bytes` são duas maneiras de escrever na mesma memória.
    const colorAt = numbersPerVertex * 4;
    this.stride = colorAt + 4;
    const memory = new ArrayBuffer(vertexCount * this.stride);
    const [floats, bytes] = [new Float32Array(memory), new Uint8Array(memory)];
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      for (let i = 0; i < numbersPerVertex; i++)
        floats[vertex * (numbersPerVertex + 1) + i] = numbers[vertex * numbersPerVertex + i]!;
      for (let i = 0; i < 4; i++) bytes[vertex * this.stride + colorAt + i] = colors[vertex * 4 + i]!;
    }
    let offset = 0;
    this.attributes = sizes.map((size) => {
      const attribute: [number, number, boolean, number] = [size, gl.FLOAT, false, offset];
      offset += size * 4;
      return attribute;
    });
    this.attributes.push([4, gl.UNSIGNED_BYTE, true, colorAt]);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices));
    this.count = indices.length;
  }

  /** Avisa a placa de que os próximos desenhos usam esta malha. */
  bind(): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, this.stride, this.attributes);
  }

  /** Desenha só uma peça ou, sem dizer qual, a malha inteira. Exige `bind` antes. */
  draw(part?: MeshPart): void {
    const { gl } = this;
    // Cada índice ocupa 2 bytes
    gl.drawElements(gl.TRIANGLES, part ? part.count : this.count, gl.UNSIGNED_SHORT, part ? part.first * 2 : 0);
  }
}
