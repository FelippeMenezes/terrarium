// Gera o cenário em public/rooms: a malha 3D e a textura de cada sala, uma foto de cada
// sala para PCs sem placa de vídeo, e as peças avulsas (cano e cascalho, só para PCs sem placa de vídeo).
// Uso: npm run bake:rooms           (tudo)
//      npm run bake:rooms -- bedroom  (só os nomes que começam assim: bedroom-1, bedroom-1-flat, bedroom-2...)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { CLOSET_BRANDS, CLOSET_SHEET } from '../../src/game/scenery/closetBrand.ts';
import * as layout from '../../src/game/scenery/rooms.ts';
import { lightingOf } from '../../src/game/scenery/roomLights.ts';
import {
  AIR, AIR_OUTLET, ATELIER, COSTUMES, airHolesOf, BATTERY, BLISTER_LEAN, blisterReach, BLISTERS, BUNK, bunksOf, CARDIO, CIRCUIT, CHARGER, CLINIC, CLOSET, closetsOf, COIL, COIL_TALL, coilBottom, DINER, GEAR_REACH, GROWTH_RAY, SPARE_GEARS, SPARE_MOTOR_ENDS, SPARE_MOTORS, EXHAUST, exhaustWalls, FACTORY, FOUNTAIN, HATCH, isAllGlass, sizesOf, GEARS, GYM, RANGE, RANGE_POSTS, RANGE_TASKS, KITCHEN, LAB, ledsOf, middlesOf, LOOSE_BATTERIES, MOTOR, PHONE_BOX, PILLS_ON_FLOOR, PINION_HEIGHT, POWER, RADAR, ROOMS,
  SHAKER, shakersOf, stoolAt, STOOLS, wallThingsOf, PART_KINDS, SPARE_TUBE, SPARE_PARTS, TOILET, SPRINKLERS, STATION, STORAGE, TOWER_HALF, WATER, WIRE_COILS, WHEEL, WHEEL_AXLE, WHEEL_REACH, VISE_HEIGHT,
} from '../../src/sim/furniture/index.ts';
import { BACK_WALL, CM, MODULE_WIDTH } from '../../src/sim/aquarium/map.ts';
import { CHARACTER_SCALE } from '../../src/game/residents/characters.ts';
import { FIGURES } from '../../src/game/residents/poses/index.ts';
import { restJoints } from '../../src/game/residents/skeleton.ts';
import { aroundHole } from '../../src/game/scenery/hatchWall.ts';
import { DRAWER, FLAP, LID, STORAGE_PRINTS } from '../../src/game/mechanisms/storageDoors.ts';
import { DOOR_HALF_ANGLE, TOILET_DOOR } from '../../src/game/mechanisms/toiletDoor.ts';
import { cutCharts, extractSurface, flatten, normalOf, simplify, unwrap } from './mesh.js';
import { openBrowser, requireGpu } from './browser.mjs';
import { paintBoxes } from './paint-boxes.js';
import { paintBadge } from './paint-badge.js';
import { paintCalendar } from './paint-calendar.js';
import { paintCharger } from './paint-charger.js';
import { cardioGlsl } from './cardio-glsl.mjs';
import { paintCardio } from './paint-cardio.js';
import { circuitGlsl } from './circuit-glsl.mjs';
import { paintCircuit } from './paint-circuit.js';
import { paintClinic } from './paint-clinic.js';
import { paintExhaust } from './paint-exhaust.js';
import { paintFactory } from './paint-factory.js';
import { atelierGlsl } from './atelier-glsl.mjs';
import { gymGlsl } from './gym-glsl.mjs';
import { paintAtelier } from './paint-atelier.js';
import { weaponGlsl } from './weapon-glsl.mjs';
import { paintGym } from './paint-gym.js';
import { rangeGlsl } from './range-glsl.mjs';
import { paintLab } from './paint-lab.js';
import { paintMatchboxes } from './paint-matchbox.js';
import { paintMotherboards } from './paint-motherboard.js';
import { paintRadar, paintStreetMap } from './paint-radar.js';
import { paintDays, paintTin } from './paint-storage.js';
import { paintWatch } from './paint-watch.js';
import { paintWater } from './paint-water.js';

const output = new URL('../../public/rooms/', import.meta.url);
const shader = (await readFile(new URL('./rooms.glsl', import.meta.url), 'utf8')).replace('//@WEAPONS', weaponGlsl()).replace('//@ATELIER', atelierGlsl()).replace('//@GYM', gymGlsl()).replace('//@CIRCUIT', circuitGlsl()).replace('//@RANGE', rangeGlsl()).replace('//@CARDIO', cardioGlsl());
const only = process.argv[2];
const AWAY = 5000;
/** Meio das marcas de cada caixa: altura, na ponta; e z, embaixo da tampa. Ver boxColor, em rooms.glsl. */
const MARKS = { y: 10.5, z: 38 };

/** Uma caixa de fósforo na folha, em pixels. Os mesmos números estão em matchbox, em rooms.glsl. */
const MATCHBOX_SHEET = { width: 720, deep: 336, tall: 144 };
/** Placas-mãe da sala de energia: duas por módulo, em 4 versões. Aqui, uma placa de 24 cm é cortada em 23. */
const MOTHERBOARDS = { width: MODULE_WIDTH / 2, height: layout.ROOM_INNER.height, cm: CM, count: 4 };

/** A tampa de uma das latas de sardinha do depósito, em pé, e a folha dos dias da semana dos porta-comprimidos, em pixels. */
const TIN_SHEET = { width: 640, height: 1003 };
const DAYS_SHEET = { width: 896, height: 160 };

/** O que vai impresso nos objetos do ambiente clínico, em pixels. Os lugares estão em paint-clinic.js e no shader. */
const CLINIC_SHEET = { width: 1024, height: 800 };

/** Altura do meio do colar dos tripés: COLLAR, em rooms.glsl. */
const TRIPOD_COLLAR = 32;
/** O que vai impresso nos objetos do laboratório, em pixels. Os lugares estão em paint-lab.js e no shader. */
const LAB_SHEET = { width: 1024, height: 1024 };

/** O que vai impresso nos objetos da sala de localização, em pixels, na ordem dos #define de RADAR_SCREEN em diante, em rooms.glsl. */
const RADAR_SHEET = { width: 2048, height: 2048 };
const RADAR_PRINTS = [
  { name: 'screen', x: 0, y: 0, width: 1000, height: 616 },
  { name: 'remote', x: 0, y: 630, width: 1000, height: 282 },
  { name: 'compass', x: 1550, y: 0, width: 400, height: 400 },
  { name: 'tracker', x: 1550, y: 420, width: 220, height: 220 },
  { name: 'globe', x: 840, y: 930, width: 1024, height: 512 },
  { name: 'domino-left', x: 1550, y: 660, width: 120, height: 240 },
  { name: 'domino-right', x: 1690, y: 660, width: 120, height: 240 },
  { name: 'chart', x: 0, y: 930, width: 797, height: 670 },
];
/** Os da fábrica de armas, na mesma folha, embaixo deles: as vagas de textura acabaram. Na ordem de radarPrint(8) em diante, em rooms.glsl. */
const FACTORY_PRINTS = [
  { name: 'meter', x: 0, y: 1604, width: 246, height: 444 },
  { name: 'printer', x: 260, y: 1610, width: 600, height: 72 },
  { name: 'battery', x: 700, y: 1700, width: 130, height: 240 },
  { name: 'blueprint', x: 880, y: 1610, width: 592, height: 420 },
  { name: 'caliper', x: 1490, y: 1610, width: 550, height: 64 },
];
/** E os do ateliê, nos espaços que sobraram. De radarPrint(13) em diante. */
const ATELIER_PRINTS = [
  { name: 'tin', x: 1490, y: 1690, width: 540, height: 110 },
  { name: 'machine', x: 1490, y: 1810, width: 452, height: 152 },
  { name: 'draft', x: 1010, y: 0, width: 428, height: 275 },
  { name: 'pad', x: 536, y: 1690, width: 160, height: 160 },
  { name: 'sketch', x: 1010, y: 410, width: 430, height: 499 },
];
/** E os da academia. De radarPrint(18) em diante. */
const GYM_PRINTS = [
  { name: 'sign', x: 850, y: 1456, width: 616, height: 63 },
  { name: 'poster', x: 264, y: 1694, width: 264, height: 346 },
  { name: 'tub', x: 1490, y: 1456, width: 540, height: 134 },
];
/** E os da sala de cardio. De radarPrint(21) em diante. */
const CARDIO_PRINTS = [
  { name: 'console', x: 1822, y: 722, width: 222, height: 162 },
  { name: 'poster', x: 1822, y: 422, width: 222, height: 290 },
];
/** E os da sala de circuito. De radarPrint(23) em diante. */
const CIRCUIT_PRINTS = [
  { name: 'note', x: 1870, y: 930, width: 176, height: 176 },
  { name: 'timer', x: 1870, y: 1114, width: 176, height: 110 },
  { name: 'tire', x: 1870, y: 1232, width: 176, height: 176 },
];
const CIRCUIT_DETAIL = { note: 2.7, timer: 3, tire: 2.6, cube: 2, small: 1.8 };
const CARDIO_DETAIL = { console: 3.4, poster: 2.6, medal: 3, towel: 1.8, bike: 1.7, treadmill: 1.3, small: 1.6, dial: 3 };
const RANGE_DETAIL = { counter: 2.6, sponge: 2, coaster: 1.8, gear: 4, small: 2.2 };
const GYM_DETAIL = { sign: 2.6, poster: 2.6, tub: 2.6, mirror: 1.3, lock: 1.8, machine: 1.5 };
const ATELIER_DETAIL = { costume: 2.8, tin: 2, brand: 3, machine: 1.5, draft: 3.2, scrap: 2, thread: 2, drafting: 2.2, circuit: 3.2, sketch: 3, notions: 2.4, armor: 2.6 };
const FACTORY_DETAIL = { meter: 3.4, label: 4, project: 2.6, caliper: 3, print: 2.2, scrap: 2.4, battery: 3, weapon: 2.8, tools: 2 };
/** Quantos pontos a mais na textura: o que tem letra miúda precisa de mais. */
const RADAR_DETAIL = { 'radar-screen': 2.6, 'radar-phone': 2.6, 'radar-compass': 3.5, 'radar-remote': 3, 'radar-dice': 3, 'radar-chart': 2.6, 'radar-tracker0': 4, 'radar-tracker1': 4, 'radar-globe': 2.5 };
/** O mapa de ruas da tela do smartphone dela, que mostra só um pedaço dele (PHONE_VIEW, em rooms.glsl). */
const STREET_MAP = { width: layout.innerHalf(2) * 2, height: layout.ROOM_INNER.height, cm: CM, scale: 2.7 };

/** Folha dos rótulos da sala de água, na ordem que o shader espera (waterPrint). */
const WATER_SHEET = { width: 160, height: 40 };
const WATER_PRINTS = [
  { x: 0, y: 0, width: STATION.bottle.radius * 2, height: 35, kind: 'bottle' },
  { x: 64, y: 0, width: TOWER_HALF * 2, height: 8.6, kind: 'stick' },
  { x: 64, y: 14, width: 28, height: 13, kind: 'pump' },
  { x: 100, y: 14, width: TOILET.sign.half * 2, height: TOILET.sign.tall * 2, kind: 'toilet' },
];
/** Na ordem dos #define de PUMP_AT em diante, em rooms.glsl. No shader, z cresce para a frente. */
const stationNumbers = () => {
  const { pump, filter, valve, bottle, riser, inlet } = STATION;
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  return [
    pump.x, pump.halfWidth, pump.halfDepth, pump.height, z(pump.depth),
    filter.x, filter.radius, filter.leg, filter.rail, filter.top, z(filter.depth),
    valve.x, valve.height, valve.radius, z(valve.front), z(valve.depth),
    bottle.x, bottle.radius, bottle.height, z(bottle.depth),
    inlet.x, inlet.height, inlet.radius, riser.x, riser.bottom,
    pump.bottom,
    FOUNTAIN.radius, FOUNTAIN.height, FOUNTAIN.tall, z(FOUNTAIN.depth), FOUNTAIN.nozzle.x, FOUNTAIN.nozzle.up,
  ];
};

/** Lugar de cada pintura na folha, de 0 a 1: canto de baixo e tamanho. */
const printPlaces = (prints, sheet) => prints.flatMap(({ x, y, width, height }) => [
  x / sheet.width, 1 - (y + height) / sheet.height, width / sheet.width, height / sheet.height,
]);
/** Na ordem dos #define de FRIDGE_AT em diante, em rooms.glsl. */
const kitchenNumbers = () => {
  const { fridge, stove, buffet, cord, watch, calendar, shelves, badge } = KITCHEN;
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  return [
    fridge.x, fridge.halfWidth, fridge.height, fridge.halfDepth, z(fridge.depth), fridge.handle,
    stove.x, stove.halfWidth, stove.height, stove.lid, z(stove.front), z(stove.back), stove.handle,
    buffet.x, buffet.halfWidth, buffet.height, z(buffet.depth), buffet.halfDepth,
    SHAKER.radius, SHAKER.height, z(SHAKER.depth), -MODULE_WIDTH / 2,
    watch.y, watch.radius, watch.thick, watch.dial,
    calendar.y, calendar.half, calendar.tall, calendar.thick,
    shelves.low, shelves.high, shelves.half, shelves.deep, shelves.thick,
    badge.ratio, badge.y, badge.half, cord,
  ];
};

/** Na ordem dos #define de DRAWERS_AT em diante, em rooms.glsl. */
const storageNumbers = () => {
  const { drawers, tins, pills, desk, chair, paper, peg, hooks } = STORAGE;
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  return [
    drawers.x, drawers.halfWidth, drawers.height, drawers.deep,
    tins.x, tins.halfWidth, tins.height, tins.deep, tins.lid, tins.gap,
    pills.x, pills.halfWidth, pills.strip, pills.deep,
    desk.x, z(desk.depth), desk.halfWidth, desk.halfDepth,
    chair.x, z(chair.depth), chair.turn, chair.height,
    peg, hooks.y, hooks.first, hooks.reach, drawers.rows,
    drawers.used.column, drawers.used.row, pills.used.column, pills.used.row,
    paper.x, z(paper.depth), ...paper.half, paper.height,
  ];
};

/** Na ordem dos #define de GURNEY_AT em diante, em rooms.glsl. */
/** O esqueleto de estudo tem as juntas de um Red de verdade, na régua do modelo: quadril, peito, pescoço, ombro, braço e perna. */
const skeletonNumbers = () => {
  const joints = restJoints(FIGURES['male-slim']);
  const [hip, chest, neck, shoulder, elbow] = joints;
  const [thigh, knee, ankle] = joints.slice(9);
  return [hip[1], chest[1], neck[1], shoulder[0], shoulder[1], Math.hypot(...elbow.map((v, i) => v - shoulder[i])), thigh[0], knee[1], ankle[1], CHARACTER_SCALE];
};
const clinicNumbers = () => {
  const { gurney, jars, torch, skeleton, drip, watch } = CLINIC;
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  return [
    gurney.x, z(gurney.depth), gurney.halfLength, gurney.halfDepth, gurney.deck, gurney.mattress, gurney.wheel, 0,
    drip.x, z(drip.depth), drip.height, drip.arm,
    watch.x, watch.y, watch.halfWidth, watch.halfTall, watch.thick,
    ...PILLS_ON_FLOOR.flatMap((pill) => [pill.x, z(pill.depth), pill.turn]),
    ...jars.flatMap((jar) => [jar.x, z(jar.depth), jar.radius, jar.height]),
    torch.radius, watch.strap,
    ...[torch.head, torch.tail, ...torch.links].flatMap((point) => [point.x, point.y, z(point.depth)]),
    skeleton.x, z(skeleton.depth), skeleton.base.radius, skeleton.base.height, ...skeletonNumbers(),
  ];
};

/** Na ordem dos #define de PHONE_AT em diante, em rooms.glsl. */
const labNumbers = () => {
  const { phone, console: panel, tripods, quantum } = LAB;
  const { ray, discs } = GROWTH_RAY;
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  return [
    phone.x, phone.y, phone.halfWidth, phone.halfTall, phone.thick,
    panel.x, z(panel.depth), panel.halfWidth, panel.halfLong, panel.height, panel.tilt,
    quantum.x, z(quantum.depth), quantum.radius, quantum.top, quantum.gap, ...quantum.coins, quantum.thimble,
    tripods.apart, tripods.reach,
    ...[ray.head, ray.tail].flatMap(({ x, y, depth }) => [x, y, z(depth)]), ray.radius, ...discs.x, ...discs.y, discs.radius, discs.thick,
  ];
};

/** Na ordem dos #define de RADAR_AT em diante, em rooms.glsl. */
const radarNumbers = () => {
  const { screen, desk, dominoes, dice, antenna: { tower, dish, ...antenna }, compass, trackers, globe, phone, chart } = RADAR;
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  return [
    screen.x, screen.y, screen.halfWidth, screen.halfTall, screen.thick,
    desk.x, desk.height, z(desk.depth), desk.halfWidth, desk.halfLong, desk.tilt,
    dominoes.apart, dominoes.halfWidth, dominoes.height, dominoes.halfDepth,
    antenna.x, z(antenna.depth), tower.radius, tower.height, dish.y, dish.radius, dish.deep, ...dish.aim,
    z(compass.depth), compass.y, compass.radius, compass.thick,
    trackers.radius, trackers.thick, ...trackers.y, z(trackers.depth),
    globe.x, globe.y, z(globe.depth), globe.radius, globe.base,
    phone.x, phone.y, phone.halfWidth, phone.halfTall, phone.thick,
    dice.half, dice.pitch,
    chart.x, z(chart.depth), chart.halfWidth, chart.height, chart.fold, chart.lean,
  ];
};

/** Na ordem dos #define de MACHINE_Z em diante, em rooms.glsl. */
const factoryNumbers = () => {
  const { printer, print, scraps, bench, meter, belt, caliper, blueprint, rack, keys } = FACTORY;
  const z = (depth) => layout.AISLE + layout.FLOOR_LIP - depth;
  return [
    z(printer.depth), printer.halfWidth, printer.halfDepth, printer.base, printer.top, printer.bed, printer.nozzle, printer.rod, print.scale,
    ...scraps.at.flatMap((one) => [one.x, z(one.depth), one.turn]),
    bench.x, z(bench.depth), bench.halfWidth, bench.halfDepth, bench.height, bench.thick, VISE_HEIGHT,
    meter.x, z(meter.depth), meter.halfWidth, meter.height, meter.thick / 2, meter.lean, meter.dial,
    belt.x, z(belt.depth), belt.halfWidth, belt.halfDepth, belt.height, belt.roller,
    caliper.x, caliper.y, caliper.halfWidth,
    blueprint.x, blueprint.y, blueprint.halfWidth, blueprint.halfTall,
    rack.x, ...rack.y,
    keys.x, keys.y, keys.gap, ...keys.long.map((long) => long * CM),
  ];
};

const browser = await openBrowser();
try {
  const page = await browser.newPage();
  const gpu = await page.evaluate(([source, l]) => {
    const tile = 60;
    const gl = new OffscreenCanvas(tile, tile).getContext('webgl2');
    const program = gl.createProgram();
    const vertex = `#version 300 es
      uniform highp int uMode;
      layout(location = 0) in vec3 aPoint;
      layout(location = 1) in vec3 aNormal;
      layout(location = 2) in vec2 aUv;
      layout(location = 3) in float aShell;
      out vec3 vPoint;
      flat out vec3 vNormal;
      flat out int vShell;
      void main() {
        vPoint = aPoint; vNormal = aNormal; vShell = int(aShell);
        vec2 at = uMode == 2 ? aUv : vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
        gl_Position = vec4(at * 2. - 1., 0, 1);
      }`;
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) {
      const part = gl.createShader(type);
      gl.shaderSource(part, text);
      gl.compileShader(part);
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(part));
      gl.attachShader(program, part);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.viewport(0, 0, tile, tile);
    // Desenha em uma textura própria, e não na tela, que o navegador pode trocar no meio.
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, tile, tile);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0,
    );
    const photoBuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    const at = (name) => gl.getUniformLocation(program, name);
    const setRoom = ({ piece, room }) => {
      gl.uniform1i(at('uPiece'), piece);
      gl.uniform1f(at('uAisle'), room ? l.aisle : 0);
      if (!room) return;
      gl.uniform1f(at('uHalf'), room.half);
      gl.uniform1fv(at('uAt'), room.furniture);
      gl.uniform1fv(at('uLeds'), room.leds);
      gl.uniform3f(at('uWall'), ...room.wall);
      gl.uniform4f(at('uTable'), ...room.table);
      gl.uniform2fv(at('uDiner'), room.stools);
      gl.uniform2f(at('uStool'), ...room.stool);
      gl.uniform1f(at('uOutlet'), room.outlet);
      gl.uniform2f(at('uHatch'), ...room.hatch);
      gl.uniform3fv(at('uLoose'), room.loose);
      gl.uniform4fv(at('uParts'), room.parts);
      gl.uniform4fv(at('uCoils'), room.coils);
      gl.uniform2fv(at('uGears'), room.gears);
      gl.uniform4fv(at('uMotors'), room.motors);
      gl.uniform1f(at('uShut'), room.shut ?? 0);
      gl.uniform1fv(at('uToilet'), room.toilet);
      gl.uniform1fv(at('uStation'), room.station);
      gl.uniform4f(at('uSprinklers'), ...room.sprinklers);
      gl.uniform3fv(at('uAmbient'), room.ambient);
      gl.uniform3fv(at('uLampAt'), room.lamps.flatMap((lamp) => lamp.at));
      gl.uniform3fv(at('uLampTint'), room.lamps.flatMap((lamp) => lamp.tint));
      gl.uniform1fv(at('uLampReach'), room.lamps.map((lamp) => lamp.reach));
    };
    const toBase64 = (array) => new Uint8Array(array.buffer).toBase64();
    const target = (format, width, height) => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0,
      );
      gl.viewport(0, 0, width, height);
    };

    /** Amostra a distância até os móveis em uma grade 3D. */
    window.sampleField = async (scene, [nx, ny, nz], origin, cell) => {
      if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('A placa não grava em ponto flutuante');
      target(gl.R32F, nx, ny);
      setRoom(scene);
      gl.uniform1i(at('uMode'), 1);
      gl.uniform3f(at('uOrigin'), ...origin);
      gl.uniform1f(at('uCell'), cell);
      const field = new Float32Array(nx * ny * nz);
      const slice = new Float32Array(nx * ny * 4);
      for (let z = 0; z < nz; z++) {
        gl.uniform2f(at('uOffset'), z, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, nx, ny, gl.RGBA, gl.FLOAT, slice);
        for (let i = 0; i < nx * ny; i++) field[i + nx * ny * z] = slice[i * 4];
      }
      return toBase64(field);
    };

    /** Desenha a malha aberta, como um molde de roupa, já com a luz de cada ponto. */
    window.bakeTexture = async (scene, { positions, normals, uvs, shell, indices }, width, height) => {
      target(gl.RGBA8, width, height);
      setRoom(scene);
      gl.uniform1i(at('uMode'), 2);
      gl.bindVertexArray(gl.createVertexArray());
      [[positions, 3], [normals, 3], [uvs, 2], [shell, 1]].forEach(([data, size], location) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
      });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      const pixel = new Uint8Array(4);
      for (let y = 0; y < height; y += 64) for (let x = 0; x < width; x += 64) {
        gl.scissor(x, y, 64, 64);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
        // Ler um pixel espera a placa terminar este pedaço antes do próximo.
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      }
      gl.disable(gl.SCISSOR_TEST);
      if (gl.getError()) throw new Error('Falha ao gravar a textura');
      const data = new Uint8ClampedArray(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.bindVertexArray(null);

      // Espalha a cor das bordas pelo vazio, para as emendas não aparecerem de longe.
      let filled = Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] ? 1 : 0));
      for (let pass = 0; pass < 24; pass++) {
        const next = filled.slice();
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const i = y * width + x;
          if (filled[i]) continue;
          const sum = [0, 0, 0];
          let count = 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const [u, v] = [x + dx, y + dy];
            const j = v * width + u;
            if (u < 0 || v < 0 || u >= width || v >= height || !filled[j]) continue;
            for (let c = 0; c < 3; c++) sum[c] += data[j * 4 + c];
            count++;
          }
          if (!count) continue;
          for (let c = 0; c < 3; c++) data[i * 4 + c] = sum[c] / count;
          next[i] = 1;
        }
        filled = next;
      }
      for (let i = 3; i < data.length; i += 4) data[i] = 255;
      const canvas = new OffscreenCanvas(width, height);
      canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 });
      return new Uint8Array(await blob.arrayBuffer()).toBase64();
    };

    gl.uniform1f(at('uCm'), l.cm);
    gl.uniform3f(at('uSlab'), ...l.slab);
    gl.uniform3f(at('uBox'), l.box.length, l.box.height, l.box.width);
    gl.uniform1f(at('uBedDepth'), l.bunk.depth);
    gl.uniform1f(at('uRise'), l.bunk.rise);
    gl.uniform1f(at('uRungs'), l.bunk.rungs);
    gl.uniform2f(at('uMarks'), l.marks.y, l.marks.z);
    gl.uniform4f(at('uCloset'), l.closet.halfWidth, l.closet.height, l.closet.deep, l.closet.thick);
    gl.uniform2f(at('uBunk'), l.bunk.pillow, l.bunk.ladder);
    gl.uniform1fv(at('uAir'), l.air);
    gl.uniform1fv(at('uPower'), l.power);
    gl.uniform1fv(at('uWater'), l.water);
    gl.uniform1fv(at('uWheel'), l.wheel);
    gl.uniform4f(at('uMotor'), ...l.motor);
    gl.uniform3f(at('uCharger'), ...l.charger);
    gl.uniform4f(at('uBattery'), ...l.battery);
    gl.uniform1fv(at('uBatteries'), l.batteries);
    gl.uniform1i(at('uLabel'), 1);
    gl.uniform1i(at('uMotherboard'), 2);
    gl.uniform1f(at('uMotherboards'), l.motherboards);
    gl.uniform1f(at('uSpareTube'), l.spareTube);
    gl.uniform2f(at('uCoil'), ...l.coil);
    gl.uniform4f(at('uGear'), ...l.gear);
    gl.uniform3f(at('uPinion'), ...l.pinion);
    gl.uniform1i(at('uWaterPrints'), 3);
    gl.uniform4fv(at('uPrints'), l.prints);
    gl.uniform1i(at('uExhaust'), 4);
    gl.uniform4f(at('uExhaustSize'), ...l.exhaust);
    gl.uniform2f(at('uExhaustAt'), ...l.exhaustAt);
    gl.uniform1fv(at('uKitchen'), l.kitchen);
    gl.uniform1fv(at('uStorage'), l.storage);
    gl.uniform1fv(at('uClinic'), l.clinic);
    gl.uniform1fv(at('uLab'), l.lab);
    gl.uniform1i(at('uLabPrints'), 13);
    gl.uniform1fv(at('uRadar'), l.radar);
    gl.uniform4fv(at('uRadarPrints'), l.radarPrints);
    gl.uniform1i(at('uRadarSheet'), 14);
    gl.uniform1fv(at('uFactory'), l.factory);
    gl.uniform1i(at('uStreetMap'), 15);
    gl.uniform1fv(at('uBlister'), l.blisters);
    gl.uniform4fv(at('uTablet'), l.tablets);
    gl.uniform1i(at('uClinicPrints'), 12);
    gl.uniform1i(at('uTin'), 10);
    gl.uniform1i(at('uDays'), 11);
    gl.uniform1i(at('uWatch'), 5);
    gl.uniform1i(at('uCalendar'), 6);
    gl.uniform1i(at('uBadge'), 7);
    gl.uniform1i(at('uBoxes'), 8);
    gl.uniform1i(at('uMatchbox'), 9);
    window.retries = 0;

    /** Guarda uma pintura em uma vaga de textura. A vaga 0 é das fotos. */
    window.usePainting = async (slot, base64) => {
      const image = await createImageBitmap(new Blob([Uint8Array.fromBase64(base64)]), { imageOrientation: 'flipY' });
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
    };

    window.shoot = async ({ size, eye, scale = l.scale, ...scene }) => {
      const [width, height] = size.map((side) => Math.round(side * scale));
      gl.uniform1f(at('uScale'), scale);
      gl.uniform2f(at('uSize'), ...size);
      gl.bindFramebuffer(gl.FRAMEBUFFER, photoBuffer);
      gl.viewport(0, 0, tile, tile);
      gl.uniform1i(at('uMode'), 0);
      setRoom(scene);
      gl.uniform2f(at('uEye'), ...eye);
      const target = new OffscreenCanvas(width, height);
      const context = target.getContext('2d');
      const data = new Uint8ClampedArray(tile * tile * 4);
      // Em ladrilhos: um desenho único e longo faria o sistema achar que a placa travou.
      for (let y = 0; y < height; y += tile) {
        await new Promise((resolve) => setTimeout(resolve));
        for (let x = 0; x < width; x += tile) {
          // A placa às vezes ignora um ladrilho sem acusar erro. Por isso ele começa com
          // uma cor-marca: se ela sobrar em algum pixel, o desenho falhou e é repetido.
          for (let attempt = 1; ; attempt++) {
            gl.uniform2f(at('uOffset'), x, y);
            gl.clearColor(9 / 255, 8 / 255, 7 / 255, 3 / 255);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.readPixels(0, 0, tile, tile, gl.RGBA, gl.UNSIGNED_BYTE, data);
            let empty = false;
            for (let i = 0; i < data.length && !empty; i += 4) {
              empty = data[i] === 9 && data[i + 1] === 8 && data[i + 2] === 7 && data[i + 3] === 3;
            }
            if (!empty) break;
            window.retries++;
            if (attempt === 20 || gl.isContextLost()) throw new Error(`Ladrilho ${x},${y} vazio`);
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
          context.putImageData(new ImageData(data, tile, tile), x, y);
        }
      }
      const blob = await target.convertToBlob({ type: 'image/webp', quality: 0.86 });
      return new Uint8Array(await blob.arrayBuffer()).toBase64();
    };
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  }, [shader, {
    scale: layout.VIEW_RESOLUTION, aisle: layout.AISLE, cm: CM, slab: [layout.SLAB_HEIGHT, layout.BOARD_THICKNESS, layout.GLASS_RECESS], box: PHONE_BOX, bunk: BUNK, marks: MARKS, closet: CLOSET,
    // No shader, z cresce para a frente
    air: [AIR.main, AIR.hole, AIR.inset, layout.AISLE + layout.FLOOR_LIP - AIR.middle],
    power: [POWER.wire, POWER.copper, POWER.inset, POWER.led.radius, POWER.led.height, layout.AISLE + layout.FLOOR_LIP - POWER.led.depth],
    water: [
      WATER.pipe, WATER.joint, WATER.drop, WATER.gap, WATER.rise, WATER.inset,
      WATER.sprinkler.height, WATER.sprinkler.ring, WATER.sprinkler.button,
    ],
    wheel: [WHEEL.spread, WHEEL_AXLE, WHEEL_REACH, ...[WHEEL.front, WHEEL.front + WHEEL.width].map((depth) => layout.AISLE + layout.FLOOR_LIP - depth)],
    // A altura do motor é a partir do eixo da roda; o z é o das costas das engrenagens
    motor: [
      MOTOR.radius, MOTOR.length, PINION_HEIGHT - WHEEL_AXLE,
      layout.AISLE + layout.FLOOR_LIP - GEARS.gear.front - GEARS.gear.thick,
    ],
    charger: [CHARGER.halfWidth, CHARGER.height, CHARGER.depth],
    battery: [BATTERY.radius, BATTERY.length, BATTERY.bottom, 0],
    batteries: BATTERY.at,
    spareTube: SPARE_TUBE.length,
    coil: [COIL.radius, COIL.tail],
    pinion: [GEARS.pinion.radius, GEARS.pinion.teeth, GEARS.pinion.thick],
    gear: [GEARS.gear.radius, GEARS.gear.teeth, GEARS.gear.thick, GEAR_REACH],
    prints: printPlaces(WATER_PRINTS, WATER_SHEET),
    kitchen: kitchenNumbers(),
    storage: storageNumbers(),
    clinic: clinicNumbers(),
    lab: labNumbers(),
    radar: radarNumbers(),
    factory: factoryNumbers(),
    radarPrints: printPlaces([...RADAR_PRINTS, ...FACTORY_PRINTS, ...ATELIER_PRINTS, ...GYM_PRINTS, ...CARDIO_PRINTS, ...CIRCUIT_PRINTS], RADAR_SHEET),
    blisters: BLISTERS.flatMap((one) => [one.x, blisterReach(one).tall, one.halfWidth, one.halfTall, one.turn, BLISTER_LEAN]),
    // De cada comprimido: o lugar na cartela, o raio (0: já usado) e a cartela
    tablets: BLISTERS.flatMap((one, i) => one.tablets.flatMap(({ x, y, used }) => [x, y, used ? 0 : one.tablet, i])),
    exhaust: [EXHAUST.y, EXHAUST.half, EXHAUST.thick, EXHAUST.frame],
    exhaustAt: [EXHAUST.x, layout.AISLE + layout.FLOOR_LIP - EXHAUST.depth],
    motherboards: MOTHERBOARDS.width * MOTHERBOARDS.count,
  }]);
  requireGpu(gpu);
  const label = await page.evaluate(paintCharger, { charger: CHARGER, battery: BATTERY });
  await page.evaluate((image) => window.usePainting(1, image), label);
  const boards = await page.evaluate(paintMotherboards, MOTHERBOARDS);
  await page.evaluate((image) => window.usePainting(2, image), boards);

  const waterPrints = await page.evaluate(paintWater, { prints: WATER_PRINTS, sheet: WATER_SHEET });
  await page.evaluate((image) => window.usePainting(3, image), waterPrints);
  const exhaust = await page.evaluate(paintExhaust, EXHAUST);
  await page.evaluate((image) => window.usePainting(4, image), exhaust);
  const watch = await page.evaluate(paintWatch, KITCHEN.watch);
  await page.evaluate((image) => window.usePainting(5, image), watch);
  const calendar = await page.evaluate(paintCalendar, KITCHEN.calendar);
  await page.evaluate((image) => window.usePainting(6, image), calendar);
  const badge = await page.evaluate(paintBadge, KITCHEN.badge);
  await page.evaluate((image) => window.usePainting(7, image), badge);
  // As caixas de creme dental do armário. Com mais pontos que o resto: são vistas de perto, e têm letras.
  const boxes = await page.evaluate(paintBoxes, { brands: CLOSET_BRANDS, size: 1024, ratio: CLOSET.height / CLOSET.halfWidth });
  await page.evaluate((image) => window.usePainting(8, image), boxes);
  const matchboxes = await page.evaluate(paintMatchboxes, MATCHBOX_SHEET);
  await page.evaluate((image) => window.usePainting(9, image), matchboxes);

  const tin = await page.evaluate(paintTin, TIN_SHEET);
  await page.evaluate((image) => window.usePainting(10, image), tin);
  const days = await page.evaluate(paintDays, DAYS_SHEET);
  await page.evaluate((image) => window.usePainting(11, image), days);
  const clinicPrints = await page.evaluate(paintClinic, { ...CLINIC_SHEET, blisters: BLISTERS });
  await page.evaluate((image) => window.usePainting(12, image), clinicPrints);
  const labPrints = await page.evaluate(paintLab, { ...LAB_SHEET, phone: LAB.phone, panel: LAB.console });
  await page.evaluate((image) => window.usePainting(13, image), labPrints);
  const radarOnly = await page.evaluate(paintRadar, { sheet: RADAR_SHEET, prints: RADAR_PRINTS });
  const withFactory = await page.evaluate(paintFactory, { base: radarOnly, sheet: RADAR_SHEET, prints: FACTORY_PRINTS });
  const withAtelier = await page.evaluate(paintAtelier, { base: withFactory, sheet: RADAR_SHEET, prints: ATELIER_PRINTS, drafting: { ...ATELIER.drafting, drawing: ATELIER.drawing } });
  const withGym = await page.evaluate(paintGym, { base: withAtelier, sheet: RADAR_SHEET, prints: GYM_PRINTS });
  const withCardio = await page.evaluate(paintCardio, { base: withGym, sheet: RADAR_SHEET, prints: CARDIO_PRINTS });
  const radarPrints = await page.evaluate(paintCircuit, { base: withCardio, sheet: RADAR_SHEET, prints: CIRCUIT_PRINTS, hole: CIRCUIT.tire.hole / CIRCUIT.tire.radius });
  await page.evaluate((image) => window.usePainting(14, image), radarPrints);
  const streetMap = await page.evaluate(paintStreetMap, STREET_MAP);
  await page.evaluate((image) => window.usePainting(15, image), streetMap);

  await mkdir(output, { recursive: true });
  // Peças avulsas: os números são os de rooms.glsl, a partir de LOOSE.
  const jobs = [
    { name: 'shaft-back', piece: 100, size: [layout.SHAFT_WIDTH, layout.FLOOR_HEIGHT], eye: [0, 128] },
    { name: 'shaft-front', piece: 101, size: [layout.SHAFT_WIDTH, layout.FLOOR_HEIGHT], eye: [0, 128] },
    { name: 'gravel', piece: 102, size: [3 * MODULE_WIDTH, layout.GRAVEL_HEIGHT], eye: [0, 128] },
  ];
  const scenes = ROOMS.flatMap((activity, piece) => sizesOf(activity).map((modules) => ({
    name: `${activity}-${modules}`, activity, modules, piece, room: roomOf(activity, modules),
  })));
  for (const { name, modules, piece, room } of scenes) {
    const size = [modules * MODULE_WIDTH, layout.FLOOR_HEIGHT];
    jobs.push({ name: `${name}-flat`, piece, room, size, eye: [0, layout.FLAT_EYE_Y] });
  }
  // As mesmas caixas, para as portas, que são do jogo nos dois modos
  if (!only || CLOSET_SHEET.startsWith(only)) {
    const data = Buffer.from(boxes, 'base64');
    await writeFile(new URL(`${CLOSET_SHEET}.webp`, output), data);
    console.log(`${CLOSET_SHEET}.webp  ${Math.round(data.length / 1024)} kB`);
  }
  for (const { name, ...job } of jobs) {
    if (only && !name.startsWith(only)) continue;
    const data = Buffer.from(await page.evaluate((j) => window.shoot(j), job), 'base64');
    await writeFile(new URL(`${name}.webp`, output), data);
    console.log(`${name}.webp  ${Math.round(data.length / 1024)} kB`);
  }
  for (const scene of scenes) {
    const { name } = scene;
    if (only && !name.startsWith(only)) continue;
    const started = Date.now();
    const mesh = await buildMesh(page, scene);
    const texture = await page.evaluate(
      ([r, m, w, h]) => window.bakeTexture(r, m, w, h), [scene, mesh, ...layout.atlasSize(scene.activity, scene.modules)],
    );
    await writeFile(new URL(`${name}.webp`, output), Buffer.from(texture, 'base64'));
    const file = encodeMesh(mesh);
    await writeFile(new URL(`${name}.mesh`, output), file);
    console.log(`${name}: ${mesh.indices.length / 3} triângulos, ${Math.round(file.length / 1024)} kB de malha, `
      + `${mesh.density.toFixed(2)} pixels por unidade, ${Math.round((Date.now() - started) / 1000)} s`);
  }
  if (!only || TOILET_DOOR.name.startsWith(only)) await bakeToiletDoor(page, scenes.find(({ name }) => TOILET_DOOR.name.startsWith(name)));
  if (!only || STORAGE_PRINTS.name.startsWith(only)) await bakeStorageDoors(page, scenes.find(({ name }) => name === 'storage-1'));
  console.log(`Ladrilhos repetidos: ${await page.evaluate(() => window.retries)}`);
} finally {
  await browser.close();
}

/**
 * A porta do banheiro, que é do jogo nos dois modos: o pedaço da garrafa que falta no vão, desenrolado, com o mesmo plástico,
 * rótulo e luz do resto dela. Por isso é pintada pelo mesmo shader, com a garrafa inteira.
 */
async function bakeToiletDoor(page, scene) {
  const { name, width, height } = TOILET_DOOR;
  const toilet = scene.room.toilet.slice();
  toilet[8] = 1;
  const sheet = { positions: [], normals: [], uvs: [], shell: [], indices: [] };
  const columns = 48;
  for (let i = 0; i <= columns; i++) for (const v of [0, 1]) {
    const angle = (i / columns * 2 - 1) * DOOR_HALF_ANGLE;
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    sheet.positions.push(toilet[0] + x * TOILET.radius, 0.6 + v * (TOILET.door.height - 0.6), toilet[1] + z * TOILET.radius);
    sheet.normals.push(x, 0, z);
    // A primeira linha da imagem é a de cima
    sheet.uvs.push(i / columns, 1 - v);
    sheet.shell.push(0);
    const at = i * 2 + v;
    if (i < columns) sheet.indices.push(...(v ? [at, at + 1, at + 2] : [at, at + 2, at + 1]));
  }
  const texture = await page.evaluate(([r, m, w, h]) => window.bakeTexture(r, m, w, h), [{ ...scene, room: { ...scene.room, toilet } }, sheet, width, height]);
  const data = Buffer.from(texture, 'base64');
  await writeFile(new URL(`${name}.webp`, output), data);
  console.log(`${name}.webp  ${Math.round(data.length / 1024)} kB`);
}

/**
 * A gaveta, a tampa da lata e a tampinha que os Reds abrem no depósito, que são do jogo: a frente de cada uma, fechada, com a
 * mesma pintura e luz do resto. As três ficam em uma imagem só.
 */
async function bakeStorageDoors(page, scene) {
  const { name, size, tin, drawer, pills } = STORAGE_PRINTS;
  const front = layout.AISLE + layout.FLOOR_LIP;
  const sheet = { positions: [], normals: [], uvs: [], shell: [], indices: [] };
  for (const [[left, top, wide, tall], from, to, depth] of [
    [tin, [LID.x - LID.width, 0], [LID.x, LID.height], LID.depth - LID.thick],
    [drawer, [DRAWER.x - DRAWER.halfWidth, DRAWER.low], [DRAWER.x + DRAWER.halfWidth, DRAWER.high], DRAWER.front],
    [pills, [FLAP.x - FLAP.halfWidth, FLAP.y - FLAP.long], [FLAP.x + FLAP.halfWidth, FLAP.y], FLAP.depth],
  ]) {
    const at = sheet.positions.length / 3;
    // A primeira linha da imagem é a de cima
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      sheet.positions.push(from[0] + u * (to[0] - from[0]), from[1] + v * (to[1] - from[1]), front - depth);
      sheet.normals.push(0, 0, 1);
      sheet.uvs.push(left + u * wide, top + (1 - v) * tall);
      sheet.shell.push(0);
    }
    sheet.indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const texture = await page.evaluate(([r, m, s]) => window.bakeTexture(r, m, s, s), [{ ...scene, room: { ...scene.room, shut: 1 } }, sheet, size]);
  const data = Buffer.from(texture, 'base64');
  await writeFile(new URL(`${name}.webp`, output), data);
  console.log(`${name}.webp  ${Math.round(data.length / 1024)} kB`);
}

/** O que o shader precisa saber de uma sala. O que ela não tem fica em AWAY, muito longe. */
function roomOf(activity, modules) {
  const { ambient, lamps } = lightingOf(activity, modules);
  const front = layout.AISLE + layout.FLOOR_LIP;
  const sprinklers = SPRINKLERS[modules];
  const { table, stool } = DINER;
  return {
    half: layout.innerHalf(modules),
    furniture: furnitureOf(activity, modules),
    leds: Array.from({ length: 3 }, (_, i) => ledsOf(modules)[i] ?? AWAY),
    wall: ['watch', 'calendar', 'shelves'].map((kind) => wallThingsOf(modules).find((thing) => thing.kind === kind)?.x ?? AWAY),
    table: [table.x, front - table.depth, table.radius, table.height],
    stools: STOOLS.flatMap((kind) => [stoolAt(kind).x, front - stoolAt(kind).depth]),
    stool: [stool.radius, stool.height],
    sprinklers: [sprinklers.at[0], sprinklers.at[1] ?? AWAY, sprinklers.tube, front - sprinklers.depth],
    outlet: AIR_OUTLET[modules],
    hatch: [HATCH.depth, HATCH.radius],
    // Em pé, o giro não importa: 9 é o aviso
    loose: Array.from({ length: 4 }, (_, i) => LOOSE_BATTERIES[modules][i]).flatMap((battery) => (
      battery ? [battery.x, front - battery.depth, battery.turn === 'standing' ? 9 : battery.turn] : [AWAY, AWAY, 0])),
    station: stationNumbers(),
    toilet: [
      activity === 'water' ? TOILET.x : AWAY, front - TOILET.depth, TOILET.radius, TOILET.height, TOILET.door.half, TOILET.door.height,
      TOILET.pipe.x, TOILET.pipe.height, 0, TOILET.sign.height, TOILET.sign.half, TOILET.sign.tall,
    ],
    // Altura -1: não há rolo
    coils: Array.from({ length: 17 }, (_, i) => WIRE_COILS[modules][i]).flatMap((coil) => (
      coil ? [coil.x, front - coil.depth, coil.turn, coilBottom(coil)] : [AWAY, AWAY, 0, -1])),
    gears: Array.from({ length: 3 }, (_, i) => SPARE_GEARS[modules][i]).flatMap((gear) => (
      gear ? [gear.x, front - gear.depth] : [AWAY, AWAY])),
    motors: Array.from({ length: 3 }, (_, i) => SPARE_MOTORS[modules][i]).flatMap((motor) => (
      motor ? [motor.x, front - motor.depth, motor.turn, motor.bottom ?? 0] : [AWAY, AWAY, 0, 0])),
    // Tipo 0: não há peça
    parts: Array.from({ length: 19 }, (_, i) => SPARE_PARTS[modules][i]).flatMap((part) => (
      part ? [part.x, front - part.depth, part.turn, PART_KINDS.indexOf(part.kind) + 1] : [AWAY, AWAY, 0, 0])),
    ambient,
    // No jogo a profundidade cresce para o fundo; no shader, z cresce para a frente.
    lamps: lamps.map(({ at: [x, y, depth], ...lamp }) => ({ ...lamp, at: [x, y, front - depth] })),
  };
}

/** Posições na ordem dos #define de rooms.glsl. O que a sala não tem fica muito longe. */
function furnitureOf(activity, modules) {
  const list = (items, size) => Array.from({ length: size }, (_, i) => items[i] ?? AWAY);
  const places = () => {
    // Os beliches do quarto; nas outras, só os furos do canudo de ar, nos mesmos lugares. O resto fica em volta de cada LED.
    if (['bedroom', 'idle', 'generate', 'water', 'cook', 'storage', 'clinic', 'lab', 'radar', 'factory', 'atelier', 'gym', 'range', 'cardio', 'circuit'].includes(activity)) return airHolesOf(modules);
    // Só o vidro
    if (isAllGlass(activity)) return [];
    throw new Error(`Faltam os móveis do ambiente ${activity}`);
  };
  return list(places(), 12);
}

/**
 * Adesivos finos sobre as marcas das caixas: ocupam mais pontos na textura que o resto da sala,
 * senão as letras virariam um borrão.
 */
function boxMarks(modules, edge, quad) {
  const LIFT = 0.5;
  const middle = edge - BUNK.depth;
  const front = middle + PHONE_BOX.length / 2 + LIFT;
  return bunksOf(modules).flatMap((bunk) => {
    const [left, right] = [bunk - 19, bunk + 19];
    const ends = [0, BUNK.rise].map((y) => quad(
      [[left, y + 2, front], [right, y + 2, front], [right, y + 19, front], [left, y + 19, front]], [0, 0, 1], 4,
    ));
    const [y, near, far] = [BUNK.rise - LIFT, middle + MARKS.z + 16, middle + MARKS.z - 16];
    return [...ends, quad(
      [[bunk - 33, y, far], [bunk + 33, y, far], [bunk + 33, y, near], [bunk - 33, y, near]], [0, -1, 0], 2,
    )];
  });
}

/** O que ganha mais pontos na textura, na sala de água: o que tem letra e o que fica junto das mãos dos Reds. */
function waterPiece(x, y, depth, modules) {
  const leds = ledsOf(modules);
  const module = leds.reduce((near, led, i) => (Math.abs(x - led) < Math.abs(x - leds[near]) ? i : near), 0);
  const from = x - leds[module];
  if (y < TOILET.height && Math.hypot(from - TOILET.x, depth - TOILET.depth) < TOILET.radius + 1) return `toilet${module}`;
  if (Math.abs(from - TOILET.x - TOILET.pipe.x) < 8 && y > TOILET.pipe.height - 6) return `intake${module}`;
  const part = SPARE_PARTS[modules].findIndex((one) => (one.kind === 'tube'
    ? x < one.x + 5 && Math.abs(depth - one.depth) < 6 : one.kind === 'tubeBack'
      ? y < SPARE_TUBE.length + 2 && depth > one.depth - 6 && Math.abs(x - one.x + Math.sin(one.turn) * y) < 6 : y < 26 && Math.hypot(x - one.x, depth - one.depth) < 13));
  if (part >= 0) return `part${part}`;
  const { pump, filter, valve, bottle, riser } = STATION;
  // Antes da bomba: o registro fica embaixo dela
  if (Math.abs(from - valve.x) < 13 && y > 26 && y < valve.height + 12 && depth < valve.depth + 17) return `valve${module}`;
  // A etiqueta da bomba: sozinha, ganha mais pontos sem inchar a bomba inteira
  if (depth < pump.depth - pump.halfDepth + 2 && Math.abs(from - pump.x + 2) < 24 && Math.abs(y - pump.bottom - 59) < 13) return `label${module}`;
  if (from < pump.x + pump.halfWidth + 2 && y < pump.bottom + pump.height + 12) return `pump${module}`;
  // O cano de caneta que sai da garrafa
  if (Math.abs(from - riser.x) < 7 && y > 2) return `riser${module}`;
  if (Math.abs(from - bottle.x) < FOUNTAIN.radius + 3 && depth < bottle.depth - bottle.radius - 0.5) return `fountain${module}`;
  if (Math.hypot(from - bottle.x, depth - bottle.depth) < bottle.radius + 1) return `bottle${module}`;
  if (Math.abs(from - filter.x) < TOWER_HALF + 1 && y > 44) return `filter${module}`;
  return null;
}

/** O mesmo, na cozinha: a geladeira por dentro, a sanduicheira e o buffet. */
function kitchenPiece(x, y, depth, modules) {
  const shaker = shakersOf(modules).findIndex((at) => Math.abs(x - at) < SHAKER.radius + 2);
  if (shaker >= 0) return `shaker${shaker}`;
  const leds = ledsOf(modules);
  const module = leds.reduce((near, led, i) => (Math.abs(x - led) < Math.abs(x - leds[near]) ? i : near), 0);
  const from = x - leds[module];
  const { fridge, stove, buffet, watch, calendar, shelves, badge } = KITCHEN;
  const onWall = wallThingsOf(modules).find(({ kind, x: at }) => ({
    watch: Math.hypot(x - at, y - watch.y) < watch.radius * 1.5 && depth > BACK_WALL - watch.thick - 2,
    calendar: Math.abs(x - at) < calendar.half + 1 && Math.abs(y - calendar.y) < calendar.tall + 1 && depth > BACK_WALL - calendar.thick - 2,
    shelves: Math.abs(x - at) < shelves.half + 1 && y > shelves.low - 15 && depth > BACK_WALL - shelves.deep - 2 && (y > shelves.low - 4 || depth > BACK_WALL - 10),
  })[kind]);
  if (onWall) return onWall.kind;
  if (Math.abs(from - fridge.x) < fridge.halfWidth + 1) return `fridge${module}`;
  // A cadeira da frente passa um pouco para o lado do buffet, mas longe dele
  const beside = buffet.x + buffet.halfWidth;
  const atTable = from > beside + 2 || (from > beside - 10 && depth < buffet.depth - buffet.halfDepth - 20);
  if (atTable) return `${y > DINER.stool.height ? 'diner' : 'diner-feet'}${module}`;
  if (from > buffet.x - buffet.halfWidth - 1) return `${y > buffet.height - 1 ? 'dishes' : 'buffet'}${module}`;
  // A marca precisa de mais pontos, por causa das letras
  if (Math.abs(from - stove.x) < badge.half + 1 && Math.abs(y - badge.y) < badge.half / badge.ratio + 1
    && Math.abs(depth - stove.front + 1) < 1.4) return `badge${module}`;
  if (Math.abs(from - stove.x) < stove.halfWidth + 1) return `${y > stove.height + 4 && depth > stove.back - 18 ? 'lid' : 'stove'}${module}`;
  return null;
}

/** A mesa ou a cadeira de escritório, iguais no depósito e no ambiente clínico. `from`: a partir do meio do módulo. */
function officePiece(from, y, depth) {
  const { desk, chair } = STORAGE;
  const isOffice = depth > layout.DOOR_DEPTH + layout.DOOR_HALF + 4 && depth < chair.depth + chair.reach + 2 && Math.abs(from - desk.x) < desk.halfWidth + 2;
  if (!isOffice) return null;
  return depth > desk.depth + desk.halfDepth + 0.5 || y > desk.height + 3 ? 'chair' : 'desk';
}

/** O mesmo, no depósito: cada móvel à parte. */
function storagePiece(x, y, depth, modules) {
  const leds = ledsOf(modules);
  const module = leds.reduce((near, led, i) => (Math.abs(x - led) < Math.abs(x - leds[near]) ? i : near), 0);
  const from = x - leds[module];
  const { drawers, tins, pills, hooks } = STORAGE;
  const office = officePiece(from, y, depth);
  if (office) return `${office}${module}`;
  if (y > hooks.y - 8 && from < pills.x - pills.halfWidth - 1) return `hooks${module}`;
  if (Math.abs(from - drawers.x) < drawers.halfWidth + 3) return `drawers${module}`;
  if (Math.abs(from - tins.x) < tins.halfWidth * 2 + 6) return `tins${module}`;
  if (Math.abs(from - pills.x) < pills.halfWidth + 3) return `pills${module}`;
  return null;
}

/** O mesmo, no ambiente clínico: cada objeto à parte. */
function clinicPiece(x, y, depth, modules) {
  const leds = ledsOf(modules);
  const module = leds.reduce((near, led, i) => (Math.abs(x - led) < Math.abs(x - leds[near]) ? i : near), 0);
  const from = x - leds[module];
  const { gurney, jars, torch, skeleton, drip, watch } = CLINIC;
  const office = officePiece(from, y, depth);
  if (office) return `${office}${module}`;
  // A lanterna: o que está perto da reta entre as duas pontas dela
  const [dx, dy, dz] = [torch.tail.x - torch.head.x, torch.tail.y - torch.head.y, torch.tail.depth - torch.head.depth];
  const along = ((from - torch.head.x) * dx + (y - torch.head.y) * dy + (depth - torch.head.depth) * dz) / (dx * dx + dy * dy + dz * dz);
  const away = Math.hypot(from - torch.head.x - along * dx, y - torch.head.y - along * dy, depth - torch.head.depth - along * dz);
  if (along > -0.05 && along < 1.05 && away < torch.radius + 3) return `torch${module}`;
  const onWall = (thing, thick) => depth > BACK_WALL - thick - 3 && Math.abs(from - thing.x) < thing.halfWidth + 3 && Math.abs(y - thing.y) < thing.halfTall + 2;
  if (onWall(watch, watch.thick)) return `watch-face${module}`;
  const blister = BLISTERS.findIndex((one) => {
    const { wide, tall, foot } = blisterReach(one);
    return depth > BACK_WALL - foot - 7 && y < tall * 2 + 4 && Math.abs(from - one.x) < wide + 3;
  });
  if (blister >= 0) return `blister${module}-${blister}`;
  const jar = jars.findIndex((one) => Math.hypot(from - one.x, depth - one.depth) < one.radius + 1.5 && y < one.height + 2);
  if (jar >= 0) return `jar${module}-${jar}`;
  const pill = PILLS_ON_FLOOR.findIndex((one) => Math.hypot(from - one.x, depth - one.depth) < 11);
  if (pill >= 0) return `pill${module}-${pill}`;

  if (Math.hypot(from - skeleton.x, depth - skeleton.depth) < skeleton.base.radius + 4) return `skeleton${module}`;
  if (Math.abs(from - drip.x) < drip.arm + 6 && depth > drip.depth - 12 && y < drip.height + 6) return `drip${module}`;
  if (from < gurney.x + gurney.halfLength + 3 && depth < gurney.depth + gurney.halfDepth + 4) return `gurney${module}`;
  return null;
}

/** O mesmo, no laboratório: cada objeto à parte. */
function labPiece(at, y, depth, modules) {
  const module = Math.min(modules - 1, Math.floor(at / MODULE_WIDTH + modules / 2));
  const x = at - middlesOf(modules)[module];
  const { phone, console: panel, quantum } = LAB;
  if (Math.abs(x - phone.x) < phone.halfWidth + 1 && Math.abs(y - phone.y) < phone.halfTall + 1 && depth > BACK_WALL - phone.thick - 4) return `phone${module}`;
  if (Math.abs(x - panel.x) < panel.halfWidth + 2 && Math.abs(depth - panel.depth) < panel.halfLong + 3 && y < 78) {
    // A calculadora é inclinada: o que fica abaixo do fundo dela é dos tripés. O colar deles tem letras miúdas
    const above = (y - panel.height) * Math.cos(panel.tilt) - (depth - panel.depth) * Math.sin(panel.tilt);
    if (above > -3) return `panel${module}`;
    const side = x < panel.x ? 'left' : 'right';
    const collar = Math.abs(y - TRIPOD_COLLAR) < 3.2 && Math.hypot(Math.abs(x - panel.x) - LAB.tripods.apart, depth - panel.depth) < 7;
    return `${collar ? 'collar' : 'tripod'}${module}-${side}`;
  }
  if (Math.hypot(x - quantum.x, depth - quantum.depth) < quantum.radius + 2 && y > 45) return `quantum${module}`;
  // O raio crescedor
  const { ray: { head, tail, radius }, discs } = GROWTH_RAY;
  if (depth > BACK_WALL - discs.thick - 4 && discs.x.some((one) => Math.abs(x - one) < discs.radius + 3) && discs.y.some((one) => Math.abs(y - one) < discs.radius + 3)) return `disc${module}`;
  const way = [tail.x - head.x, tail.y - head.y, tail.depth - head.depth];
  const from = [x - head.x, y - head.y, depth - head.depth];
  const along = from.reduce((sum, one, i) => sum + one * way[i], 0) / way.reduce((sum, one) => sum + one * one, 0);
  if (along > -0.05 && along < 1.1 && Math.hypot(...from.map((one, i) => one - along * way[i])) < radius + 2) return `ray${module}`;
  return null;
}

/** O mesmo, na sala de localização. Ela só tem um tamanho: aqui, x é a partir do meio da sala. */
function radarPiece(x, y, depth) {
  const { screen, desk, dominoes, antenna, compass, trackers, globe, phone, chart } = RADAR;
  const onWall = (thing, thick, wide, tall = wide) => depth > BACK_WALL - thick - 4 && Math.abs(x - thing.x) < wide + 1 && Math.abs(y - thing.y) < tall + 1;
  if (onWall(screen, screen.thick, screen.halfWidth, screen.halfTall)) return 'radar-screen';
  // Nas paredes laterais: a bússola, com a argola, e os rastreadores
  const wall = layout.innerHalf(2);
  if (x > wall - compass.thick - 4 && Math.abs(depth - compass.depth) < compass.radius + 1 && Math.abs(y - compass.y - 5.5) < compass.radius + 7) return 'radar-compass';
  if (Math.abs(x - desk.x) < desk.halfWidth + 2 && Math.abs(depth - desk.depth) < desk.halfLong + 4 && y < 62) {
    const above = (y - desk.height) * Math.cos(desk.tilt) - (depth - desk.depth) * Math.sin(desk.tilt);
    return above > -5 ? 'radar-remote' : Math.abs(x - desk.x) < dominoes.apart - dominoes.halfWidth - 0.5 ? 'radar-dice' : `radar-domino${Math.sign(x)}`;
  }
  if (onWall(phone, phone.thick, phone.halfWidth, phone.halfTall)) return 'radar-phone';
  if (Math.abs(x - chart.x) < chart.halfWidth + 2 && y < chart.height + 3 && depth > chart.depth - chart.fold - 4) return 'radar-chart';
  const tracker = x > -wall + trackers.thick + 4 || Math.abs(depth - trackers.depth) > trackers.radius + 1 ? -1 : trackers.y.findIndex((at) => Math.abs(y - at) < trackers.radius + 1);
  if (tracker >= 0) return `radar-tracker${tracker}`;
  if (Math.hypot(x - globe.x, depth - globe.depth) < globe.radius + 9 && y < globe.y + 36) return 'radar-globe';
  if (Math.hypot(x - antenna.x, depth - antenna.depth) < 60 && y < 125) return y < antenna.tower.height ? 'radar-tower' : 'radar-dish';
  return null;
}
/** O mesmo, na fábrica de armas, que também só tem um tamanho. O que vem depois do hífen dá os pontos a mais (FACTORY_DETAIL). */
function factoryPiece(x, y, depth) {
  const { printer, scraps, bench, meter, belt, caliper, blueprint, rack, keys } = FACTORY;
  if (Math.abs(x - meter.x) < meter.halfWidth + 2 && depth < printer.depth - printer.halfDepth - 1 && y < meter.height + 4) return 'factory-meter';
  if (depth > BACK_WALL - 22 && y > 50) {
    if (Math.abs(x - caliper.x) < caliper.halfWidth + 3 && Math.abs(y - caliper.y + 9) < 32) return 'factory-caliper';
    if (Math.abs(x - blueprint.x) < blueprint.halfWidth + 1 && Math.abs(y - blueprint.y) < blueprint.halfTall + 1) return 'factory-project';
    const weapon = Math.abs(x - rack.x) < 42 ? rack.y.findIndex((at) => Math.abs(y - at) < 13) : -1;
    if (weapon >= 0) return `factory-weapon-${weapon}`;
    if (Math.abs(x - keys.x) < 50 && y < keys.y + 4) return 'factory-tools-keys';
  }
  const heap = scraps.at.findIndex((one) => Math.hypot(x - one.x, depth - one.depth) < scraps.half + 5 && y < 20);
  if (heap >= 0) return `factory-scrap-${heap}`;
  if (Math.abs(x - printer.x) < printer.halfWidth + 5 && y < printer.top + 8 && depth < printer.depth + printer.halfDepth + 4) {
    if (depth < printer.depth - printer.halfDepth + 1 && y < printer.base && Math.abs(x) < 86) return 'factory-label';
    if (Math.abs(x) < 27 && y > printer.bed + 0.5 && y < printer.nozzle + 0.5) return 'factory-print';
    if (Math.abs(Math.abs(x) - 51) < 24 && y > printer.bed + 0.5 && y < printer.bed + 27 && depth < printer.depth) return `factory-weapon-printed${Math.sign(x)}`;
    return y < printer.base + 8 ? 'factory-machine-base' : 'factory-machine';
  }
  if (Math.abs(x - bench.x) < bench.halfWidth + 3 && y < 80) return y < bench.height - 0.5 ? `factory-battery-${Math.sign(x - bench.x)}` : 'factory-weapon-bench';
  if (Math.abs(x - belt.x) < belt.halfWidth + 4 && y < 70) return y > belt.height + 0.3 ? `factory-weapon-belt${Math.sign(x - belt.x)}` : 'factory-tools-belt';
  return null;
}
/** O mesmo, na academia (GYM_DETAIL). */
function gymPiece(at, y, depth, modules) {
  const module = Math.min(modules - 1, Math.floor(at / MODULE_WIDTH + modules / 2));
  const x = at - middlesOf(modules)[module];
  const { rack, tower, disc, poster, tub, locks } = GYM;
  const onWall = depth > BACK_WALL - 7;
  if (Math.abs(x - rack.x) < rack.sign.halfWidth + 2 && Math.abs(y - rack.sign.y) < rack.sign.halfTall + 2 && depth < rack.depth) return `gym-sign-${module}`;
  if (onWall && Math.hypot(x - disc.x, y - disc.y) < disc.radius + 1) return `gym-mirror-${module}`;
  if (onWall && Math.abs(x - poster.x) < poster.halfWidth + 1 && Math.abs(y - poster.y) < poster.halfTall + 1) return `gym-poster-${module}`;
  if (Math.hypot(x - tub.x, depth - tub.depth) < tub.radius + 2 && y < tub.height + 2) return `gym-tub-${module}`;
  const lock = locks.findIndex((one) => Math.hypot(x - one.x, depth - one.depth) < one.half + 2);
  if (lock >= 0 && y < 50) return `gym-lock-${module}-${lock}`;
  if (Math.abs(depth - tower.depth) < 16 && y < tower.height + 2) return x < 0 ? `gym-machine-${module}-rack` : `gym-machine-${module}-tower`;
  return undefined;
}

/** O mesmo, no estande de tiro (RANGE_DETAIL). */
function rangePiece(at, y, depth, modules) {
  const module = Math.min(modules - 1, Math.floor(at / MODULE_WIDTH + modules / 2));
  const x = at - middlesOf(modules)[module];
  const { coaster, thimbles, sponge, counter } = RANGE;
  const onWall = depth > BACK_WALL - 24;
  if (onWall && Math.hypot(x - coaster.x, y - coaster.y) < coaster.radius + 1) return `range-coaster-${module}`;
  if (Math.hypot(x - thimbles.x, depth - thimbles.depth) < thimbles.radius * 2 + 4 && y < thimbles.height * 2 + 2) return `range-small-${module}`;
  for (const gear of ['muffs', 'goggles']) {
    const { x: middle, y: top, reach, drop } = RANGE[gear];
    if (onWall && Math.abs(x - middle) < reach + 2 && y > top - drop - 4 && y < top + 6) return `range-gear-${module}-${gear}`;
  }
  for (const task of RANGE_TASKS) {
    const post = RANGE_POSTS[task];
    const near = (thing, wide) => Math.hypot(x - post.x - thing.x, depth - post.depth - thing.depth) < Math.hypot(wide, thing.half) + 1 && y < thing.height + 2;
    if (near(counter, counter.halfWidth)) return `range-counter-${module}-${task}`;
    if (near(sponge, sponge.halfWidth)) return `range-sponge-${module}-${task}`;
  }
  return null;
}

/** O mesmo, na sala de cardio (CARDIO_DETAIL). */
function cardioPiece(at, y, depth, modules) {
  const module = Math.min(modules - 1, Math.floor(at / MODULE_WIDTH + modules / 2));
  const x = at - middlesOf(modules)[module];
  const { treadmill, console: panel, bike, poster, medal, towel, ball, mat } = CARDIO;
  const onWall = depth > BACK_WALL - 9;
  const framed = (one, more = 1) => onWall && Math.abs(x - one.x) < one.halfWidth + more && Math.abs(y - one.y) < one.halfTall + more;
  if (framed(poster)) return `cardio-poster-${module}`;
  if (framed(towel, 3)) return `cardio-towel-${module}`;
  if (onWall && Math.hypot(x - medal.x, y - medal.y) < medal.radius + 1) return `cardio-medal-${module}`;
  if (Math.hypot(x - ball.x, depth - ball.depth) < ball.radius + 1 && y < ball.radius * 2 + 2) return `cardio-small-ball-${module}`;
  if (Math.hypot(x - mat.x, depth - mat.depth) < mat.radius + 2 && y < mat.half * 2 + 2) return `cardio-small-mat-${module}`;
  const [ahead, deep] = [x - treadmill.x - panel.x, depth - treadmill.depth];
  if (Math.hypot(ahead, deep) < panel.halfWidth + 3 && Math.abs(y - panel.y) < panel.halfTall + 1 && Math.abs(-Math.sin(panel.turn) * ahead - Math.cos(panel.turn) * deep) < panel.thick + 1) return `cardio-console-${module}`;
  if (Math.abs(deep) < 36 && Math.abs(x - treadmill.x) < treadmill.half + treadmill.radius + 2 && y < 75) return `cardio-treadmill-${module}`;
  if (Math.hypot(x - bike.x - bike.head.x + 4, y - bike.head.y - 24, depth - bike.depth) < 9) return `cardio-dial-${module}`;
  if (Math.abs(depth - bike.depth) < bike.feet.half + 5 && x > bike.x + bike.feet.back - 5 && x < bike.x + bike.feet.front + 5 && y < 92) return `cardio-bike-${module}`;
  return null;
}

/** O mesmo, na sala de circuito (CIRCUIT_DETAIL). */
function circuitPiece(at, y, depth, modules) {
  const module = Math.min(modules - 1, Math.floor(at / MODULE_WIDTH + modules / 2));
  const x = at - middlesOf(modules)[module];
  const { tire, spare, cube, note, timer, climbs, anchor } = CIRCUIT;
  const onWall = depth > BACK_WALL - 14;
  if (onWall && Math.max(Math.abs(x - note.x), Math.abs(y - note.y)) < note.half + 2) return `circuit-note-${module}`;
  if (onWall && Math.abs(x - timer.x) < timer.halfWidth + 1 && Math.abs(y - timer.y) < timer.halfTall + 1) return `circuit-timer-${module}`;
  if (Math.abs(x - spare.x) < tire.radius + 2 && y < tire.radius * 2 + 2 && depth > spare.depth - 18) return `circuit-tire-${module}`;
  if (Math.hypot(x - cube.x, depth - cube.depth) < cube.half * 1.45 && y < cube.half * 2 + 2) return `circuit-cube-${module}`;
  if (Math.hypot(x - anchor.x, depth - anchor.depth) < anchor.radius + 2 && y < anchor.radius * 4) return `circuit-small-eye-${module}`;
  if (Math.abs(Math.abs(x - climbs.x) - climbs.apart) < 7 && depth > climbs.depth - 9 && y > climbs.y - 4 && y < climbs.pin + 8) return `circuit-small-climb${Math.sign(x - climbs.x)}-${module}`;
  return null;
}

/** O mesmo, no ateliê (ATELIER_DETAIL). */
function atelierPiece(x, y, depth) {
  const { tin, machine, drafting, anvil, pad, costumes, costume, spools, sketch, buttons, zipper } = ATELIER;
  const onWall = (thing, wide, tall) => depth > BACK_WALL - 24 && Math.abs(x - thing.x) < wide + 2 && Math.abs(y - thing.y) < tall + 2;
  if (y < 6) {
    const lying = (list, reach) => list.findIndex((one) => Math.hypot(x - one.x, depth - one.depth) < reach(one));
    const scrap = lying(ATELIER.scraps, ({ halfWidth, halfDepth }) => Math.hypot(halfWidth, halfDepth) + 1);
    if (scrap >= 0) return `atelier-scrap-${scrap}`;
    const thread = lying(ATELIER.threads, ({ half }) => half + 2);
    if (thread >= 0) return `atelier-thread-${thread}`;
  }
  if (onWall(sketch, sketch.halfWidth, sketch.halfTall)) return 'atelier-sketch';
  if (onWall(buttons, buttons.gap * 2, buttons.radius)) return 'atelier-notions-buttons';
  if (onWall(zipper, zipper.half, 25)) return 'atelier-notions-zipper';
  const row = depth > BACK_WALL - 24 && Math.abs(x - spools.x) < 80 ? spools.y.findIndex((at) => Math.abs(y - at) < 16) : -1;
  if (row >= 0) return `atelier-notions-spools${row}`;
  const suit = COSTUMES.findIndex((name) => Math.abs(x - costumes[name].x) < costume.halfWidth + 3 && Math.abs(depth - costumes[name].depth) < costume.halfDepth + 4);
  if (suit >= 0 && y < costume.height + 4) return `atelier-costume-${suit}`;
  if (Math.hypot(x - tin.x, depth - tin.depth) < tin.radius + 2) return y < tin.height + 1 ? 'atelier-tin' : 'atelier-notions-tin';
  if (Math.abs(x - machine.x) < machine.halfWidth + 2 && Math.abs(depth - machine.depth) < machine.halfDepth + 6 && y < machine.height + 30) {
    return x > -28 && y > 104 && y < 148 && depth < machine.depth - 18 ? 'atelier-brand' : 'atelier-machine';
  }
  if (Math.hypot(x - anvil.x, depth - anvil.depth) < anvil.radius + 5 && y < 64) return 'atelier-armor';
  if (Math.abs(x - drafting.x) < drafting.halfWidth + 6 && Math.abs(depth - drafting.feet.depth) < drafting.feet.half + 6 && y < 110) {
    // A folha precisa de mais pontos que os lápis
    const above = (y - drafting.y) * Math.cos(drafting.lean) - (depth - drafting.depth) * Math.sin(drafting.lean);
    return Math.abs(above) < 1.2 && Math.abs(y - drafting.y) < drafting.halfLong ? 'atelier-draft' : 'atelier-drafting';
  }
  if (Math.abs(x - pad.x) < pad.radius + 2 && Math.abs(depth - pad.depth) < 16 && y < 70) return 'atelier-circuit';
  return null;
}
/**
 * Assenta no plano da folha da mesa de desenho os pontos que saíram um pouco fora dele. A malha é feita em uma grade reta: em uma folha inclinada,
 * sobram degraus mínimos, com triângulos dobrados, e cada um virava um risco escuro.
 */
function flattenSheet(positions, edge) {
  const { x, y, depth, lean, halfWidth, halfLong } = ATELIER.drafting;
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  positions.forEach((p, i) => {
    const [up, toGlass] = [p[1] - y, p[2] - (edge - depth)];
    const off = up * c + toGlass * s;
    if (Math.abs(off) > 1.2 || Math.abs(up * s - toGlass * c) > halfLong - 2 || Math.abs(p[0] - x) > halfWidth - 2) return;
    positions[i] = [p[0], p[1] - off * c, p[2] - off * s];
  });
}
/** Casca (paredes, piso, teto e batentes) mais os móveis simplificados. */
async function buildMesh(page, scene) {
  const { height: H, depth } = layout.ROOM_INNER;
  const W = layout.innerHalf(scene.modules);
  const front = layout.AISLE;
  const back = front - depth;
  const edge = front + layout.FLOOR_LIP;
  const [near, deep] = [layout.DOOR_HALF, -layout.DOOR_HALF].map((half) => edge - layout.DOOR_DEPTH + half);
  const top = layout.DOOR_HEIGHT;
  const { BOARD_THICKNESS: board, GLASS_RECESS: recess, SLAB_HEIGHT: slab } = layout;
  /** Lado de fora da parede. */
  const P = W + layout.WALL_WIDTH;
  /** Onde acaba a tábua da parede e começa o vidro. */
  const B = W + board;
  const quad = (points, normal, scale) => {
    const turned = normalOf(points, [0, 1, 2]).n.reduce((sum, v, i) => sum + v * normal[i], 0) < 0;
    return flatten(points, turned ? [[0, 2, 1], [0, 3, 2]] : [[0, 1, 2], [0, 2, 3]], normal, scale);
  };
  /** Vários quadriláteros da parede esquerda em um recorte só da textura. */
  const ringed = (quads) => flatten(quads.flat(), quads.flatMap((_, i) => [[0, 2, 1], [0, 3, 2]].map((t) => t.map((v) => v + i * 4))), [1, 0, 0]);
  // O papel de eletrocardiograma e os anéis do radar têm traço fino: com os mesmos pontos das outras paredes, virariam um borrão
  const wall = (from, to, bottom) =>
    quad([[from, bottom, back], [to, bottom, back], [to, H, back], [from, H, back]], [0, 0, 1], { clinic: 1.9, radar: 1.5, factory: 1.4, atelier: 1.4, gym: 1.2, range: 1.2, cardio: 1.3, circuit: 1.3 }[scene.activity] ?? 1);
  const shell = [
    wall(-W, W, 0),
    quad([[-P, 0, edge], [P, 0, edge], [P, 0, back], [-P, 0, back]], [0, 1, 0]),
    quad([[-P, H, edge], [P, H, edge], [P, H, back], [-P, H, back]], [0, -1, 0], 0.7),
    // A frente das tábuas do piso e do teto de baixo, e a beirada delas que aparece acima e abaixo do vidro
    ...[[-board, 0], [-slab, board - slab]].map(([low, high]) =>
      quad([[-P, low, edge], [P, low, edge], [P, high, edge], [-P, high, edge]], [0, 0, 1])),
    ...[[-board, -1], [board - slab, 1]].map(([y, up]) =>
      quad([[-P, y, edge], [P, y, edge], [P, y, edge - recess], [-P, y, edge - recess]], [0, up, 0])),
    ...[-1, 1].flatMap((side) => [
      ...(side < 0 && scene.activity === 'entrance'
        // Em volta do buraco redondo da tampa
        ? [ringed(aroundHole().map((corners) => corners.map(([depth, y]) => [-W, y, edge - depth])))]
        // Em volta do vão da porta: atrás, na frente e em cima
        : [[back, deep, 0], [near, edge, 0], [deep, near, top]].map(([from, to, y]) =>
          quad([[side * W, y, from], [side * W, y, to], [side * W, H, to], [side * W, H, from]], [-side, 0, 0]))),
      // A frente da tábua da parede e a beirada dela, do lado do vidro, que é do jogo (Tank3D.ts)
      quad([[side * W, 0, edge], [side * B, 0, edge], [side * B, H, edge], [side * W, H, edge]], [0, 0, 1]),
      quad([[side * B, 0, edge], [side * B, 0, edge - recess], [side * B, H, edge - recess], [side * B, H, edge]], [side, 0, 0]),
    ]),
  ];

  if (scene.activity === 'bedroom') shell.push(...boxMarks(scene.modules, edge, quad));

  const cell = 1.25;
  const origin = [-W - 5, -5, back - 5];
  // Do fundo até um pouco à frente do que está mais perto do vidro: a LED ou o exaustor da parede lateral
  const nearest = Math.min(POWER.led.depth, EXHAUST.depth - EXHAUST.half, scene.activity === 'lab' ? GROWTH_RAY.ray.tail.depth - 4 : Infinity);
  const size = [2 * W + 10, H + 10, edge - nearest + 10 - origin[2]].map((length) => Math.ceil(length / cell));
  const base64 = await page.evaluate(
    ([p, s, o, c]) => window.sampleField(p, s, o, c), [scene, size, origin, cell],
  );
  const bytes = Buffer.from(base64, 'base64');
  const field = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const surface = extractSurface(field, size, origin, cell);
  // A câmera está sempre na frente: o que olha para trás ou está dentro da parede não aparece.
  const seen = surface.triangles.filter((t) => {
    const { n } = normalOf(surface.positions, t);
    return n[2] > -0.6 && t.some((v) => {
      const [x, y, z] = surface.positions[v];
      return y > 0 && y < H && z > back && Math.abs(x) < W;
    }) && !(n[1] < -0.9 && surface.positions[t[0]][1] < 3);
  });
  // A sala de vidro não tem móvel nenhum para simplificar
  const light = !seen.length ? { positions: [], triangles: [] } : simplify({ positions: surface.positions, triangles: seen }, layout.furnitureTriangles(scene.activity, scene.modules));
  // Os canudos de ar e os fios são finos: ganham o dobro de pontos na textura. Cada trecho reto é
  // recortado à parte, senão formariam um "T", com muita textura vazia em volta. O do fundo vai em duas
  // metades: inteiro, o da sala de 3 módulos não caberia na largura da textura. O carregador ganha o triplo, por causa
  // das letras.
  const pieces = new Map();
  if (scene.activity === 'atelier') flattenSheet(light.positions, edge);
  for (const t of light.triangles) {
    const [x, y, z] = [0, 1, 2].map((i) => t.reduce((sum, v) => sum + light.positions[v][i], 0) / 3);
    // Só os canudos, os fios, a LED e o encanamento passam dessa altura
    let piece = y < H - 40 ? 'furniture' : z > back + 20 ? `ceiling${Math.round(x / 60)}` : x < 0 ? 'left' : 'right';
    const module = ledsOf(scene.modules).findIndex((led) => Math.abs(x - led) < CHARGER.halfWidth + 1);
    if (scene.activity === 'generate' && module >= 0 && y < CHARGER.height + 1 && z < back + CHARGER.depth + 1) piece = `charger${module}`;
    // As pilhas soltas também têm letras
    const loose = LOOSE_BATTERIES[scene.modules].findIndex((battery) =>
      Math.hypot(x - battery.x, z - edge + battery.depth) < (battery.turn === 'standing' ? 8 : 25));
    if (scene.activity === 'generate' && loose >= 0 && y < (LOOSE_BATTERIES[scene.modules][loose].turn === 'standing' ? 46 : 14)) piece = `battery${loose}`;
    // Nos rolos de fio, cada volta tem só 3 mm
    const coil = WIRE_COILS[scene.modules].findIndex((one) => Math.hypot(x - one.x, z - edge + one.depth) < COIL.radius + COIL.tail
      && Math.floor((y - coilBottom(one)) / COIL_TALL) === 0);
    if (scene.activity === 'generate' && coil >= 0) piece = `coil${coil}`;
    const gear = SPARE_GEARS[scene.modules].findIndex((one) => Math.hypot(x - one.x, z - edge + one.depth) < GEAR_REACH + 1
      && y < GEARS.gear.thick + 0.6);
    if (scene.activity === 'generate' && gear >= 0) piece = `gear${gear}`;
    const motor = SPARE_MOTORS[scene.modules].findIndex((one) => {
      const [dx, dz] = [x - one.x, z - edge + one.depth];
      const ahead = Math.sin(one.turn) * dx + Math.cos(one.turn) * dz;
      return Math.abs(Math.cos(one.turn) * dx - Math.sin(one.turn) * dz) < MOTOR.radius + 0.6
        && ahead < SPARE_MOTOR_ENDS.front + 0.6 && ahead > -SPARE_MOTOR_ENDS.back - 0.6 && Math.abs(y - (one.bottom ?? 0) - MOTOR.radius) < MOTOR.radius + 0.6;
    });
    if (scene.activity === 'generate' && motor >= 0) piece = `motor${motor}`;
    // Os sprinklers são pequenos e ficam perto do vidro: também precisam de mais pontos
    const { at, depth } = SPRINKLERS[scene.modules];
    const sprinkler = at.findIndex((middle) => Math.abs(x - middle) < 8);
    if (sprinkler >= 0 && y > H - 40 && Math.abs(z - (edge - depth)) < 8) piece = `sprinkler${sprinkler}`;
    if (scene.activity === 'water' && y < H - 32) piece = waterPiece(x, y, edge - z, scene.modules) ?? 'furniture';
    if (scene.activity === 'cook' && y < H - 32) piece = kitchenPiece(x, y, edge - z, scene.modules) ?? 'furniture';
    if (scene.activity === 'storage' && y < H - 32) piece = storagePiece(x, y, edge - z, scene.modules) ?? 'furniture';
    if (scene.activity === 'clinic' && y < H - 32) piece = clinicPiece(x, y, edge - z, scene.modules) ?? 'furniture';
    if (scene.activity === 'lab' && y < H - 14) piece = labPiece(x, y, edge - z, scene.modules) ?? piece;
    if (scene.activity === 'radar' && y < H - 14) piece = radarPiece(x, y, edge - z) ?? piece;
    if (scene.activity === 'factory' && y < H - 14) piece = factoryPiece(x, y, edge - z) ?? piece;
    if (scene.activity === 'atelier' && y < H - 14) piece = atelierPiece(x, y, edge - z) ?? piece;
    if (scene.activity === 'gym' && y < H - 14) piece = gymPiece(x, y, edge - z, scene.modules) ?? piece;
    if (scene.activity === 'range' && y < H - 14) piece = rangePiece(x, y, edge - z, scene.modules) ?? piece;
    if (scene.activity === 'cardio' && y < H - 14) piece = cardioPiece(x, y, edge - z, scene.modules) ?? piece;
    if (scene.activity === 'circuit' && y < H - 14) piece = circuitPiece(x, y, edge - z, scene.modules) ?? piece;
    // O exaustor tem letras e avisos
    if (Math.abs(y - EXHAUST.y) < EXHAUST.half + 1) {
      const module = ledsOf(scene.modules).findIndex((led) => Math.abs(x - led - EXHAUST.x) < EXHAUST.half + 1);
      for (const wall of exhaustWalls(scene.activity)) {
        if (wall === 'back' && module >= 0 && z < back + EXHAUST.thick + 2) piece = `exhaust${module}`;
        if (wall === 'sides' && Math.abs(x) > W - EXHAUST.thick - 2 && Math.abs(z - edge + EXHAUST.depth) < EXHAUST.half + 1) piece = `exhaust-side${Math.sign(x)}`;
      }
    }
    // Os armários, com as roupas: as estampas são miúdas
    const closet = closetsOf(scene.modules).findIndex((at) => Math.abs(x - at) < CLOSET.halfWidth + 1);
    if (scene.activity === 'bedroom' && closet >= 0 && y < CLOSET.height + 1 && z < back + CLOSET.deep + 1) piece = `closet${closet}`;
    if (!pieces.has(piece)) pieces.set(piece, []);
    pieces.get(piece).push(t);
  }
  const furniture = [...pieces].flatMap(([piece, triangles]) =>
    // A folha inclinada sai da malha com triângulos finíssimos, que virariam recortes à parte e riscos escuros: ela vai inteira, vista de frente
    (piece === 'atelier-draft' ? [flatten(light.positions, triangles, [0, 0, 1])] : cutCharts({ positions: light.positions, triangles }))
      .map((chart) => (piece === 'furniture' ? chart : { ...chart, scale: piece.startsWith('circuit-') ? CIRCUIT_DETAIL[piece.split('-')[1]] : piece.startsWith('cardio-') ? CARDIO_DETAIL[piece.split('-')[1]] : piece.startsWith('range-') ? RANGE_DETAIL[piece.split('-')[1]] : piece.startsWith('gym-') ? GYM_DETAIL[piece.split('-')[1]] ?? 1.2 : piece.startsWith('atelier-') ? ATELIER_DETAIL[piece.split('-')[1]] ?? 2 : piece.startsWith('factory-') ? FACTORY_DETAIL[piece.split('-')[1]] ?? 1.2 : piece.startsWith('radar-') ? RADAR_DETAIL[piece] ?? 2 : /^(exhaust|watch|badge|collar)/.test(piece) ? (piece.startsWith('watch-face') ? 4 : 8) : piece.startsWith('motor') ? 5 : piece === 'calendar' ? 6 : piece.startsWith('tins') ? 2.6 : piece.startsWith('buffet') ? 3 : /^(charger|battery|sprinkler|valve|label|coil|gear|jar|torch|blister|phone|panel|ray|disc)/.test(piece) ? 3 : piece.startsWith('closet') ? 1.2 : /^(pump|part|gurney)/.test(piece) ? 1.5 : 2 })));
  const mesh = unwrap([...shell, ...furniture], ...layout.atlasSize(scene.activity, scene.modules), layout.VIEW_RESOLUTION);
  const flat = new Set(shell.flatMap(({ points }) => points));
  mesh.shell = [];
  for (let i = 0; i < mesh.positions.length; i += 3) mesh.shell.push(0);
  let vertex = 0;
  for (const chart of mesh.order) {
    for (const point of chart.points) mesh.shell[vertex++] = flat.has(point) ? 1 : 0;
  }
  delete mesh.order;
  return mesh;
}

/**
 * Formato do arquivo: nº de vértices e de índices (2 x Uint32); depois, por vértice,
 * x, y e profundidade (Int16, em 1/16) e u, v (Uint16); por fim os índices (Uint16).
 */
function encodeMesh({ positions, uvs, indices }) {
  const count = positions.length / 3;
  if (count > 65535) throw new Error('Malha grande demais para índices de 16 bits');
  const edge = layout.AISLE + layout.FLOOR_LIP;
  const file = Buffer.alloc(8 + count * 10 + indices.length * 2);
  file.writeUInt32LE(count, 0);
  file.writeUInt32LE(indices.length, 4);
  for (let i = 0; i < count; i++) {
    const at = 8 + i * 10;
    file.writeInt16LE(Math.round(positions[i * 3] * 16), at);
    file.writeInt16LE(Math.round(positions[i * 3 + 1] * 16), at + 2);
    file.writeInt16LE(Math.round((edge - positions[i * 3 + 2]) * 16), at + 4);
    file.writeUInt16LE(Math.round(uvs[i * 2] * 65535), at + 6);
    file.writeUInt16LE(Math.round(uvs[i * 2 + 1] * 65535), at + 8);
  }
  indices.forEach((v, i) => file.writeUInt16LE(v, 8 + count * 10 + i * 2));
  return file;
}
