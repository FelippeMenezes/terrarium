// A frente do exaustor da cozinha: a moldura de aço galvanizado, as venezianas, os avisos e o nome. Roda dentro do
// Chrome, e o shader das salas (rooms.glsl) a aplica na caixa dele, onde só a moldura tem relevo.

/** `frame`: largura da moldura, de 0 a 1 em relação ao lado. */
export async function paintExhaust({ frame }) {
  const size = 512;
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext('2d');
  const edge = size * frame;
  const gradient = (from, to, stops) => {
    const paint = c.createLinearGradient(0, from, 0, to);
    stops.forEach(([at, color]) => paint.addColorStop(at, color));
    return paint;
  };
  // Mais escuro que o aço de verdade: a luz da sala clareia tudo, e ele sumiria no azulejo branco
  c.fillStyle = '#8d969b';
  c.fillRect(0, 0, size, size);

  // As venezianas: cada uma tem uma dobra clara em cima, desce e faz sombra na de baixo
  const blades = 7;
  const tall = (size - edge * 2) / blades;
  c.fillStyle = '#1b1e21';
  c.fillRect(edge, edge, size - edge * 2, size - edge * 2);
  for (let i = 0; i < blades; i++) {
    const y = edge + i * tall;
    c.fillStyle = gradient(y, y + tall, [
      [0, '#0d0f11'], [0.12, '#1b1f22'], [0.2, '#d3dade'], [0.3, '#4f585d'], [0.38, '#a3adb2'], [0.8, '#78838a'], [0.9, '#4a5358'], [1, '#0d0f11'],
    ]);
    c.fillRect(edge + 5, y, size - edge * 2 - 10, tall);
    // O pino preto em que ela gira, dos dois lados
    c.fillStyle = '#15171a';
    for (const x of [edge, size - edge - 14]) c.fillRect(x, y + tall * 0.1, 14, tall * 0.26);
  }

  // Emendas da moldura e parafusos
  c.strokeStyle = '#3f474b';
  c.lineWidth = 3;
  for (const y of [edge, size - edge]) {
    for (const x of [0, size - edge]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + edge, y);
      c.stroke();
    }
  }
  for (const x of [edge * 0.5, size - edge * 0.5]) {
    for (const y of [edge * 0.5, size - edge * 0.5]) {
      c.fillStyle = '#3f474b';
      c.beginPath();
      c.arc(x, y, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#eef1f2';
      c.beginPath();
      c.arc(x - 1.5, y - 1.5, 5, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Os avisos, nos dois lados: perigo, leia o manual e não ponha a mão
  for (const x of [edge * 0.5, size - edge * 0.5]) {
    const r = edge * 0.36;
    let y = edge * 1.55;
    c.fillStyle = '#f5c400';
    c.strokeStyle = '#15171a';
    c.beginPath();
    c.moveTo(x, y - r);
    c.lineTo(x + r, y + r * 0.8);
    c.lineTo(x - r, y + r * 0.8);
    c.closePath();
    c.fill();
    c.stroke();
    y += edge * 0.95;
    c.fillStyle = '#1b57b5';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillRect(x - r * 0.45, y - r * 0.4, r * 0.9, r * 0.8);
    y += edge * 0.95;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#15171a';
    c.fillRect(x - r * 0.35, y - r * 0.45, r * 0.7, r * 0.9);
    c.strokeStyle = '#cf1f1f';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x, y, r - 2, 0, Math.PI * 2);
    c.moveTo(x - r * 0.65, y - r * 0.65);
    c.lineTo(x + r * 0.65, y + r * 0.65);
    c.stroke();
    c.lineWidth = 3;
  }

  // Marca de brincadeira, em letras separadas, como na foto que o dono mandou
  c.font = `bold ${edge}px "Liberation Sans", Arial, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#04391d';
  [...'LUFTMINI'].forEach((letter, i) => c.fillText(letter, size * (0.17 + (i * 0.66) / 7), size - edge * 0.46));

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
