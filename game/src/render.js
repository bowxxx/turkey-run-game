// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Every character and scene is drawn from flat shapes on the canvas: an original
// Thanksgiving turkey, a chasing farmer, the farmyard, the barn and the kitchen. Text
// that holds a number is rebuilt only when the number changes, so a frame allocates nothing.

import { FARMER_PX_PER_METRE, OB_BALE, OB_BEAM, OB_FENCE, OB_HAY, OB_KNIFE, OB_OVEN, OB_PUMPKIN, PK_CORN, PK_FEATHER, PK_PIE } from './world.js';
import { FIELD, FONT, LIVES, PALETTE, PLAYER, STAGES, TOTAL_DISTANCE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 880, top: 150, line: 34, bottom: 76 };
const HEART = '♥';

function hash(i, salt) {
  const h = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const distanceLabel = cachedLabel('');
  const bestLabel = cachedLabel('Best ');
  const finalLabel = cachedLabel('Score ');
  const fonts = new Map();
  let skyGradient = null;
  let barnGradient = null;
  let kitchenGradient = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    skyGradient.addColorStop(0, PALETTE.yardSkyTop);
    skyGradient.addColorStop(1, PALETTE.yardSkyBottom);
    barnGradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    barnGradient.addColorStop(0, PALETTE.barnWall);
    barnGradient.addColorStop(1, PALETTE.barnWallDark);
    kitchenGradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    kitchenGradient.addColorStop(0, PALETTE.kitchenWall);
    kitchenGradient.addColorStop(1, PALETTE.kitchenTile);
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    if (baseline !== undefined) context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function plainText(value, x, y, size, color, align, baseline) {
    if (!fonts.has(`p${size}`)) fonts.set(`p${size}`, `${size}px ${FONT}`);
    context.font = fonts.get(`p${size}`);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    if (baseline !== undefined) context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  // ---- Scenery, one function per stage ----

  function drawYard(state) {
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low autumn sun.
    context.fillStyle = PALETTE.yardSun;
    context.beginPath();
    context.arc(1050, 130, 54, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 122, 0.25)';
    context.beginPath();
    context.arc(1050, 130, 84, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds, slow parallax.
    context.fillStyle = 'rgba(255, 243, 221, 0.9)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 420 - state.bgScroll * 0.15) % (FIELD.width + 320) + FIELD.width + 320) % (FIELD.width + 320) - 160;
      const cy = 70 + i * 42;
      context.beginPath();
      context.ellipse(cx, cy, 70, 22, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 8, 52, 18, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Rolling hills, two layers.
    context.fillStyle = PALETTE.yardHillsFar;
    context.beginPath();
    context.moveTo(0, 520);
    for (let x = 0; x <= FIELD.width; x += 80) context.lineTo(x, 500 + Math.sin((x + state.bgScroll * 0.3) * 0.004) * 26);
    context.lineTo(FIELD.width, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.yardHills;
    context.beginPath();
    context.moveTo(0, 560);
    for (let x = 0; x <= FIELD.width; x += 80) context.lineTo(x, 545 + Math.sin((x + state.bgScroll * 0.5) * 0.006 + 2) * 22);
    context.lineTo(FIELD.width, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    // A red barn on the horizon, sliding past slowly.
    const barnX = ((900 - state.bgScroll * 0.35) % (FIELD.width + 500) + FIELD.width + 500) % (FIELD.width + 500) - 250;
    context.fillStyle = '#a83c2a';
    context.fillRect(barnX, 440, 190, 130);
    context.fillStyle = '#7a2a1e';
    context.beginPath();
    context.moveTo(barnX - 12, 442);
    context.lineTo(barnX + 95, 372);
    context.lineTo(barnX + 202, 442);
    context.closePath();
    context.fill();
    context.fillStyle = '#f3e3c2';
    context.fillRect(barnX + 78, 500, 34, 70);
    // Fence posts scrolling with the ground.
    context.fillStyle = PALETTE.fenceWood;
    const offset = state.bgScroll % 110;
    for (let x = -offset; x < FIELD.width; x += 110) {
      context.fillRect(x, 586, 10, 54);
    }
    context.fillRect(0, 600, FIELD.width, 8);
    context.fillRect(0, 624, FIELD.width, 8);
    // Ground and grass tufts.
    context.fillStyle = PALETTE.yardGround;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.yardGrass;
    for (let i = 0; i < 26; i += 1) {
      const gx = ((i * 97 - state.bgScroll) % (FIELD.width + 80) + FIELD.width + 80) % (FIELD.width + 80) - 40;
      context.fillRect(gx, FIELD.groundY + 18 + hash(i, 3) * 44, 14, 5);
    }
    // Falling autumn leaves.
    for (let i = 0; i < 10; i += 1) {
      const lx = ((i * 173 - state.bgScroll * 0.6 + state.elapsed * 30) % (FIELD.width + 60) + FIELD.width + 60) % (FIELD.width + 60) - 30;
      const ly = (hash(i, 7) * 420 + state.elapsed * 24 + i * 37) % 560 + 40;
      context.fillStyle = i % 2 === 0 ? '#d2691e' : '#e8a33c';
      context.save();
      context.translate(lx, ly);
      context.rotate(Math.sin(state.elapsed * 2 + i) * 0.6);
      context.fillRect(-5, -3, 10, 6);
      context.restore();
    }
  }

  function drawBarn(state) {
    context.fillStyle = barnGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Plank seams.
    context.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    context.lineWidth = 2;
    for (let x = 0; x < FIELD.width; x += 96) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.groundY);
      context.stroke();
    }
    // Roof beams.
    context.fillStyle = PALETTE.barnBeam;
    context.fillRect(0, 120, FIELD.width, 26);
    context.fillRect(0, 300, FIELD.width, 22);
    for (let x = 60; x < FIELD.width; x += 260) {
      context.fillRect(x, 0, 26, 146);
    }
    // Round loft window with daylight.
    context.fillStyle = '#f7d9a0';
    context.beginPath();
    context.arc(1060, 210, 62, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.barnBeam;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(998, 210);
    context.lineTo(1122, 210);
    context.moveTo(1060, 148);
    context.lineTo(1060, 272);
    context.stroke();
    // Hanging lanterns.
    for (let i = 0; i < 3; i += 1) {
      const lx = 260 + i * 380;
      context.strokeStyle = '#3a2210';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(lx, 146);
      context.lineTo(lx, 190);
      context.stroke();
      context.fillStyle = '#ffca5a';
      context.beginPath();
      context.arc(lx, 204, 16, 0, Math.PI * 2);
      context.fill();
    }
    // Hay bales stacked at the back.
    context.fillStyle = PALETTE.barnHay;
    context.beginPath();
    context.arc(150, 600, 52, Math.PI, 0);
    context.fill();
    context.beginPath();
    context.arc(230, 606, 40, Math.PI, 0);
    context.fill();
    context.fillStyle = PALETTE.barnGround;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = 'rgba(224, 170, 78, 0.5)';
    for (let i = 0; i < 20; i += 1) {
      const gx = ((i * 131 - state.bgScroll) % (FIELD.width + 80) + FIELD.width + 80) % (FIELD.width + 80) - 40;
      context.fillRect(gx, FIELD.groundY + 14 + hash(i, 5) * 48, 18, 4);
    }
  }

  function drawKitchen(state) {
    context.fillStyle = kitchenGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Tile seams.
    context.strokeStyle = 'rgba(120, 90, 40, 0.18)';
    context.lineWidth = 2;
    for (let x = 0; x < FIELD.width; x += 80) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.groundY);
      context.stroke();
    }
    for (let y = 0; y < FIELD.groundY; y += 80) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    // Window with the farm outside and gingham curtains.
    context.fillStyle = '#8fc3e8';
    context.fillRect(880, 90, 300, 240);
    context.fillStyle = '#f7d9a0';
    context.beginPath();
    context.arc(1120, 150, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a9a3a';
    context.fillRect(880, 280, 300, 50);
    context.strokeStyle = '#6b4226';
    context.lineWidth = 10;
    context.strokeRect(880, 90, 300, 240);
    context.beginPath();
    context.moveTo(1030, 90);
    context.lineTo(1030, 330);
    context.stroke();
    context.fillStyle = '#c94f32';
    context.fillRect(852, 78, 56, 264);
    context.fillRect(1152, 78, 56, 264);
    // Shelf with pots and a pumpkin pie cooling.
    context.fillStyle = '#6b4226';
    context.fillRect(120, 190, 420, 14);
    context.fillStyle = '#5b6068';
    for (let i = 0; i < 3; i += 1) {
      context.beginPath();
      context.arc(190 + i * 130, 176, 30, Math.PI, 0);
      context.fill();
    }
    context.fillStyle = PALETTE.pie;
    context.beginPath();
    context.arc(480, 190, 26, Math.PI, 0);
    context.fill();
    // The big kitchen table at the back.
    context.fillStyle = '#8a5a2b';
    context.fillRect(60, 470, 560, 26);
    context.fillRect(90, 496, 24, 144);
    context.fillRect(566, 496, 24, 144);
    context.fillStyle = '#f3e3c2';
    context.fillRect(60, 458, 560, 12);
    // A roasting pan waiting on the table. Empty, for now.
    context.fillStyle = '#3a3f47';
    context.beginPath();
    context.ellipse(340, 452, 90, 14, 0, 0, Math.PI * 2);
    context.fill();
    // Floor.
    context.fillStyle = PALETTE.kitchenFloor;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = 'rgba(0, 0, 0, 0.15)';
    for (let x = 0; x < FIELD.width; x += 120) {
      context.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
    }
  }

  // ---- Obstacles and pickups ----

  function drawFence(item) {
    context.fillStyle = PALETTE.fenceWood;
    context.fillRect(item.x, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
    context.fillRect(item.x - 4, item.y + 10, item.width + 8, 8);
    context.fillRect(item.x - 4, item.y + 34, item.width + 8, 8);
    context.fillStyle = '#e8a33c';
    context.beginPath();
    context.moveTo(item.x + item.width / 2, item.y - 16);
    context.lineTo(item.x + item.width / 2 + 8, item.y - 2);
    context.lineTo(item.x + item.width / 2 - 8, item.y - 2);
    context.closePath();
    context.fill();
  }

  function drawBale(item) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b98a3a';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 4, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 8, 0.4, 2.4);
    context.stroke();
  }

  function drawBeam(item) {
    context.fillStyle = PALETTE.barnBeam;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillStyle = '#3a2210';
    context.fillRect(item.x + 6, item.y + item.height - 8, item.width - 12, 6);
    // Nails and a warning: a hanging sign.
    context.fillStyle = '#e8a33c';
    context.fillRect(item.x + item.width / 2 - 14, item.y + item.height, 28, 20);
    context.fillStyle = '#2b1a0c';
    context.font = 'bold 15px ' + FONT;
    context.textAlign = 'center';
    context.fillText('!', item.x + item.width / 2, item.y + item.height + 16);
  }

  function drawPumpkin(item, state) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(state.bgScroll * 0.004);
    context.fillStyle = PALETTE.pumpkin;
    context.beginPath();
    context.ellipse(0, 0, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b34d12';
    context.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.ellipse(i * 10, 0, 8, item.height / 2 - 2, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = '#3a5a22';
    context.fillRect(-3, -item.height / 2 - 8, 6, 12);
    context.restore();
  }

  function drawKnife(item) {
    if (item.state === 0) {
      // Telegraph: a red marker and a growing shadow where it will land.
      const pulse = 0.5 + 0.5 * Math.sin(item.timer * 18);
      context.fillStyle = `rgba(255, 90, 60, ${0.5 + pulse * 0.4})`;
      context.font = 'bold 30px ' + FONT;
      context.textAlign = 'center';
      context.fillText('!', item.x + item.width / 2, FIELD.groundY - 84);
      context.fillStyle = 'rgba(0, 0, 0, 0.35)';
      context.beginPath();
      context.ellipse(item.x + item.width / 2, FIELD.groundY + 4, item.width / 2, 7, 0, 0, Math.PI * 2);
      context.fill();
      return;
    }
    const handle = item.height * 0.32;
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(item.x + item.width * 0.38, item.y, item.width * 0.24, handle);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.x + item.width * 0.3, item.y + handle + 6);
    context.lineTo(item.x + item.width * 0.42, item.y + item.height - 12);
    context.stroke();
  }

  function drawOven(item) {
    const burning = item.state === 1;
    context.fillStyle = PALETTE.kitchenOven;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillStyle = '#3a3f47';
    context.fillRect(item.x + 10, item.y + 12, item.width - 20, 30);
    // The oven window: dark, or glowing orange when the flame is on.
    context.fillStyle = burning ? '#ff9a2a' : '#22262c';
    context.fillRect(item.x + 16, item.y + 48, item.width - 32, 30);
    if (burning) {
      context.fillStyle = PALETTE.kitchenOvenHot;
      context.fillRect(item.x + 16, item.y + 48, item.width - 32, 6);
    }
    context.fillStyle = '#d7dce4';
    for (let i = 0; i < 3; i += 1) {
      context.beginPath();
      context.arc(item.x + 22 + i * 26, item.y + 8, 4, 0, Math.PI * 2);
      context.fill();
    }
    if (burning) {
      // Flame jets licking out of the top.
      for (let i = 0; i < 4; i += 1) {
        const fx = item.x + 12 + i * 22;
        const fh = 44 + Math.sin(item.timer * 22 + i * 2) * 14;
        context.fillStyle = PALETTE.flame[i % 3];
        context.beginPath();
        context.moveTo(fx, item.y);
        context.quadraticCurveTo(fx + 8, item.y - fh, fx + 16, item.y);
        context.closePath();
        context.fill();
      }
    } else if (item.timer < 0.45) {
      // The oven glows a warning just before it ignites.
      context.fillStyle = 'rgba(255, 90, 42, 0.5)';
      context.fillRect(item.x + 16, item.y + 48, item.width - 32, 30);
    }
  }

  function drawHaystack(item) {
    const cx = item.x + item.width / 2;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(item.x, item.y + item.height);
    context.quadraticCurveTo(cx - 30, item.y + 6, cx, item.y);
    context.quadraticCurveTo(cx + 30, item.y + 6, item.x + item.width, item.y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = '#b98a3a';
    context.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      context.beginPath();
      context.moveTo(cx + i * 12, item.y + item.height);
      context.quadraticCurveTo(cx + i * 10, item.y + 22, cx + i * 16, item.y + 6);
      context.stroke();
    }
    if (item.state === 1) {
      // Already used for hiding: a little flattened, with a sign.
      context.fillStyle = 'rgba(0, 0, 0, 0.25)';
      context.fillRect(item.x + 8, item.y + item.height - 12, item.width - 16, 6);
    }
  }

  function drawCorn(item) {
    const y = item.y + Math.sin(item.bob) * 5;
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(item.x + item.size / 2, y + item.size / 2, item.size / 3, item.size / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#d9a52a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.x + item.size / 2, y + 4);
    context.lineTo(item.x + item.size / 2, y + item.size - 4);
    context.stroke();
    context.fillStyle = PALETTE.cornLeaf;
    context.beginPath();
    context.moveTo(item.x + 2, y + item.size - 4);
    context.lineTo(item.x - 6, y + item.size + 8);
    context.lineTo(item.x + 10, y + item.size);
    context.closePath();
    context.fill();
  }

  function drawFeather(item) {
    const y = item.y + Math.sin(item.bob) * 6;
    context.save();
    context.translate(item.x + item.size / 2, y + item.size / 2);
    context.rotate(Math.sin(item.bob * 0.7) * 0.35);
    context.fillStyle = PALETTE.featherGold;
    context.beginPath();
    context.ellipse(0, 0, 8, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#c99412';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -16);
    context.lineTo(0, 18);
    context.stroke();
    context.fillStyle = '#fff3dd';
    context.beginPath();
    context.arc(0, -12, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawPie(item) {
    const y = item.y + Math.sin(item.bob) * 4;
    context.fillStyle = '#f3e3c2';
    context.beginPath();
    context.ellipse(item.x + item.size / 2, y + item.size - 2, item.size / 2, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pie;
    context.beginPath();
    context.moveTo(item.x + 2, y + item.size - 4);
    context.lineTo(item.x + item.size - 2, y + item.size - 4);
    context.lineTo(item.x + item.size / 2, y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = '#b35a1e';
    context.beginPath();
    context.arc(item.x + item.size / 2, y + 8, 3, 0, Math.PI * 2);
    context.fill();
  }

  // ---- The turkey and the farmer ----

  function drawTurkey(state) {
    const player = state.player;
    if (player.hidden) {
      // Only the tail feathers poke out of the haystack.
      let hay = null;
      for (let i = 0; i < state.obstacles.length; i += 1) {
        const item = state.obstacles[i];
        if (item.active && item.kind === OB_HAY && item.state === 1 && Math.abs(item.x - PLAYER.x) < 160) {
          hay = item;
          break;
        }
      }
      if (hay !== null) {
        const cx = hay.x + hay.width / 2;
        for (let i = 0; i < 3; i += 1) {
          context.fillStyle = PALETTE.turkeyTail[i];
          context.beginPath();
          context.arc(cx - 16 + i * 16, hay.y + 6, 12 - i * 2, Math.PI, 0);
          context.fill();
        }
      }
      return;
    }
    const cx = PLAYER.x + PLAYER.width / 2;
    const base = player.y + PLAYER.height;
    const running = player.grounded && !player.sliding;
    const legSwing = running ? Math.sin(player.runPhase) * 10 : 0;
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0;
    if (blink) return;
    // Legs.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx - 10, base - 8);
    context.lineTo(cx - 10 + legSwing, base + 2);
    context.moveTo(cx + 10, base - 8);
    context.lineTo(cx + 10 - legSwing, base + 2);
    context.stroke();
    // Tail fan, four feathers with eye spots.
    for (let i = 0; i < 4; i += 1) {
      const angle = Math.PI + (i - 1.5) * 0.5;
      const tx = cx - 26 + Math.cos(angle) * 26;
      const ty = base - 26 + Math.sin(angle) * 26;
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.arc(tx, ty, 15 - Math.abs(i - 1.5) * 2, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff3dd';
      context.beginPath();
      context.arc(tx, ty, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.arc(tx, ty, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    if (player.sliding) context.ellipse(cx, base - 14, PLAYER.width * 0.52, 14, 0, 0, Math.PI * 2);
    else context.ellipse(cx, base - 26, PLAYER.width * 0.36, 28, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx, base - 14, PLAYER.width * 0.2, 10, 0, 0, Math.PI * 2);
    context.fill();
    // Wing, flapping while jumping.
    const flap = player.grounded ? 0 : -14;
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 4, base - 30 + flap, 16, 9, -0.5, 0, Math.PI * 2);
    context.fill();
    // Head, beak and wattle.
    const headY = player.sliding ? base - 30 : base - 52;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(cx + 16, headY, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#22262c';
    context.beginPath();
    context.arc(cx + 20, headY - 3, 2.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(cx + 25, headY - 2);
    context.lineTo(cx + 38, headY + 2);
    context.lineTo(cx + 25, headY + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.fillRect(cx + 24, headY + 4, 6, 12);
    // A little red headband: this turkey means business.
    context.fillStyle = '#c94f32';
    context.fillRect(cx + 6, headY - 12, 20, 5);
  }

  function drawFarmer(state) {
    const gapPx = state.gap * FARMER_PX_PER_METRE;
    const fx = PLAYER.x - gapPx - 64;
    if (fx < -120 || state.escaped) return;
    const base = FIELD.groundY;
    const phase = state.player.runPhase;
    context.save();
    if (state.farmerSearching) {
      // He has lost the turkey: standing, hand shading his eyes, looking around.
      context.fillStyle = PALETTE.farmerSkin;
      context.fillRect(fx + 22, base - 118, 20, 12);
      context.fillStyle = PALETTE.farmerHat;
      context.fillRect(fx + 16, base - 138, 34, 10);
      context.fillRect(fx + 22, base - 152, 22, 16);
      context.fillStyle = PALETTE.farmerBeard;
      context.fillRect(fx + 24, base - 108, 16, 14);
      context.fillStyle = PALETTE.farmerShirt;
      context.fillRect(fx + 14, base - 96, 36, 44);
      context.fillStyle = PALETTE.farmerOveralls;
      context.fillRect(fx + 14, base - 52, 36, 52);
      context.fillStyle = '#22262c';
      context.fillRect(fx + 14, base - 8, 16, 8);
      context.fillRect(fx + 34, base - 8, 16, 8);
      context.fillStyle = '#c94f32';
      context.font = 'bold 22px ' + FONT;
      context.textAlign = 'center';
      context.fillText('?', fx + 32, base - 168);
      context.restore();
      return;
    }
    const swing = Math.sin(phase) * 12;
    // Legs pumping.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(fx + 22, base - 52);
    context.lineTo(fx + 22 + swing, base);
    context.moveTo(fx + 42, base - 52);
    context.lineTo(fx + 42 - swing, base);
    context.stroke();
    // Body: shirt and overalls.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(fx + 12, base - 100, 40, 50);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(fx + 12, base - 56, 40, 56);
    context.fillStyle = '#d9c27a';
    context.fillRect(fx + 12, base - 56, 40, 8);
    // Arms pumping, one hand clutching a carving fork.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(fx + 14, base - 92);
    context.lineTo(fx - 2, base - 66 - swing * 0.5);
    context.moveTo(fx + 50, base - 92);
    context.lineTo(fx + 66, base - 70 + swing * 0.5);
    context.stroke();
    context.strokeStyle = '#d7dce4';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(fx + 66, base - 70 + swing * 0.5);
    context.lineTo(fx + 78, base - 96 + swing * 0.5);
    context.stroke();
    // Head: straw hat, angry brows, beard.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(fx + 32, base - 116, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(fx + 12, base - 134, 40, 8);
    context.fillRect(fx + 20, base - 148, 24, 16);
    context.fillStyle = PALETTE.farmerBeard;
    context.fillRect(fx + 22, base - 106, 20, 12);
    context.fillStyle = '#22262c';
    context.fillRect(fx + 24, base - 122, 12, 3);
    context.restore();
  }

  // ---- HUD, messages and panels ----

  function drawHearts(lives) {
    for (let i = 0; i < LIVES; i += 1) {
      context.font = '26px ' + FONT;
      context.textAlign = 'left';
      context.textBaseline = 'top';
      context.fillStyle = i < lives ? '#ff5a3c' : 'rgba(255, 255, 255, 0.25)';
      context.fillText(HEART, FIELD.width - 24 - (LIVES - i) * 32, 16);
    }
  }

  function drawHud(state, best, muted) {
    // A dim strip behind the top HUD, so the score stays readable on bright skies.
    context.fillStyle = 'rgba(0, 0, 0, 0.28)';
    context.fillRect(0, 0, FIELD.width, 84);
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 24, 16, 30, PALETTE.text, 'left');
    plainText(`Distance ${Math.floor(state.distance)} m  ·  ${STAGES[state.stage].name}`, 24, 52, 20, PALETTE.muted, 'left');
    drawHearts(state.lives);
    text(bestLabel(best), FIELD.width - 24, 52, 20, PALETTE.muted, 'right');
    // The race to the woods: a progress bar with the three stages.
    const barX = 320;
    const barW = FIELD.width - 640;
    const barY = 22;
    context.fillStyle = 'rgba(0, 0, 0, 0.4)';
    context.fillRect(barX, barY, barW, 14);
    context.fillStyle = '#8fd14f';
    context.fillRect(barX, barY, barW * Math.min(1, state.distance / TOTAL_DISTANCE), 14);
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.lineWidth = 2;
    for (let i = 1; i < 3; i += 1) {
      context.beginPath();
      context.moveTo(barX + (barW * i) / 3, barY - 3);
      context.lineTo(barX + (barW * i) / 3, barY + 17);
      context.stroke();
    }
    plainText('WOODS', barX + barW + 10, barY - 2, 15, PALETTE.good, 'left');
    // The farmer gap bar: how close dinner is to being caught.
    const gapW = 220;
    const gapX = 24;
    const gapY = FIELD.height - 44;
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.fillRect(gapX - 8, gapY - 8, gapW + 130, 30);
    plainText('FARMER', gapX, gapY, 15, state.gap < 14 ? PALETTE.danger : PALETTE.text, 'left');
    const gapFraction = Math.min(1, state.gap / 60);
    context.fillStyle = state.gap < 14 ? PALETTE.danger : '#e8a33c';
    context.fillRect(gapX + 78, gapY, gapW * gapFraction, 12);
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.lineWidth = 1;
    context.strokeRect(gapX + 78, gapY, gapW, 12);
    // Dash readiness and sound, on a dim patch so they read on bright floors.
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.fillRect(FIELD.width - 182, FIELD.height - 48, 176, 42);
    const dashReady = state.player.dashCooldown <= 0;
    plainText(dashReady ? 'DASH READY  [Shift]' : 'dash…', FIELD.width - 170, FIELD.height - 40, 15, dashReady ? PALETTE.good : PALETTE.muted, 'left');
    plainText(muted ? 'MUTED  [M]' : 'sound on  [M]', FIELD.width - 170, FIELD.height - 20, 13, PALETTE.muted, 'left');
    if (state.gap < 14) {
      // A red pulse at the screen edge while the farmer breathes down the turkey's neck.
      const pulse = 0.12 + 0.08 * Math.sin(state.elapsed * 8);
      context.fillStyle = `rgba(255, 60, 40, ${pulse})`;
      context.fillRect(0, 0, 18, FIELD.height);
    }
  }

  function drawMessages(state) {
    for (let i = 0; i < state.messages.length; i += 1) {
      const m = state.messages[i];
      if (!m.active) continue;
      context.globalAlpha = Math.min(1, m.life);
      text(m.text, m.x, m.y, 26, m.color, 'left', 'alphabetic');
      context.globalAlpha = 1;
    }
  }

  function drawParticles(state) {
    for (let i = 0; i < state.particles.length; i += 1) {
      const p = state.particles[i];
      if (!p.active) continue;
      if (p.kind === 0) {
        context.fillStyle = '#fff3dd';
        context.beginPath();
        context.ellipse(p.x, p.y, 6, 3, p.life, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = p.kind === 2 ? PALETTE.featherGold : '#fff3dd';
        context.beginPath();
        context.arc(p.x, p.y, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      plainText(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is tomorrow, and Farmer Bram has picked his dinner: YOU.',
    'Run the farmyard, slip through the barn, outwit the kitchen oven,',
    'and reach the woods. Dodge fences, knives and pumpkins. Grab corn,',
    'hide in the hay, and never let the farmer catch up.',
    'SPACE / click: jump (twice in the air!)    ↓ : slide, hide & dive    SHIFT: dash    P: pause',
    '',
  ];
  const PAUSED_LINES = ['The farmer waits. The oven stays hot.'];
  const OVER_LINES = [
    'Farmer Bram: "Gotcha, dinner! The oven was already warm."',
    '',
    '',
  ];
  const ESCAPED_LINES = [
    'Tilly the turkey bursts through the back gate and into the woods,',
    'gobbling all the way. Farmer Bram is left holding an empty plate.',
    'Happy Thanksgiving — somewhere else.',
    '',
    '',
  ];

  /** Paint one frame: the scene, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (state.stage === 0) drawYard(state);
    else if (state.stage === 1) drawBarn(state);
    else drawKitchen(state);

    for (let i = 0; i < state.obstacles.length; i += 1) {
      const item = state.obstacles[i];
      if (!item.active) continue;
      if (item.kind === OB_FENCE) drawFence(item);
      else if (item.kind === OB_BALE) drawBale(item);
      else if (item.kind === OB_BEAM) drawBeam(item);
      else if (item.kind === OB_PUMPKIN) drawPumpkin(item, state);
      else if (item.kind === OB_KNIFE) drawKnife(item);
      else if (item.kind === OB_OVEN) drawOven(item);
      else if (item.kind === OB_HAY) drawHaystack(item);
    }
    for (let i = 0; i < state.pickups.length; i += 1) {
      const item = state.pickups[i];
      if (!item.active) continue;
      if (item.kind === PK_CORN) drawCorn(item);
      else if (item.kind === PK_FEATHER) drawFeather(item);
      else drawPie(item);
    }
    drawParticles(state);
    drawFarmer(state);
    drawTurkey(state);
    drawMessages(state);

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('GOBBLE DASH', TITLE_LINES, 'Press SPACE or click to run for it!');
      return;
    }
    drawHud(state, best, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[1] = finalLabel(Math.floor(state.score));
      OVER_LINES[2] = bestLabel(best);
      drawPanel('CAUGHT FOR DINNER!', OVER_LINES, 'Press SPACE or click to try again', PALETTE.danger);
    } else if (screen === SCREEN_ESCAPED) {
      ESCAPED_LINES[3] = finalLabel(Math.floor(state.score));
      ESCAPED_LINES[4] = bestLabel(best);
      drawPanel('ESCAPED! FREE AT LAST!', ESCAPED_LINES, 'Press SPACE or click to run again', PALETTE.good);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
