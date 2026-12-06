// ============================================================
//  Clip TikTok "¿Le darías tus pescados al lobo?" — 10 s, 1080x1920, 30 fps
//  Se ejecuta DENTRO de la página del juego (game/index.html) con el receptor
//  (videos/tools/receiver.py) escuchando en 127.0.0.1:8766.
//  El motor se avanza a mano, frame a frame: el video sale perfecto aunque el PC vaya lento,
//  y el audio (música + efectos del juego) se renderiza aparte con un OfflineAudioContext.
// ============================================================
window.recordClip = async function ({ clip = 'lobo_pescados', audio = true, previewAt = null } = {}) {
  const FPS = 30, DUR = 10, N = previewAt !== null ? Math.round(previewAt * 30) + 1 : FPS * DUR, W = 1080, H = 1920, RECV = 'http://127.0.0.1:8766';
  await document.fonts.ready;
  window.requestAnimationFrame = () => 0;   // detiene el bucle normal del juego
  window.recordChoice = () => { };          // no registrar votos reales en Firebase
  SETTINGS.lang = 'es';

  // ---- audio fuera de línea: el motor de sonido del juego, pero con el reloj del video ----
  let simT = 0;
  const OFF = new OfflineAudioContext(2, 44100 * DUR, 44100);
  AC = new Proxy(OFF, { get(t, p) { if (p === 'currentTime') return simT; if (p === 'state') return 'running'; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } });
  sfxBus = OFF.createGain(); sfxBus.connect(OFF.destination); sfxBus.gain.value = Math.pow(0.8, 1.6) * 1.3;
  musicBus = OFF.createGain(); musicBus.connect(OFF.destination); musicBus.gain.value = Math.pow(0.6, 1.6) * 0.55;
  noiseBuf = null;
  let mNext = 0.05, mStep = 0;
  function scheduleMusic(upTo) { // el mismo programador de music que startMusic(), con el reloj del video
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

  // ---- escena: el Lobo de las Nieves vencido, en su guarida ----
  SAVE_SLOT = -1; Object.assign(SAVE, newSaveData()); SAVE.unlocked = 16;
  for (const id of ['4-1', '4-2', '4-3']) SAVE.levels[id] = { done: true, stars: 2, fish: id === '4-3' ? 3 : 2 };
  startLevel('4-4'); state = 'play';
  player.x = 85 * TS; player.y = 9 * TS - 26; snapCamera();
  for (let i = 0; i < 20; i++) update(1 / 120);
  boss.second = true; boss.hp = 0; boss.dark = 0.65; fishCount = 1; // 8 pescados: comparte 4
  startWolfChoice();
  for (let i = 0; i < 60; i++) update(1 / 120); // la cámara se asienta
  // cámara del video: cerca de Simba y el lobo; se aleja para el panel de la elección y para los cachorros
  const BOX = { y: 450, h: 1010 }, ASPECT = W / BOX.h;
  const cam = { w: 330, cx: 0 };
  function camTarget() {
    const C = choice, sx = player.x + player.w / 2 - camX, wx = boss.x + boss.w / 2 - camX;
    const wide = C && (C.phase === 'ask' || C.phase === 'cubs' || C.phase === 'share' || C.phase === 'leave');
    const w = wide ? 470 : 320;
    const cx = wide ? (C.phase === 'ask' ? VW / 2 : Math.min(sx, wx) + 40) : C && C.phase === 'sad' ? wx - 18 : (sx + wx) / 2 + 10; // con el globo: centrado en el lobo
    return { w, cx };
  }
  // HUD oculto (solo los mensajes del juego, como "¡Gracias, pequeño!")
  window.drawHUD = () => { if (msgT > 0) { ctx.globalAlpha = Math.min(1, msgT * 2); text(msg, clamp(cam.cx, 90, VW - 90), 120, 11, '#fff3b0'); ctx.globalAlpha = 1; } }; // centrado en la cámara del video
  RS = 3; canvas.width = VW * RS; canvas.height = VH * RS; // render interno a 1920x1080

  // ---- composición vertical ----
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const o = out.getContext('2d');
  function label(str, x, y, size, fill, stroke = '#1b1b2f') {
    o.font = `${size}px "Press Start 2P", monospace`; o.textAlign = 'center'; o.textBaseline = 'middle';
    o.lineJoin = 'round'; o.lineWidth = Math.max(6, size * 0.22); o.strokeStyle = stroke; o.strokeText(str, x, y);
    o.fillStyle = fill; o.fillText(str, x, y);
  }
  function compose(t) {
    // fondo: el propio juego, desenfocado y oscuro
    o.save(); o.filter = 'blur(28px) brightness(0.45) saturate(1.2)';
    const bs = H / canvas.height; o.drawImage(canvas, (W - canvas.width * bs) / 2, 0, canvas.width * bs, H); o.restore();
    o.fillStyle = 'rgba(13,13,26,0.35)'; o.fillRect(0, 0, W, H);
    // el juego, con la cámara del video
    const tg = camTarget();
    if (!cam.cx) { cam.cx = tg.cx; cam.w = tg.w; }
    const kk = Math.min(1, 5.5 / FPS);
    cam.w += (tg.w - cam.w) * kk; cam.cx += (tg.cx - cam.cx) * kk;
    const cw = cam.w, ch = Math.min(VH, cw / ASPECT);
    const cx0 = clamp(cam.cx - cw / 2, 0, VW - cw), cy0 = clamp(334 - ch, 0, VH - ch); // el suelo cerca del borde de abajo
    const dh = Math.round(W * ch / cw), GY = BOX.y + Math.round((BOX.h - dh) / 2), GH = dh;
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
    o.drawImage(canvas, cx0 * RS, cy0 * RS, cw * RS, ch * RS, 0, GY, W, GH);
    o.fillStyle = '#1b1b2f'; o.fillRect(0, GY - 8, W, 8); o.fillRect(0, GY + GH, W, 8);
    o.fillStyle = 'rgba(255,143,184,0.9)'; o.fillRect(0, GY - 3, W, 3); o.fillRect(0, GY + GH, W, 3);
    // gancho arriba (cambia al final)
    const end = t > 8.4, k = end ? Math.min(1, (t - 8.4) * 3) : Math.min(1, t * 3);
    o.globalAlpha = k;
    if (!end) { label('¿Le darías tus', W / 2, 230, 52, '#ffffff'); label('pescados al lobo?', W / 2, 320, 52, '#ffb3d1'); }
    else { label('¿Y tú qué', W / 2, 230, 58, '#ffffff'); label('harías?', W / 2, 325, 58, '#7cf2c4'); }
    o.globalAlpha = 1;
    // llamado abajo
    const by = BOX.y + BOX.h + 70;
    label('SIMBA: el camino a casa', W / 2, by, 34, '#fff3b0');
    label('Juega gratis en', W / 2, by + 62, 26, '#ffffff');
    label('simba.thesender.net', W / 2, by + 110, 32, '#ff8fb8');
  }
  async function post(path, data) { await fetch(RECV + path, { method: 'POST', body: data, headers: { 'Content-Type': 'text/plain' } }); }

  // ---- grabación ----
  let askT = null, pressed = false;
  for (let f = 0; f < N; f++) {
    const t = f / FPS;
    for (let k = 0; k < 4; k++) { simT = t + k / 120; menuT += 1 / 120; update(1 / 120); }
    if (choice && choice.phase === 'ask') { if (askT === null) askT = t; if (!pressed && t - askT > 1.4) { pressed = true; simT = t; choiceKey('Enter'); } }
    scheduleMusic(t + 1 / FPS + 0.3);
    render(1 / FPS);
    compose(t);
    if (previewAt === null) await post(`/frame?clip=${clip}&i=${f}`, out.toDataURL('image/jpeg', 0.92));
  }
  if (previewAt !== null) return out.toDataURL('image/jpeg', 0.85); // prueba: solo el último frame
  if (audio) {
    const buf = await OFF.startRendering();
    await post(`/audio?clip=${clip}`, await wavDataURL(buf));
  }
  return { frames: N, phase: choice ? choice.phase : state, askAt: askT };
};

// AudioBuffer -> WAV 16 bits (data URL)
async function wavDataURL(buf) {
  const ch = buf.numberOfChannels, len = buf.length, rate = buf.sampleRate;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); data.setUint32(4, 36 + len * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true); data.setUint32(24, rate, true);
  data.setUint32(28, rate * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true);
  str(36, 'data'); data.setUint32(40, len * ch * 2, true);
  const chans = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let off = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, chans[c][i])); data.setInt16(off, v * 0x7fff, true); off += 2; }
  const blob = new Blob([data], { type: 'audio/wav' });
  return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
}
