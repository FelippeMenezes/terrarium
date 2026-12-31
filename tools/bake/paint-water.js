// O que tem letra na sala de tratamento de água: os rótulos da garrafa e da bomba e o
// nome escrito a caneta no palito do filtro. Roda dentro do Chrome, e o shader das salas (rooms.glsl) aplica por cima
// das formas.

/** `prints`: lugar de cada pintura na folha, em unidades do mundo (WATER_PRINTS, em bake-rooms.mjs). */
export async function paintWater({ prints, sheet }) {
  const scale = 6;
  const canvas = new OffscreenCanvas(sheet.width * scale, sheet.height * scale);
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  /** Texto com a largura pedida, centralizado. `font`: peso e família. */
  const write = (text, x, y, wide, color, font = 'bold', family = '"Liberation Sans", Arial, sans-serif') => {
    c.save();
    c.font = `${font} 20px ${family}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.translate(x, y);
    c.scale(wide / c.measureText(text).width, wide / c.measureText(text).width);
    c.fillStyle = color;
    c.fillText(text, 0, 0);
    c.restore();
  };
  /** O azul do rótulo da garrafa, que a placa do banheiro repete (pedido do dono). */
  const labelBlue = (h) => {
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#1a4fa8');
    shade.addColorStop(1, '#0c3480');
    return shade;
  };
  const paint = {
    // Marca de brincadeira, como a de uma garrafa que o dono mandou: o nome em pé, a gota e a bolha
    bottle: (w, h) => {
      c.fillStyle = labelBlue(h);
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(w * 0.2, h / 2);
      c.rotate(-Math.PI / 2);
      write('Dyamante', 0, 0, h * 0.88, '#ffffff');
      c.restore();
      const [x, y, r] = [w * 0.46, h * 0.62, h * 0.24];
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(x, h * 0.08);
      c.bezierCurveTo(x + r * 0.35, y - r * 1.3, x + r, y - r * 0.75, x + r, y);
      c.arc(x, y, r, 0, Math.PI);
      c.bezierCurveTo(x - r, y - r * 0.75, x - r * 0.35, y - r * 1.3, x, h * 0.08);
      c.fill();
      c.beginPath();
      c.arc(w * 0.68, h * 0.74, 2.7, 0, Math.PI * 2);
      c.fill();
      write('sem gás', w * 0.77, h * 0.3, w * 0.31, '#ffffff');
      write('500 ml', w * 0.84, h * 0.74, w * 0.22, '#5fd0f0');
    },
    // Placa da porta do banheiro: um Red de calça e um de vestido, em branco sobre azul
    toilet: (w, h) => {
      c.fillStyle = labelBlue(h);
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#ffffff';
      c.lineCap = c.lineJoin = 'round';
      const line = (thick, ...points) => {
        c.lineWidth = thick * h;
        c.beginPath();
        for (const [x, y] of points) c.lineTo(x, y * h);
        c.stroke();
      };
      for (const [middle, dress] of [[w * 0.33, false], [w * 0.67, true]]) {
        const at = (x) => middle + x * h;
        c.beginPath();
        c.arc(middle, h * 0.13, h * 0.075, 0, Math.PI * 2);
        c.fill();
        for (const side of [-1, 1]) {
          if (dress) {
            line(0.065, [at(side * 0.09), 0.28], [at(side * 0.19), 0.55]);
            line(0.085, [at(side * 0.055), 0.68], [at(side * 0.055), 0.91]);
          } else {
            line(0.07, [at(side * 0.1), 0.28], [at(side * 0.165), 0.3], [at(side * 0.165), 0.56]);
            line(0.095, [at(side * 0.062), 0.5], [at(side * 0.062), 0.9]);
          }
        }
        c.beginPath();
        const [top, low, end] = dress ? [0.09, 0.17, 0.7] : [0.115, 0.11, 0.57];
        for (const [x, y] of [[-top, 0.25], [top, 0.25], [low, end], [-low, end]]) c.lineTo(at(x), y * h);
        c.fill();
      }
    },
    // Etiqueta da bomba, de marca inventada
    pump: (w, h) => {
      c.fillStyle = '#d5d8da';
      c.fillRect(0, 0, w, h);
      write('BOMBITA', w / 2, 4.6, w * 0.78, '#15181c');
      write('220 V  ·  5 W', w / 2, 10, w * 0.6, '#15181c');
    },
    // Fundo transparente: aparece a madeira do palito
    stick: (w, h) => write('FILTRAÇÃO', w / 2, h / 2 + 0.7, w * 0.42, '#1d2a63'),
  };
  for (const { x, y, width, height, kind } of prints) {
    c.save();
    c.beginPath();
    c.rect(x, y, width, height);
    c.clip();
    c.translate(x, y);
    paint[kind](width, height);
    c.restore();
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
