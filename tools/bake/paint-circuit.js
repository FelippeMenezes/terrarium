// O que vai impresso na sala de circuito: o recado com o treino do dia, o cronômetro e a lateral do pneu. Roda dentro do Chrome. Pinta nos espaços
// que sobraram na folha da sala de localização (`base`), como paint-gym.js. Marcas de brincadeira.

/** `prints`: o lugar de cada pintura na folha, em pixels (CIRCUIT_PRINTS, em bake-rooms.mjs). `hole`: o raio do vão do pneu, com a beirada = 1. */
export async function paintCircuit({ base, sheet, prints, hole }) {
  const canvas = new OffscreenCanvas(sheet.width, sheet.height);
  const c = canvas.getContext('2d');
  c.drawImage(await createImageBitmap(new Blob([Uint8Array.fromBase64(base)])), 0, 0);
  const rect = (color, x, y, w, h, round = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill(); };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, style = '900') => {
    c.save();
    c.font = `${style} ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = color;
    c.translate(x, y); c.scale(Math.min(1, room / c.measureText(text).width), 1); c.fillText(text, 0, 0);
    c.restore();
  };
  const paint = {
    note(w, h) {
      rect('#f7e05a', 0, 0, w, h);
      // A faixa da cola, atrás do alto do papel
      rect('#efd64c', 0, 0, w, 16);
      c.save(); c.translate(w / 2, h / 2); c.rotate(-0.02); c.translate(-w / 2, -h / 2);
      write('TREINO DO DIA', w / 2, 30, 24, w * 0.88, '#c01824');
      rect('#c01824', 14, 44, w - 28, 3);
      write('9 ondas de corda', w / 2, 68, 21, w * 0.86, '#25356e', 'bold');
      write('1 pneu pra frente', w / 2, 97, 21, w * 0.86, '#25356e', 'bold');
      write('troca e repete!', w / 2, 126, 21, w * 0.8, '#25356e', 'bold');
      write('AGILIDADE', w / 2, 156, 22, w * 0.72, '#c01824');
      c.restore();
    },
    timer(w, h) {
      rect('#d3202a', 0, 0, w, h);
      rect('#17090b', 8, 8, w - 16, 66, 8);
      write('00:05', w / 2, 43, 58, w * 0.8, '#ff4a38');
      write('REDTIMER', 52, 91, 15, 80, '#ffffff');
      for (const [i, color] of ['#ffffff', '#f0b31c', '#23262c'].entries()) rect(color, 104 + i * 22, 83, 17, 17, 9);
    },
    tire(w, h) {
      rect('#37383d', 0, 0, w, h);
      c.translate(w / 2, h / 2);
      const ring = (radius, width, color) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(0, 0, radius * w / 2, 0, Math.PI * 2); c.stroke(); };
      ring(0.9, 4, '#d3202a'); ring(hole + 0.05, 4, '#232428');
      c.font = '900 23px "Liberation Sans", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f2efe6';
      // O nome dá a volta no pneu, duas vezes
      for (const [text, middle] of [['REDYEAR', 0], ['REDYEAR', Math.PI]]) [...text].forEach((letter, i) => {
        c.save(); c.rotate(middle + (i - 3) * 0.3); c.fillText(letter, 0, -(hole + 0.86) / 2 * w / 2); c.restore();
      });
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
