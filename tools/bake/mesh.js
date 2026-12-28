// Transforma um modelo de fórmulas em malha de triângulos leve, com textura.
// Etapas: extractSurface (acha a superfície) -> simplify (tira o excesso) -> unwrap
// (recorta e distribui os pedaços na textura).

/** Superfície onde o campo de distância troca de sinal ("surface nets"). */
export function extractSurface(field, [nx, ny, nz], origin, cell) {
  const at = (x, y, z) => field[x + nx * (y + ny * z)];
  const index = new Map();
  const positions = [];
  const triangles = [];
  const vertexAt = (x, y, z) => {
    const key = x + nx * (y + ny * z);
    let id = index.get(key);
    if (id !== undefined) return id;
    // Média dos pontos em que as 12 arestas do cubo cruzam a superfície
    const sum = [0, 0, 0];
    let count = 0;
    for (let axis = 0; axis < 3; axis++) {
      for (let k = 0; k < 4; k++) {
        const a = [0, 0, 0];
        a[(axis + 1) % 3] = k & 1;
        a[(axis + 2) % 3] = k >> 1;
        const b = [...a];
        b[axis] = 1;
        const da = at(x + a[0], y + a[1], z + a[2]);
        const db = at(x + b[0], y + b[1], z + b[2]);
        if (da < 0 === db < 0) continue;
        a[axis] = da / (da - db);
        for (let i = 0; i < 3; i++) sum[i] += a[i];
        count++;
      }
    }
    id = positions.length;
    positions.push([x, y, z].map((v, i) => origin[i] + (v + sum[i] / count) * cell));
    index.set(key, id);
    return id;
  };
  const step = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const inside = at(x, y, z) < 0;
    for (let axis = 0; axis < 3; axis++) {
      const s = step[axis];
      if (inside === at(x + s[0], y + s[1], z + s[2]) < 0) continue;
      const u = step[(axis + 1) % 3];
      const v = step[(axis + 2) % 3];
      const corner = (i, j) => vertexAt(
        x - u[0] * i - v[0] * j, y - u[1] * i - v[1] * j, z - u[2] * i - v[2] * j,
      );
      const [a, b, c, d] = [corner(1, 1), corner(0, 1), corner(0, 0), corner(1, 0)];
      if (inside) triangles.push([a, b, c], [a, c, d]);
      else triangles.push([a, c, b], [a, d, c]);
    }
  }
  return { positions, triangles };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function normalOf(positions, [a, b, c]) {
  const n = cross(sub(positions[b], positions[a]), sub(positions[c], positions[a]));
  const size = Math.hypot(...n);
  return { n: size ? n.map((v) => v / size) : [0, 0, 0], area: size / 2 };
}

/** Fila de prioridade mínima. */
class Heap {
  items = [];
  push(item) {
    const { items } = this;
    let i = items.push(item) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent].cost <= item.cost) break;
      items[i] = items[parent];
      i = parent;
    }
    items[i] = item;
  }
  pop() {
    const { items } = this;
    const top = items[0];
    const last = items.pop();
    if (items.length && last) {
      let i = 0;
      for (;;) {
        let child = i * 2 + 1;
        if (child >= items.length) break;
        if (child + 1 < items.length && items[child + 1].cost < items[child].cost) child++;
        if (items[child].cost >= last.cost) break;
        items[i] = items[child];
        i = child;
      }
      items[i] = last;
    }
    return top;
  }
}

/**
 * Junta vértices vizinhos, começando por onde a forma muda menos (erro quadrático de
 * Garland e Heckbert), até sobrarem `target` triângulos.
 */
export function simplify({ positions: source, triangles: faces }, target) {
  const positions = source.map((p) => [...p]);
  const triangles = faces.map((t) => [...t]);
  const alive = triangles.map(() => true);
  const quadrics = positions.map(() => new Float64Array(10));
  const facesOf = positions.map(() => new Set());
  const version = new Uint32Array(positions.length);
  const gone = new Uint8Array(positions.length);

  const addPlane = (q, [a, b, c], d, w) => {
    [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]
      .forEach((v, i) => { q[i] += v * w; });
  };
  const edges = new Map();
  triangles.forEach((t, f) => {
    const { n, area } = normalOf(positions, t);
    const d = -dot(n, positions[t[0]]);
    for (let i = 0; i < 3; i++) {
      addPlane(quadrics[t[i]], n, d, area);
      facesOf[t[i]].add(f);
      const [a, b] = [t[i], t[(i + 1) % 3]];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      const edge = edges.get(key);
      if (edge) edge.count++;
      else edges.set(key, { a, b, n, count: 1 });
    }
  });
  // Bordas abertas ganham uma parede imaginária, para não encolherem.
  for (const { a, b, n, count } of edges.values()) {
    if (count !== 1) continue;
    const e = sub(positions[b], positions[a]);
    const m = cross(e, n);
    const size = Math.hypot(...m) || 1;
    const wall = m.map((v) => v / size);
    for (const v of [a, b]) addPlane(quadrics[v], wall, -dot(wall, positions[a]), size * 4);
  }

  const errorAt = (q, [x, y, z]) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x
    + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const heap = new Heap();
  const consider = (a, b) => {
    const q = quadrics[a].map((v, i) => v + quadrics[b][i]);
    const [p, r] = [positions[a], positions[b]];
    let best = null;
    for (const t of [0, 0.5, 1]) {
      const at = p.map((v, i) => v + (r[i] - v) * t);
      // Um pouco do comprimento entra na conta: evita triângulos muito compridos.
      const cost = errorAt(q, at) + 1e-4 * dot(sub(p, r), sub(p, r));
      if (!best || cost < best.cost) best = { cost, at };
    }
    heap.push({ ...best, a, b, va: version[a], vb: version[b] });
  };
  for (const { a, b } of edges.values()) consider(a, b);

  let count = triangles.length;
  while (count > target && heap.items.length) {
    const { a, b, va, vb, at } = heap.pop();
    if (gone[a] || gone[b] || version[a] !== va || version[b] !== vb) continue;
    // Recusa a junção que viraria algum triângulo do avesso.
    let flips = false;
    for (const [v, other] of [[a, b], [b, a]]) {
      for (const f of facesOf[v]) {
        const t = triangles[f];
        if (t.includes(other)) continue;
        const before = normalOf(positions, t).n;
        const moved = t.map((i) => (i === v ? at : positions[i]));
        const after = normalOf(moved, [0, 1, 2]);
        if (after.area < 1e-6 || dot(before, after.n) < 0.25) { flips = true; break; }
      }
      if (flips) break;
    }
    if (flips) continue;
    positions[a] = at;
    quadrics[b].forEach((v, i) => { quadrics[a][i] += v; });
    for (const f of facesOf[b]) {
      const t = triangles[f];
      if (t.includes(a)) {
        alive[f] = false;
        count--;
        for (const v of t) if (v !== b) facesOf[v].delete(f);
      } else {
        t[t.indexOf(b)] = a;
        facesOf[a].add(f);
      }
    }
    facesOf[b].clear();
    gone[b] = 1;
    version[a]++;
    const around = new Set();
    for (const f of facesOf[a]) for (const v of triangles[f]) if (v !== a) around.add(v);
    for (const v of around) consider(a, v);
  }
  return { positions, triangles: triangles.filter((_, f) => alive[f]) };
}

const AXES = [[0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1]];

/** Agrupa triângulos vizinhos virados para o mesmo lado: cada grupo é um recorte. */
export function cutCharts({ positions, triangles }) {
  const info = triangles.map((t) => normalOf(positions, t));
  const neighbors = new Map();
  triangles.forEach((t, f) => t.forEach((v, i) => {
    const w = t[(i + 1) % 3];
    const key = v < w ? `${v},${w}` : `${w},${v}`;
    if (!neighbors.has(key)) neighbors.set(key, []);
    neighbors.get(key).push(f);
  }));
  const taken = new Uint8Array(triangles.length);
  const order = triangles.map((_, f) => f).sort((a, b) => info[b].area - info[a].area);
  const charts = [];
  for (const seed of order) {
    if (taken[seed]) continue;
    const axis = AXES.reduce((x, y) => (dot(info[seed].n, y) > dot(info[seed].n, x) ? y : x));
    const members = [];
    const queue = [seed];
    taken[seed] = 1;
    while (queue.length) {
      const f = queue.pop();
      members.push(triangles[f]);
      triangles[f].forEach((v, i) => {
        const w = triangles[f][(i + 1) % 3];
        for (const g of neighbors.get(v < w ? `${v},${w}` : `${w},${v}`)) {
          if (taken[g] || dot(info[g].n, axis) < 0.5) continue;
          taken[g] = 1;
          queue.push(g);
        }
      });
    }
    charts.push(flatten(positions, members, axis));
  }
  return charts;
}

/** Projeta um grupo de triângulos em um plano. */
export function flatten(positions, triangles, axis, scale = 1) {
  const [u, v] = axis[0] ? [2, 1] : axis[1] ? [0, 2] : [0, 1];
  const ids = new Map();
  const points = [];
  const indices = triangles.flat().map((i) => {
    if (!ids.has(i)) { ids.set(i, points.length); points.push(positions[i]); }
    return ids.get(i);
  });
  const min = [Infinity, Infinity];
  const max = [-Infinity, -Infinity];
  for (const p of points) [u, v].forEach((k, i) => {
    min[i] = Math.min(min[i], p[k]);
    max[i] = Math.max(max[i], p[k]);
  });
  return {
    points, indices, normal: axis, scale, width: max[0] - min[0], height: max[1] - min[1],
    flat: points.map((p) => [p[u] - min[0], p[v] - min[1]]),
  };
}

const PADDING = 3;

/** Distribui os recortes em prateleiras. Devolve null se não couber. */
function pack(charts, width, height, density) {
  const sized = charts.map((chart) => ({
    chart,
    w: Math.ceil(chart.width * density * chart.scale) + PADDING * 2,
    h: Math.ceil(chart.height * density * chart.scale) + PADDING * 2,
  })).sort((a, b) => b.h - a.h);
  const shelves = [];
  let used = 0;
  for (const item of sized) {
    let shelf = shelves.find((s) => s.x + item.w <= width && item.h <= s.h);
    if (!shelf) {
      if (item.w > width || used + item.h > height) return null;
      shelf = { x: 0, y: used, h: item.h };
      used += item.h;
      shelves.push(shelf);
    }
    item.x = shelf.x + PADDING;
    item.y = shelf.y + PADDING;
    shelf.x += item.w;
  }
  return sized;
}

/** Junta os recortes em uma malha única, com a maior resolução que couber na textura. */
export function unwrap(charts, width, height, maxDensity) {
  let density = maxDensity;
  let placed;
  while (!(placed = pack(charts, width, height, density))) density *= 0.97;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (const { chart, x, y } of placed) {
    const base = positions.length / 3;
    chart.points.forEach((p, i) => {
      positions.push(...p);
      normals.push(...chart.normal);
      const [u, v] = chart.flat[i];
      const d = density * chart.scale;
      uvs.push((x + u * d) / width, (y + v * d) / height);
    });
    indices.push(...chart.indices.map((i) => base + i));
  }
  return { positions, normals, uvs, indices, density, order: placed.map(({ chart }) => chart) };
}
