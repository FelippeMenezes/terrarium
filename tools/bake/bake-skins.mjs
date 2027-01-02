// Pinta as skins das roupas em public/skins, uma imagem por peça, o Uniforme e a roupa de baixo.
// Uso: npm run bake:skins                      (todas)
//      npm run bake:skins -- pants tee-basic   (só estas)
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { GARMENTS, underwear, UNIFORM_SKIN } from '../../src/game/residents/garments.ts';
import { GENDERS } from '../../src/sim/residents/wardrobe.ts';
import { openBrowser } from './browser.mjs';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const garments = {
  ...Object.fromEntries(Object.entries(GARMENTS).filter(([, { kind }]) => kind !== 'shoes')),
  ...Object.fromEntries(GENDERS.map((gender) => [underwear(gender), { kind: 'underwear', gender }])),
  [UNIFORM_SKIN]: { kind: 'uniform' },
};
const wanted = process.argv.slice(2);
for (const name of wanted) if (!garments[name]) throw new Error(`Não conheço "${name}". Existem: ${Object.keys(garments).join(', ')}`);

const [{ output }] = await build({
  configFile: false, logLevel: 'warn', publicDir: false,
  build: { write: false, lib: { entry: at('./paint-skins.js'), formats: ['iife'], name: 'Skins' } },
});
const browser = await openBrowser();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: output[0].code });
  const folder = new URL('../../public/skins/', import.meta.url);
  await mkdir(folder, { recursive: true });
  for (const name of wanted.length ? wanted : Object.keys(garments)) {
    const base64 = await page.evaluate(([garment, options]) => window.Skins.paintSkin(garment, options), [garments[name], { number: '10' }]);
    const data = Buffer.from(base64, 'base64');
    await writeFile(new URL(`${name}.webp`, folder), data);
    console.log(`${name}.webp  ${Math.round(data.length / 1024)} kB`);
  }
} finally {
  await browser.close();
}
