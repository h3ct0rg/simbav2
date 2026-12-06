'use strict';
// ============================================================
//  1) La elección con el Lobo de las Nieves (al vencerlo en 4-4)
//     El lobo queda agotado: "Solo quería algo de comer...".
//     · DAR la mitad de los pescados → llegan sus 2 cachorros, comparten y se van juntos.
//       Mamá recibe menos pescados (menos estrellas), pero se desbloquea el logro
//       "Corazón generoso" y la familia de lobos aparece en la ventana del final.
//     · NO DAR → el lobo se aleja solo, triste.
//  2) El final: Simba y mamá corren a una casita navideña, entran por la puerta
//     (transición de fuera a dentro) y se echan, calentitos, bajo el gran árbol. Créditos.
// ============================================================

// ---------- 1) La elección ----------
let choice = null;
function worldFishBank() { // pescados que Simba lleva para mamá: este nivel + la mejor marca de los otros 3
  const others = LV.world.levels.filter(l => l.id !== LV.id);
  return fishCount + others.reduce((s, l) => s + levelStats(l.id).fish, 0);
}
function startWolfChoice() {
  state = 'choice'; player.vx = 0; msgT = 0;
  boss.state = 'choice'; boss.lieT = 9; boss.vx = 0;
  boss.y = MAIN.groundRow * TS - boss.h;
  acorns = []; waves = [];
  for (const ic of MAIN.icicleObjs || []) if (ic.arena && ic.st !== 'hang') { ic.st = 'hang'; ic.y = ic.y0; ic.grow = 1; }
  const bank = worldFishBank();
  choice = { phase: 'walk', t: 0, sel: 0, bank, give: Math.floor(bank / 2), flying: [], cubs: [], sent: 0, landed: 0, ach: 0, hearts: 0 };
}
function choiceOptions() { return [{ id: 'give', disabled: choice.give <= 0 }, { id: 'keep' }]; }
function choiceKey(code) {
  if (!choice || choice.phase !== 'ask') return;
  if (['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'].includes(code)) { choice.sel = 0; SFX.move(); }
  else if (['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'].includes(code)) { choice.sel = 1; SFX.move(); }
  else if (['Enter', 'Space', 'KeyZ', 'KeyK'].includes(code)) pickChoice(choice.sel);
}
function choicePointer(clientX, clientY) {
  const h = hitAt(toCanvas(clientX, clientY));
  if (h && h.zone === 'choice' && choice && choice.phase === 'ask') { choice.sel = h.idx; pickChoice(h.idx); }
}
function pickChoice(i) {
  const opt = choiceOptions()[i];
  if (opt.disabled) { SFX.backSnd(); return; }
  SFX.select();
  // solo la PRIMERA elección de la partida cuenta (y queda fija)
  if (!SAVE.choice) { SAVE.choice = opt.id; recordChoice(opt.id, SAVE.runId); writeSave(); }
  applyChoice(opt.id);
}
function applyChoice(id) {
  choice.t = 0;
  if (id === 'give') { choice.phase = 'give'; choice.gave = true; }
  else { choice.phase = 'keep'; choice.gave = false; boss.state = 'sadwalk'; boss.dir = -1; boss.animT = 0; flash(t('wolf_alone'), 3); SFX.whimper(); }
}
const wolfMouth = () => ({ x: boss.x + boss.w / 2 + boss.dir * 30, y: boss.y + 18 });
function updateChoice(dt) {
  const C = choice, b = boss, p = player;
  C.t += dt; b.animT += dt;
  b.dark = lerp(b.dark || 0, 0, Math.min(1, dt * 1.5)); // amaina la ventisca: vuelve la luz
  // Simba se acerca al lobo y se queda mirándolo
  const want = b.x + b.w / 2 - (p.x + p.w / 2) > 0 ? b.x - 70 - p.w : b.x + b.w + 70;
  if (C.phase === 'walk' || C.phase === 'sad') {
    const d = want - p.x;
    p.vx = Math.abs(d) > 4 ? Math.sign(d) * 110 : 0;
    p.facing = Math.sign(b.x - p.x) || 1;
  } else p.vx = 0;
  p.vy = Math.min(p.vy + GRAV * dt, MAXFALL);
  moveX(p, p.vx * dt); moveY(p, p.vy * dt);
  p.animT += dt;
  b.dir = p.x < b.x ? -1 : 1;

  if (C.phase === 'walk' && (Math.abs(want - p.x) <= 4 || C.t > 2.5)) { C.phase = 'sad'; C.t = 0; SFX.whimper(); }
  else if (C.phase === 'sad' && C.t > 1 + t('wolf_hungry').length / 22 + 1) {
    if (SAVE.choice) { flash(t('choice_locked'), 2.6); applyChoice(SAVE.choice); } // esta partida ya decidió: se repite
    else { C.phase = 'ask'; C.t = 0; C.sel = C.give > 0 ? 0 : 1; }
  }
  else if (C.phase === 'give') { // los pescados vuelan de Simba al lobo
    const visual = Math.min(C.give, 24);
    if (C.sent < visual && C.t > C.sent * Math.min(0.18, 3 / visual)) {
      C.sent++;
      const m = wolfMouth();
      C.flying.push({ x0: p.x + p.w / 2, y0: p.y + 4, x1: m.x, y1: m.y, t: 0, dur: 0.5 });
    }
    if (C.sent >= visual && !C.flying.length) {
      C.phase = 'thank'; C.t = 0; b.state = 'sit'; SFX.grow(); flash(t('wolf_thanks'), 2.2);
      heartBurst(b.x + b.w / 2, b.y - 10); heartBurst(b.x + b.w / 2, b.y - 10);
    }
  } else if (C.phase === 'thank' && C.t > 1.6) { // llegan sus dos cachorros por la izquierda
    C.phase = 'cubs'; C.t = 0;
    setArenaWall(arena.left, false);
    const x0 = (arena.left - 3) * TS;
    C.cubs = [0, 1].map(i => ({ x: x0 - i * 46, y: MAIN.groundRow * TS, vx: 150, animT: i * 0.3, stop: b.x - 46 - i * 34 }));
    SFX.squeak();
  } else if (C.phase === 'cubs') {
    b.dir = -1;
    let all = true;
    for (const c of C.cubs) { if (c.x < c.stop) { c.x = Math.min(c.stop, c.x + c.vx * dt); all = false; } c.animT += dt; }
    if (all) { C.phase = 'share'; C.t = 0; C.shared = 0; }
  } else if (C.phase === 'share') { // el lobo reparte los pescados entre sus cachorros
    b.dir = -1;
    if (C.shared < 6 && C.t > C.shared * 0.3) {
      const c = C.cubs[C.shared % 2], m = wolfMouth();
      C.flying.push({ x0: m.x, y0: m.y, x1: c.x, y1: c.y - 18, t: 0, dur: 0.45 });
      C.shared++;
    }
    if (Math.random() < dt * 3) heartBurst(C.cubs[0].x + 20, C.cubs[0].y - 30);
    if (C.t > 0.6 && !C.ach && !(SAVE.achievements || {}).generous) { C.ach = 0.001; SFX.achieve(); SAVE.achievements = Object.assign(SAVE.achievements || {}, { generous: true }); writeSave(); }
    if (C.t > 3.2) { C.phase = 'leave'; C.t = 0; b.state = 'leave'; }
  } else if (C.phase === 'leave') { // se van los tres juntos
    b.dir = -1; b.x -= 150 * dt;
    for (const c of C.cubs) { c.x -= 150 * dt; c.animT += dt; }
    if (b.x < (arena.left - 14) * TS) finishChoice();
  } else if (C.phase === 'keep') { // se levanta y se aleja despacio, solo
    b.dir = -1; b.x -= 46 * dt;
    if (C.t > 0.6) setArenaWall(arena.left, false);
    if (b.x < (arena.left - 10) * TS) finishChoice();
  }
  if (C.ach) C.ach += dt;
  for (const f of C.flying) {
    f.t += dt;
    if (f.t >= f.dur) { f.done = true; SFX.nom(C.landed++); puff(f.x1, f.y1, 4, '#ffd23f', 30, 30, 0.3, 2); }
  }
  C.flying = C.flying.filter(f => !f.done);
  updateParticles(dt);
  updateAmbient(dt, curSeason());
  updateCamera(dt);
}
function finishChoice() {
  const C = choice;
  wolfGift = C.gave ? C.give : 0;
  SAVE.wolfFed = SAVE.choice === 'give'; // decide si la familia de lobos aparece en la ventana del final
  writeSave();
  boss.state = 'gone';
  setArenaWall(arena.left, false); setArenaWall(arena.right, false);
  arena.done = true; waves = [];
  choice = null; state = 'play'; SFX.check();
}
function drawChoice() {
  const C = choice, cx = Math.round(camX), cy = Math.round(camY);
  if (!C) return;
  // cachorros
  for (const c of C.cubs) {
    const run = anim(A.cub, 'run'), idle = anim(A.cub, 'idle');
    const moving = C.phase === 'cubs' && c.x < c.stop || C.phase === 'leave';
    const f = moving && run ? frameAt(run, c.animT, 12) : idle ? idle.frames[0] : null;
    const goingLeft = C.phase === 'leave';
    groundShadow(c.x - cx, c.y - cy - 1, 14);
    if (!drawFrame(f, c.x - cx, c.y - cy + 2, goingLeft, 1, 1)) {
      ctx.fillStyle = '#c9d4e0'; ctx.fillRect(Math.round(c.x - cx - 14), Math.round(c.y - cy - 20), 28, 20);
    }
  }
  for (const f of C.flying) { // pescados en arco
    const u = clamp(f.t / f.dur, 0, 1);
    drawFish({ x: lerp(f.x0, f.x1, u) - 8, y: lerp(f.y0, f.y1, u) - Math.sin(u * Math.PI) * 40 - 7, t: 0, taken: false }, cx, cy);
  }
  // globo de diálogo del lobo
  if (C.phase === 'sad' || C.phase === 'ask') {
    const line = t('wolf_hungry'), shown = line.slice(0, Math.floor((C.phase === 'ask' ? 99 : C.t) * 22));
    const bw = 280, bh = 30, bx = clamp(boss.x + boss.w / 2 - cx - bw / 2, 8, VW - bw - 8), by = boss.y - cy - 40;
    pixRect(bx - 3, by - 3, bw + 6, bh + 6, '#1b1b2f'); pixRect(bx, by, bw, bh, '#ffffff');
    const tx = boss.x + boss.w / 2 - cx;
    ctx.fillStyle = '#1b1b2f'; ctx.beginPath(); ctx.moveTo(tx - 8, by + bh + 2); ctx.lineTo(tx + 8, by + bh + 2); ctx.lineTo(tx, by + bh + 13); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(tx - 5, by + bh); ctx.lineTo(tx + 5, by + bh); ctx.lineTo(tx, by + bh + 8); ctx.fill();
    ctx.font = 'bold 8px "Press Start 2P", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1b1b2f';
    ctx.fillText(shown, bx + 12, by + bh / 2 + 1);
    // lagrimita
    const ty = boss.y - cy + 16 + (C.t * 30) % 14;
    ctx.fillStyle = '#8fd3ff'; ctx.fillRect(Math.round(tx + boss.dir * 26), Math.round(ty), 2, 3);
  }
  if (C.phase === 'ask') { // las dos opciones
    const pw = 420, ph = 108, px = VW / 2 - pw / 2, py = 40; // arriba: el lobo y Simba se siguen viendo
    panel(px, py, pw, ph);
    text(t('choice_title'), VW / 2, py + 16, 9, '#ffb3d1');
    choiceOptions().forEach((o, i) => {
      const y = py + 32 + i * 34, sel = C.sel === i, x = px + 24, w = pw - 48, h = 24;
      pixRect(x - 3, y - 3, w + 6, h + 6, '#1b1b2f');
      pixRect(x, y, w, h, o.disabled ? '#3a3a4a' : sel ? '#ff8fb8' : '#3a3d7a');
      const label = o.id === 'give' ? `${t('choice_give')} (${C.give})` : t('choice_keep');
      text(label, VW / 2 + (o.id === 'give' ? 12 : 0), y + h / 2 + 1, 8, o.disabled ? '#8a8aa0' : '#ffffff');
      if (o.id === 'give') drawFish({ x: x + 6, y: y + h / 2 - 7, t: 0, taken: false }, 0, 0);
      hitRects.push({ x: x - 3, y: y - 3, w: w + 6, h: h + 6, idx: i, zone: 'choice' });
    });
    text(C.give > 0 ? t('choice_give_note') : t('choice_none'), VW / 2, py + ph - 8, 6, '#c7cbe8');
  }
  if (C.ach) drawAchievement(C.ach);
}
// Cartel de logro que baja desde arriba
function drawAchievement(t0) {
  const k = clamp(t0 * 3, 0, 1) * clamp((5 - t0) * 2, 0, 1);
  if (k <= 0) return;
  const w = 250, h = 40, x = VW / 2 - w / 2, y = -h + k * (h + 52);
  panel(x, y, w, h);
  drawHeart(x + 24, y + 12, 1.8, '#ff6b9a');
  text(t('ach_title'), x + 48, y + 13, 8, '#ffd23f', 'left');
  text(t('ach_generous'), x + 48, y + 28, 9, '#ffffff', 'left');
}

// ---------- 2) El final ----------
// Coordenadas dentro de las imágenes HD (house 130x140 recortada, interior 688x384)
const HOUSE_SCALE = 1.7, HOUSE_X = 470, HOUSE_GROUND = 312;
const HOUSE_DOOR = { x: 65, y: 130, w: 24, h: 45 }; // puerta: centro abajo, ancho y alto (en la imagen)
const HOUSE_CHIMNEY = { x: 100, y: 22 };            // boca de la chimenea
const HOUSE_BASE = 7;                               // px de nieve bajo la línea del suelo
const houseRect = () => {
  const w = ok(A.house) ? A.house.naturalWidth : 150, h = ok(A.house) ? A.house.naturalHeight : 139;
  return { x: HOUSE_X - w / 2 * HOUSE_SCALE, y: HOUSE_GROUND - (h - HOUSE_BASE) * HOUSE_SCALE, w: w * HOUSE_SCALE, h: h * HOUSE_SCALE };
};
const INTERIOR = {
  fire: { x: 124, y: 250, w: 76, h: 50 },    // hueco de la chimenea (fuego)
  star: { x: 499, y: 37 },                   // estrella de la punta del árbol
  tree: { x: 400, y: 40, w: 210, h: 260 },   // zona de las luces del árbol
  floor: 360,                                // altura del suelo (sobre la alfombra)
  spot: 330,                                 // donde se echan, en la alfombra junto al árbol
};
let ending = null;
function startEnding() {
  state = 'ending'; ambient = [];
  ending = { phase: 'outside', t: 0, total: 0, simX: -40, momX: -150, enterK: 0, white: 0, credY: VH + 20, flakes: [], stats: undefined, bars: 0 };
  SAVE.gameDone = true; writeSave(); // en esta partida el jefe final ya no se puede repetir
  const E = ending;
  fetchChoiceStats().then(s => { E.stats = s; }); // lo que eligieron los demás (se ve al final)
  SFX.jingle();
}
function endingPress() {
  if (!ending) return;
  if (ending.phase === 'lie' && ending.t > 2) { ending.phase = 'memories'; ending.t = 0; }
  else if (ending.phase === 'memories' && ending.t > 1.5) { ending.phase = 'credits'; ending.t = 0; }
  else if (ending.phase === 'credits') ending.fast = true;
  else if (ending.phase === 'end' && ending.t > 0.8) { ending = null; openMap(levelNodeIndex(LV), levelNodeIndex(LV)); }
}
const houseDoorScreen = () => { const r = houseRect(); return { x: r.x + HOUSE_DOOR.x * HOUSE_SCALE, y: r.y + HOUSE_DOOR.y * HOUSE_SCALE }; };
function updateEnding(dt) {
  const E = ending;
  E.t += dt; E.total += dt;
  E.bars = Math.min(1, E.bars + dt * 0.8); // franjas de cine
  // nieve suave en toda la escena
  if (E.flakes.length < 90) E.flakes.push({ x: Math.random() * VW, y: -6, vy: 14 + Math.random() * 26, ph: Math.random() * 6, s: Math.random() < 0.2 ? 3 : Math.random() < 0.5 ? 2 : 1 });
  for (const f of E.flakes) { f.y += f.vy * dt; f.ph += dt * 1.5; f.x += Math.sin(f.ph) * 10 * dt; }
  E.flakes = E.flakes.filter(f => f.y < VH + 6);
  const door = houseDoorScreen();
  if (E.phase === 'outside') {
    // caminan despacio hacia la casita; Simba se adelanta y se detiene a esperar a mamá
    E.simX = Math.min(door.x - 54, E.simX + 70 * dt);
    E.momX = Math.min(door.x - 118, E.momX + 70 * dt);
    if (E.simX >= door.x - 54 && E.momX >= door.x - 118) { E.phase = 'reunite'; E.t = 0; }
  } else if (E.phase === 'reunite') { // se miran, se acercan y se tocan la nariz: corazones
    if (E.t < 3.4) E.momX = Math.min(door.x - 84, E.momX + 30 * dt); // mamá se acerca a Simba
    if (E.t > 1.0 && !E.nose) { E.nose = true; SFX.grow(); for (let i = 0; i < 4; i++) E.hearts = (E.hearts || []).concat([{ x: E.simX - 22 + (Math.random() - 0.5) * 26, y: HOUSE_GROUND - 52, t: -i * 0.25, out: true }]); }
    if (E.t > 1.4) E.enterK = Math.min(1, E.enterK + dt * 1.2); // la puerta se abre: luz cálida
    if (E.t > 3.4) { E.simX = Math.min(door.x, E.simX + 70 * dt); E.momX = Math.min(door.x, E.momX + 70 * dt); }
    if (E.momX >= door.x - 1) { E.phase = 'zoom'; E.t = 0; SFX.door(); }
  } else if (E.phase === 'zoom') { // la cámara entra por la puerta: luz cálida que llena la pantalla
    E.white = clamp(E.t / 1.3, 0, 1);
    if (E.t > 1.5) { E.phase = 'inside'; E.t = 0; E.simX = 20; E.momX = -30; }
  } else if (E.phase === 'inside') {
    E.white = clamp(1 - E.t / 0.8, 0, 1);
    const spot = endSpot();
    E.simX = Math.min(spot.sim, E.simX + 85 * dt);
    E.momX = Math.min(spot.mom, E.momX + 85 * dt);
    if (E.simX >= spot.sim && E.momX >= spot.mom && E.t > 1.5) { E.phase = 'lie'; E.t = 0; SFX.grow(); }
  } else if (E.phase === 'lie') {
    if (Math.random() < dt * 0.8) E.heart = 1;
    if (E.t > 11) { E.phase = 'memories'; E.t = 0; }
  } else if (E.phase === 'memories') { // recuerdos del viaje, uno por estación
    if (E.t > MEMORY_TIME * memoryList().length + 2.5) { E.phase = 'credits'; E.t = 0; }
  } else if (E.phase === 'credits') {
    E.credY -= dt * (E.fast ? 120 : 26);
    if (E.credY < -creditLines().length * 18 - 20) { E.phase = 'end'; E.t = 0; }
  }
  if (E.heart) { E.heart = 0; E.hearts = (E.hearts || []).concat([{ x: endSpot().x + (Math.random() - 0.5) * 50, y: INTERIOR_FLOOR() - 70, t: 0 }]); }
  for (const h of E.hearts || []) h.t += dt;
  if (E.hearts) E.hearts = E.hearts.filter(h => h.t < 2.4);
}
const INT_W = () => (ok(A.interior) ? A.interior.naturalWidth : 688), INT_H = () => (ok(A.interior) ? A.interior.naturalHeight : 384);
const INTERIOR_SCALE = () => Math.max(VW / INT_W(), VH / INT_H());
const INTERIOR_OX = () => Math.round((VW - INT_W() * INTERIOR_SCALE()) / 2);
const INTERIOR_OY = () => Math.round((VH - INT_H() * INTERIOR_SCALE()) / 2);
const INTERIOR_FLOOR = () => INTERIOR_OY() + INTERIOR.floor * INTERIOR_SCALE();
const endSpot = () => { const sc = INTERIOR_SCALE(), x = INTERIOR_OX() + INTERIOR.spot * sc; return { x, sim: x - 30, mom: x + 26 }; };

// ---- Narración (frases cortas que aparecen y se desvanecen en la franja de abajo) ----
const NARRATION = {
  es: { outside: 'Después de cruzar cuatro estaciones...', reunite: '...Simba y mamá por fin estaban juntos.',
    lie1: 'Afuera nevaba. Adentro, todo era calor.', lie2: 'Y esa noche, Simba durmió sin miedo, junto a mamá.',
    memories: 'Recuerdos del viaje', wolves: 'Nuevos amigos',
    seasons: ['Primavera', 'Verano', 'Otoño', 'Invierno'] },
  en: { outside: 'After crossing four seasons...', reunite: '...Simba and Mom were finally together.',
    lie1: 'Outside it snowed. Inside, all was warm.', lie2: 'And that night, Simba slept without fear, next to Mom.',
    memories: 'Memories of the journey', wolves: 'New friends',
    seasons: ['Spring', 'Summer', 'Autumn', 'Winter'] },
};
const nar = k => (NARRATION[SETTINGS.lang] || NARRATION.es)[k];
function narrationLine(E) {
  if (E.phase === 'outside') return [nar('outside'), E.t, 99];
  if (E.phase === 'reunite') return [nar('reunite'), E.t, 99];
  if (E.phase === 'lie') return E.t < 5.2 ? [nar('lie1'), E.t - 0.8, 5.2 - E.t] : [nar('lie2'), E.t - 5.6, 11 - E.t];
  return null;
}
function drawNarration(E) {
  const n = narrationLine(E);
  if (!n) return;
  const [str, tin, tout] = n, a = clamp(Math.min(tin * 1.2, tout * 1.5), 0, 1);
  if (a <= 0) return;
  ctx.globalAlpha = a;
  text(str, VW / 2, VH - 17, 8, '#fff3d6');
  ctx.globalAlpha = 1;
}
function drawCinemaBars(E) { // franjas negras arriba y abajo, como en el cine
  const h = Math.round(30 * E.bars);
  ctx.fillStyle = '#05040a'; ctx.fillRect(0, 0, VW, h); ctx.fillRect(0, VH - h, VW, h);
}
// ---- Recuerdos: una foto de cada estación (y de los lobos, si Simba fue generoso) ----
const MEMORY_TIME = 1.9;
function memoryList() {
  const seasons = nar('seasons'), out = [A.bg, A.bgSummer, A.bgAutumn, A.bgWinter].map((im, i) => ({ im, cap: seasons[i] }));
  if (SAVE.wolfFed) out.push({ wolves: true, cap: nar('wolves') });
  return out;
}
function drawMemories(E) {
  ctx.fillStyle = `rgba(12,8,20,${clamp(E.t / 1.2, 0, 0.72)})`; ctx.fillRect(0, 0, VW, VH);
  const list = memoryList(), n = list.length, fw = 120, fh = 84;
  ctx.globalAlpha = clamp(E.t * 1.5, 0, 1);
  text(nar('memories'), VW / 2, 46, 12, '#ffb3d1');
  ctx.globalAlpha = 1;
  list.forEach((m, i) => {
    const t0 = 0.6 + i * MEMORY_TIME, k = clamp((E.t - t0) / 0.6, 0, 1);
    if (k <= 0) return;
    const col = i % 3, row = Math.floor(i / 3), perRow = Math.min(3, n - row * 3);
    const cx = VW / 2 + (col - (perRow - 1) / 2) * 164, cy = 112 + row * 122;
    const rot = ((i * 37) % 7 - 3) * 0.025, drop = (1 - k) * -30;
    ctx.save(); ctx.translate(cx, cy + drop); ctx.rotate(rot); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-fw / 2 - 6 + 4, -fh / 2 - 6 + 5, fw + 12, fh + 30); // sombra
    ctx.fillStyle = '#f7f2e8'; ctx.fillRect(-fw / 2 - 6, -fh / 2 - 6, fw + 12, fh + 30);       // marco de foto
    if (m.wolves) {
      ctx.fillStyle = '#26304f'; ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      ctx.save(); ctx.beginPath(); ctx.rect(-fw / 2, -fh / 2, fw, fh); ctx.clip();
      const bg = A.bgWinter, fam = A.windowWolves;
      ctx.imageSmoothingEnabled = true;
      if (ok(bg)) { const s = fh / bg.naturalHeight, sw = fw / s; ctx.drawImage(bg, (bg.naturalWidth - sw) / 2, 0, sw, bg.naturalHeight, -fw / 2, -fh / 2, fw, fh); }
      if (ok(fam)) { const s = 0.6; ctx.drawImage(fam, -80 * s, fh / 2 - 154 * s, 160 * s, 160 * s); } // retrato de familia
      else { const w = anim(A.wolf, 'idle'); if (w) drawFrame(w.frames[0], 8, fh / 2 - 4, true, 0.62, 0.62); }
      ctx.imageSmoothingEnabled = false;
      ctx.restore();
    } else if (ok(m.im)) {
      const s = fh / m.im.naturalHeight, sw = fw / s; // recorte centrado de la estación
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(m.im, (m.im.naturalWidth - sw) / 2, 0, sw, m.im.naturalHeight, -fw / 2, -fh / 2, fw, fh);
      ctx.imageSmoothingEnabled = false;
    }
    ctx.font = 'bold 8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4a3a5a'; ctx.fillText(m.cap, 0, fh / 2 + 12);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
}

function creditLines() {
  const es = SETTINGS.lang !== 'en';
  const stars = totalStars(), max = ALL_LEVELS.length * 3, gen = SAVE.achievements && SAVE.achievements.generous;
  return [
    ['SIMBA', 20, '#ffffff'], [es ? 'el camino a casa' : 'the way home', 10, '#ffb3d1'], ['', 10],
    [es ? 'Una aventura en cuatro estaciones' : 'An adventure in four seasons', 8, '#fff3b0'], ['', 8],
    [es ? 'MÚSICA' : 'MUSIC', 8, '#7cf2c4'], [es ? 'Villancicos tradicionales en chiptune' : 'Traditional carols in chiptune', 8, '#ffffff'],
    ['Jingle Bells · ' + (es ? 'Noche de paz' : 'Silent Night'), 7, '#c7cbe8'], ['', 8],
    [es ? 'DESARROLLADO POR' : 'DEVELOPED BY', 8, '#7cf2c4'], ['Just Hector', 10, '#ffffff'], ['', 8],
    [es ? 'PROTAGONISTAS' : 'STARRING', 8, '#7cf2c4'], ['Simba · ' + (es ? 'Mamá' : 'Mom'), 8, '#ffffff'],
    ['Bruto · Don Pinzas · Doña Bellota', 7, '#c7cbe8'], [es ? 'y el Lobo de las Nieves' : 'and the Snow Wolf', 7, '#c7cbe8'], ['', 10],
    [(es ? 'Estrellas: ' : 'Stars: ') + stars + ' / ' + max, 9, '#ffd23f'],
    gen ? [(es ? 'Logro: ' : 'Achievement: ') + t('ach_generous'), 8, '#ff9ec0'] : ['', 8], ['', 12],
    [es ? '¡Gracias por jugar!' : 'Thanks for playing!', 11, '#ffffff'],
  ];
}

function drawEnding() {
  const E = ending;
  if (!E) return;
  const out = E.phase === 'outside' || E.phase === 'reunite' || E.phase === 'zoom';
  if (out) drawEndOutside(E);
  else drawEndInside(E);
  for (const f of E.flakes) if (out) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s); }
  if (E.white > 0) { ctx.fillStyle = `rgba(255,236,190,${E.white})`; ctx.fillRect(0, 0, VW, VH); }
  if (E.phase === 'memories') drawMemories(E);
  if (E.phase === 'credits' || E.phase === 'end') drawCredits(E);
  else { drawCinemaBars(E); drawNarration(E); }
}
function drawEndOutside(E) {
  const door = houseDoorScreen();
  ctx.save();
  if (E.phase === 'zoom') { // se acerca a la puerta
    const u = Math.pow(clamp(E.t / 1.3, 0, 1), 2), z = 1 + u * 5;
    ctx.translate(lerp(door.x, VW / 2, u), lerp(door.y - 30, VH / 2, u)); ctx.scale(z, z); ctx.translate(-door.x, -(door.y - 30));
  }
  // cielo y montañas
  const bg = A.bgWinter;
  ctx.fillStyle = '#2a2050'; ctx.fillRect(0, 0, VW, VH);
  if (ok(bg)) { const s = VH / bg.naturalHeight; ctx.drawImage(bg, Math.round((VW - bg.naturalWidth * s) / 2), 0, Math.ceil(bg.naturalWidth * s), VH); }
  drawStarsTwinkle();
  drawVillage(0, HOUSE_GROUND - 6);
  // suelo nevado
  const g = ctx.createLinearGradient(0, HOUSE_GROUND - 6, 0, VH);
  g.addColorStop(0, '#f4f8ff'); g.addColorStop(1, '#b9c9e8');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, VH);
  for (let x = 0; x <= VW; x += 16) ctx.lineTo(x, HOUSE_GROUND - 4 + Math.sin(x / 40) * 3);
  ctx.lineTo(VW, VH); ctx.fill();
  // decoración: árbol y faroles junto al camino
  drawFrame(A.xmasTree, 120, HOUSE_GROUND + 2, false, 1, 1);
  if (ok(A.xmasTree)) drawLights(S.xmas_tree_lights, 120 - Math.round(A.xmasTree.naturalWidth / 2), HOUSE_GROUND + 2 - A.xmasTree.naturalHeight, 1, menuT);
  drawFrame(A.lamp, 300, HOUSE_GROUND + 2, false, 0.9, 0.9);
  if (ok(A.lamp)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowDot(300, HOUSE_GROUND - A.lamp.naturalHeight * 0.9 + 12, '#ffd68c', 24); ctx.restore(); }
  drawFrame(A.gifts, 200, HOUSE_GROUND + 2, false, 0.8, 0.8);
  // la casita
  const hr = houseRect(), hx = hr.x, hy = hr.y;
  if (ok(A.house)) {
    ctx.imageSmoothingEnabled = true; // escala no entera: suave
    ctx.drawImage(A.house, Math.round(hx), Math.round(hy), Math.round(hr.w), Math.round(hr.h));
    ctx.imageSmoothingEnabled = false;
    drawLights(S.house_lights, hx, hy, HOUSE_SCALE, menuT);
  } else { ctx.fillStyle = '#8a4b2a'; ctx.fillRect(hx + 20, hy + 80, 200, 160); }
  // humo de la chimenea
  for (let k = 0; k < 6; k++) {
    const u = (menuT * 0.3 + k / 6) % 1;
    const sx = hx + HOUSE_CHIMNEY.x * HOUSE_SCALE + Math.sin(u * 6 + k) * 5 + u * 18, sy = hy + HOUSE_CHIMNEY.y * HOUSE_SCALE - u * 80;
    ctx.fillStyle = `rgba(230,230,240,${0.55 * (1 - u)})`;
    ctx.beginPath(); ctx.arc(sx, sy, 4 + u * 12, 0, Math.PI * 2); ctx.fill();
  }
  // la puerta se abre: luz cálida que sale de dentro
  if (E.enterK > 0 || E.phase === 'zoom') {
    const k = E.phase === 'zoom' ? 1 : E.enterK, dw = HOUSE_DOOR.w * HOUSE_SCALE, dh = HOUSE_DOOR.h * HOUSE_SCALE;
    ctx.fillStyle = `rgba(255,214,140,${0.9 * k})`; ctx.fillRect(Math.round(door.x - dw / 2), Math.round(door.y - dh), Math.round(dw * k), Math.round(dh));
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowDot(door.x, door.y - dh / 2, '#ffcf7a', 60 * k); ctx.restore();
  }
  // Simba y mamá corriendo hacia la casa
  const fade = x => clamp((door.x - x) / 30, 0, 1); // al cruzar la puerta se desvanecen
  const waiting = E.phase === 'reunite' && E.t < 3.4;
  const momWalks = E.phase !== 'reunite' || E.t < 1.0 || E.t >= 3.4;
  drawEndMom(E.momX, HOUSE_GROUND + 2, momWalks ? 'run' : 'idle', fade(E.momX) * (E.phase === 'zoom' ? 0 : 1));
  drawEndSimba(E.simX, HOUSE_GROUND + 2, waiting ? 'idle' : 'run', fade(E.simX) * (E.phase === 'zoom' ? 0 : 1), waiting); // Simba se da la vuelta a esperarla
  for (const h of E.hearts || []) if (h.out && h.t > 0) { ctx.globalAlpha = clamp(1 - h.t / 2.4, 0, 1); drawHeart(h.x, h.y - h.t * 22, 1.4, '#ff6b9a'); ctx.globalAlpha = 1; }
  ctx.restore();
}
function drawEndSimba(x, y, mode, alpha = 1, flip = false) {
  if (alpha <= 0.01) return;
  const run = anim(A.hero, 'run'), lying = anim(A.hero, 'lying'), idle = anim(A.hero, 'idle');
  groundShadow(x, y - 2, 20);
  if (mode === 'lie' && ok(A.heroLying)) { // echado: respira despacio
    drawFrame(A.heroLying, x, y + 2, false, 0.9, 0.9 * (1 + Math.sin(menuT * 2) * 0.015), alpha);
    return;
  }
  const f = mode === 'run' && run ? frameAt(run, menuT, 9) : mode === 'lie' && lying ? frameAt(lying, menuT, 5) : idle && frameAt(idle, menuT);
  drawFrame(f, x, y, flip, 1, 1, alpha);
}
function drawEndMom(x, y, mode, alpha = 1) {
  if (alpha <= 0.01) return;
  const idle = anim(A.mother, 'idle');
  groundShadow(x, y - 2, 24);
  if (mode === 'lie' && ok(A.momLying)) { drawFrame(A.momLying, x, y + 2, false, 0.85, 0.85, alpha); return; }
  const walk = anim(A.motherWalk, 'walk');
  const f = mode === 'run' && walk ? frameAt(walk, menuT, 14) : idle ? frameAt(idle, menuT) : null; // camina (animación generada)
  drawFrame(f, x, y, false, 1, 1, alpha);
}
function drawEndInside(E) {
  const sc = INTERIOR_SCALE(), ox = INTERIOR_OX(), oy = INTERIOR_OY();
  const I = INTERIOR, X = v => ox + v * sc, Y = v => oy + v * sc;
  ctx.fillStyle = '#2a1408'; ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  if (E.phase === 'lie' || E.phase === 'memories') { // la cámara se acerca despacio a los dos
    const u = E.phase === 'memories' ? 1 : clamp(E.t / 10, 0, 1), z = 1 + (u * u * (3 - 2 * u)) * 0.45, fx = endSpot().x, fy = INTERIOR_FLOOR() - 30;
    ctx.translate(lerp(VW / 2, VW / 2, u), lerp(VH / 2, VH / 2 + 30, u)); ctx.scale(z, z); ctx.translate(-lerp(VW / 2, fx, u), -lerp(VH / 2, fy, u));
  }
  if (ok(A.interior)) { ctx.imageSmoothingEnabled = true; ctx.drawImage(A.interior, ox, oy, Math.ceil(INT_W() * sc), Math.ceil(INT_H() * sc)); ctx.imageSmoothingEnabled = false; }
  // nieve tras la ventana (y la familia de lobos, si Simba fue generoso)
  drawWindowView(X, Y, sc);
  // luz cálida del fuego (parpadea) y llamas
  const f = I.fire, fl = 0.85 + Math.sin(menuT * 11) * 0.06 + Math.sin(menuT * 23) * 0.04;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const fg = ctx.createRadialGradient(X(f.x + f.w / 2), Y(f.y + f.h / 2), 4, X(f.x + f.w / 2), Y(f.y + f.h / 2), 260);
  fg.addColorStop(0, `rgba(255,150,60,${0.35 * fl})`); fg.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = fg; ctx.fillRect(0, 0, VW, VH);
  ctx.restore();
  drawFlames(X(f.x), Y(f.y), f.w * sc, f.h * sc);
  // luces del árbol y la estrella
  const tr = I.tree;
  drawLights((S.interior_lights || []).filter(([lx, ly]) => lx > tr.x && lx < tr.x + tr.w && ly > tr.y && ly < tr.y + tr.h), ox, oy, sc, menuT, 0.75);
  const sx = X(I.star.x), sy = Y(I.star.y);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glowDot(sx, sy, '#ffe680', 22 + Math.sin(menuT * 2.5) * 5);
  ctx.strokeStyle = `rgba(255,240,170,${0.35 + Math.sin(menuT * 3) * 0.15})`; ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) { const a = menuT * 0.6 + i * Math.PI / 4, r = 14 + (i % 2) * 10; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); ctx.stroke(); }
  ctx.restore();
  // Simba y mamá: entran caminando y se acurrucan juntos (mamá rodea a Simba con la cola)
  const floor = INTERIOR_FLOOR(), lying = E.phase !== 'inside', spot = endSpot();
  if (!lying) { drawEndMom(E.momX, floor, 'run'); drawEndSimba(E.simX, floor, 'run'); }
  else {
    const k = E.phase === 'lie' ? clamp(E.t / 1.2, 0, 1) : 1;
    groundShadow(spot.x, floor - 2, 46);
    if (ok(A.cuddle)) drawFrame(A.cuddle, spot.x, floor + 4, false, 1, 1 + Math.sin(menuT * 1.6) * 0.012, k); // respiran despacio
    else { drawEndMom(E.momX, floor, 'lie'); drawEndSimba(E.simX, floor, 'lie'); }
    for (const h of E.hearts || []) if (!h.out) { ctx.globalAlpha = clamp(1 - h.t / 2.4, 0, 1); drawHeart(h.x, h.y - h.t * 20, 1.2, '#ff6b9a'); ctx.globalAlpha = 1; }
    for (let i = 0; i < 3; i++) { // z z z
      const u = (menuT * 0.35 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(u * Math.PI) * k;
      text('z', spot.x + 34 + u * 20, floor - 70 - u * 28, 6 + i * 2, '#e8ecff');
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  // luz cálida y viñeta: el resto de la sala se oscurece suavemente alrededor de ellos
  if (lying) {
    const k = E.phase === 'memories' ? 1 : clamp(E.t / 6, 0, 1), fl = 1 + Math.sin(menuT * 9) * 0.03;
    const v = ctx.createRadialGradient(VW / 2, VH / 2 + 30, 80, VW / 2, VH / 2 + 30, 360);
    v.addColorStop(0, 'rgba(40,16,6,0)'); v.addColorStop(1, `rgba(20,8,4,${0.55 * k * fl})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, VW, VH);
    if (E.phase === 'lie') { ctx.globalAlpha = clamp(E.t - 0.4, 0, 1) * clamp((5 - E.t) * 0.8, 0, 1); text(t('end_home'), VW / 2, 52, 14, '#fff3b0'); ctx.globalAlpha = 1; }
  }
}
function drawFlames(x, y, w, h) {
  for (let i = 0; i < 7; i++) {
    const u = i / 6, fx = x + w * (0.15 + u * 0.7), hh = h * (0.55 + 0.45 * Math.abs(Math.sin(menuT * (6 + i) + i * 2)));
    const cols = ['#ff5a1f', '#ff9a2e', '#ffd25a'];
    for (let k = 0; k < 3; k++) {
      const s = 1 - k * 0.3;
      ctx.fillStyle = cols[k];
      ctx.beginPath();
      ctx.moveTo(fx - 6 * s, y + h);
      ctx.quadraticCurveTo(fx - 7 * s, y + h - hh * s * 0.5, fx + Math.sin(menuT * 9 + i) * 3, y + h - hh * s);
      ctx.quadraticCurveTo(fx + 7 * s, y + h - hh * s * 0.5, fx + 6 * s, y + h);
      ctx.fill();
    }
  }
}
// La familia de lobos mira desde FUERA: de frente, con tinte nocturno, detrás del marco
// de la ventana y de la nieve del alféizar, y empañando el vidrio con su aliento.
const tintCache = new Map();
function nightTint(im, tint = 0.5) {
  if (!ok(im)) return null;
  const key = im.src + '|' + tint;
  if (!tintCache.has(key)) {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(38,58,128,${tint})`; g.fillRect(0, 0, c.width, c.height);
    tintCache.set(key, c);
  }
  return tintCache.get(key);
}
function drawOutside(im, x, feetY, sc, tint = 0.5) { // dibuja anclado por los pies
  const c = nightTint(im, tint);
  if (!c) return null;
  const w = c.width * sc, h = c.height * sc;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(c, Math.round(x - w / 2), Math.round(feetY - h), w, h);
  ctx.imageSmoothingEnabled = false;
  return { top: feetY - h, h };
}
const WINDOW_GLASS = { x: 282, y: 50, w: 131, h: 166 }; // vidrio de la ventana del salón HD (en la imagen)
function drawWindowView(X, Y, sc) {
  const g = WINDOW_GLASS;
  ctx.save(); ctx.beginPath(); ctx.rect(X(g.x), Y(g.y), g.w * sc, g.h * sc); ctx.clip();
  const snow = k => { // copos al otro lado del vidrio
    const fx = X(g.x) + ((k * 41 + menuT * 6) % (g.w * sc)), fy = Y(g.y) + ((k * 29 + menuT * 22) % (g.h * sc));
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
  };
  for (let k = 0; k < 10; k++) snow(k);
  if (SAVE.wolfFed) {
    // la familia de lobos (HD) asomada al vidrio: el lobo al centro y un cachorro a cada lado
    const fam = A.windowWolves, fsc = sc * 0.86, breathe = Math.sin(menuT * 1.4) * 0.6 * sc;
    const fog = [];
    if (ok(fam)) {
      const r = drawOutside(fam, X(g.x + g.w / 2), Y(g.y + g.h) + 6 * fsc + breathe, fsc, 0.14);
      if (r) { const cx = X(g.x + g.w / 2); fog.push([cx, r.top + r.h * 0.5], [cx - 42 * fsc, r.top + r.h * 0.8], [cx + 40 * fsc, r.top + r.h * 0.8]); }
    } else {
      const wolf = anim(A.wolf, 'front');
      if (wolf) { const r = drawOutside(wolf.frames[0], X(318), Y(214), 0.95); if (r) fog.push([X(318), r.top + r.h * 0.3]); }
    }
    for (const [i, [fx, fy]] of fog.entries()) { // vaho en el vidrio
      const k = 0.5 + 0.5 * Math.sin(menuT * 1.6 + i * 2);
      ctx.fillStyle = `rgba(220,235,255,${0.1 + 0.12 * k})`;
      ctx.beginPath(); ctx.ellipse(fx, fy, 6 + k * 3, 4 + k * 2, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let k = 10; k < 18; k++) snow(k);
  // reflejo del vidrio
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (const off of [10, 46]) {
    ctx.beginPath(); ctx.moveTo(X(g.x + off), Y(g.y)); ctx.lineTo(X(g.x + off + 12), Y(g.y));
    ctx.lineTo(X(g.x + off - 30), Y(g.y + g.h)); ctx.lineTo(X(g.x + off - 42), Y(g.y + g.h)); ctx.fill();
  }
  ctx.restore();
  // marco, cruceta y nieve del alféizar POR DELANTE de los lobos
  const box = S.interior_window_box;
  if (box && ok(A.interiorWindow)) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(A.interiorWindow, X(box[0]), Y(box[1]), (box[2] - box[0]) * sc, (box[3] - box[1]) * sc);
    ctx.imageSmoothingEnabled = false;
  }
  if (SAVE.wolfFed && Math.sin(menuT * 1.3) > 0.9) drawHeart(X(g.x + g.w / 2), Y(g.y + 20), 1, '#ff9ec0');
}
function drawCredits(E) {
  ctx.fillStyle = `rgba(10,8,24,${E.phase === 'end' ? 0.7 : 0.55})`; ctx.fillRect(0, 0, VW, VH);
  if (E.phase === 'credits') {
    let y = E.credY;
    for (const [s, size, col] of creditLines()) { if (s && y > -20 && y < VH + 20) text(s, VW / 2, y, size, col); y += size + 10; }
  } else {
    text(t('end_the_end'), VW / 2, 54, 26, '#ffffff');
    drawAfterScore(E);
    if (E.t > 0.8 && Math.floor(E.t * 2) % 2 === 0) text(t('end_press'), VW / 2, 336, 8, '#c7cbe8');
  }
}
// "After score": qué eligió esta partida y qué eligieron los demás (una elección por partida)
function drawAfterScore(E) {
  const pw = 440, ph = 210, px = VW / 2 - pw / 2, py = 92, k = clamp(E.t * 2.5, 0, 1);
  ctx.globalAlpha = k;
  panel(px, py, pw, ph);
  text(t('score_title'), VW / 2, py + 20, 10, '#ffb3d1');
  const gave = SAVE.choice === 'give';
  if (gave) drawHeart(px + 34, py + 42, 1.6, '#ff6b9a');
  text(t(gave ? 'score_you_give' : 'score_you_keep'), VW / 2, py + 48, 8, gave ? '#ffd1e3' : '#c7cbe8');
  const S = E.stats;
  if (S === undefined) text(t('score_loading'), VW / 2, py + 110, 8, '#c7cbe8');
  else if (!S || S.give + S.keep === 0) text(t('score_offline'), VW / 2, py + 110, 8, '#c7cbe8');
  else {
    const total = S.give + S.keep, grow = clamp((E.t - 0.4) / 1.2, 0, 1);
    [['give', S.give, '#ff6b9a', 'score_gave'], ['keep', S.keep, '#7d8bd6', 'score_kept']].forEach(([id, n, col, key], i) => {
      const y = py + 78 + i * 46, bx = px + 30, bw = pw - 60, pct = Math.round(n / total * 100);
      text(t(key), bx, y, 8, SAVE.choice === id ? '#ffffff' : '#c7cbe8', 'left');
      text(pct + '%', bx + bw, y, 10, '#ffffff', 'right');
      ctx.fillStyle = '#1b1b2f'; ctx.fillRect(bx - 2, y + 10, bw + 4, 16);
      ctx.fillStyle = '#2c2e5c'; ctx.fillRect(bx, y + 12, bw, 12);
      ctx.fillStyle = col; ctx.fillRect(bx, y + 12, Math.round(bw * n / total * grow), 12);
      if (SAVE.choice === id) { ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 2; ctx.strokeRect(bx - 3, y + 9, bw + 6, 18); } // tu elección
    });
    text(t('score_total').replace('{n}', total), VW / 2, py + ph - 18, 7, '#c7cbe8');
  }
  ctx.globalAlpha = 1;
}
