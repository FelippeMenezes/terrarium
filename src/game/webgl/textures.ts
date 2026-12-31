// Imagens que vão para a memória da placa de vídeo, onde se chamam texturas.

/** O que muda de uma textura para outra. */
interface TextureOptions {
  /**
   * Guarda também versões cada vez menores da imagem (mipmap). Vista de longe, ela não cintila. O WebGL 1 só aceita isso
   * em imagens com lados em potência de 2.
   */
  mipmap?: boolean;
  /**
   * Multiplica a cor pela opacidade antes de guardar. Sem isso, as beiradas de um desenho transparente ganham uma linha
   * escura, que vem da cor dos pontos invisíveis em volta dele.
   */
  premultiply?: boolean;
}

/** `format`: `gl.RGB` para imagens opacas e `gl.RGBA` para as que têm transparência. */
export function createTexture(
  gl: WebGLRenderingContext, image: TexImageSource, format: number, { mipmap = false, premultiply = false }: TextureOptions = {},
): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  // Fora das bordas, repete o último ponto em vez de recomeçar a imagem
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  return texture;
}
