/** Prepara o WebGL e devolve uma função que fotografa uma folha inteira. */
export function createRenderer(source, layout) {
  const { frameWidth, frameHeight, ground, pixels, columns, frameCount } = layout;
  const width = frameWidth * pixels;
  const height = frameHeight * pixels;
  const canvas = new OffscreenCanvas(width, height);
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true });
  const program = gl.createProgram();
  const vertex = `#version 300 es
    void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.viewport(0, 0, width, height);

  const at = (name) => gl.getUniformLocation(program, name);
  gl.uniform2f(at('uSize'), frameWidth, frameHeight);
  gl.uniform1f(at('uScale'), pixels);
  gl.uniform1f(at('uGround'), ground);

  function shoot(s, pass) {
    for (const [name, value] of Object.entries(s)) {
      if (!name.startsWith('u')) continue;
      if (name === 'uKind' || name === 'uHair') gl.uniform1i(at(name), value);
      else if (Array.isArray(value)) gl[`uniform${value.length}f`](at(name), ...value);
      else gl.uniform1f(at(name), value);
    }
    gl.uniform1i(at('uPass'), pass);
    gl.uniform1i(at('uSleep'), s.sleep ? 1 : 0);
    gl.uniform1i(at('uFood'), s.food ? 1 : 0);
    gl.uniform1i(at('uShadow'), s.shadow ? 1 : 0);
    gl.uniform3fv(at('J'), s.joints.flat());
    // Enviar as linhas como colunas transpõe a matriz, que é a inversa de um giro.
    gl.uniformMatrix3fv(at('uBody'), false, s.body.flat());
    gl.uniformMatrix3fv(at('uHead'), false, s.head.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // readPixels preserva a cor exata das bordas semitransparentes.
    const data = new Uint8ClampedArray(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return new ImageData(data, width, height);
  }

  /** `poses`: uma pose resolvida (ver src/game/poses.ts) para cada quadro da folha. */
  async function sheet(poses, pass, quality) {
    const rows = Math.ceil(frameCount / columns);
    const target = new OffscreenCanvas(width * columns, height * rows);
    const context = target.getContext('2d');
    poses.forEach(({ t, ...pose }, i) => {
      const x = (i % columns) * width;
      const y = Math.floor(i / columns) * height;
      context.putImageData(shoot(pose, pass), x, y);
      if (pose.sleep && pass === 0) {
        context.fillStyle = `rgba(255,255,255,${0.95 - t * 0.7})`;
        context.font = `bold ${(8 + t * 5) * pixels}px sans-serif`;
        context.fillText('z', x + (24 + t * 12) * pixels, y + (42 - t * 24) * pixels);
      }
    });
    const blob = await target.convertToBlob({ type: 'image/webp', quality });
    return blob;
  }

  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return { sheet, gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'desconhecida' };
}
