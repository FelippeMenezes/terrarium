import { createBuffer, createProgram, useAttributes, type Program } from '../webgl/gl.ts';

// De longe são dezenas de salas, com milhares de triângulos cada. Com a câmera parada, elas são desenhadas uma vez em uma
// textura, e só os Reds se refazem a cada quadro.

const VERTEX = `
  attribute vec2 aPoint;
  varying vec2 vUv;
  void main() { vUv = aPoint * .5 + .5; gl_Position = vec4(aPoint, 0., 1.); }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(texture2D(uTexture, vUv).rgb, 1.); }`;

/** Foto do cenário parado, para a visão de longe. */
export class FarPhoto {
  private readonly program: Program;
  /** Um triângulo só, maior que a tela: cobre tudo com três pontos. */
  private readonly corners: WebGLBuffer;
  /** `key` diz de que câmera e de que cenário é a foto guardada. */
  private photo: { target: WebGLFramebuffer; texture: WebGLTexture; key: string } | null = null;

  constructor(private readonly gl: WebGLRenderingContext) {
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint']);
    this.corners = createBuffer(gl, gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]));
  }

  /** Cola a foto na tela. Se `key` mudou, tira outra antes: `draw` desenha o cenário. */
  paste(key: string, draw: () => void): void {
    const { gl } = this;
    const { width, height } = gl.canvas;
    if (this.photo?.key !== key) this.take(key, draw);
    gl.viewport(0, 0, width, height);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.program.program);
    gl.bindTexture(gl.TEXTURE_2D, this.photo!.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    useAttributes(gl, 0, [[2, gl.FLOAT, false, 0]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  /** Desenha o cenário na textura, em vez de na tela. */
  private take(key: string, draw: () => void): void {
    const { gl } = this;
    const { width, height } = gl.canvas;
    this.drop();
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    // Do tamanho exato da tela: não há o que suavizar
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST);

    // Um framebuffer é uma "tela" escondida: o que se desenha nele vai para a textura. A profundidade só serve durante a foto.
    const [target, depth] = [gl.createFramebuffer()!, gl.createRenderbuffer()!];
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteRenderbuffer(depth);
    this.photo = { target, texture, key };
  }

  /** Devolve à placa a memória da foto anterior. */
  private drop(): void {
    if (!this.photo) return;
    this.gl.deleteFramebuffer(this.photo.target);
    this.gl.deleteTexture(this.photo.texture);
    this.photo = null;
  }
}
