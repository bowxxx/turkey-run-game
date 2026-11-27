// The screenshot scenes behind ?shot=title|play|kitchen|escaped. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by a simple autopilot
// (jump the fences, slide the beams, dash when the farmer closes in, hide in the hay
// when he is near), so the frame is what a real run looks like and the same seed
// always gives the same frame.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_CAUGHT, EVENT_ESCAPED, OB_BEAM, OB_HAY, OB_KNIFE, OB_OVEN, OB_PUMPKIN } from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const PLAY_SECONDS = 20;
const KITCHEN_DISTANCE = 1650;
const KITCHEN_SECONDS = 12;
const ESCAPE_LIMIT_SECONDS = 400;

/** Jump when the obstacle's leading edge is this many seconds from the turkey's nose:
 *  early enough to be high when it passes, late enough not to land on it. A stuck
 *  knife or a narrow fence can still be cleared by a jump at the last instant, so the
 *  window for those stays open down to zero. */
const JUMP_EARLY = 0.45;
const JUMP_LATE = 0.0;

/** Seconds from the turkey's nose to the obstacle's leading edge, at the run's speed. */
function secondsTo(state, item) {
  const closing = item.kind === OB_PUMPKIN ? state.speed + 130 : state.speed;
  return (item.x - (PLAYER.x + PLAYER.width)) / closing;
}

/**
 * A knife's threat, in seconds and screen x. While it telegraphs or falls it will
 * stick at a fixed screen spot and then scroll on from there, so its time is the
 * wait until it lands plus the scroll from there; a stuck knife threatens where it is.
 */
function knifeThreat(state, item) {
  if (item.state === 2) return { time: secondsTo(state, item), x: item.x };
  const fallSeconds = (FIELD.groundY - item.height - item.y) / 950;
  const wait = item.state === 0 ? item.timer + fallSeconds : fallSeconds;
  const landX = item.x - state.speed * wait;
  return { time: wait + (landX - (PLAYER.x + PLAYER.width)) / state.speed, x: landX };
}

/** The most urgent obstacle ahead of the turkey, by seconds until it arrives. An
 *  obstacle counts until its trailing edge has passed the turkey, so a beam still
 *  overhead keeps the turkey sliding under it instead of standing up into it. */
function mostUrgent(state) {
  let best = null;
  let bestTime = Infinity;
  for (let i = 0; i < state.obstacles.length; i += 1) {
    const item = state.obstacles[i];
    if (!item.active) continue;
    if (item.kind === OB_HAY && state.gap >= 42) continue;
    const threat = item.kind === OB_KNIFE
      ? knifeThreat(state, item)
      : { time: secondsTo(state, item), x: item.x };
    if (threat.x + item.width < PLAYER.x - 10) continue;
    if (threat.x > PLAYER.x + 700) continue;
    if (threat.time < bestTime) {
      bestTime = threat.time;
      best = item;
    }
  }
  return best === null ? null : { item: best, time: bestTime };
}

/** The autopilot's answer for one step: jump, dash and slide, as edges and a hold. */
function autopilot(state) {
  const player = state.player;
  const input = { jump: false, dash: false, sliding: false };
  const urgent = mostUrgent(state);
  if (urgent === null) {
    if (state.gap < 24 && player.dashCooldown <= 0) input.dash = true;
    return input;
  }
  const { item, time } = urgent;
  // A beam is ducked under, never jumped: slide (or dive, if airborne) in good time.
  if (item.kind === OB_BEAM) {
    if (time < 0.55) input.sliding = true;
    return input;
  }
  if (item.kind === OB_HAY) {
    if (state.gap < 42 && time < 0.1) input.sliding = true;
    return input;
  }
  // Airborne with an obstacle arriving during the flight: dash, so the world rushes
  // past while the turkey is still high.
  if (!player.grounded && time < 0.2 && player.dashCooldown <= 0) {
    input.dash = true;
    return input;
  }
  // Airborne with a jumpable obstacle arriving and a double jump in reserve: spend
  // it to rise again instead of landing on the obstacle. Only when it is close
  // enough to matter, so the reserve is not wasted on a distant threat.
  if (!player.grounded && player.airJumps > 0 && time > 0.05 && time < 0.3 && item.kind !== OB_HAY) {
    input.jump = true;
    return input;
  }
  if (item.kind === OB_KNIFE) {
    // A falling knife is dodged by jumping early, while it is still high, or by
    // dashing past its column; a stuck one is jumped like any low obstacle.
    if (item.state === 1) {
      if (time > 0.2 && time < 0.5 && player.grounded) input.jump = true;
      else if (time < 0.2 && player.dashCooldown <= 0) input.dash = true;
    } else if (time > JUMP_LATE && time < JUMP_EARLY && player.grounded) {
      input.jump = true;
    }
    return input;
  }
  if (item.kind === OB_OVEN) {
    // The oven is tall and its flame is high: only a well-timed jump clears it.
    if (time > JUMP_LATE && time < 0.4 && player.grounded) input.jump = true;
    return input;
  }
  // Fences, bales and pumpkins: jump in the window.
  if (time > JUMP_LATE && time < JUMP_EARLY && player.grounded) input.jump = true;
  if (state.gap < 18 && player.dashCooldown <= 0) input.dash = true;
  return input;
}

/** Play the world forward with the autopilot for `seconds`, or until it ends. */
function playForward(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (title, play, kitchen or escaped; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'escaped') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { jump: false, dash: false, sliding: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    playForward(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: Math.floor(world.state.score) };
  }
  if (name === 'kitchen') {
    // Run the farmyard and the barn with the autopilot until the kitchen, then play on.
    let guard = 0;
    while (world.state.distance < KITCHEN_DISTANCE && guard < 30000) {
      const events = world.step(STEP, autopilot(world.state), false);
      guard += 1;
      if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
    }
    playForward(world, KITCHEN_SECONDS);
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
  }
  // Escaped: play the whole run; a careful pilot reaches the woods.
  const events = playForward(world, ESCAPE_LIMIT_SECONDS);
  if (world.state.escaped) return { screen: SCREEN_ESCAPED, best: Math.floor(world.state.score) };
  if (events & EVENT_CAUGHT) return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  return { screen: SCREEN_PLAY, best: Math.floor(world.state.score) };
}
