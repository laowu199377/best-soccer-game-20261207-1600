// Neon Cup renderer: a night match under floodlights. One canvas, one logical
// 1280x720 field scaled to the window. The crowd is a ring of dots in the stands;
// when a goal goes in they jump. The ball's shadow stays on the turf while a hard
// shot rises, so a rising shot reads at a glance.
import { BALL, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

const CROWD_COLOURS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD, PALETTE.crowdE];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let crowd = [];
  let crowdSeeded = false;

  function seedCrowd(random) {
    crowd = [];
    const rows = 5;
    for (let side = 0; side < 4; side += 1) {
      for (let i = 0; i < 260; i += 1) {
        crowd.push({
          side,
          t: random(),
          row: Math.floor(random() * rows),
          colour: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)],
          phase: random() * Math.PI * 2,
        });
      }
    }
    crowdSeeded = true;
  }

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStands(state, time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Floodlight glow at the top corners.
    const glow = ctx.createRadialGradient(90, 40, 10, 90, 40, 260);
    glow.addColorStop(0, 'rgba(190,215,255,0.20)');
    glow.addColorStop(1, 'rgba(190,215,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 340, 260);
    const glow2 = ctx.createRadialGradient(FIELD.width - 90, 40, 10, FIELD.width - 90, 40, 260);
    glow2.addColorStop(0, 'rgba(190,215,255,0.20)');
    glow2.addColorStop(1, 'rgba(190,215,255,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(FIELD.width - 340, 0, 340, 260);
    if (!crowdSeeded) seedCrowd(state.crowdSeed);
    const excitement = state.crowd;
    const bounce = excitement * 7;
    for (const dot of crowd) {
      let x; let y;
      const rowGap = 13;
      if (dot.side === 0) { x = 60 + dot.t * (FIELD.width - 120); y = 34 + dot.row * rowGap; }
      else if (dot.side === 1) { x = 60 + dot.t * (FIELD.width - 120); y = FIELD.height - 34 - dot.row * rowGap; }
      else if (dot.side === 2) { x = 34 + dot.row * rowGap; y = 110 + dot.t * (FIELD.height - 220); }
      else { x = FIELD.width - 34 - dot.row * rowGap; y = 110 + dot.t * (FIELD.height - 220); }
      const jump = Math.abs(Math.sin(time * 6 + dot.phase)) * bounce * (0.5 + (dot.row % 3) * 0.3);
      ctx.fillStyle = dot.colour;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(x, y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPitch() {
    const { x, y, width: w, height: h } = PITCH;
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(x + (w / 10) * i, y, w / 10 + 1, h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 118), y + h / 2 - 118, 118, 236);
      ctx.strokeRect(Math.min(gx, gx + dir * 48), y + h / 2 - 68, 48, 136);
      ctx.beginPath();
      ctx.arc(gx + dir * 82, y + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const cy of [y, y + h]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    const { x, y, width: w, height: h } = PITCH;
    const cy = y + h / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? -1 : 1;
      // Net box.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), cy - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1.5;
      for (let i = -4; i <= 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + dir * GOAL.depth, cy + i * 13);
        ctx.lineTo(gx, cy + i * 13);
        ctx.stroke();
      }
      // Posts.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 3, cy - GOAL.halfWidth - 3, 6, 8);
      ctx.fillRect(gx - 3, cy + GOAL.halfWidth - 5, 6, 8);
    }
  }

  function drawPlayers(state, time) {
    const controlled = state.players[state.controlled];
    for (const p of state.players) {
      const team = TEAMS[p.team];
      const isControlled = p === controlled && state.phase === 'play';
      // Shadow.
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + PLAYER.radius * 0.8, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled-player ring.
      if (isControlled) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 7 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        // Stamina arc under the player.
        ctx.strokeStyle = p.stamina < 25 ? '#ff7a59' : 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 12, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
        ctx.stroke();
      }
      // Kit.
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Direction tick.
      const heading = Math.hypot(p.vx, p.vy) > 20
        ? Math.atan2(p.vy, p.vx)
        : (p.team === 'home' ? 0 : Math.PI);
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(heading) * (PLAYER.radius - 2), p.y + Math.sin(heading) * (PLAYER.radius - 2));
      ctx.lineTo(p.x + Math.cos(heading) * (PLAYER.radius + 6), p.y + Math.sin(heading) * (PLAYER.radius + 6));
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Shadow stays on the turf; the ball lifts off it when it rises.
    const lift = ball.z * 0.55;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.7, BALL.radius, BALL.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const bx = ball.x;
    const by = ball.y - lift;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail at speed.
    if (speed > 260) {
      ctx.strokeStyle = 'rgba(244,246,248,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
      ctx.lineTo(bx - (ball.vx / speed) * 4, by - (ball.vy / speed) * 4);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(bx, by, BALL.radius + lift * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballPatch;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(bx - 2.5, by - 1.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    const w = 420; const h = 46;
    const x = (FIELD.width - w) / 2; const y = 8;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 19px ' + FONT;
    ctx.fillStyle = TEAMS.home.kit;
    ctx.fillText(TEAMS.home.short, x + 52, y + h / 2 + 1);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${state.score.home} - ${state.score.away}`, x + w / 2, y + h / 2 + 1);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillText(TEAMS.away.short, x + w - 52, y + h / 2 + 1);
    // Clock.
    const t = Math.max(0, Math.ceil(state.clock));
    const mm = String(Math.floor(t / 60)).padStart(2, '0');
    const ss = String(t % 60).padStart(2, '0');
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = state.clock <= 10 && state.phase === 'play' ? '#ff7a59' : PALETTE.muted;
    ctx.fillText(`${mm}:${ss}`, x + w / 2, y + h + 16);
    // Charge bar while the human winds up a shot.
    if (state.charging && state.phase === 'play') {
      const bw = 180; const bh = 10;
      const bx = (FIELD.width - bw) / 2; const by = y + h + 34;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(bx, by, bw, bh, 5);
      ctx.fill();
      ctx.fillStyle = state.charge > 0.66 ? '#ff7a59' : PALETTE.gold;
      roundRect(bx, by, bw * state.charge, bh, 5);
      ctx.fill();
      ctx.font = 'bold 12px ' + FONT;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText('SHOT POWER', FIELD.width / 2, by + 24);
    }
  }

  function banner(main, sub) {
    ctx.fillStyle = 'rgba(8,10,22,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText(main, FIELD.width / 2, FIELD.height / 2 - 18);
    if (sub) {
      ctx.font = '20px ' + FONT;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(sub, FIELD.width / 2, FIELD.height / 2 + 30);
    }
  }

  function drawTitle(state) {
    banner('NEON CUP', 'Five-a-side under the lights  ·  Azure vs Crimson');
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('WASD / arrows to move  ·  J to pass  ·  hold SPACE to shoot  ·  SHIFT to sprint  ·  K to switch player', FIELD.width / 2, FIELD.height / 2 + 78);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press SPACE or click to kick off  ·  2-minute match, most goals wins', FIELD.width / 2, FIELD.height / 2 + 108);
  }

  function drawGoal(state) {
    const team = TEAMS[state.goalTeam];
    ctx.textAlign = 'center';
    ctx.fillStyle = team.kit;
    ctx.font = 'bold 72px ' + FONT;
    ctx.fillText('GOAL!', FIELD.width / 2, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText(`${team.name} scores  ·  ${state.score.home} - ${state.score.away}`, FIELD.width / 2, 196);
  }

  function drawOver(state) {
    const { home, away } = state.score;
    const main = state.result === 'home' ? 'AZURE WIN!' : state.result === 'away' ? 'CRIMSON WIN' : 'DRAW';
    const sub = `Full time  ·  Azure ${home} - ${away} Crimson  ·  Press SPACE or click to play again`;
    banner(main, sub);
  }

  function draw(state, screen, time) {
    fit();
    drawStands(state, time);
    drawPitch();
    drawGoals();
    drawPlayers(state, time);
    drawBall(state);
    drawScoreboard(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_GOAL) drawGoal(state);
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_PAUSED) banner('PAUSED', 'Press P or SPACE to resume');
  }

  return { draw };
}
