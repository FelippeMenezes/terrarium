// O que vai impresso na sala de cardio: a tela do pedômetro e o cartaz. Roda dentro do Chrome. Pinta nos espaços que sobraram na
// folha da sala de localização (`base`), como paint-gym.js. Marcas de brincadeira.

/** `prints`: o lugar de cada pintura na folha, em pixels (CARDIO_PRINTS, em bake-rooms.mjs). */
export async function paintCardio({ base, sheet, prints }) {
  const canvas = new OffscreenCanvas(sheet.width, sheet.height);
  const c = canvas.getContext('2d');
  c.drawImage(await createImageBitmap(new Blob([Uint8Array.fromBase64(base)])), 0, 0);
  const rect = (color, x, y, w, h, round = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill(); };
  const line = (color, width, ...points) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
    c.stroke();
  };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, style = '900') => {
    c.save();
    c.font = `${style} ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = color;
    c.translate(x, y); c.scale(Math.min(1, room / c.measureText(text).width), 1); c.fillText(text, 0, 0);
    c.restore();
  };
  const paint = {
    console(w, h) {
      rect('#23262c', 0, 0, w, h);
      write('REDPASSO', w / 2, 15, 20, w * 0.6, '#ff5a4a');
      rect('#b9cba6', 14, 28, w - 28, 88, 8);
      write('10000', w / 2, 66, 62, w * 0.72, '#1d2a1c');
      write('PASSOS', w / 2, 103, 18, w * 0.5, '#1d2a1c');
      for (const [i, color] of ['#e8b030', '#d3202a', '#e9e6dc'].entries()) rect(color, w / 2 - 78 + i * 56, 127, 44, 24, 12);
    },
    poster(w, h) {
      rect('#f3f1ea', 0, 0, w, h);
      rect('#17708a', 0, 0, w, 104);
      write('CORRA!', w / 2, 38, 54, w * 0.86, '#ffffff');
      write('sem sair do lugar', w / 2, 82, 24, w * 0.84, '#ffe08a', 'italic 700');
      // Um coração, com a batida que o atravessa
      const [x, y] = [w / 2, 186];
      c.fillStyle = '#d3202a'; c.beginPath(); c.moveTo(x, y + 62);
      c.bezierCurveTo(x - 104, y - 6, x - 62, y - 76, x, y - 30);
      c.bezierCurveTo(x + 62, y - 76, x + 104, y - 6, x, y + 62); c.fill();
      line('#ffffff', 7, [x - 70, y], [x - 30, y], [x - 16, y - 26], [x + 4, y + 30], [x + 20, y], [x + 70, y]);
      write('ESTAMINA', w / 2, h - 22, 28, w * 0.8, '#17708a');
    },
  };
  for (const { name, x, y, width, height } of prints) {
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, width, height); c.clip();
    paint[name](width, height);
    c.restore();
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
