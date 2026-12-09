import { cpSync, existsSync, mkdirSync, writeFileSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  GAME_PATH_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

function copyDirectory(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    const st = lstatSync(from);
    if (st.isDirectory()) {
      copyDirectory(from, to);
    } else if (st.isFile()) {
      cpSync(from, to);
    }
  }
}

mkdirSync(outDir, { recursive: true });
copyDirectory(join(repoRoot, 'game'), join(outDir, 'game'));

const shotsSrc = join(repoRoot, 'screenshots');
const shotsDest = join(outDir, 'screenshots');
mkdirSync(shotsDest, { recursive: true });
if (existsSync(shotsSrc)) {
  copyDirectory(shotsSrc, shotsDest);
}

try {
  const dossierJson = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossierJson);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Dossier refused (${err.limit ?? 'invalid'}): ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
