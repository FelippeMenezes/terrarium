// O calendário da cozinha: uma folhinha das que têm ímã atrás. Não tem ano, para não envelhecer.
// Roda dentro do Chrome, e o shader das salas (rooms.glsl) a aplica por cima da forma.

/** `half` e `tall`: metade da largura e da altura, em unidades do jogo. */
export async function paintCalendar({ half, tall }) {
  const width = 480;
  const height = Math.round((width * tall) / half);
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  const write = (text, x, y, size, color) => {
    c.font = `bold ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(text, x, y);
  };
  c.fillStyle = '#e9e6dc';
  c.fillRect(0, 0, width, height);

  // O cabeçalho, liso: o dono tirou o nome do mercado
  const head = height * 0.27;
  c.fillStyle = '#c4161c';
  c.fillRect(0, 0, width, head);
  c.fillStyle = '#f7c81e';
  c.fillRect(0, head, width, 10);

  write('JANEIRO', width / 2, head + 48, 54, '#1c3f94');
  // Sete colunas, a partir do domingo; o mês começa na sexta
  const left = width * 0.05;
  const column = (width - left * 2) / 7;
  const top = head + 104;
  const row = (height - top - 14) / 7;
  const center = (day) => [left + column * (day % 7 + 0.5), top + row * (Math.floor(day / 7) + 1.5)];
  [...'DSTQQSS'].forEach((letter, i) => write(letter, left + column * (i + 0.5), top + row * 0.45, 34, i ? '#1c3f94' : '#c4161c'));
  for (let day = 1; day <= 31; day++) {
    const cell = day + 4;
    const [x, y] = center(cell);
    write(String(day), x, y, 40, cell % 7 && day > 1 ? '#1d1f22' : '#c4161c');
  }
  // Um dia marcado a caneta
  c.strokeStyle = '#1f49c9';
  c.lineWidth = 6;
  c.beginPath();
  c.ellipse(...center(20 + 4), column * 0.52, row * 0.56, -0.2, 0.3, Math.PI * 2 + 0.6);
  c.stroke();

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
