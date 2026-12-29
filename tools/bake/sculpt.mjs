// Escultura por fórmulas. Cada forma é uma função que diz a distância de um ponto até a superfície:
// negativa dentro, positiva fora. Formas se fundem com `blend`, como massinha.
import { extractSurface, simplify } from './mesh.js';

export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const mix = (a, b, t) => a + (b - a) * t;
/** União com a emenda arredondada em `k`. */
export const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Tira `b` de `a`, com a borda arredondada. */
export const carve = (a, b, k) => -blend(-a, b, k);

export function ball([x, y, z], [cx, cy, cz], [rx, ry, rz]) {
  const [px, py, pz] = [x - cx, y - cy, z - cz];
  const near = Math.hypot(px / rx, py / ry, pz / rz);
  const slope = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return slope < 1e-6 ? -Math.min(rx, ry, rz) : (near * (near - 1)) / slope;
}

/** Bastão de pontas redondas, de raio `ra` a `rb`. */
export function stick([x, y, z], [ax, ay, az], [bx, by, bz], ra, rb = ra) {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - mix(ra, rb, t);
}

export function box([x, y, z], [cx, cy, cz], [hx, hy, hz], round) {
  const q = [Math.abs(x - cx) - hx + round, Math.abs(y - cy) - hy + round, Math.abs(z - cz) - hz + round];
  return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - round;
}

/** Anel deitado, achatado ou não. */
export function ring([x, y, z], [cx, cy, cz], [rx, rz], thick) {
  const around = Math.hypot((x - cx) / rx, (z - cz) / rz);
  return Math.hypot((around - 1) * Math.min(rx, rz), y - cy) - thick;
}

/**
 * Mecha de cabelo, como uma folha: nasce fina, engorda e termina em ponta. `path`: pontos por onde
 * passa. É achatada contra a cabeça (que fica na origem), e o meio dela forma uma quina suave.
 */
export function lock(p, path, wide, flat = 0.55) {
  let best = 1e3;
  const steps = path.length - 1;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [path[i], path[i + 1]];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2));
    const c = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
    const size = Math.hypot(c[0], c[1] * 0.8, c[2]) || 1;
    const n = [c[0] / size, (c[1] * 0.8) / size, c[2] / size];
    const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    const out = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    const side = Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - out * out));
    const s = (i + t) / steps;
    const radius = wide * Math.max(0.12, Math.sin(Math.PI * Math.min(1, 0.16 + s * 0.8)) ** 0.75);
    best = Math.min(best, (Math.hypot(side, out / flat) - radius) * flat);
  }
  return best;
}

/** Superfície de uma forma, com a normal de cada ponto e a luz que chega às dobras. */
export function sculpt(shape, { min, max, cell }, triangles, shade = shape) {
  const size = min.map((v, i) => Math.ceil((max[i] - v) / cell) + 1);
  const field = new Float32Array(size[0] * size[1] * size[2]);
  // Primeiro de 4 em 4 pontos; só o que está perto da superfície é calculado ponto a ponto.
  const block = 4;
  for (let z = 0; z < size[2]; z += block) for (let y = 0; y < size[1]; y += block) for (let x = 0; x < size[0]; x += block) {
    const middle = shape([x, y, z].map((v, i) => min[i] + (v + 1.5) * cell));
    const far = Math.abs(middle) > cell * block * 1.8;
    for (let k = z; k < Math.min(z + block, size[2]); k++) for (let j = y; j < Math.min(y + block, size[1]); j++) for (let i = x; i < Math.min(x + block, size[0]); i++) {
      field[i + size[0] * (j + size[1] * k)] = far ? middle : shape([min[0] + i * cell, min[1] + j * cell, min[2] + k * cell]);
    }
  }
  const surface = extractSurface(field, size, min, cell);
  if (!surface.triangles.length) throw new Error('A forma saiu vazia');
  return triangles.map((target) => {
    const mesh = simplify(surface, target);
    const used = new Map();
    const vertices = [];
    const indices = mesh.triangles.flat().map((v) => {
      if (!used.has(v)) {
        used.set(v, vertices.length);
        const p = mesh.positions[v];
        const normal = slope(shape, p, cell * 0.6);
        vertices.push({ p, normal, light: openness(shade, p, normal) });
      }
      return used.get(v);
    });
    return { vertices, indices };
  });
}

export function slope(shape, p, e) {
  const n = [0, 1, 2].map((i) => {
    const [a, b] = [[...p], [...p]];
    a[i] += e;
    b[i] -= e;
    return shape(a) - shape(b);
  });
  const size = Math.hypot(...n) || 1;
  return n.map((v) => v / size);
}

/** Quanto de luz ambiente chega: menor nas dobras e entre as partes do corpo. */
export function openness(shape, p, n, reach = 1) {
  let [dark, weight] = [0, 1];
  for (let i = 1; i <= 5; i++) {
    const h = i * 0.8 * reach;
    dark += (Math.max(0, h - shape(p.map((v, k) => v + n[k] * h))) * weight) / reach;
    weight *= 0.7;
  }
  return clamp(1 - dark * 0.17, 0.25);
}
