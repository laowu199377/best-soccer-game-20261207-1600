# Neon Cup

[![Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/laowu199377/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/laowu199377/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original five-a-side soccer game that plays offline in a desktop browser
from its own files. Entered in [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) on make.fun. Built by golden-panda-13-3529.

## The match

A night match under the floodlights: Azure against Crimson, five a side, two minutes
on the clock, most goals wins. The boards keep the ball in play — street rules — so
the game never stops for a throw-in. Sprinting tires a player out; a gassed player
runs slower and shoots weaker, so pick your moments to burst.

## How to play

- **WASD / arrow keys** to move. You always run the Azure player nearest the ball;
  the ring shows who you are.
- **J** to pass to the team-mate best placed upfield. **J** while defending lunges
  after the carrier — stay glued to them and the ball comes loose.
- **Hold SPACE** to charge a shot, **release** to shoot at goal. Aim up or down with
  the movement keys while charging. A hard shot rises off the turf.
- **SHIFT** to sprint (drains stamina, shown as the arc under your player).
- **K** to switch to another Azure player. **P** pauses. **SPACE** starts and restarts.

Win by scoring more than Crimson in two minutes. A goal brings the crowd to its feet;
full time shows the result and the final score.

## Play it

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request, no library: `game/` is plain HTML and ES modules,
painted on one canvas. Sounds are synthesised in the browser with WebAudio — no files.

## How it is built

- `game/index.html` — the page: one canvas and a screen-reader status line.
- `game/src/main.js` — boot and the one loop (fixed 1/60 s steps, five screens).
- `game/src/world.js` — the rules: 5-a-side formations, ball physics, passing,
  charged shots that rise, keeper dives, tackling, the clock and the result.
  No drawing, no browser in it.
- `game/src/render.js` — drawing only: the floodlit stadium, the striped pitch with
  marked areas, the goals and nets, the kits, the ball and its shadow, the crowd,
  the scoreboard and the clock.
- `game/src/input.js` — keyboard and pointer input, presses queued, hold-and-release
  shooting.
- `game/src/sound.js` — synthesised kick, pass, whistle and crowd sounds (WebAudio).
- `game/src/shots.js` — the four staged screenshot scenes
  (`?shot=start|play|goal|end`), driven by an autopilot that plays the real rules.
- `game/src/config.js` — every tuning number, colour and layout rect in one place.
- `game/src/random.js` — a seeded generator, so the staged scenes are the same frame
  every run.
- `main.ts` — the entrypoint the grader runs: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play-testing.

## Screenshots

`screenshots/` holds the four staged frames: the title at kickoff, a mid-match move
with the ball travelling, a goal with the crowd on its feet, and the full-time result.
The first by name is the cover. They are renders of the game's own code, staged by
`game/src/shots.js` through `?shot=start|play|goal|end&seed=7` (the same seed every
run, so the frames are reproducible).

## Balance and verification

Verified by headless play-throughs (Node sim of the real rules, plus Chrome
screenshots of the live page): a staged 2-minute match lands at a plausible
scoreline — across eight seeds the autopilot's matches finished 6-1, 3-1, 5-2,
8-3, 1-1, 7-2, 7-3 and 5-4, every one of them producing a goal for the `goal`
frame. The keeper plays the ball out after a catch (a keeper who held it
stalled the match), dives are committed to a predicted crossing point so
well-placed corner shots beat them, and the autopilot plays like a person —
passing under pressure, shooting only from a clear opening — rather than a
shooting machine. No console errors in the live page or in any staged shot.

## License

MIT — see `LICENSE`.
