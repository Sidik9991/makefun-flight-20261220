// HEAVYWING's loading dock. The aircraft in the game leans toward
// whichever wing still carries fuel; this program has no such lean —
// it ferries the build and its renders into the output crate, then
// seals the judges' summary inside, all within the posted limits.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const dock = dirname(fileURLToPath(import.meta.url));
const crate = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Posted limits, written as the round quantities behind the gate:
// 160 KiB of dossier text, four renders at 256 KiB apiece, and a
// game tree capped by file count, total weight, and path length.
const posted = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function ferry(parcel: string, optional: boolean): void {
  const origin = join(dock, parcel);
  if (!optional || existsSync(origin)) {
    cpSync(origin, join(crate, parcel), { recursive: true });
  }
}

mkdirSync(crate, { recursive: true });
ferry('game', false);
mkdirSync(join(crate, 'screenshots'), { recursive: true });
ferry('screenshots', true);

try {
  const sealed = buildDossier(crate, posted);
  writeFileSync(join(crate, 'dossier.json'), sealed);
  console.log('HEAVYWING crate sealed: build, renders, and dossier aboard.');
} catch (trouble) {
  if (!(trouble instanceof DossierError)) throw trouble;
  console.error(`dossier turned away: ${trouble.message}`);
  process.exitCode = 1;
}
