// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Flat shapes and canvas text: the
// settlement, its named colonists at work, the resource bar, the always-open build
// menu, the day and season readout, and the title, pause and season-end panels.
import {
  BUILDINGS, BUILD_ORDER, FIELD, FONT, HUD, JOB_COLORS, JOB_LABELS, MAP, MENU,
  PALETTE, SEASONS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clockText(timeOfDay) {
  const hours = (6 + timeOfDay * 24) % 24;
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function seasonName(day) {
  return SEASONS[Math.floor((day - 1) / 10) % 4];
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    if (!fonts.has(size + (bold ? 'b' : ''))) fonts.set(size + (bold ? 'b' : ''), `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(size + (bold ? 'b' : ''));
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.fillText(value, x, y);
  }

  function pill(x, y, w, h, fill, edge) {
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(x, y, w, h, 7);
    context.fill();
    if (edge) { context.strokeStyle = edge; context.lineWidth = 1.5; context.stroke(); }
  }

  function drawTile(tile, col, row) {
    const x = MAP.x + col * MAP.tile;
    const y = MAP.y + row * MAP.tile;
    const s = MAP.tile;
    if (tile.kind === 'pond') {
      context.fillStyle = PALETTE.pond;
      context.fillRect(x, y, s, s);
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + 10, y + 22); context.quadraticCurveTo(x + 30, y + 16, x + 50, y + 22);
      context.moveTo(x + 10, y + 40); context.quadraticCurveTo(x + 30, y + 34, x + 50, y + 40);
      context.stroke();
      return;
    }
    context.fillStyle = tile.kind === 'fertile' ? PALETTE.fertile : (tile.shade < 0.33 ? PALETTE.grassA : tile.shade < 0.66 ? PALETTE.grassB : PALETTE.grassC);
    context.fillRect(x, y, s, s);
    if (tile.kind === 'fertile') {
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 2;
      for (let i = 1; i <= 3; i += 1) {
        context.beginPath(); context.moveTo(x + 8, y + i * 14); context.lineTo(x + s - 8, y + i * 14); context.stroke();
      }
    }
    if (tile.kind === 'forest') {
      for (const [ox, oy, r] of [[16, 20, 13], [40, 16, 15], [30, 40, 14]]) {
        context.fillStyle = '#3f7d3a';
        context.beginPath(); context.arc(x + ox, y + oy, r, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#2f6b34';
        context.beginPath(); context.arc(x + ox - 3, y + oy - 3, r * 0.6, 0, Math.PI * 2); context.fill();
      }
      context.fillStyle = '#5d4a26';
      context.fillRect(x + 27, y + 42, 6, 12);
    }
    if (tile.kind === 'rock') {
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x + 12, y + 44); context.lineTo(x + 20, y + 18); context.lineTo(x + 38, y + 14);
      context.lineTo(x + 48, y + 30); context.lineTo(x + 44, y + 46); context.closePath(); context.fill();
      context.fillStyle = '#9aa0a8';
      context.beginPath(); context.moveTo(x + 20, y + 18); context.lineTo(x + 38, y + 14); context.lineTo(x + 34, y + 28); context.closePath(); context.fill();
    }
    context.strokeStyle = 'rgba(0,0,0,0.12)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  }

  function drawBuilding(b) {
    const x = MAP.x + b.col * MAP.tile;
    const y = MAP.y + b.row * MAP.tile;
    const s = MAP.tile;
    const cx = x + s / 2;
    if (b.type === 'hall') {
      context.fillStyle = '#8a6b3f';
      context.fillRect(x + 6, y + 18, s - 12, s - 22);
      context.fillStyle = '#a34d2d';
      context.beginPath(); context.moveTo(x + 2, y + 20); context.lineTo(cx, y + 2); context.lineTo(x + s - 2, y + 20); context.closePath(); context.fill();
      context.fillStyle = '#f2c94c';
      context.fillRect(cx - 2, y - 12, 3, 16);
      context.beginPath(); context.moveTo(cx + 1, y - 12); context.lineTo(cx + 18, y - 7); context.lineTo(cx + 1, y - 2); context.closePath(); context.fill();
      context.fillStyle = '#3a2a18';
      context.fillRect(cx - 7, y + 38, 14, 16);
      text('HALL', cx, y + s - 4, 10, PALETTE.text, 'center', true);
      return;
    }
    const def = BUILDINGS[b.type];
    const alpha = b.built < 1 ? 0.75 : 1;
    context.globalAlpha = alpha;
    if (b.built < 1) {
      context.strokeStyle = '#e8c547';
      context.setLineDash([5, 4]);
      context.lineWidth = 2;
      context.strokeRect(x + 8, y + 8, s - 16, s - 16);
      context.setLineDash([]);
      context.strokeStyle = '#8a6b3f';
      context.beginPath();
      context.moveTo(x + 10, y + s - 10); context.lineTo(x + s - 10, y + 10);
      context.moveTo(x + s - 10, y + s - 10); context.lineTo(x + 10, y + 10);
      context.stroke();
      context.fillStyle = '#232a22';
      context.fillRect(x + 6, y + s - 16, s - 12, 9);
      context.fillStyle = PALETTE.gold;
      context.fillRect(x + 7, y + s - 15, (s - 14) * b.built, 7);
      text(`${Math.round(b.built * 100)}%`, cx, y + s - 18, 9, PALETTE.text, 'center', true);
      context.globalAlpha = 1;
      return;
    }
    context.fillStyle = def.color;
    context.fillRect(x + 8, y + 20, s - 16, s - 24);
    context.fillStyle = def.roof;
    context.beginPath(); context.moveTo(x + 4, y + 22); context.lineTo(cx, y + 4); context.lineTo(x + s - 4, y + 22); context.closePath(); context.fill();
    if (b.type === 'farm') {
      context.fillStyle = '#8fce62';
      for (let i = 0; i < 3; i += 1) {
        context.beginPath(); context.arc(x + 16 + i * 14, y + 38, 6, 0, Math.PI * 2); context.fill();
      }
    } else if (b.type === 'well') {
      context.fillStyle = '#3a4a52';
      context.beginPath(); context.arc(cx, y + 38, 12, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#5b8fb0';
      context.beginPath(); context.arc(cx, y + 38, 8, 0, Math.PI * 2); context.fill();
    } else if (b.type === 'market') {
      context.fillStyle = '#f2efe4';
      context.fillRect(x + 8, y + 12, s - 16, 10);
      context.fillStyle = '#e5534b';
      for (let i = 0; i < 4; i += 1) context.fillRect(x + 8 + i * 11, y + 12, 6, 10);
    } else {
      context.fillStyle = '#2c2418';
      context.fillRect(cx - 6, y + 36, 12, 14);
    }
    context.fillStyle = '#2c2418';
    text(def.name.toUpperCase(), cx, y + s - 3, 9, PALETTE.text, 'center', true);
    if (b.workerId !== null) {
      context.fillStyle = PALETTE.gold;
      context.beginPath(); context.arc(x + s - 10, y + 10, 5, 0, Math.PI * 2); context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawColonist(c, selected) {
    const bobY = c.state === 'work' || c.state === 'build' ? Math.sin(c.bob) * 2 : Math.sin(c.bob) * 1;
    const y = c.y + bobY;
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath(); context.ellipse(c.x, c.y + 12, 10, 4, 0, 0, Math.PI * 2); context.fill();
    if (selected) {
      context.strokeStyle = PALETTE.selected;
      context.lineWidth = 2;
      context.beginPath(); context.arc(c.x, y, 16, 0, Math.PI * 2); context.stroke();
    }
    context.fillStyle = JOB_COLORS[c.job] ?? JOB_COLORS.idle;
    context.beginPath(); context.arc(c.x, y, 11, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#f2d8b0';
    context.beginPath(); context.arc(c.x, y - 2, 7, 0, Math.PI * 2); context.fill();
    context.fillStyle = JOB_COLORS[c.job] ?? JOB_COLORS.idle;
    context.fillRect(c.x - 7, y - 10, 14, 4);
    if (c.state === 'work' || c.state === 'build') {
      const swing = Math.sin(c.bob * 2) * 0.5;
      context.strokeStyle = '#d9c9a8';
      context.lineWidth = 2;
      context.beginPath(); context.moveTo(c.x + 10, y); context.lineTo(c.x + 16, y - 8 + swing * 8); context.stroke();
    }
    if (c.carry) {
      context.fillStyle = c.carry === 'wood' ? PALETTE.wood : c.carry === 'stone' ? PALETTE.stone : c.carry === 'food' ? PALETTE.food : PALETTE.gold;
      context.fillRect(c.x + 8, y - 18, 9, 9);
      context.strokeStyle = 'rgba(0,0,0,0.4)';
      context.strokeRect(c.x + 8, y - 18, 9, 9);
    }
    context.font = `700 11px ${FONT}`;
    context.textAlign = 'center';
    context.lineWidth = 3;
    context.strokeStyle = 'rgba(0,0,0,0.75)';
    context.strokeText(c.name, c.x, y - 16);
    context.fillStyle = '#ffffff';
    context.fillText(c.name, c.x, y - 16);
    context.font = `10px ${FONT}`;
    context.strokeText(JOB_LABELS[c.job] ?? c.job, c.x, y + 24);
    context.fillStyle = '#d8e0d0';
    context.fillText(JOB_LABELS[c.job] ?? c.job, c.x, y + 24);
    if (c.hunger > 0) {
      context.font = `700 11px ${FONT}`;
      context.fillStyle = '#ff8a7a';
      context.fillText('!', c.x + 14, y - 14);
    }
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD.height);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, HUD.height - 2, FIELD.width, 2);
    text('EMBERFALL', 14, 24, 20, PALETTE.text, 'left', true);
    text('COLONY', 14, 44, 12, PALETTE.muted, 'left', true);
    const r = state.resources;
    const popCapValue = 4 + state.buildings.filter((b) => b.type === 'house' && b.built >= 1).length * 4;
    const pills = [
      ['WOOD', r.wood, PALETTE.wood],
      ['STONE', r.stone, PALETTE.stone],
      ['FOOD', r.food, PALETTE.food],
      ['GOLD', r.gold, PALETTE.gold],
      ['POP', `${state.colonists.length}/${popCapValue}`, '#f2efe4'],
    ];
    let px = 190;
    context.textBaseline = 'alphabetic';
    for (const [label, value, color] of pills) {
      const w = 104;
      pill(px, 10, w, 36, '#1a201a', '#3a463a');
      context.fillStyle = color;
      context.beginPath(); context.arc(px + 14, 28, 6, 0, Math.PI * 2); context.fill();
      text(label, px + 26, 24, 10, PALETTE.muted, 'left', true);
      text(String(value), px + 26, 40, 15, PALETTE.text, 'left', true);
      px += w + 8;
    }
    text(`SCORE ${state.score}`, px + 4, 34, 16, PALETTE.gold, 'left', true);
    const dayX = FIELD.width - 300;
    text(`DAY ${state.day}`, dayX, 26, 18, PALETTE.text, 'left', true);
    text(`${seasonName(state.day).toUpperCase()} · ${clockText(state.timeOfDay)}`, dayX, 45, 13, PALETTE.muted, 'left');
    const speeds = ['II', '1x', '2x', '3x'];
    let sx = FIELD.width - 148;
    for (let i = 0; i < speeds.length; i += 1) {
      const active = (i === 0 && state.paused) || (i > 0 && !state.paused && state.speed === i);
      pill(sx, 12, 30, 32, active ? '#4a5a48' : '#1a201a', active ? PALETTE.gold : '#3a463a');
      text(speeds[i], sx + 15, 34, 13, active ? '#ffffff' : PALETTE.muted, 'center', true);
      sx += 34;
    }
  }

  function drawBuildMenu(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, HUD.height, MENU.width, FIELD.height - HUD.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(MENU.width - 2, HUD.height, 2, FIELD.height - HUD.height);
    text('BUILD', 12, HUD.height + 24, 15, PALETTE.text, 'left', true);
    text('click a card, then a tile', 12, HUD.height + 42, 11, PALETTE.muted, 'left');
    let y = HUD.height + 52;
    for (const type of BUILD_ORDER) {
      const def = BUILDINGS[type];
      const h = 78;
      const selected = state.selectedBuild === type;
      const afford = state.resources.wood >= def.wood && state.resources.stone >= def.stone;
      pill(8, y, MENU.width - 16, h, selected ? '#3d4a38' : '#232a22', selected ? PALETTE.gold : '#3a463a');
      context.fillStyle = def.color;
      context.fillRect(16, y + 10, 26, 26);
      context.fillStyle = def.roof;
      context.beginPath(); context.moveTo(14, y + 12); context.lineTo(29, y + 2); context.lineTo(44, y + 12); context.closePath(); context.fill();
      text(def.name, 50, y + 22, 14, PALETTE.text, 'left', true);
      text(`${def.wood}W  ${def.stone}S`, 50, y + 40, 12, afford ? PALETTE.gold : PALETTE.danger, 'left', true);
      text(def.desc, 16, y + 58, 11, PALETTE.muted, 'left');
      text(def.key, MENU.width - 24, y + 22, 13, PALETTE.muted, 'right', true);
      y += h + 6;
    }
    text('Goal: survive 30 days.', 12, FIELD.height - 34, 11, PALETTE.muted, 'left');
    text('P pause · F speed · M mute', 12, FIELD.height - 16, 11, PALETTE.muted, 'left');
  }

  function drawGhost(state) {
    const g = state.ghost;
    if (!g || !state.selectedBuild) return;
    const x = MAP.x + g.col * MAP.tile;
    const y = MAP.y + g.row * MAP.tile;
    const def = BUILDINGS[state.selectedBuild];
    context.globalAlpha = 0.55;
    context.fillStyle = g.valid ? def.color : PALETTE.danger;
    context.fillRect(x + 8, y + 8, MAP.tile - 16, MAP.tile - 16);
    context.globalAlpha = 1;
    context.strokeStyle = g.valid ? PALETTE.ok : PALETTE.danger;
    context.lineWidth = 2.5;
    context.strokeRect(x + 2, y + 2, MAP.tile - 4, MAP.tile - 4);
    pill(x - 10, y - 26, 82, 20, '#232a22', g.valid ? PALETTE.ok : PALETTE.danger);
    text(g.valid ? `${def.name} · ${def.wood}W ${def.stone}S` : 'Cannot build here', x + 31, y - 12, 11, '#ffffff', 'center', true);
  }

  function drawSelectedInfo(state) {
    const c = state.colonists.find((x) => x.id === state.selectedColonist);
    if (!c) return;
    const x = MAP.x + 10;
    const y = FIELD.height - 92;
    pill(x, y, 300, 80, 'rgba(35,42,34,0.94)', PALETTE.gold);
    text(`${c.name} — ${JOB_LABELS[c.job] ?? c.job}`, x + 14, y + 24, 15, PALETTE.text, 'left', true);
    text(`Doing: ${c.state}${c.hunger > 0 ? ` · Hungry ×${c.hunger}` : ' · Fed'}`, x + 14, y + 46, 12, PALETTE.muted, 'left');
    text('Click another settler or a tile to inspect it.', x + 14, y + 66, 11, PALETTE.muted, 'left');
  }

  function drawToast(state) {
    if (!state.toast || state.toastTimer <= 0) return;
    const msg = state.toast;
    context.font = `13px ${FONT}`;
    const w = context.measureText(msg).width + 28;
    const x = MAP.x + (FIELD.width - MAP.x - w) / 2;
    pill(x, MAP.y + 8, w, 28, 'rgba(35,42,34,0.92)', PALETTE.gold);
    text(msg, x + w / 2, MAP.y + 27, 13, PALETTE.text, 'center');
  }

  function drawNight(state) {
    if (state.timeOfDay > 0.72 || state.timeOfDay < 0.08) {
      context.fillStyle = 'rgba(10,16,40,0.28)';
      context.fillRect(MAP.x, MAP.y, FIELD.width - MAP.x, FIELD.height - MAP.y);
      text('Night — settlers rest at home', MAP.x + 16, MAP.y + 46, 13, '#cdd7ff', 'left');
    }
  }

  function drawField(state) {
    context.fillStyle = PALETTE.grassB;
    context.fillRect(MAP.x, MAP.y, FIELD.width - MAP.x, FIELD.height - MAP.y);
    for (let row = 0; row < MAP.rows; row += 1) {
      for (let col = 0; col < MAP.cols; col += 1) drawTile(state.tiles[row * MAP.cols + col], col, row);
    }
    for (const b of state.buildings) drawBuilding(b);
    drawGhost(state);
    const sorted = [...state.colonists].sort((a, b) => a.y - b.y);
    for (const c of sorted) drawColonist(c, state.selectedColonist === c.id);
    for (const f of state.floaters) {
      context.globalAlpha = Math.max(0, Math.min(1, f.timer));
      text(f.text, f.x, f.y, 12, f.color, 'center', true);
      context.globalAlpha = 1;
    }
    drawNight(state);
    drawSelectedInfo(state);
    drawToast(state);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    pill(x, y, width, height, 'rgba(35,42,34,0.97)', accent ?? PALETTE.panelEdge);
    text(title, FIELD.width / 2, y + 62, 40, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) text(lines[i], FIELD.width / 2, y + 108 + i * 30, 17, PALETTE.muted, 'center');
    text(prompt, FIELD.width / 2, y + height - 28, 18, PALETTE.gold, 'center', true);
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';
    drawField(state);
    drawHud(state);
    drawBuildMenu(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFALL COLONY', [
        'Found a settlement in the emberwood valley.',
        'Raise houses, camps, farms and workshops.',
        'Keep every named settler fed — survive 30 days.',
        `Best score: ${best}`,
      ], 'Click or press Space to found your colony', PALETTE.gold);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The valley waits for you.', `Day ${state.day} · ${seasonName(state.day)} · Score ${state.score}`], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('Season’s End', [
        state.overReason,
        `Score ${state.score} · Best ${Math.max(best, state.score)}`,
        `Buildings raised ${state.stats.built} · Harvests ${state.stats.harvests} · Settlers lost ${state.stats.lost}`,
      ], 'Press Space or click to found a new colony', PALETTE.gold);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
