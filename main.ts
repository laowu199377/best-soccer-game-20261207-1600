// Neon Cup — the hand-in program for this make.fun soccer entry.
// The game itself is plain static files in game/ (one canvas page plus ES
// modules, no libraries, nothing fetched over the network). This program is
// only the courier: it checks the soccer game is complete, carries game/ and
// screenshots/ from beside this file into the hand-in directory, and asks
// the vendored make.fun library to write dossier.json there — the summary
// the judge reads. The hand-in directory is /output, unless the
// MAKEFUN_OUTPUT_DIR variable points elsewhere for a local trial run,
// which is how a run aims it at a scratch folder instead:
//
//   MAKEFUN_OUTPUT_DIR=/tmp/soccer-out-test node main.ts
//
// To play the game locally instead, run `node serve.ts` and open
// http://localhost:8080 in a desktop browser.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath as urlToFilePath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// What this entry is. The checks below refuse to hand in a game that has
// lost its title page or any of its modules, so a half-copied tree can never
// reach the judge looking complete.
const GAME_TITLE = 'Neon Cup';
const HOME_TEAM = 'Azure';
const AWAY_TEAM = 'Crimson';
const PLAYERS_PER_SIDE = 5;
const MATCH_LENGTH_SECONDS = 120;
const SCREENS = ['title', 'play', 'paused', 'goal', 'full time'];

// Every file the soccer game needs, relative to game/. The page itself
// first, then the eight modules that boot it, run the rules, draw the
// stadium, read the keys, synthesise the sounds, stage the screenshots,
// hold the tuning numbers and seed the random draws.
const SOCCER_FILES = [
  'index.html',
  'src/main.js',
  'src/world.js',
  'src/render.js',
  'src/input.js',
  'src/sound.js',
  'src/shots.js',
  'src/config.js',
  'src/random.js',
];

// The most screenshots the entry hands in, and the shape of each one.
const SHOT_SUFFIXES = ['.jpg', '.jpeg', '.png'];

// The scorer's own limits, from the bounty gate: the text budget shapes the
// dossier's bytes, and the rest refuse an entry the scorer would refuse —
// more than four screenshots or one over 256 KiB, more than 993 entries in
// game/ or 48 MiB of game files in all, or a game path over 1000 bytes.
const GATE_LIMITS: DossierCaps = {
  text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000,
};

function abort(message: string): never {
  console.error(`Neon Cup hand-in stopped: ${message}`);
  process.exit(1);
}

// How many plain files a folder tree holds, and their bytes together.
function tallyTree(folder: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        files += 1;
        bytes += statSync(full).size;
      }
    }
  };
  walk(folder);
  return { files, bytes };
}

// The soccer checks, run before anything is copied. A missing module, a
// title page that lost the game's name or its boot script, or a screenshots
// folder with no usable frame each stop the hand-in here, with the reason.
function checkSoccerGame(gameFolder: string, shotsFolder: string): string[] {
  for (const rel of SOCCER_FILES) {
    if (!existsSync(join(gameFolder, rel))) {
      abort(`game/${rel} is missing — the ${GAME_TITLE} match cannot run without it`);
    }
  }
  const page = readFileSync(join(gameFolder, 'index.html'), 'utf8');
  if (!page.includes(GAME_TITLE)) {
    abort('game/index.html no longer names Neon Cup');
  }
  if (!page.includes('./src/main.js')) {
    abort('game/index.html no longer loads ./src/main.js, the boot module');
  }
  if (!existsSync(shotsFolder)) {
    abort('screenshots/ is missing — the entry needs its staged match frames');
  }
  const shots = readdirSync(shotsFolder, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => SHOT_SUFFIXES.some((suffix) => name.toLowerCase().endsWith(suffix)))
    .sort();
  if (shots.length === 0) {
    abort('screenshots/ holds no JPG or PNG frame');
  }
  if (shots.length > GATE_LIMITS.screenshots!.max) {
    abort(`screenshots/ holds ${shots.length} frames, over the ${GATE_LIMITS.screenshots!.max} allowed`);
  }
  return shots;
}

function handIn(): void {
  const entryFolder = urlToFilePath(new URL('./', import.meta.url));
  const destFolder = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const gameFolder = join(entryFolder, 'game');
  const shotsFolder = join(entryFolder, 'screenshots');

  const shots = checkSoccerGame(gameFolder, shotsFolder);
  console.log(
    `${GAME_TITLE}: ${HOME_TEAM} vs ${AWAY_TEAM}, ${PLAYERS_PER_SIDE} a side, ` +
      `${MATCH_LENGTH_SECONDS} seconds, screens ${SCREENS.join(' / ')} — handing in ${shots.length} screenshots`,
  );

  mkdirSync(destFolder, { recursive: true });
  cpSync(gameFolder, join(destFolder, 'game'), { recursive: true });
  mkdirSync(join(destFolder, 'screenshots'), { recursive: true });
  cpSync(shotsFolder, join(destFolder, 'screenshots'), { recursive: true });

  const gameTally = tallyTree(join(destFolder, 'game'));
  const shotsTally = tallyTree(join(destFolder, 'screenshots'));
  console.log(`copied game/: ${gameTally.files} files, ${gameTally.bytes} bytes`);
  console.log(`copied screenshots/: ${shotsTally.files} files (${shots.join(', ')}), ${shotsTally.bytes} bytes`);

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(destFolder, GATE_LIMITS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Neon Cup hand-in refused: ${err.message}`);
      console.error(
        `checked: game/ ${gameTally.files} files / ${gameTally.bytes} bytes, ` +
          `screenshots/ ${shotsTally.files} files — fix the refusal above and run again`,
      );
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(destFolder, 'dossier.json'), dossier);
  console.log(`wrote dossier.json: ${dossier.byteLength} bytes in ${destFolder}`);
}

handIn();
