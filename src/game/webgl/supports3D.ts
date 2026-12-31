import { MAX_TEXTURE } from '../scenery/rooms.ts';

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
