// ============================================================
//  Clip TikTok "4 estaciones, 1 gatito" — 10 s, 1080x1920, 30 fps
//  Simba corre 2,5 s en el nivel 1 de cada estación, con la música de cada una.
//  Requiere clip_lobo.js cargado antes (usa wavDataURL) y el receptor en 127.0.0.1:8766.
// ============================================================
// Piloto automático: corre a la derecha y salta huecos, enemigos y paredes
function autopilotStep() {
  const p = player;
  keys.ArrowRight = true;
  const foot = Math.floor((p.y + p.h + 2) / TS), front = p.x + p.w;
  const solidAt = (x, r) => tile(Math.floor(x / TS), r) === SOLID || tile(Math.floor(x / TS), r) === ONEWAY ||
    (AR.moverObjs || []).some(m => m.solid && x >= m.x && x <= m.x + m.w && Math.abs(r * TS - m.y) < 20);
  const gap = p.onGround && !solidAt(front + 30, foot) && !solidAt(front + 14, foot);
  const wall = tile(Math.floor((front + 8) / TS), foot - 1) === SOLID;
  const enemy = AR.enemies.some(e => e.alive && e.x - front < 46 && e.x - front > -6 && Math.abs((e.y + e.h) - (p.y + p.h)) < 40);
  if (p.onGround && (gap || wall || enemy)) { p.jumpBuffer = 0.13; p.autoHold = gap ? 0.42 : 0.3; }
  p.autoHold = (p.autoHold || 0) - 1 / 120;
  keys.Space = p.autoHold > 0;
}
window.SEASON_SEGMENTS = [ // nivel, columna de salida, nombre y color del cartel
  { lv: '1-1', col: 12, name: 'PRIMAVERA', color: '#7ccf6b' },
  { lv: '2-1', col: 12, name: 'VERANO', color: '#f2c641' },
  { lv: '3-1', col: 12, name: 'OTOÑO', color: '#e8792b' },
  { lv: '4-1', col: 12, name: 'INVIERNO', color: '#8fd3ff' },
];
function startSegment(sg) {
  keys.ArrowRight = false; keys.Space = false; // que el salto mantenido del tramo anterior no pase al nuevo
  startLevel(sg.lv); state = 'play';
  player.x = sg.col * TS; player.y = (G - 1) * TS - 26 + 6; player.facing = 1; player.vx = MAXV; player.invuln = 0;
  snapCamera(); ambient = [];
  for (let i = 0; i < 90; i++) { player.invuln = 99; update(1 / 120); } // la nieve/hojas ya caen al empezar
  player.x = sg.col * TS; player.vx = MAXV; snapCamera();
}
// Prueba sin grabar: ¿llega sano al final del tramo?
window.testSegment = function (sg, secs = 2.5) {
  window.requestAnimationFrame = () => 0;
  SAVE_SLOT = -1; Object.assign(SAVE, newSaveData()); SAVE.unlocked = 16;
  startSegment(sg);
  const x0 = player.x; let jumps = 0, wasGround = true;
  for (let i = 0; i < secs * 120; i++) { player.invuln = 99; autopilotStep(); update(1 / 120); if (wasGround && !player.onGround && player.vy < 0) jumps++; wasGround = player.onGround; if (state !== 'play') break; }
  keys.ArrowRight = false; keys.Space = false;
  return `${sg.lv} col ${sg.col}: ${state} · avanzó ${((player.x - x0) / TS).toFixed(1)} casillas · saltos ${jumps}`;
};

window.recordSeasons = async function ({ clip = 'estaciones', audio = true, previewAt = null } = {}) {
  const FPS = 30, DUR = 10, SEG = DUR / SEASON_SEGMENTS.length, W = 1080, H = 1920, RECV = 'http://127.0.0.1:8766';
  const N = previewAt !== null ? Math.round(previewAt * FPS) + 1 : FPS * DUR;
  await document.fonts.ready;
  window.requestAnimationFrame = () => 0; window.recordChoice = () => { }; SETTINGS.lang = 'es';
  SAVE_SLOT = -1; Object.assign(SAVE, newSaveData()); SAVE.unlocked = 16;
  window.drawHUD = () => { }; // sin HUD

  // audio fuera de línea con el reloj del video (ver clip_lobo.js)
  let simT = 0;
  const OFF = new OfflineAudioContext(2, 44100 * DUR, 44100);
  AC = new Proxy(OFF, { get(t, p) { if (p === 'currentTime') return simT; if (p === 'state') return 'running'; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } });
  sfxBus = OFF.createGain(); sfxBus.connect(OFF.destination); sfxBus.gain.value = Math.pow(0.8, 1.6) * 1.3;
  musicBus = OFF.createGain(); musicBus.connect(OFF.destination); musicBus.gain.value = Math.pow(0.6, 1.6) * 0.55;
  noiseBuf = null;
  let mNext = 0.02, mStep = 0;
  function scheduleMusic(upTo) {
    while (mNext < upTo) {
      const m = musicCfg(), BEAT = 60 / m.bpm / 2, i = mStep % m.melody.length;
      if (m.melody[i]) note(midi(m.melody[i] + m.transpose), mNext, BEAT * 0.9, m.lead, m.lead === 'square' ? 0.05 : m.lead === 'sawtooth' ? 0.03 : 0.09);
      const be = m.bassEvery || 2;
      if (i % be === 0) { const b = m.bass[(i / be) % m.bass.length]; if (b) note(midi(b + m.transpose), mNext, BEAT * be * 0.9, 'triangle', 0.14); }
      if (i % 2 === 1 && !m.noHat) hat(mNext, 0.035);
      if (m.bells && i % (be * 2) === 0) { note(2637, mNext, 0.08, 'sine', 0.02); note(3136, mNext + 0.03, 0.06, 'sine', 0.015); }
      mNext += BEAT; mStep++;
    }
  }

  RS = 3; canvas.width = VW * RS; canvas.height = VH * RS;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const o = out.getContext('2d');
  const BOX = { y: 450, h: 1010 }, CW = 360, CH = Math.min(VH, CW * BOX.h / W);
  const cam = { cx: null };
  function label(str, x, y, size, fill, stroke = '#1b1b2f') {
    o.font = `${size}px "Press Start 2P", monospace`; o.textAlign = 'center'; o.textBaseline = 'middle';
    o.lineJoin = 'round'; o.lineWidth = Math.max(6, size * 0.22); o.strokeStyle = stroke; o.strokeText(str, x, y);
    o.fillStyle = fill; o.fillText(str, x, y);
  }
  function compose(t, sg, segT) {
    o.save(); o.filter = 'blur(28px) brightness(0.45) saturate(1.2)';
    const bs = H / canvas.height; o.drawImage(canvas, (W - canvas.width * bs) / 2, 0, canvas.width * bs, H); o.restore();
    o.fillStyle = 'rgba(13,13,26,0.35)'; o.fillRect(0, 0, W, H);
    // cámara: sigue a Simba, con más espacio por delante
    const tx = player.x + player.w / 2 - camX + 70;
    cam.cx = cam.cx === null || segT < 1 / FPS ? tx : cam.cx + (tx - cam.cx) * Math.min(1, 6 / FPS);
    const cx0 = clamp(cam.cx - CW / 2, 0, VW - CW), gy = G * TS - camY, cy0 = clamp(gy + 60 - CH, 0, VH - CH);
    const dh = Math.round(W * CH / CW), GY = BOX.y + Math.round((BOX.h - dh) / 2);
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
    o.drawImage(canvas, cx0 * RS, cy0 * RS, CW * RS, CH * RS, 0, GY, W, dh);
    o.fillStyle = '#1b1b2f'; o.fillRect(0, GY - 8, W, 8); o.fillRect(0, GY + dh, W, 8);
    o.fillStyle = sg.color; o.fillRect(0, GY - 3, W, 3); o.fillRect(0, GY + dh, W, 3);
    // cartel de la estación (entra deslizando)
    const k = Math.min(1, segT * 5), bx = W / 2, byy = GY + 70 - (1 - k) * 40;
    o.globalAlpha = k;
    o.font = '44px "Press Start 2P", monospace';
    const bw = o.measureText(sg.name).width + 70;
    o.fillStyle = '#1b1b2f'; o.fillRect(bx - bw / 2 - 6, byy - 40, bw + 12, 80);
    o.fillStyle = sg.color; o.fillRect(bx - bw / 2, byy - 34, bw, 68);
    label(sg.name, bx, byy + 3, 44, '#ffffff');
    o.globalAlpha = 1;
    // destello al cambiar de estación
    if (segT < 0.18 && t > 0.1) { o.fillStyle = `rgba(255,255,255,${0.85 * (1 - segT / 0.18)})`; o.fillRect(0, GY, W, dh); }
    // gancho arriba
    if (t < 8.6) { label('4 estaciones,', W / 2, 230, 52, '#ffffff'); label('1 gatito perdido', W / 2, 320, 52, '#ffb3d1'); }
    else { const a = Math.min(1, (t - 8.6) * 4); o.globalAlpha = a; label('¿Llegará', W / 2, 230, 58, '#ffffff'); label('a casa?', W / 2, 325, 58, '#7cf2c4'); o.globalAlpha = 1; }
    const by = BOX.y + BOX.h + 70;
    label('SIMBA: el camino a casa', W / 2, by, 34, '#fff3b0');
    label('Juega gratis en', W / 2, by + 62, 26, '#ffffff');
    label('simba.thesender.net', W / 2, by + 110, 32, '#ff8fb8');
  }
  async function post(path, data) { await fetch(RECV + path, { method: 'POST', body: data, headers: { 'Content-Type': 'text/plain' } }); }

  let seg = -1;
  for (let f = 0; f < N; f++) {
    const t = f / FPS, si = Math.min(SEASON_SEGMENTS.length - 1, Math.floor(t / SEG)), segT = t - si * SEG;
    if (si !== seg) { // nueva estación: su nivel y su música desde el principio
      seg = si; startSegment(SEASON_SEGMENTS[si]); mStep = 0; mNext = Math.max(mNext - 0.3, t + 0.01);
      if (t > 0) { simT = t; beep(1200, 2400, 0.12, 'triangle', 0.05); } // "whoosh" de transición
    }
    for (let k = 0; k < 4; k++) { simT = t + k / 120; menuT += 1 / 120; player.invuln = 99; autopilotStep(); update(1 / 120); }
    player.invuln = 0; // que no parpadee al dibujar
    scheduleMusic(Math.min((si + 1) * SEG, t + 1 / FPS + 0.3)); // la música de cada estación no invade la siguiente
    render(1 / FPS);
    player.invuln = 99;
    compose(t, SEASON_SEGMENTS[si], segT);
    if (previewAt === null) await post(`/frame?clip=${clip}&i=${f}`, out.toDataURL('image/jpeg', 0.92));
  }
  keys.ArrowRight = false; keys.Space = false;
  if (previewAt !== null) return out.toDataURL('image/jpeg', 0.85);
  if (audio) { const buf = await OFF.startRendering(); await post(`/audio?clip=${clip}`, await wavDataURL(buf)); }
  return { frames: N };
};
