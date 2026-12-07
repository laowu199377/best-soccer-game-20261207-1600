// Neon Cup world: 5-a-side soccer on a boarded pitch (street rules: the boards keep
// the ball in play, only the goal mouths let it through). One side attacks right, the
// other left. The human runs the Azure side; the Crimson side and the Azure
// team-mates are driven by small role AI: press the carrier, hold a shape, make runs,
// and the keeper tracks the ball and dives at shots.
import { AI, BALL, CELEBRATION_SECONDS, FIELD, GOAL, KEEPER, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICKOFF = 4;

const cy = PITCH.y + PITCH.height / 2;
const cx = PITCH.x + PITCH.width / 2;

/** Formation spots, home attacking right; away mirrors them. */
const SPOTS = {
  GK: [0.04, 0.5],
  DF: [0.24, 0.28, 0.24, 0.72],
  MF: [0.5, 0.5],
  FW: [0.72, 0.5],
};

function spot(team, role, index) {
  const s = SPOTS[role];
  let fx; let fy;
  if (role === 'DF') {
    fx = s[index * 2];
    fy = s[index * 2 + 1];
  } else {
    [fx, fy] = s;
  }
  if (team === 'away') fx = 1 - fx;
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + fy * PITCH.height };
}

function makePlayer(team, role, number, index) {
  const s = spot(team, role, index);
  return {
    team, role, number,
    x: s.x, y: s.y, vx: 0, vy: 0,
    homeX: s.x, homeY: s.y,
    stamina: 100, sprinting: false,
    dive: 0, diveDir: 0,
    press: 0,
    aiTimer: 0, aiX: s.x, aiY: s.y,
  };
}

export function createWorld(random) {
  const players = [];
  const roles = ['GK', 'DF', 'DF', 'MF', 'FW'];
  for (const team of ['home', 'away']) {
    let df = 0;
    roles.forEach((role, i) => {
      players.push(makePlayer(team, role, i + 1, role === 'DF' ? df++ : 0));
    });
  }

  const state = {
    players,
    ball: { x: cx, y: cy, vx: 0, vy: 0, z: 0, vz: 0, owner: null, passTarget: null, shot: false, lastTouch: 'home' },
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    phaseTimer: 1.2,
    kickoffTeam: 'home',
    controlled: 4,
    charge: 0,
    charging: false,
    goalTeam: null,
    goalScorer: null,
    crowd: 0.15,
    crowdSeed: random,
    result: null,
    gkHold: 0,
  };

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
      p.stamina = 100; p.dive = 0;
    }
    // Kickoff: the taker's forward stands on the ball, the other forward waits.
    const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    taker.x = cx - (kickoffTeam === 'home' ? 26 : -26);
    taker.y = cy;
    const other = players.find((p) => p.team !== kickoffTeam && p.role === 'FW');
    other.x = cx + (kickoffTeam === 'home' ? 26 : -26);
    other.y = cy;
    state.ball.x = cx; state.ball.y = cy;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
    state.ball.owner = taker; state.ball.passTarget = null; state.ball.shot = false;
    state.ball.lastTouch = kickoffTeam;
    state.controlled = players.indexOf(players.find((p) => p.team === 'home' && p.role === 'FW'));
    state.charge = 0; state.charging = false;
  }

  function nearestToBall(team, exclude) {
    let best = null; let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team || p === exclude || p.role === 'GK') continue;
      const d = (p.x - state.ball.x) ** 2 + (p.y - state.ball.y) ** 2;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function goalTarget(team) {
    // The goal the team attacks: home shoots right, away shoots left.
    return team === 'home'
      ? { x: PITCH.x + PITCH.width + GOAL.depth, y: cy }
      : { x: PITCH.x - GOAL.depth, y: cy };
  }

  function passTo(from) {
    let best = null; let bestScore = -Infinity;
    const fx = from.role === 'FW' ? 1 : 0.3;
    for (const p of players) {
      if (p.team !== from.team || p === from) continue;
      const dx = p.x - from.x; const dy = p.y - from.y;
      const dist = Math.hypot(dx, dy) || 1;
      // Prefer a team-mate upfield and in space; never pass backwards to the keeper.
      if (p.role === 'GK') continue;
      const forward = from.team === 'home' ? dx / dist : -dx / dist;
      const openness = 1 - nearestOpponentDistance(p) / 260;
      const score = forward * 1.6 + openness * 1.1 - dist / 900 + (p.role === 'FW' ? 0.25 : 0);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (!best) return;
    const dx = best.x - from.x; const dy = best.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const lead = 0.22;
    const tx = best.x + best.vx * lead; const ty = best.y + best.vy * lead;
    const tdx = tx - from.x; const tdy = ty - from.y;
    const tdist = Math.hypot(tdx, tdy) || 1;
    state.ball.owner = null;
    state.ball.passTarget = best;
    state.ball.shot = false;
    state.ball.vx = (tdx / tdist) * BALL.passSpeed;
    state.ball.vy = (tdy / tdist) * BALL.passSpeed;
    state.ball.x = from.x + (tdx / tdist) * (PLAYER.radius + BALL.radius + 2);
    state.ball.y = from.y + (tdy / tdist) * (PLAYER.radius + BALL.radius + 2);
    state.ball.lastTouch = from.team;
  }

  function shoot(from, power, aimY) {
    const target = goalTarget(from.team);
    const dx = target.x - from.x; const dy = (aimY ?? cy) - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = BALL.shotBase + power * BALL.shotCharge;
    state.ball.owner = null;
    state.ball.passTarget = null;
    state.ball.shot = true;
    state.ball.vx = (dx / dist) * speed;
    state.ball.vy = (dy / dist) * speed;
    state.ball.z = 0;
    state.ball.vz = 100 + power * 200;
    state.ball.x = from.x + (dx / dist) * (PLAYER.radius + BALL.radius + 2);
    state.ball.y = from.y + (dy / dist) * (PLAYER.radius + BALL.radius + 2);
    state.ball.lastTouch = from.team;
  }

  function nearestOpponentDistance(p) {
    let best = Infinity;
    for (const o of players) {
      if (o.team === p.team) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < best) best = d;
    }
    return best;
  }

  function movePlayer(p, tx, ty, sprint, dt) {
    const dx = tx - p.x; const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    const wantSprint = sprint && p.stamina > 0;
    let speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (p.stamina < PLAYER.gassedBelow) speed *= PLAYER.gassedSpeed;
    p.sprinting = wantSprint && dist > 4;
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
    if (dist < 2) {
      p.vx *= 0.8; p.vy *= 0.8;
    } else {
      const ux = dx / dist; const uy = dy / dist;
      p.vx += ux * PLAYER.accel * dt;
      p.vy += uy * PLAYER.accel * dt;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > speed) { p.vx = (p.vx / sp) * speed; p.vy = (p.vy / sp) * speed; }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(PITCH.x - 8, Math.min(PITCH.x + PITCH.width + 8, p.x));
    p.y = Math.max(PITCH.y - 8, Math.min(PITCH.y + PITCH.height + 8, p.y));
  }

  function separatePlayers() {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i]; const b = players[j];
        const dx = b.x - a.x; const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const ux = dx / d; const uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
        }
      }
    }
  }

  function keeperAI(p, dt) {
    const ball = state.ball;
    const goalX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
    const sign = p.team === 'home' ? 1 : -1;
    if (p.dive > 0) {
      p.dive -= dt;
      // Dive at the crossing point read when the shot was struck: the keeper
      // commits to a read, and a well-placed shot to the other corner beats them.
      const targetY = p.diveTargetY ?? p.y;
      const dy = targetY - p.y;
      const step = Math.sign(dy) * Math.min(Math.abs(dy), KEEPER.diveSpeed * dt);
      p.y += step;
      p.x += sign * KEEPER.diveSpeed * dt * 0.15;
      p.x = Math.max(PITCH.x - 4, Math.min(PITCH.x + PITCH.width + 4, p.x));
      p.y = Math.max(PITCH.y - 4, Math.min(PITCH.y + PITCH.height + 4, p.y));
      return;
    }
    // A shot flying at the goal: dive across its line, aiming where the ball
    // will cross the goal line (the keeper reads the shot, not just its spot).
    if (ball.shot && ball.owner === null && ball.lastTouch !== p.team) {
      const headingGoal = (p.team === 'home' ? ball.vx < 0 : ball.vx > 0);
      const distToGoal = Math.abs(ball.x - goalX);
      if (headingGoal && distToGoal < KEEPER.diveRange && Math.abs(ball.y - cy) < GOAL.halfWidth + 70) {
        const timeToLine = Math.abs(ball.vx) > 1 ? distToGoal / Math.abs(ball.vx) : 0;
        const crossY = ball.y + ball.vy * timeToLine;
        p.dive = 0.5;
        p.diveDir = crossY > p.y ? 1 : -1;
        p.diveTargetY = Math.max(PITCH.y + 10, Math.min(PITCH.y + PITCH.height - 10, crossY));
        return;
      }
    }
    // Otherwise shuffle along the line, tracking the ball loosely: the keeper
    // holds the centre of the goal and only shades toward the ball, so a shot
    // placed in the corner beats them.
    const tx = goalX + sign * KEEPER.lineOffset;
    const ty = cy + (ball.y - cy) * 0.25;
    const dx = tx - p.x; const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      p.vx = (dx / dist) * KEEPER.shuffleSpeed;
      p.vy = (dy / dist) * KEEPER.shuffleSpeed;
    } else { p.vx = 0; p.vy = 0; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  function outfieldAI(p, dt) {
    const ball = state.ball;
    p.aiTimer -= dt;
    const owner = ball.owner;
    const myTeamHasIt = owner !== null && owner.team === p.team;
    const loose = owner === null;
    if (p.aiTimer <= 0) {
      p.aiTimer = AI.rethink;
      let tx = p.homeX; let ty = p.homeY;
      const shift = (ball.x - cx) * 0.28;
      if (myTeamHasIt) {
        if (owner === p) {
          tx = goalTarget(p.team).x; ty = cy;
        } else {
          // Support: spread upfield, one runner ahead of the ball.
          const ahead = p.team === 'home' ? 1 : -1;
          tx = p.homeX + shift + (p.role === 'FW' ? ahead * 120 : ahead * 40);
          ty = p.homeY + (ball.y - cy) * 0.3;
        }
      } else if (loose) {
        // Loose ball: only the nearest player on the team chases it; the rest
        // hold their shape so the team does not pile onto one spot.
        const chaser = nearestToBall(p.team, null);
        if (chaser === p) { tx = ball.x; ty = ball.y; }
        else {
          tx = p.homeX + shift * 0.5;
          ty = p.homeY + (ball.y - cy) * 0.2;
        }
      } else {
        // Opponent has it: nearest presses, the rest drop into shape.
        const presser = nearestToBall(p.team, null);
        if (presser === p) { tx = ball.x; ty = ball.y; }
        else {
          tx = p.homeX + shift * 0.6;
          ty = p.homeY + (ball.y - cy) * 0.25;
        }
      }
      p.aiX = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.width - 10, tx));
      p.aiY = Math.max(PITCH.y + 10, Math.min(PITCH.y + PITCH.height - 10, ty));
    }
    // Pressing players sprint to stay with the carrier; the rest hold shape.
    const pressing = (myTeamHasIt && owner === p) || (!myTeamHasIt && !loose && nearestToBall(p.team, null) === p) || (loose && nearestToBall(p.team, null) === p);
    movePlayer(p, p.aiX, p.aiY, pressing, dt);
    // The AI ball carrier: pass when pressed, shoot when close.
    if (owner === p) {
      const goal = goalTarget(p.team);
      const distGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
      const pressure = nearestOpponentDistance(p);
      if (distGoal < AI.shootRange && Math.abs(p.y - cy) < 170) {
        const aim = cy + (random() - 0.5) * (GOAL.halfWidth * 0.58);
        shoot(p, 0.55 + random() * 0.4, aim);
      } else if (pressure < 46 && random() < 0.5) {
        passTo(p);
      }
    }
  }

  function takeBallIfClose() {
    const ball = state.ball;
    if (ball.owner !== null) return;
    let best = null; let bestD = Infinity;
    for (const p of players) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    // A diving keeper reaches further and higher than an outfielder.
    const reach = best && best.role === 'GK' ? PLAYER.radius + BALL.radius + 16 : PLAYER.radius + BALL.radius + 6;
    if (!best || bestD >= reach) return;
    // A diving keeper can reach a rising shot; outfielders cannot trap a high ball.
    if (ball.shot && best.role === 'GK' && best.team !== ball.lastTouch && ball.z < 80) {
      // The keeper parries a shot: the ball is pushed away from goal, wide and
      // high, so it does not drop at the shooter's feet for a rebound.
      const side = ball.y >= cy ? 1 : -1;
      ball.shot = false;
      ball.vx = -ball.vx * 0.65;
      ball.vy = side * (220 + random() * 220);
      ball.vz = 160;
      ball.passTarget = null;
      return;
    }
    if (ball.z > 26) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < BALL.trapSpeed || ball.passTarget === best || bestD < PLAYER.radius + BALL.radius - 2) {
      ball.owner = best;
      ball.passTarget = null;
      ball.shot = false;
      ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
      ball.lastTouch = best.team;
    }
  }

  /**
   * The goal-line save: when a shot crosses the line, the defending keeper makes
   * the save if they are close enough to the ball to reach it. A save parries the
   * ball away from goal, wide and high, so it does not drop for a rebound.
   * Returns true when the ball was saved (and deflected).
   */
  function keeperSave(team, ball) {
    const keeper = players.find((p) => p.team === team && p.role === 'GK');
    if (!keeper) return false;
    const d = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
    const reach = PLAYER.radius + BALL.radius + 18;
    if (d > reach || ball.z > 80) return false;
    const side = ball.y >= cy ? 1 : -1;
    ball.shot = false;
    ball.vx = -ball.vx * 0.65;
    ball.vy = side * (220 + random() * 220);
    ball.vz = 160;
    ball.passTarget = null;
    // Put the ball back on the keeper's side of the line so it does not score.
    if (team === 'home') ball.x = PITCH.x + BALL.radius + 1;
    else ball.x = PITCH.x + PITCH.width - BALL.radius - 1;
    return true;
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      const o = ball.owner;
      const dirx = Math.hypot(o.vx, o.vy) > 12 ? o.vx / Math.hypot(o.vx, o.vy) : (o.team === 'home' ? 1 : -1);
      const diry = Math.hypot(o.vx, o.vy) > 12 ? o.vy / Math.hypot(o.vx, o.vy) : 0;
      ball.x = o.x + dirx * PLAYER.dribbleGap;
      ball.y = o.y + diry * PLAYER.dribbleGap;
      ball.z = 0;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Height: a shot rises, then falls back to the turf.
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 620 * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    }
    const keep = Math.pow(BALL.friction, dt * 60);
    ball.vx *= keep; ball.vy *= keep;
    if (Math.abs(ball.vx) < 4) ball.vx = 0;
    if (Math.abs(ball.vy) < 4) ball.vy = 0;
    // Goal mouths: the ball crosses the line inside the mouth and it is a goal —
    // unless the keeper is there to meet it, in which case it is a save.
    const inMouth = Math.abs(ball.y - cy) < GOAL.halfWidth;
    if (ball.x - BALL.radius < PITCH.x) {
      if (inMouth && ball.vx < 0) {
        if (keeperSave('home', ball)) return null;
        return 'goal-away';
      }
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
    }
    if (ball.x + BALL.radius > PITCH.x + PITCH.width) {
      if (inMouth && ball.vx > 0) {
        if (keeperSave('away', ball)) return null;
        return 'goal-home';
      }
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
    }
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
    }
    if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
    }
    return null;
  }

  function autoControl() {
    // The human always runs the Azure player nearest the ball (or the owner).
    const ball = state.ball;
    if (ball.owner && ball.owner.team === 'home') {
      state.controlled = players.indexOf(ball.owner);
      return;
    }
    const near = nearestToBall('home', null);
    if (near) state.controlled = players.indexOf(near);
  }

  function startGoal(team, scorer) {
    state.score[team] += 1;
    state.phase = 'goal';
    state.phaseTimer = CELEBRATION_SECONDS;
    state.goalTeam = team;
    state.goalScorer = scorer;
    state.crowd = 1;
    state.ball.owner = null;
    state.ball.vx = 0; state.ball.vy = 0;
    return EVENT_GOAL;
  }

  function fullTime() {
    state.phase = 'fulltime';
    const { home, away } = state.score;
    state.result = home > away ? 'home' : away > home ? 'away' : 'draw';
    return EVENT_OVER;
  }

  function step(dt, input) {
    let events = 0;
    state.crowd = Math.max(0.12, state.crowd - dt * 0.12);
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.kickoffTeam = state.goalTeam === 'home' ? 'away' : 'home';
        resetPositions(state.kickoffTeam);
        state.phase = 'kickoff';
        state.phaseTimer = 1.0;
      }
      return events;
    }
    if (state.phase === 'fulltime') return events;

    // Play: the clock runs, the human drives one Azure player.
    state.clock -= dt;
    // A keeper who has the ball must play it out: hold it a beat, then pass to
    // a team-mate upfield, or the match stalls on the goal line.
    if (state.ball.owner && state.ball.owner.role === 'GK') {
      state.gkHold += dt;
      if (state.gkHold > 0.8) {
        state.gkHold = 0;
        passTo(state.ball.owner);
      }
    } else {
      state.gkHold = 0;
    }
    const me = players[state.controlled];
    if (input && me) {
      const len = Math.hypot(input.moveX, input.moveY);
      if (len > 0.01) {
        const nx = input.moveX / len; const ny = input.moveY / len;
        movePlayer(me, me.x + nx * 60, me.y + ny * 60, input.sprint, dt);
      } else {
        movePlayer(me, me.x, me.y, false, dt);
      }
      const owner = state.ball.owner === me;
      if (owner && input.shootHeld) {
        state.charging = true;
        state.charge = Math.min(1, state.charge + dt / 0.6);
      } else if (owner && input.shootReleased && state.charging) {
        const aim = cy + (input.moveY || 0) * 30 + (random() - 0.5) * 14;
        shoot(me, state.charge, aim);
        state.charging = false; state.charge = 0;
      } else if (!input.shootHeld) {
        state.charging = false; state.charge = 0;
      }
      if (owner && input.pass) passTo(me);
      if (input.switchPlayer) {
        const near = nearestToBall('home', me);
        if (near) state.controlled = players.indexOf(near);
      }
    }
    for (const p of players) {
      if (p === me) continue;
      if (p.role === 'GK') keeperAI(p, dt);
      else outfieldAI(p, dt);
    }
    separatePlayers();
    // Tackling: a defender glued to the carrier for a moment knocks the ball loose.
    const carrier = state.ball.owner;
    if (carrier) {
      for (const p of players) {
        if (p.team === carrier.team || p.role === 'GK') { p.press = 0; continue; }
        const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
        if (d < PLAYER.radius * 2 + 4) {
          p.press += dt;
          if (p.press > 0.4) {
            p.press = 0;
            const away = Math.atan2(carrier.y - p.y, carrier.x - p.x) + (random() - 0.5) * 1.2;
            state.ball.owner = null;
            state.ball.passTarget = null;
            state.ball.shot = false;
            state.ball.vx = Math.cos(away) * 260;
            state.ball.vy = Math.sin(away) * 260;
            state.ball.x = carrier.x + Math.cos(away) * (PLAYER.radius + BALL.radius + 2);
            state.ball.y = carrier.y + Math.sin(away) * (PLAYER.radius + BALL.radius + 2);
          }
        } else p.press = 0;
      }
    }
    const goal = stepBall(dt);
    if (goal === 'goal-home') events |= startGoal('home', state.ball.lastTouch);
    else if (goal === 'goal-away') events |= startGoal('away', state.ball.lastTouch);
    if (state.phase === 'play') {
      takeBallIfClose();
      autoControl();
    }
    if (state.clock <= 0 && state.phase === 'play') {
      state.clock = 0;
      events |= fullTime();
    }
    return events;
  }

  function reset() {
    state.score.home = 0; state.score.away = 0;
    state.clock = MATCH_SECONDS;
    state.phase = 'kickoff';
    state.phaseTimer = 1.2;
    state.kickoffTeam = 'home';
    state.goalTeam = null; state.goalScorer = null;
    state.crowd = 0.15;
    state.result = null;
    resetPositions('home');
  }

  reset();
  return { state, step, reset, shoot, passTo, players, FIELD, PITCH };
}
