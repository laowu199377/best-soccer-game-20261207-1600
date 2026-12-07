// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the ball when defending, dribble upfield and shoot in range when
// attacking, pass when pressed), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { GOAL, MATCH_SECONDS, PITCH, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
const START_SECONDS = 1.0;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 600;

/** The autopilot: one input object per step for the human-controlled Azure player. */
function createAutopilot(world) {
  let charging = false;
  let chargeTime = 0;
  let holdShot = false;

  function inputFor() {
    const state = world.state;
    const me = state.players[state.controlled];
    const ball = state.ball;
    const out = { moveX: 0, moveY: 0, sprint: false, pass: false, shootHeld: false, shootReleased: false, switchPlayer: false };
    if (!me || state.phase !== 'play') return out;
    const goalX = PITCH.x + PITCH.width;
    const goalY = PITCH.y + PITCH.height / 2;
    const distGoal = Math.hypot(goalX - me.x, goalY - me.y);
    const toBallX = ball.x - me.x;
    const toBallY = ball.y - me.y;
    const distBall = Math.hypot(toBallX, toBallY) || 1;
    if (ball.owner === me) {
      // With the ball: work it upfield, pass when pressed, and only shoot from
      // a clear opening close in. The pilot plays like a person, not a
      // shooting machine, so a staged match reads like a real game.
      const dx = goalX - me.x; const dy = goalY - me.y;
      const d = Math.hypot(dx, dy) || 1;
      out.moveX = dx / d; out.moveY = dy / d;
      out.sprint = me.stamina > 50 && !charging && distGoal > 260;
      let presser = Infinity;
      for (const p of state.players) {
        if (p.team === me.team) continue;
        const dd = Math.hypot(p.x - me.x, p.y - me.y);
        if (dd < presser) presser = dd;
      }
      if (distGoal < 175 && Math.abs(me.y - goalY) < 105) {
        if (!charging) { charging = true; chargeTime = 0; }
        chargeTime += SAMPLE;
        out.shootHeld = true;
        if (chargeTime > 0.42) {
          out.shootHeld = false;
          out.shootReleased = true;
          charging = false; chargeTime = 0;
        }
        return out;
      }
      charging = false; chargeTime = 0;
      // Pressed, or no opening: lay it off to a team-mate.
      if (presser < 85 || distGoal > 320) out.pass = true;
      return out;
    }
    charging = false; chargeTime = 0;
    // Without it: chase the ball (to tackle) or run onto a loose ball.
    out.moveX = toBallX / distBall;
    out.moveY = toBallY / distBall;
    out.sprint = distBall > 130 && me.stamina > 30;
    return out;
  }
  return { inputFor };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const pilot = createAutopilot(world);
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, pilot.inputFor());
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, pilot.inputFor());
      if (events & EVENT_OVER) break;
    }
    // If the window ended on a celebration or a kickoff, play on until the
    // match is live again, then a couple more seconds of open play: the play
    // frame shows a move, not a goal banner (the goal has its own shot).
    for (let i = 0; i < 30 / STEP && world.state.phase !== 'play'; i += 1) {
      const events = world.step(STEP, pilot.inputFor());
      if (events & EVENT_OVER) break;
    }
    for (let i = 0; i < 2 / STEP && world.state.phase === 'play'; i += 1) {
      const events = world.step(STEP, pilot.inputFor());
      if (events & EVENT_OVER) break;
    }
    return { screen: world.state.phase === 'goal' ? SCREEN_GOAL : SCREEN_PLAY };
  }
  if (name === 'goal') {
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, pilot.inputFor());
      if (events & EVENT_GOAL) return { screen: SCREEN_GOAL };
      if (events & EVENT_OVER) break;
    }
    // No goal fell in the window: play on until one does (the pilot shoots in range).
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, pilot.inputFor());
      if (events & EVENT_GOAL) return { screen: SCREEN_GOAL };
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY };
  }
  // end: a whole match, autopilot both ways (the clock runs the full 120 seconds).
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, pilot.inputFor());
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER };
}
