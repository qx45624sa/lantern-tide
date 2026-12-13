// Lantern Tide — hand-in program (Node 22, standard library only).
// The game itself is the game/ folder beside this file: static files a
// desktop browser plays offline, no libraries and no network requests.
// This program copies game/ and screenshots/ into the output folder and
// writes dossier.json there, using the vendored make.fun library.
//
// Play locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, point MAKEFUN_OUTPUT_DIR at a folder to stand in
// for /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Copying fixed files and writing a fixed dossier is deterministic:
// two runs produce byte-for-byte the same output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps the scorer enforces: at most 4 screenshots of 256 KiB, at most
// 993 files under game/ totalling 48 MiB, paths under 1000 bytes, and
// dossier text under 163840 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written to', out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
