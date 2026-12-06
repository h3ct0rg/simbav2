// ============================================================
//  Video de revisión: la escena tras vencer al Lobo de las Nieves, hasta los créditos.
//  Horizontal 1280x720, 30 fps. Se ejecuta DENTRO de game/index.html con el receptor
//  (videos/tools/receiver.py) escuchando en 127.0.0.1:8766.
//  recordFinal({ give: true|false, clip, dry })   dry = solo simula y mide (no envía frames)
// ============================================================
window.recordFinal = async function ({ give = true, clip = 'final', dry = false, maxT = 160 } = {}) {
  const FPS = 30, RECV = 'http://127.0.0.1:8766';
  await document.fonts.ready;
  window.requestAnimationFrame = () => 0;
  window.recordChoice = () => { };          // no registrar votos reales en Firebase
  SETTINGS.lang = 'es';

  let simT = 0;
  const OFF = new OfflineAudioContext(2, 44100 * maxT, 44100);
  AC = new Proxy(OFF, { get(t, p) { if (p === 'currentTime') return simT; if (p === 'state') return 'running'; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } });
  sfxBus = OFF.createGain(); sfxBus.connect(OFF.destination); sfxBus.gain.value = Math.pow(0.8, 1.6) * 1.3;
  musicBus = OFF.createGain(); musicBus.connect(OFF.destination); musicBus.gain.value = Math.pow(0.6, 1.6) * 0.55;
  noiseBuf = null;
  let mNext = 0.05, mStep = 0, lastCfg = null;
  function scheduleMusic(upTo) {
    while (mNext < upTo) {
      const m = musicCfg(); if (m !== lastCfg) { lastCfg = m; mStep = 0; }
      const BEAT = 60 / m.bpm / 2, i = mStep % m.melody.length;
      if (m.melody[i]) note(midi(m.melody[i] + m.transpose), mNext, BEAT * 0.9, m.lead, m.lead === 'square' ? 0.05 : m.lead === 'sawtooth' ? 0.03 : 0.09);
      const be = m.bassEvery || 2;
      if (i % be === 0) { const b = m.bass[(i / be) % m.bass.length]; if (b) note(midi(b + m.transpose), mNext, BEAT * be * 0.9, 'triangle', 0.14); }
      if (i % 2 === 1 && !m.noHat) hat(mNext, 0.035);
      if (m.bells && i % (be * 2) === 0) { note(2637, mNext, 0.08, 'sine', 0.02); note(3136, mNext + 0.03, 0.06, 'sine', 0.015); }
      mNext += BEAT; mStep++;
    }
  }

  // ---- escena: el lobo vencido en su guarida (partida nueva, sin elección previa) ----
  SAVE_SLOT = -1; Object.assign(SAVE, newSaveData()); SAVE.unlocked = 16;
  for (const id of ['1-4', '2-4', '3-4']) SAVE.levels[id] = { done: true, stars: 3, fish: 3 };
  for (const id of ['4-1', '4-2', '4-3']) SAVE.levels[id] = { done: true, stars: 2, fish: id === '4-3' ? 3 : 2 };
  startLevel('4-4'); state = 'play';
  player.x = 85 * TS; player.y = 9 * TS - 26; snapCamera();
  for (let i = 0; i < 20; i++) update(1 / 120);
  boss.second = true; boss.hp = 0; boss.dark = 0.65; fishCount = 1;
  startWolfChoice();
  RS = 2; canvas.width = VW * RS; canvas.height = VH * RS; // 1280x720
  async function post(path, data) { await fetch(RECV + path, { method: 'POST', body: data, headers: { 'Content-Type': 'text/plain' } }); }

  let askT = null, picked = false, stuckX = 0, stuckT = 0, endT = null, f = 0, log = [];
  let lastState = '';
  for (; f < FPS * maxT; f++) {
    const t = f / FPS;
    for (let k = 0; k < 4; k++) {
      simT = t + k / 120; menuT += 1 / 120;
      // ---- piloto automático ----
      for (const kk in keys) keys[kk] = false;
      if (state === 'play') {
        player.invuln = Math.max(player.invuln, 0.2);
        keys.ArrowRight = true;
        if (Math.abs(player.x - stuckX) > 6) { stuckX = player.x; stuckT = 0; } else stuckT += 1 / 120;
        if (stuckT > 0.25 && player.onGround) { player.jumpBuffer = 0.13; keys.Space = true; stuckT = 0; }
        else if (player.vy < 0) keys.Space = true;
      }
      if (state === 'talk' && Math.round(simT * 120) % 150 === 0) advanceTalk();
      if (state === 'win' && feed.phase === 'done' && feed.doneT > 3) pressStart();
      update(1 / 120);
    }
    if (state !== lastState || (choice && choice.phase !== log.at(-1)?.p) || (ending && ending.phase !== log.at(-1)?.p)) {
      lastState = state; log.push({ t: +t.toFixed(1), s: state, p: choice ? choice.phase : ending ? ending.phase : '' });
    }
    if (choice && choice.phase === 'ask') {
      if (askT === null) askT = t;
      if (!give && t - askT > 1.3 && choice.sel === 0) { simT = t; choiceKey('ArrowDown'); }
      if (!picked && t - askT > 2.4) { picked = true; simT = t; choiceKey('Enter'); }
    }
    if (ending && ending.phase === 'end') { if (endT === null) endT = t; if (t - endT > 5) break; }
    scheduleMusic(t + 1 / FPS + 0.3);
    if (!dry) { render(1 / FPS); await post(`/frame?clip=${clip}&i=${f}`, canvas.toDataURL('image/jpeg', 0.9)); }
  }
  if (!dry) {
    const buf = await OFF.startRendering();
    await post(`/audio?clip=${clip}`, await wavDataURL(buf));
  }
  return { frames: f, secs: f / FPS, state, log };
};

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
