// Peças pequenas de WebGL, comuns ao cenário e aos bonecos.

/** Ponto do mapa no centro da tela, tamanho da área visível e distância da câmera. */
export interface View {
  x: number;
  y: number;
  width: number;
  height: number;
  distance: number;
}

/** Trecho de profundidade que aparece: da barriga de quem está na frente à parede da casa. */
const NEAREST = -45;
const DEEPEST = 290;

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

export type Uniforms = Record<string, WebGLUniformLocation>;
export interface Program { program: WebGLProgram; uniforms: Uniforms }

/** `attributes`: nomes na ordem dos números 0, 1, 2... */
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
  for (let i = 0; i < 4; i++) {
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

export function createTexture(
  gl: WebGLRenderingContext, image: TexImageSource, format: number,
): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return texture;
}

export async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = import.meta.env.BASE_URL + url;
  await image.decode();
  return image;
}

export async function loadBinary(url: string): Promise<ArrayBuffer> {
  const response = await fetch(import.meta.env.BASE_URL + url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
}
