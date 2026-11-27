// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, caught and escaped.
//
// ?seed=N fixes the run's random pattern. ?shot=title|play|kitchen|escaped (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1 runs the world headless in the page
// and writes SELFTEST PASS or FAIL into the document title.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CAUGHT, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIDE, EVENT_HIT, EVENT_NEAR_MISS, EVENT_PICKUP, EVENT_PIE, EVENT_SHOUT, EVENT_STAGE } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  document.title = `SHOT ${name} screen=${scene.screen} score=${scene.best} dist=${Math.floor(world.state.distance)}`;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, audio.isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Headless self-test: play the real rules forward with scripted inputs and check the
 *  run stays sane and ends in a caught or escaped state. Reports into the title. */
function runSelftest() {
  const failures = [];
  try {
    const testWorld = createWorld(createRandom(12345));
    let events = 0;
    let steps = 0;
    let sawPickup = false;
    let sawHit = false;
    const limit = 60 * 400;
    while (steps < limit) {
      const t = steps % 240;
      const input = {
        jump: t === 30 || t === 90 || t === 150,
        dash: t === 200,
        sliding: t >= 100 && t < 130,
      };
      events = testWorld.step(STEP, input, false);
      if (events & EVENT_PICKUP) sawPickup = true;
      if (events & EVENT_HIT) sawHit = true;
      steps += 1;
      if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
    }
    const s = testWorld.state;
    if (!Number.isFinite(s.score) || !Number.isFinite(s.distance)) failures.push('non-finite score/distance');
    if (s.distance <= 0) failures.push('distance never grew');
    if (s.score < s.distance * 0.5) failures.push('score too low for distance');
    if (steps >= limit) failures.push('run never ended');
    if (!(events & (EVENT_CAUGHT | EVENT_ESCAPED))) failures.push('no end event');
    if (!sawPickup && s.distance > 200) failures.push('no pickup collected in a long run');
    if (!sawHit && s.distance > 200) failures.push('no hit in a long blind run');
    document.title = failures.length === 0
      ? `SELFTEST PASS steps=${steps} distance=${Math.floor(s.distance)} score=${Math.floor(s.score)} escaped=${s.escaped}`
      : `SELFTEST FAIL ${failures.join('; ')}`;
  } catch (err) {
    document.title = `SELFTEST FAIL exception: ${err.message}`;
  }
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.startMusic();
    audio.gobble();
    announce(`Playing. ${LIVES} lives. Run for the woods!`);
  }

  function endRun(escaped) {
    screen = escaped ? SCREEN_ESCAPED : SCREEN_OVER;
    audio.stopMusic();
    if (escaped) audio.escaped();
    else audio.caught();
    if (Math.floor(world.state.score) > best) {
      best = Math.floor(world.state.score);
      saveBest(best);
    }
    announce(escaped
      ? `Escaped! Score ${Math.floor(world.state.score)}. Best ${best}.`
      : `Caught for dinner. Score ${Math.floor(world.state.score)}. Best ${best}.`);
  }

  function playEvents(events) {
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_FEATHER) audio.feather();
    if (events & EVENT_PIE) audio.pickup();
    if (events & EVENT_STAGE) audio.stageUp();
    if (events & EVENT_HIDE) audio.hide();
    if (events & EVENT_NEAR_MISS) audio.nearMiss();
    if (events & EVENT_SHOUT) audio.farmerShout();
    if (events & EVENT_ESCAPED) endRun(true);
    else if (events & EVENT_CAUGHT) endRun(false);
    else if (events & EVENT_HIT) announce(world.state.lives === 1 ? 'Hit! 1 life left.' : `Hit! ${world.state.lives} lives left.`);
  }

  function handleMenu(actions) {
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      if (!muted && screen === SCREEN_PLAY) audio.startMusic();
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      audio.startMusic();
      announce('Playing.');
    }
  }

  /** One fixed step. `actions` carries this frame's one-shot presses, given to the
   *  first step of the frame only, so a press is never lost and never counted twice. */
  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, dash: false, sliding: false }, true);
      return;
    }
    const jumpPressed = Boolean(actions & ACTION_JUMP);
    if (jumpPressed && !world.state.player.hidden && (world.state.player.grounded || world.state.player.airJumps > 0)) audio.jump();
    const events = world.step(STEP, {
      jump: jumpPressed,
      dash: Boolean(actions & ACTION_DASH),
      sliding: input.isSliding(),
    }, false);
    playEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleMenu(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, muted);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch up unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    }
  });

  announce('Gobble Dash. Press Space or click to run for it!');
  requestAnimationFrame(frame);
}

if (selftest) runSelftest();
else if (shot) runShot(shot);
else runGame();
