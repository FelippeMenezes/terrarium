// O que vai impresso na sala de localização de novos Reds: as telas, os botões e os rótulos (paintRadar) e o mapa de ruas da tela
// do smartphone (paintStreetMap). Roda dentro do Chrome, e o shader das salas (rooms.glsl) recorta cada parte. Marcas de brincadeira.

/** `prints`: o lugar de cada pintura na folha, em pixels (RADAR_PRINTS, em bake-rooms.mjs). */
export async function paintRadar({ sheet, prints }) {
  const canvas = new OffscreenCanvas(sheet.width, sheet.height);
  const c = canvas.getContext('2d');
  const rect = (color, x, y, w, h, round = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, round);
    c.fill();
  };
  const disc = (color, x, y, r) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  const ring = (color, line, x, y, r) => {
    c.strokeStyle = color;
    c.lineWidth = line;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, align = 'left') => {
    c.save();
    c.font = `bold ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textBaseline = 'middle';
    c.textAlign = align;
    c.fillStyle = color;
    c.translate(x, y);
    c.scale(Math.min(1, room / c.measureText(text).width), 1);
    c.fillText(text, 0, 0);
    c.restore();
  };
  const [GREEN, DIM, RED, WHITE] = ['#58ff8f', '#14603a', '#ff3b43', '#eafff0'];

  /** Cada pintura, com o canto de cima à esquerda em (0, 0). */
  const paint = {
    // O radar, em cima da planta da casa, com três pessoas recém-encolhidas perdidas por ela
    screen(w, h) {
      rect('#02110a', 0, 0, w, h);
      const [x, y, r] = [h * 0.5, h * 0.5, h * 0.45];
      c.save();
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.clip();
      rect('#052a17', 0, 0, h, h);
      // As paredes da casa
      c.strokeStyle = '#1d7a48';
      c.lineWidth = 7;
      for (const [a, b, wide, tall] of [[-190, -170, 200, 150], [10, -170, 190, 220], [-190, -20, 140, 190], [-50, -20, 60, 190], [10, 50, 190, 120]]) c.strokeRect(x + a, y + b, wide, tall);
      // O feixe: claro na frente, e vai sumindo atrás
      const sweep = c.createConicGradient(-1.05 - Math.PI * 2 * 0.3, x, y);
      sweep.addColorStop(0, 'rgba(88,255,143,0)');
      sweep.addColorStop(0.3, 'rgba(88,255,143,.72)');
      sweep.addColorStop(0.301, 'rgba(88,255,143,0)');
      c.fillStyle = sweep;
      c.fillRect(0, 0, h, h);
      c.restore();
      for (const part of [1 / 3, 2 / 3, 1]) ring(part === 1 ? GREEN : '#2c9a5c', part === 1 ? 7 : 4, x, y, r * part);
      c.strokeStyle = '#2c9a5c';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r);
      c.stroke();
      for (const [a, b] of [[95, -115], [-120, 65], [-70, -130]]) {
        ring('rgba(255,59,67,.55)', 6, x + a, y + b, 31);
        disc(RED, x + a, y + b, 17);
      }
      disc(WHITE, x, y, 9);
      const left = h + 12, room = w - left - 28;
      write('REDAR', left, 78, 108, room, WHITE);
      write('NOVOS REDS', left, 158, 50, room, GREEN);
      rect(DIM, left, 194, room, 5);
      // Pedido do dono, no lugar de uma lista de três lugares da casa
      write('PROCURANDO', left + room / 2, 320, 64, room, WHITE, 'center');
      write('REDS', left + room / 2, 430, 136, room, RED, 'center');
    },
    // O controle remoto, deitado: 10 x 3 botões, a cada 11 unidades. Os botões têm relevo no shader, nos mesmos lugares
    remote(w, h) {
      const s = w / 146.2;
      rect('#1b1e22', 0, 0, w, h);
      rect('#262a2f', 8, 8, w - 16, h - 16, 26);
      const signs = ['', '1', '2', '3', 'CH+', '▲', 'VOL+', '●', '■', '⏏', '▶', '4', '5', '6', '◀', 'OK', '▶', '●', '❚❚', '?', 'AV', '7', '8', '9', 'CH-', '▼', 'VOL-', '●', '●', '●'];
      const tint = { 0: '#e0262e', 7: '#e0262e', 17: '#2fae55', 27: '#e0b020', 28: '#2a6fd6', 29: '#e0262e', 15: '#d9dde0' };
      signs.forEach((sign, i) => {
        const [x, y] = [w / 2 + ((i % 10) - 4.5) * 11 * s - 8 * s, h / 2 + (Math.floor(i / 10) - 1) * 11.5 * s];
        disc(tint[i] ?? '#59616a', x, y, 4.3 * s);
        if (!'●'.includes(sign) || !sign) write(sign, x, y + 2, sign.length > 2 ? 24 : 36, 7 * s, i === 15 ? '#14171a' : '#ffffff', 'center');
        if (!i) { ring('#ffffff', 5, x, y, 14); rect('#ffffff', x - 2.5, y - 22, 5, 20); }
      });
      c.save();
      c.translate(w - 13 * s, h / 2);
      c.rotate(-Math.PI / 2);
      write('CONTROLARED', 0, 0, 52, h - 50, '#d9dde0', 'center');
      c.restore();
    },
    // A bússola, com as iniciais em português
    compass(w) {
      const m = w / 2;
      disc('#f1ead6', m, m, m);
      for (let i = 0; i < 72; i++) {
        c.save();
        c.translate(m, m);
        c.rotate((i * Math.PI) / 36);
        rect('#2b2320', -2, -m + 12, 4, i % 9 ? 14 : 30);
        c.restore();
      }
      write('N', m, 76, 74, 90, '#c81e26', 'center');
      write('S', m, w - 70, 66, 90, '#2b2320', 'center');
      write('L', w - 74, m + 4, 66, 90, '#2b2320', 'center');
      write('O', 74, m + 4, 66, 90, '#2b2320', 'center');
      c.save();
      c.translate(m, m);
      c.rotate(0.62);
      for (const [color, way] of [['#d3202c', -1], ['#39424b', 1]]) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, way * m * 0.64); c.lineTo(-25, 0); c.lineTo(25, 0);
        c.fill();
      }
      c.restore();
      disc('#c89b3c', m, m, 16);
    },
    tracker(w) {
      const m = w / 2;
      disc('#eef0f1', m, m, m);
      ring('#b9c0c5', 8, m, m, m - 9);
      for (const r of [26, 46]) { c.strokeStyle = RED; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(m, m + 2, r, Math.PI * 1.22, Math.PI * 1.78); c.stroke(); }
      disc(RED, m, m + 2, 10);
      write('REDTAG', m, m + 50, 42, w - 76, '#2b3136', 'center');
    },
    // O mapa-múndi desenrolado: continentes simplificados, em graus
    globe(w, h) {
      rect('#1f78c4', 0, 0, w, h);
      const lands = [
        ['#58a845', [[-165, 65], [-125, 70], [-85, 72], [-60, 55], [-80, 30], [-97, 20], [-82, 9], [-105, 22], [-122, 38], [-130, 55]]],
        ['#e3b534', [[-80, 9], [-62, 10], [-50, 0], [-35, -7], [-40, -22], [-55, -35], [-68, -54], [-74, -45], [-71, -18], [-81, -5]]],
        ['#e07a35', [[-17, 15], [-6, 35], [11, 37], [32, 31], [43, 11], [51, 11], [40, -14], [32, -28], [19, -35], [12, -17], [9, 3], [-8, 5]]],
        ['#b65bb0', [[-9, 37], [-5, 48], [8, 58], [22, 70], [60, 68], [100, 76], [140, 72], [178, 67], [160, 58], [142, 50], [122, 38], [120, 24], [106, 10], [98, 16], [88, 22], [78, 8], [70, 22], [57, 26], [45, 13], [35, 32], [27, 40], [13, 45]]],
        ['#d9483b', [[114, -22], [131, -12], [143, -11], [153, -27], [147, -39], [131, -32], [115, -34]]],
        ['#f2f5f6', [[-180, -72], [180, -72], [180, -90], [-180, -90]]],
        ['#f2f5f6', [[-55, 60], [-22, 72], [-30, 83], [-60, 80]]],
      ];
      for (const [color, points] of lands) {
        c.fillStyle = color;
        c.strokeStyle = '#f4f0dc';
        c.lineWidth = 3;
        c.beginPath();
        points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](((x + 180) / 360) * w, ((90 - y) / 180) * h));
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.globalAlpha = 0.3;
      for (let i = 1; i < 12; i++) rect('#ffffff', (i * w) / 12, 0, 2, h);
      for (let i = 1; i < 6; i++) rect('#ffffff', 0, (i * h) / 6, w, 2);
      c.globalAlpha = 1;
    },
    // O mapa de papel: um mapa-múndi antigo, a bico de pena, com as marcas das três dobras. Desenhado aqui, e não copiado de imagem alheia
    chart(w, h) {
      const [INK, LAND] = ['#4a2c12', '#c79a55'];
      const line = (points, width, color, close = false) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
        if (close) c.closePath();
        c.stroke();
      };
      // Um sorteio que se repete, para a arte sair sempre igual
      let seed = 7;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

      rect('#e2bf80', 0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const [x, y, r] = [random() * w, random() * h, 20 + random() * 90];
        const stain = c.createRadialGradient(x, y, 0, x, y, r);
        const tone = random() < 0.5 ? '150,95,35' : '250,225,165';
        stain.addColorStop(0, `rgba(${tone},.16)`);
        stain.addColorStop(1, `rgba(${tone},0)`);
        c.fillStyle = stain;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // A projeção: os polos mais estreitos que o equador, como nos mapas antigos
      const [midX, midY, wide, tall] = [w / 2, h * 0.53, w * 0.445, w * 0.29];
      const at = ([lon, lat]) => [midX + (lon / 180) * wide * Math.sqrt(1 - 0.62 * (lat / 90) ** 2), midY - (lat / 90) * tall];
      const arc = (from, to, fixed, alongLat) => Array.from({ length: 31 }, (_, i) => {
        const moving = from + ((to - from) * i) / 30;
        return at(alongLat ? [fixed, moving] : [moving, fixed]);
      });
      c.globalAlpha = 0.45;
      for (let lon = -150; lon < 180; lon += 30) line(arc(-90, 90, lon, true), 1.5, INK);
      for (let lat = -60; lat < 90; lat += 30) line(arc(-180, 180, lat, false), lat ? 1.5 : 3, INK);
      c.globalAlpha = 1;
      const rim = [...arc(-90, 90, -180, true), ...arc(90, -90, 180, true)];
      line(rim, 7, INK, true);
      line(rim, 2.5, '#e2bf80', true);

      const lands = [
        // América do Norte e Central
        [[-166, 66], [-156, 71], [-128, 70], [-110, 68], [-95, 72], [-82, 69], [-94, 60], [-82, 55], [-79, 52], [-77, 62], [-66, 59], [-56, 52], [-66, 49], [-65, 44], [-71, 41], [-76, 35], [-81, 31], [-80, 25], [-84, 30], [-97, 28], [-97, 20], [-91, 18], [-87, 21], [-84, 15], [-83, 9], [-78, 8], [-86, 12], [-95, 16], [-106, 21], [-110, 30], [-117, 33], [-124, 41], [-125, 49], [-135, 58], [-152, 59], [-164, 55]],
        // Groenlândia
        [[-54, 82], [-30, 83], [-19, 76], [-24, 70], [-42, 60], [-52, 65], [-57, 75], [-70, 78]],
        // América do Sul
        [[-78, 8], [-72, 12], [-62, 10], [-51, 4], [-49, 0], [-36, -6], [-39, -17], [-48, -27], [-57, -36], [-65, -42], [-68, -54], [-75, -50], [-71, -30], [-71, -18], [-80, -6], [-80, 1]],
        // África
        [[-6, 35], [10, 37], [12, 32], [32, 31], [37, 20], [43, 12], [51, 12], [41, -2], [40, -15], [35, -22], [30, -32], [19, -35], [13, -20], [12, -6], [9, 4], [-7, 4], [-16, 13], [-16, 23]],
        [[44, -25], [50, -15], [48, -24]],
        // Europa e Ásia
        [[-9, 37], [-9, 43], [-1, 44], [-4, 48], [8, 54], [10, 57], [20, 55], [28, 60], [22, 65], [17, 60], [12, 56], [5, 60], [14, 68], [26, 71], [41, 67], [55, 69], [70, 73], [103, 77], [130, 72], [160, 70], [179, 67], [163, 60], [156, 51], [155, 60], [137, 54], [140, 47], [129, 41], [128, 35], [121, 39], [121, 30], [109, 20], [106, 9], [100, 13], [103, 2], [98, 15], [90, 22], [80, 14], [77, 8], [72, 20], [57, 26], [48, 30], [57, 23], [52, 16], [44, 13], [35, 30], [36, 36], [27, 37], [29, 41], [41, 42], [30, 46], [23, 37], [13, 45], [18, 40], [10, 44], [0, 39]],
        // Ilhas: Grã-Bretanha, Irlanda, Islândia, Japão, Sumatra, Bornéu, Nova Guiné, Nova Zelândia
        [[-5, 50], [1, 52], [-3, 58], [-6, 56]], [[-10, 52], [-6, 54], [-9, 55]], [[-24, 65], [-15, 66], [-18, 63]],
        [[131, 32], [140, 36], [143, 43], [138, 37]], [[95, 5], [105, -5], [101, -3]], [[109, 1], [117, 6], [116, -3]], [[131, -1], [145, -5], [150, -10], [138, -8]], [[167, -46], [174, -37], [177, -39], [171, -44]],
        // Austrália
        [[114, -22], [122, -17], [130, -12], [137, -12], [140, -17], [143, -11], [153, -27], [147, -38], [138, -35], [131, -31], [116, -34]],
        // Antártida
        [[-150, -76], [-100, -73], [-62, -65], [-55, -76], [-10, -70], [50, -67], [110, -66], [160, -71], [170, -84], [-150, -84]],
      ];
      c.lineJoin = 'round';
      for (const land of lands) {
        const points = land.map(at);
        // A faixa escura em volta da costa, como nas gravuras
        c.globalAlpha = 0.2;
        line(points, 15, INK, true);
        c.globalAlpha = 1;
        c.fillStyle = LAND;
        c.beginPath();
        points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
        c.fill();
        line(points, 3.2, INK, true);
      }
      // Serras: os risquinhos em V dos mapas antigos
      for (const [lon, lat, dx, dy, many] of [[-120, 55, 2.5, -5, 5], [-71, -5, 0, -9, 5], [72, 34, 6, -1, 5], [8, 33, 5, -7, 3], [90, 56, 8, 1, 4]]) {
        for (let i = 0; i < many; i++) {
          const [x, y] = at([lon + dx * i, lat + dy * i]);
          line([[x - 7, y + 6], [x, y - 6], [x + 7, y + 6]], 2.4, INK);
        }
      }

      // A rosa dos ventos, no oceano de baixo
      const [x, y] = [w * 0.405, midY + tall * 0.59];
      ring(INK, 2.5, x, y, 30);
      for (let i = 0; i < 16; i++) {
        const [turn, r] = [(i * Math.PI) / 8, i % 4 === 0 ? 50 : i % 2 === 0 ? 34 : 20];
        c.fillStyle = i % 2 ? '#8a5a24' : INK;
        c.beginPath();
        c.moveTo(x + Math.sin(turn) * r, y - Math.cos(turn) * r);
        c.lineTo(x + Math.cos(turn) * 6, y + Math.sin(turn) * 6);
        c.lineTo(x - Math.cos(turn) * 6, y - Math.sin(turn) * 6);
        c.fill();
      }

      // O título, entre dois traços
      c.save();
      c.font = 'bold 50px "Liberation Serif", "Times New Roman", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = INK;
      c.fillText('MAPA-MÚNDI', w / 2, h * 0.115);
      c.restore();
      for (const side of [-1, 1]) line([[w / 2 + side * 180, h * 0.115], [w / 2 + side * 290, h * 0.115]], 3, INK);

      // A moldura de dois fios
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.strokeRect(22, 22, w - 44, h - 44);
      c.lineWidth = 2;
      c.strokeRect(32, 32, w - 64, h - 64);

      // As bordas queimadas e as dobras, gastas no meio
      for (const [x0, y0, x1, y1] of [[0, 0, 60, 0], [w, 0, w - 60, 0], [0, 0, 0, 60], [0, h, 0, h - 60]]) {
        const burn = c.createLinearGradient(x0, y0, x1, y1);
        burn.addColorStop(0, 'rgba(85,45,12,.75)');
        burn.addColorStop(0.35, 'rgba(120,70,25,.28)');
        burn.addColorStop(1, 'rgba(120,70,25,0)');
        c.fillStyle = burn;
        c.fillRect(0, 0, w, h);
      }
      // Uma parte sim, outra não, fica na sombra: a luz da sala é difusa demais para mostrar a sanfona sozinha
      for (const i of [0, 2]) rect('rgba(60,35,15,.24)', (i * w) / 4, 0, w / 4, h);
      for (let i = 1; i < 4; i++) {
        rect('rgba(70,40,15,.4)', (i * w) / 4 - 4, 0, 4, h);
        rect('rgba(255,238,195,.6)', (i * w) / 4, 0, 4, h);
      }
    },
  };
  // As duas pedras de dominó: [alto, baixo]
  const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
  const domino = (high, low) => (w, h) => {
    rect('#efe9d8', 0, 0, w, h);
    rect('#2b2320', 16, h / 2 - 3, w - 32, 6);
    [high, low].forEach((count, half) => PIPS[count].forEach(([x, y]) => disc('#1c1817', w / 2 + x * w * 0.27, h * (0.25 + half * 0.5) + y * w * 0.27, w * 0.1)));
  };
  paint['domino-left'] = domino(2, 5);
  paint['domino-right'] = domino(6, 3);

  for (const { name, x, y, width, height } of prints) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    paint[name](width, height);
    c.restore();
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}

/**
 * Um mapa de ruas, com um fio de lã de alfinete em alfinete: os lugares em que alguém já foi achado. Já cobriu as paredes, e o dono o
 * passou para a tela do smartphone. `width` e `height`: o da parede do fundo, em unidades
 * do jogo; `cm`: quantas valem 1 cm; `scale`: pixels por unidade. O sorteio tem semente: a mesma arte sai igual toda vez.
 */
export async function paintStreetMap({ width, height, cm, scale }) {
  const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
  const c = canvas.getContext('2d');
  c.scale(canvas.width / width, canvas.height / height);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const path = (points) => { c.beginPath(); points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); };
  const stroke = (points, line, color) => { path(points); c.lineWidth = line; c.strokeStyle = color; c.stroke(); };
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#d8cdb0';
  c.fillRect(0, 0, width, height);

  // Os quarteirões: uma malha de ruas torta, com alguns deles virando praça ou prédio público
  const [across, down] = [34, 9];
  const corners = Array.from({ length: down + 3 }, (_, j) => Array.from({ length: across + 3 }, (_, i) => [
    (i - 1) * (width / across) + Math.sin(j * 0.9 + i * 0.25) * 4 + (random() - 0.5) * 5,
    (j - 1) * (height / down) + Math.sin(i * 0.33) * 7 + (random() - 0.5) * 4,
  ]));
  const blocks = [];
  for (let j = 0; j < down + 2; j++) for (let i = 0; i < across + 2; i++) {
    const points = [corners[j][i], corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]];
    blocks.push(points);
    const luck = random();
    path(points);
    c.closePath();
    c.fillStyle = luck < 0.1 ? '#9dbd84' : luck < 0.16 ? '#d3a79a' : luck < 0.22 ? '#b9b3c6' : luck < 0.6 ? '#d8cdb0' : '#cfc3a4';
    c.fill();
  }
  const streets = [];
  for (const row of corners) streets.push(row);
  for (let i = 0; i < across + 3; i++) streets.push(corners.map((row) => row[i]));
  for (const street of streets) stroke(street, 3, '#a89c80');
  for (const street of streets) stroke(street, 1.9, '#f3eedf');

  // O parque grande, o rio e as avenidas
  c.fillStyle = '#8db373';
  c.beginPath();
  c.ellipse(width * 0.655, height * 0.5, 50, 30, 0.1, 0, Math.PI * 2);
  c.fill();
  const river = Array.from({ length: 60 }, (_, i) => [i * (width / 59), height * 0.3 + Math.sin(i * 0.17 + 0.6) * 34 + Math.sin(i * 0.41) * 7]);
  stroke(river, 15, '#6f9fb5');
  stroke(river, 12.5, '#86b7cc');
  const avenues = [
    [[-5, height * 0.79], [width * 0.3, height * 0.7], [width * 0.62, height * 0.82], [width + 5, height * 0.68]],
    [[width * 0.2, -5], [width * 0.235, height * 0.5], [width * 0.18, height + 5]],
    [[width * 0.8, -5], [width * 0.76, height * 0.45], [width * 0.84, height + 5]],
    [[width * 0.47, -5], [width * 0.5, height + 5]],
  ];
  for (const avenue of avenues) stroke(avenue, 7, '#b5792c');
  for (const avenue of avenues) stroke(avenue, 5.4, '#eebb52');

  /** Um nome, com uma beirada clara para se ler em cima das ruas. */
  const name = (text, x, y, size, turn, color) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.font = `bold ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = size * 0.28;
    c.strokeStyle = '#f3eedf';
    c.strokeText(text, 0, 0);
    c.fillStyle = color;
    c.fillText(text, 0, 0);
    c.restore();
  };
  name('CENTRO', width * 0.178, height * 0.47, 12, 0, '#5d4a3a');
  name('VILA MIÚDA', width * 0.329, height * 0.82, 11, 0, '#5d4a3a');
  name('PARQUE DO', width * 0.655, height * 0.45, 9.5, 0.1, '#2f5a2a');
  name('AQUÁRIO', width * 0.655, height * 0.54, 9.5, 0.1, '#2f5a2a');
  name('JD. LUPA', width * 0.92, height * 0.47, 13, 0, '#5d4a3a');
  name('RIO VERMELHO', width * 0.335, height * 0.205, 9, 0.16, '#235a78');
  name('AV. DOS REDUZIDOS', width * 0.172, height * 0.745, 7, -0.06, '#5d3a10');
  name('AV. DO RODAPÉ', width * 0.72, height * 0.79, 8, -0.06, '#5d3a10');

  const pins = [[-345, 146], [-262, 124], [-212, 150], [-209, 82], [-271, 73]].map(([x, y]) => [x + width / 2, height - y]);
  stroke(pins.map(([x, y]) => [x, y + 1.6]), 2.2, 'rgba(50,35,20,.4)');
  stroke(pins, 2, '#d3202c');
  for (const [x, y] of pins) for (const [color, r] of [['rgba(50,35,20,.45)', 5], ['#e0262e', 4.2], ['#ff9a9a', 1.3]]) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x - (r < 2 ? 1.3 : 0), y - (r < 2 ? 1.3 : 0), r, 0, Math.PI * 2);
    c.fill();
  }

  // As dobras: a cada 10 cm em pé, e uma deitada no meio
  const fold = (x, y, w, h, flip) => {
    const shade = w < h ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, `rgba(60,45,25,${flip ? 0 : 0.34})`);
    shade.addColorStop(1, `rgba(60,45,25,${flip ? 0.34 : 0})`);
    c.fillStyle = shade;
    c.fillRect(x, y, w, h);
  };
  const step = width / Math.round(width / (10 * cm));
  for (let i = 1; i * step < width - 1; i++) {
    fold(i * step - (i % 2 ? 9 : 0), 0, 9, height, i % 2 === 1);
    stroke([[i * step, 0], [i * step, height]], 0.6, 'rgba(255,250,235,.6)');
  }
  fold(0, height / 2, width, 8, false);
  stroke([[0, height / 2], [width, height / 2]], 0.6, 'rgba(255,250,235,.6)');
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
