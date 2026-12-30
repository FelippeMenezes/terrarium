// A plaquinha com a marca da sanduicheira: letras prateadas em fundo preto, da cor do plástico. Roda dentro do Chrome, e o
// shader das salas (rooms.glsl) a aplica na frente dela.

/** `ratio`: largura dividida pela altura. */
export async function paintBadge({ ratio }) {
  const height = 128;
  const width = Math.round(height * ratio);
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  c.fillStyle = '#19191b';
  c.fillRect(0, 0, width, height);
  c.font = 'bold 120px "Liberation Sans", Arial, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  // Marca de brincadeira
  const name = 'MUNDIAL';
  const wide = c.measureText(name).width;
  c.translate(width / 2, height * 0.84);
  c.scale((width * 0.94) / wide, 1.05);
  c.fillStyle = '#d4d7da';
  c.fillText(name, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
