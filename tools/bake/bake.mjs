// Fotos de reserva em public/characters: um Red de cada corpo, com uma roupa só. Só são usadas em
// navegadores sem WebGL nenhum, nem o imitado pelo processador. Nos outros, o próprio jogo
// fotografa os Reds já vestidos (src/game/images/photoStudio.ts). Aqui roda o mesmo estúdio.
// Uso: npm run bake                   (todos)
//      npm run bake -- female-slim    (só um)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { FIGURE_IDS } from '../../src/game/residents/poses/index.ts';
import { clothesFor, WARDROBE } from '../../src/sim/residents/wardrobe.ts';
import { openBrowser } from './browser.mjs';

const at = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const only = process.argv[2];
if (only && !FIGURE_IDS.includes(only)) throw new Error(`Não conheço "${only}". Existem: ${FIGURE_IDS.join(', ')}`);

const [{ output }] = await build({
  root: at('.'), configFile: false, logLevel: 'warn', publicDir: false,
  build: { write: false, lib: { entry: at('src/game/images/photoStudio.ts'), formats: ['iife'], name: 'Studio' } },
});
const { code } = output[0];

const browser = await openBrowser();
try {
  const page = await browser.newPage();
  // Um site de mentira, só para o estúdio achar os modelos de public/.
  await page.route('http://bake.local/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') await route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
    else await route.fulfill({ body: await readFile(at(`public${pathname}`)) });
  });
  await page.goto('http://bake.local/');
  await page.addScriptTag({ content: code });

  await mkdir(at('public/characters'), { recursive: true });
  for (const figure of FIGURE_IDS.filter((id) => !only || id === only)) {
    const [gender, build] = figure.split('-');
    const wear = (slot) => {
      const [item] = clothesFor(slot, gender);
      return { item, color: WARDROBE[item].colors[0] };
    };
    const look = {
      gender, build, skin: '#d9a074', hair: '#2b1d18', hairStyle: gender === 'female' ? 'long' : 'short',
      outfit: { top: wear('top'), bottom: wear('bottom'), shoes: wear('shoes') },
    };
    const base64 = await page.evaluate(async (red) => {
      window.studio ??= window.Studio.PhotoStudio.open();
      const sheet = await window.studio.photograph(red, 'healthy', 'full');
      const blob = await new Promise((done) => { sheet.toBlob(done, 'image/webp', 0.9); });
      return new Uint8Array(await blob.arrayBuffer()).toBase64();
    }, look);
    const data = Buffer.from(base64, 'base64');
    await writeFile(at(`public/characters/${figure}.webp`), data);
    console.log(`${figure}.webp  ${Math.round(data.length / 1024)} kB`);
  }
} finally {
  await browser.close();
}
