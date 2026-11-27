// The game's rules and state, with no drawing and no browser in it: the turkey's run
// through the farmyard, the barn and the kitchen, the farmer chasing behind it, the
// obstacles and pickups, the score, the lives and the escape. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react (and play sounds)
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.

import { FARMER, FIELD, LIVES, OBSTACLE, PICKUP, PLAYER, POOL_SIZE, PX_PER_METRE, STAGES, TOTAL_DISTANCE } from './config.js';

export const OB_FENCE = 0;
export const OB_BALE = 1;
export const OB_BEAM = 2;
export const OB_PUMPKIN = 3;
export const OB_KNIFE = 4;
export const OB_OVEN = 5;
export const OB_HAY = 6;

export const PK_CORN = 0;
export const PK_FEATHER = 1;
export const PK_PIE = 2;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_FEATHER = 4;
export const EVENT_STAGE = 8;
export const EVENT_CAUGHT = 16;
export const EVENT_ESCAPED = 32;
export const EVENT_HIDE = 64;
export const EVENT_NEAR_MISS = 128;
export const EVENT_SHOUT = 256;
export const EVENT_PIE = 512;

/** Pixels on screen for one metre of farmer gap. */
export const FARMER_PX_PER_METRE = 3;

const BEAM_BOTTOM = 46;
const HIDE_EVERY_SECONDS = 26;
const SHOUT_GAP = 14;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    y: FIELD.groundY - PLAYER.height,
    vy: 0,
    grounded: true,
    sliding: false,
    dashTime: 0,
    dashCooldown: 0,
    jumpBuffer: 0,
    airJumps: PLAYER.airJumps,
    invulnerable: 0,
    stumble: 0,
    hidden: false,
    hideTimer: 0,
    runPhase: 0,
  };
  const obstacles = [];
  const pickups = [];
  const particles = [];
  const messages = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    obstacles.push({ active: false, kind: OB_FENCE, x: 0, y: 0, width: 0, height: 0, state: 0, timer: 0, passed: false });
    pickups.push({ active: false, kind: PK_CORN, x: 0, y: 0, size: 0, bob: 0 });
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, kind: 0 });
  }
  const state = {
    player,
    obstacles,
    pickups,
    particles,
    messages,
    score: 0,
    distance: 0,
    lives: LIVES,
    stage: 0,
    speed: STAGES[0].speed,
    gap: FARMER.startGap,
    elapsed: 0,
    obstacleTimer: 1.2,
    pickupTimer: 1.6,
    hayTimer: HIDE_EVERY_SECONDS,
    farmerSearching: false,
    farmerShouted: false,
    over: false,
    escaped: false,
    bgScroll: 0,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.grounded = true;
    player.sliding = false;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.jumpBuffer = 0;
    player.airJumps = PLAYER.airJumps;
    player.invulnerable = 0;
    player.stumble = 0;
    player.hidden = false;
    player.hideTimer = 0;
    player.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    for (const item of particles) item.active = false;
    for (const item of messages) item.active = false;
    state.score = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.speed = STAGES[0].speed;
    state.gap = FARMER.startGap;
    state.elapsed = 0;
    state.obstacleTimer = 1.2;
    state.pickupTimer = 1.6;
    state.hayTimer = HIDE_EVERY_SECONDS;
    state.farmerSearching = false;
    state.farmerShouted = false;
    state.over = false;
    state.escaped = false;
    state.bgScroll = 0;
  }

  function freeObstacle() {
    for (let i = 0; i < obstacles.length; i += 1) if (!obstacles[i].active) return obstacles[i];
    return null;
  }

  function freePickup() {
    for (let i = 0; i < pickups.length; i += 1) if (!pickups[i].active) return pickups[i];
    return null;
  }

  function addMessage(text, color) {
    for (let i = 0; i < messages.length; i += 1) {
      if (messages[i].active) continue;
      messages[i].active = true;
      messages[i].text = text;
      messages[i].color = color;
      messages[i].x = PLAYER.x + 40;
      messages[i].y = FIELD.groundY - 150;
      messages[i].life = 1.4;
      return;
    }
  }

  function burstFeathers(x, y) {
    let made = 0;
    for (let i = 0; i < particles.length && made < 9; i += 1) {
      if (particles[i].active) continue;
      particles[i].active = true;
      particles[i].x = x;
      particles[i].y = y;
      particles[i].vx = (random() - 0.5) * 320;
      particles[i].vy = -random() * 260 - 60;
      particles[i].life = 0.9 + random() * 0.5;
      particles[i].kind = 0;
      made += 1;
    }
  }

  function burstSparkle(x, y, kind) {
    for (let i = 0; i < particles.length; i += 1) {
      if (particles[i].active) continue;
      particles[i].active = true;
      particles[i].x = x;
      particles[i].y = y;
      particles[i].vx = (random() - 0.5) * 120;
      particles[i].vy = -random() * 120 - 20;
      particles[i].life = 0.6;
      particles[i].kind = kind;
      return;
    }
  }

  function spawnObstacle(kind, x) {
    const item = freeObstacle();
    if (item === null) return;
    const def = [OBSTACLE.fence, OBSTACLE.bale, OBSTACLE.beam, OBSTACLE.pumpkin, OBSTACLE.knife, OBSTACLE.oven, OBSTACLE.haystack][kind];
    item.active = true;
    item.kind = kind;
    item.width = def.width;
    item.height = def.height;
    item.x = x;
    item.state = 0;
    item.timer = 0;
    item.passed = false;
    if (kind === OB_BEAM) item.y = FIELD.groundY - BEAM_BOTTOM - def.height;
    else if (kind === OB_KNIFE) {
      item.y = -def.height;
      item.timer = OBSTACLE.knife.telegraph;
      item.state = 0; // 0 = telegraphing, 1 = falling, 2 = stuck in the ground
    } else if (kind === OB_OVEN) {
      item.y = FIELD.groundY - def.height;
      item.timer = 1.2; // flame off first, then it cycles
    } else {
      item.y = FIELD.groundY - def.height;
    }
  }

  function spawnPickup(kind, x, y) {
    const item = freePickup();
    if (item === null) return;
    const size = kind === PK_CORN ? PICKUP.corn.size : kind === PK_FEATHER ? PICKUP.feather.size : PICKUP.pie.size;
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.size = size;
    item.bob = random() * Math.PI * 2;
  }

  function spawnCornLine() {
    const baseX = FIELD.width + 60 + random() * 120;
    const arc = random() < 0.5;
    const count = 3 + Math.floor(random() * 3);
    for (let i = 0; i < count; i += 1) {
      const lift = arc ? Math.sin((i / (count - 1)) * Math.PI) * 130 : 0;
      spawnPickup(PK_CORN, baseX + i * 52, FIELD.groundY - 30 - lift);
    }
  }

  function pickObstacleKind() {
    const stage = state.stage;
    const roll = random();
    if (stage === 0) {
      if (roll < 0.42) return OB_FENCE;
      if (roll < 0.72) return OB_BALE;
      if (roll < 0.88) return OB_PUMPKIN;
      return OB_KNIFE;
    }
    if (stage === 1) {
      if (roll < 0.26) return OB_FENCE;
      if (roll < 0.5) return OB_BALE;
      if (roll < 0.68) return OB_BEAM;
      if (roll < 0.86) return OB_PUMPKIN;
      return OB_KNIFE;
    }
    if (roll < 0.22) return OB_FENCE;
    if (roll < 0.4) return OB_BEAM;
    if (roll < 0.58) return OB_PUMPKIN;
    if (roll < 0.78) return OB_KNIFE;
    return OB_OVEN;
  }

  function playerBox() {
    const height = player.sliding ? PLAYER.slideHeight : PLAYER.height;
    return { x: PLAYER.x + 6, y: player.y + (PLAYER.height - height), width: PLAYER.width - 12, height };
  }

  function obstacleBox(item) {
    if (item.kind === OB_KNIFE) {
      // Only the blade counts: while it telegraphs it is still in the sky, but a
      // falling knife and a stuck one both hurt.
      if (item.state === 0) return null;
      return { x: item.x + 6, y: item.y + 8, width: item.width - 12, height: item.height - 8 };
    }
    if (item.kind === OB_OVEN) {
      // The body, plus the flame jet above it while it burns.
      const flame = item.state === 1 ? 70 : 0;
      return { x: item.x + 6, y: item.y - flame, width: item.width - 12, height: item.height + flame };
    }
    if (item.kind === OB_HAY) return null; // A haystack is shelter, never a hazard.
    if (item.kind === OB_PUMPKIN) return { x: item.x + 6, y: item.y + 8, width: item.width - 12, height: item.height - 8 };
    return { x: item.x, y: item.y, width: item.width, height: item.height };
  }

  /**
   * One fixed step. `input` is { jump, dash, sliding } (jump and dash are edges, true
   * only on the step they are pressed). With `harmless` set (the title screen's
   * backdrop) things scroll past but nothing touches the player and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over || state.escaped) return events;
    state.elapsed += dt;

    const stage = Math.min(2, Math.floor(state.distance / STAGES[0].length));
    if (stage !== state.stage) {
      state.stage = stage;
      if (!harmless) {
        events |= EVENT_STAGE;
        addMessage(`${STAGES[stage].name}!`, '#ffd97a');
      }
    }

    // The turkey's vertical motion: jump, fall, land. A jump pressed just before
    // landing is buffered and fires on touchdown, so tight jumps stay fair. One
    // mid-air jump is kept in reserve: a second press while airborne spends it.
    player.sliding = input.sliding && player.grounded && !player.hidden;
    if (input.jump && !player.hidden) {
      if (player.grounded) {
        player.vy = -PLAYER.jumpVelocity;
        player.grounded = false;
        player.sliding = false;
        player.jumpBuffer = 0;
      } else if (player.airJumps > 0) {
        player.vy = -PLAYER.jumpVelocity * 0.95;
        player.airJumps -= 1;
        player.sliding = false;
        player.jumpBuffer = 0;
        burstFeathers(PLAYER.x + 30, player.y + PLAYER.height);
      } else {
        player.jumpBuffer = 0.2;
      }
    }
    if (!player.grounded) {
      player.vy += PLAYER.gravity * dt;
      // Diving: holding slide in the air slams the turkey down fast, so it can
      // duck under a beam it jumped too late for.
      if (input.sliding && !player.hidden) player.vy = Math.max(player.vy, 1100);
      player.y += player.vy * dt;
      if (player.y >= FIELD.groundY - PLAYER.height) {
        player.y = FIELD.groundY - PLAYER.height;
        player.vy = 0;
        player.grounded = true;
        player.airJumps = PLAYER.airJumps;
        if (player.jumpBuffer > 0) {
          player.vy = -PLAYER.jumpVelocity;
          player.grounded = false;
          player.sliding = false;
          player.jumpBuffer = 0;
        }
      }
    }
    if (player.jumpBuffer > 0) player.jumpBuffer -= dt;
    if (input.dash && player.dashCooldown <= 0 && !player.hidden) {
      player.dashTime = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
    }
    if (player.dashTime > 0) player.dashTime -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.stumble > 0) player.stumble -= dt;
    player.runPhase += dt * (state.speed / 40);

    // Hiding: the turkey ducks into a haystack, the world holds still, and the farmer
    // searches the farmyard instead of closing in. Jumping ends the hide early.
    if (player.hidden) {
      player.hideTimer -= dt;
      state.gap = Math.min(90, state.gap + (FARMER.hidePush / PLAYER.hideTime) * dt);
      if (input.jump || player.hideTimer <= 0) {
        player.hidden = false;
        state.farmerSearching = false;
      }
      updateParticles(dt);
      return events;
    }

    // Speed: the stage's pace, a little faster as the stage wears on, a burst while
    // dashing, a stumble after a hit.
    let speed = STAGES[state.stage].speed + (state.distance % STAGES[0].length) / STAGES[0].length * 40;
    if (player.dashTime > 0) speed += PLAYER.dashSpeed;
    if (player.stumble > 0) speed *= 0.55;
    state.speed = speed;

    const scroll = speed * dt;
    state.distance += scroll / PX_PER_METRE;
    state.score += scroll / PX_PER_METRE;
    state.bgScroll += scroll;

    // The farmer: he always gains a little, unless the turkey earns ground back.
    if (!harmless) {
      state.gap -= (FARMER.closePerSecond + state.stage * FARMER.closePerStage) * dt;
      if (state.gap <= SHOUT_GAP && !state.farmerShouted) {
        state.farmerShouted = true;
        events |= EVENT_SHOUT;
        addMessage('He is right behind you!', '#ff5a3c');
      } else if (state.gap > SHOUT_GAP + 6) {
        state.farmerShouted = false;
      }
      if (state.gap <= 0) {
        state.gap = 0;
        state.over = true;
        events |= EVENT_CAUGHT;
        return events;
      }
    }

    if (state.distance >= TOTAL_DISTANCE) {
      state.escaped = true;
      events |= EVENT_ESCAPED;
      return events;
    }

    // Spawning: hazards on a rhythm that tightens each stage, corn lines between them.
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      const kind = pickObstacleKind();
      spawnObstacle(kind, FIELD.width + 40);
      // A knife sometimes falls ahead of a fence, so the player must watch the sky too.
      // It is aimed well ahead of the turkey, so it lands as a stuck knife to jump over.
      if (kind === OB_FENCE && random() < 0.3) {
        const knife = freeObstacle();
        if (knife !== null) {
          spawnObstacle(OB_KNIFE, FIELD.width + 40);
          knife.x = PLAYER.x + 700 + random() * 300;
        }
      }
      state.obstacleTimer = STAGES[state.stage].spawn * (1.0 + random() * 0.45);
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      const roll = random();
      if (roll < 0.62) spawnCornLine();
      else if (roll < 0.82) spawnPickup(PK_FEATHER, FIELD.width + 80, FIELD.groundY - 190 - random() * 60);
      else spawnPickup(PK_PIE, FIELD.width + 80, FIELD.groundY - 34);
      state.pickupTimer = 1.5 + random() * 1.4;
    }
    state.hayTimer -= dt;
    if (state.hayTimer <= 0 && state.stage < 2) {
      spawnObstacle(OB_HAY, FIELD.width + 40);
      state.hayTimer = HIDE_EVERY_SECONDS * (0.8 + random() * 0.5);
    }

    const box = playerBox();

    // Hazards: scroll, fall, burn, collide.
    for (let i = 0; i < obstacles.length; i += 1) {
      const item = obstacles[i];
      if (!item.active) continue;
      if (item.kind === OB_KNIFE) {
        if (item.state === 0) {
          item.timer -= dt;
          if (item.timer <= 0) item.state = 1;
        } else if (item.state === 1) {
          item.y += 950 * dt;
          if (item.y >= FIELD.groundY - item.height) {
            item.y = FIELD.groundY - item.height;
            item.state = 2;
            item.timer = 1.6;
          }
        } else {
          item.timer -= dt;
          if (item.timer <= 0) item.active = false;
        }
      } else if (item.kind === OB_OVEN) {
        item.timer -= dt;
        if (item.timer <= 0) {
          item.state = item.state === 1 ? 0 : 1;
          item.timer = item.state === 1 ? 0.9 : 1.2;
        }
      } else if (item.kind === OB_PUMPKIN) {
        item.x -= OBSTACLE.pumpkin.roll * dt;
      }
      item.x -= scroll;
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      // A clean pass: the dodge is worth points, and a close one more.
      if (!item.passed && item.x + item.width < PLAYER.x) {
        item.passed = true;
        if (!harmless && item.kind !== OB_HAY) {
          const def = [OBSTACLE.fence, OBSTACLE.bale, OBSTACLE.beam, OBSTACLE.pumpkin, OBSTACLE.knife, OBSTACLE.oven, OBSTACLE.haystack][item.kind];
          state.score += def.score;
          const jumpedOver = box.y + box.height <= item.y + 24;
          const slidUnder = item.kind === OB_BEAM && player.sliding;
          if (jumpedOver || slidUnder) {
            state.score += 5;
            state.gap = Math.min(90, state.gap + 1);
            events |= EVENT_NEAR_MISS;
            addMessage('Close one! +5', '#8fd14f');
          }
        }
      }
      if (harmless) continue;
      // Hiding: ducking into a haystack while sliding. A haystack hides the turkey
      // once; after that it is just a pile of hay.
      if (item.kind === OB_HAY && item.state === 0 && player.sliding && overlaps(box, { x: item.x, y: item.y, width: item.width, height: item.height })) {
        player.hidden = true;
        player.hideTimer = PLAYER.hideTime;
        state.farmerSearching = true;
        item.state = 1;
        events |= EVENT_HIDE;
        addMessage('Hidden in the hay!', '#8fd14f');
        continue;
      }
      const hit = obstacleBox(item);
      if (hit !== null && player.invulnerable <= 0 && overlaps(box, hit)) {
        item.active = false;
        state.lives -= 1;
        player.invulnerable = PLAYER.invulnerable;
        player.stumble = 0.9;
        state.gap = Math.max(0, state.gap - FARMER.hitGain);
        burstFeathers(PLAYER.x + 30, player.y + 20);
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          state.over = true;
          events |= EVENT_CAUGHT;
          return events;
        }
      }
    }

    // Pickups: scroll, bob, collect.
    for (let i = 0; i < pickups.length; i += 1) {
      const item = pickups[i];
      if (!item.active) continue;
      item.x -= scroll;
      item.bob += dt * 4;
      if (item.x + item.size < -40) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const y = item.y + Math.sin(item.bob) * 5;
      if (overlaps(box, { x: item.x, y, width: item.size, height: item.size })) {
        item.active = false;
        if (item.kind === PK_CORN) {
          state.score += PICKUP.corn.points;
          state.gap = Math.min(90, state.gap + FARMER.cornPush);
          burstSparkle(item.x + 13, y + 13, 1);
          events |= EVENT_PICKUP;
        } else if (item.kind === PK_FEATHER) {
          state.score += PICKUP.feather.points;
          state.gap = Math.min(90, state.gap + FARMER.featherPush);
          burstSparkle(item.x + 15, y + 15, 2);
          events |= EVENT_FEATHER;
          addMessage('Golden feather! +50', '#ffd94a');
        } else {
          state.score += PICKUP.pie.points;
          state.gap = Math.min(90, state.gap + FARMER.piePush);
          if (state.lives < LIVES) state.lives += 1;
          burstSparkle(item.x + 15, y + 15, 1);
          events |= EVENT_PIE;
          addMessage('Pumpkin pie! +1 heart', '#ff9a2a');
        }
      }
    }

    updateParticles(dt);
    for (let i = 0; i < messages.length; i += 1) {
      if (!messages[i].active) continue;
      messages[i].life -= dt;
      messages[i].y -= 26 * dt;
      if (messages[i].life <= 0) messages[i].active = false;
    }
    return events;
  }

  function updateParticles(dt) {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
      if (p.life <= 0 || p.y > FIELD.groundY + 30) p.active = false;
    }
  }

  reset();
  return { state, reset, step, stageName: () => STAGES[state.stage].name };
}
