// O que vai impresso na fábrica de armas: a frente do multímetro, a placa da impressora, o rótulo da
// bateria, a régua do paquímetro e o projeto do rifle. Roda dentro do Chrome. As vagas de textura da ferramenta acabaram: por isso ele pinta
// no espaço que sobra embaixo da folha da sala de localização (`base`, de paint-radar.js). Marcas de brincadeira.

/** `prints`: o lugar de cada pintura na folha, em pixels (FACTORY_PRINTS, em bake-rooms.mjs). */
export async function paintFactory({ base, sheet, prints }) {
  const canvas = new OffscreenCanvas(sheet.width, sheet.height);
  const c = canvas.getContext('2d');
  c.drawImage(await createImageBitmap(new Blob([Uint8Array.fromBase64(base)])), 0, 0);
  const rect = (color, x, y, w, h, round = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill(); };
  const disc = (color, x, y, r) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const line = (color, width, ...points) => {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
    c.stroke();
  };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color) => {
    c.save();
    c.font = `bold ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = color;
    c.translate(x, y); c.scale(Math.min(1, room / c.measureText(text).width), 1); c.fillText(text, 0, 0);
    c.restore();
  };

  const paint = {
    // O multímetro, que faz de painel da impressora. O botão giratório tem relevo no shader, no mesmo lugar: a 48 de 103 de altura
    meter(w, h) {
      rect('#c41820', 0, 0, w, h);
      rect('#1d2024', 14, 14, w - 28, h - 28, 20);
      rect('#aebf9c', 30, 34, w - 60, 112, 8);
      write('PAUSADA', w / 2, 60, 30, w - 80, '#1b2418');
      write('54%', w / 2, 110, 66, w - 80, '#1b2418');
      write('REDMETER', w / 2, 172, 26, w - 60, '#ffffff');
      const [x, y, r] = [w / 2, h * (1 - 48 / 103.2), 62];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        line(i % 4 ? '#d9dde0' : '#ffcf33', 5, [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * (r + 13), y + Math.sin(a) * (r + 13)]);
      }
      write('V', x - 92, y, 28, 30, '#ffcf33'); write('A', x + 92, y, 28, 30, '#ffcf33');
      [['#d3202c', 'V'], ['#2b2f33', 'COM'], ['#d3202c', '10A']].forEach(([color, name], i) => {
        const at = w * (0.25 + i * 0.25);
        disc('#d9dde0', at, h - 76, 19); disc(color, at, h - 76, 15); disc('#050505', at, h - 76, 7);
        write(name, at, h - 40, 18, 50, '#ffffff');
      });
    },
    printer(w, h) {
      rect('#b3141c', 0, 0, w, h);
      write('REDPRINT 3000', w / 2, h / 2 + 2, 60, w * 0.9, '#ffffff');
    },
    battery(w, h) {
      rect('#14161a', 0, 0, w, h);
      rect('#b8763a', 0, 0, w, h * 0.27);
      write('9V', w / 2, h * 0.15, 46, w - 16, '#14161a');
      c.save(); c.translate(w / 2, h * 0.63); c.rotate(-Math.PI / 2);
      write('DuraVoltz', 0, 0, 40, h * 0.66, '#f0d7b8'); c.restore();
    },
    // O projeto, à caneta azul em papel quadriculado: o pregador, a mola, o fósforo e as medidas
    blueprint(w, h) {
      rect('#f3f1e6', 0, 0, w, h);
      for (let x = 0; x < w; x += 27) rect('#b5cfdf', x, 0, 2, h);
      for (let y = 0; y < h; y += 27) rect('#b5cfdf', 0, y, w, 2);
      const INK = '#1d3f8f';
      write('RIFLE DE PREGADOR', w / 2, 44, 44, w - 50, '#b3141c');
      c.strokeStyle = INK; c.lineWidth = 5; c.lineJoin = 'round';
      c.strokeRect(80, 170, 430, 34);
      line(INK, 5, [80, 290], [100, 256], [360, 206], [372, 232], [120, 306], [80, 290]);
      c.beginPath(); c.arc(318, 206, 32, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(318, 206, 15, 0, Math.PI * 2); c.stroke();
      line('#b3141c', 7, [380, 152], [528, 152]); disc('#b3141c', 532, 152, 12);
      line(INK, 3, [80, 350], [510, 350]); line(INK, 3, [80, 338], [80, 362]); line(INK, 3, [510, 338], [510, 362]);
      write('7,2 cm', 295, 380, 32, 200, INK);
      write('fósforo', 440, 118, 26, 120, INK); write('mola', 424, 262, 26, 90, INK);
    },
    // A régua do paquímetro, em milímetros: 16 cm
    caliper(w, h) {
      rect('#c9ced2', 0, 0, w, h);
      for (let i = 0; i <= 160; i++) rect('#20262c', 3 + (i * (w - 8)) / 160, h - (i % 10 ? (i % 5 ? 16 : 24) : 32), 1.6, 32);
      for (let i = 1; i < 16; i++) write(String(i), 3 + (i * (w - 8)) / 16, 15, 22, 34, '#20262c');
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
