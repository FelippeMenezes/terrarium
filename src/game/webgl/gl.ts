// Peças pequenas de WebGL, comuns ao cenário e aos Reds. WebGL é a maneira de o navegador falar direto com a placa de
// vídeo. Aqui se usa a versão 1, a única que os computadores antigos têm garantida.

/** O que a câmera vê: ponto do mapa no centro da tela, tamanho da área visível e distância da câmera. */
export interface View {
  x: number;
  y: number;
  width: number;
  height: number;
  distance: number;
}

/** Trecho de profundidade que aparece: da moldura do aquário até além da parede do fundo. */
const NEAREST = -60;
const DEEPEST = 345;

/**
 * Perspectiva: quanto mais fundo o ponto, mais ele se aproxima do centro da tela.
 * `p` é x, y (para baixo, como no Phaser) e profundidade. `order` é a profundidade usada
 * só para decidir quem cobre quem; quase sempre é a mesma do ponto.
 */
export const PROJECT = `
  uniform vec2 uCenter;
  uniform vec2 uZoom;
  uniform vec3 uCamera; // distância e os dois termos da escala de profundidade
  vec4 project(vec3 p, float order) {
    float w = (uCamera.x + p.z) / uCamera.x;
    float o = (uCamera.x + order) / uCamera.x;
    vec2 at = (p.xy - uCenter) * uZoom;
    return vec4(at.x, -at.y, w * (uCamera.y + uCamera.z / o), w);
  }`;

/** Lugar de cada valor que o jogo passa ao shader (uniform), pelo nome dele. */
type Uniforms = Record<string, WebGLUniformLocation>;
/**
 * Um programa da placa de vídeo. Ele tem duas partes, os shaders: o de vértices diz onde cada ponto da malha cai na tela,
 * e o de fragmentos, de que cor fica cada ponto da tela.
 */
export interface Program { program: WebGLProgram; uniforms: Uniforms }

/**
 * Compila e liga os dois shaders. `attributes`: o que cada vértice traz, na ordem em que `useAttributes` vai apontar.
 */
export function createProgram(
  gl: WebGLRenderingContext, vertex: string, fragment: string, attributes: string[],
): Program {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(`Shader: ${gl.getShaderInfoLog(shader)}`);
    }
    gl.attachShader(program, shader);
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`Shader: ${gl.getProgramInfoLog(program)}`);
  }
  const uniforms: Uniforms = {};
  const count = gl.isContextLost() ? 0 : gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(program, i)!.name.replace('[0]', '');
    uniforms[name] = gl.getUniformLocation(program, name)!;
  }
  return { program, uniforms };
}

/** Ativa o programa e posiciona a câmera. */
export function useProgram(gl: WebGLRenderingContext, { program, uniforms }: Program, view: View): void {
  gl.useProgram(program);
  const near = (view.distance + NEAREST) / view.distance;
  const far = (view.distance + DEEPEST) / view.distance;
  const b = 2 / (1 / far - 1 / near);
  gl.uniform2f(uniforms.uCenter!, view.x, view.y);
  gl.uniform2f(uniforms.uZoom!, 2 / view.width, 2 / view.height);
  gl.uniform3f(uniforms.uCamera!, view.distance, -1 - b / near, b);
}

/** Copia uma lista de números para a memória da placa de vídeo. `target`: se são vértices ou índices. */
export function createBuffer(
  gl: WebGLRenderingContext, target: number, data: ArrayBufferView<ArrayBuffer>,
): WebGLBuffer {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(target, buffer);
  gl.bufferData(target, data, gl.STATIC_DRAW);
  return buffer;
}

/** Aponta os atributos 0, 1, 2... e desliga os que o programa anterior deixou ligados. */
export function useAttributes(
  gl: WebGLRenderingContext, stride: number,
  list: [size: number, type: number, normalized: boolean, offset: number][],
): void {
  for (let i = 0; i < 6; i++) {
    const attribute = list[i];
    if (attribute) {
      const [size, type, normalized, offset] = attribute;
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, type, normalized, stride, offset);
    } else {
      gl.disableVertexAttribArray(i);
    }
  }
}
