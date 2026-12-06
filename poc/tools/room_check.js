// ============================================================
//  Verificador de salas secretas: ¿puede Simba volver a la salida desde cualquier lugar?
//  Se ejecuta dentro de game/index.html. Usa la física real del juego (update):
//  desde cada casilla donde Simba puede pararse prueba caminar y saltar (corto/medio/largo,
//  quieto o con impulso, a cada lado) y anota dónde aterriza. Luego busca casillas
//  alcanzables desde la entrada desde las que NO se puede volver a la salida (trampas).
// ============================================================
window.checkRooms = function (only) {
  window.requestAnimationFrame = () => 0;
  const report = [];
  for (const lvDef of ALL_LEVELS) {
    for (const rid of Object.keys(lvDef.rooms || {})) {
      if (only && !only.includes(lvDef.id)) continue;
      report.push(checkRoom(lvDef.id, rid));
    }
  }
  return report;
};
function standCells(a) {
  const out = [];
  for (let c = 1; c < a.cols - 1; c++) for (let r = 1; r < a.rows; r++) {
    const t = a.grid[r][c], above = a.grid[r - 1][c];
    if ((t === T_SOLID || t === T_ONEWAY) && above !== T_SOLID) out.push({ c, r }); // r = fila del suelo bajo los pies
  }
  return out;
}
function simAction(a, from, act) {
  // coloca a Simba de pie sobre la casilla y ejecuta la acción; devuelve la casilla donde queda parado
  const p = player;
  p.x = from.c * TS + TS / 2 - p.w / 2; p.y = from.r * TS - p.h; p.vx = act.run ? act.dir * MAXV : 0; p.vy = 0;
  p.onGround = true; p.coyote = 0.1; p.jumpBuffer = 0; p.spring = 0; p.dropT = 0; p.onMover = null; p.invuln = 99;
  for (const k in keys) keys[k] = false;
  for (const e of AR.enemies) e.alive = false;
  let left = false, t = 0, hold = act.hold;
  if (act.jump) p.jumpBuffer = 0.13;
  if (act.drop) { p.dropT = 0.22; p.onGround = false; p.y += 2; }
  for (let i = 0; i < 120 * 2.5; i++) {
    keys.ArrowLeft = act.dir < 0 && t < act.move; keys.ArrowRight = act.dir > 0 && t < act.move;
    keys.Space = act.jump && t < hold;
    state = 'play'; p.invuln = 99;
    update(1 / 120); t += 1 / 120;
    if (state !== 'play') return null;
    if (p.y > a.rows * TS) return null;                 // cayó al agua/abismo
    if (!p.onGround) left = true;
    if ((left || t > act.move) && p.onGround && Math.abs(p.vx) < 1 && t > 0.05) break;
    if (left && p.onGround && t > act.move) break;
  }
  if (!p.onGround) return null;
  const c = Math.floor((p.x + p.w / 2) / TS), r = Math.round((p.y + p.h) / TS);
  return { c, r, x: p.x };
}
window.ACTIONS = [];
for (const dir of [-1, 1]) {
  for (const move of [0.12, 0.3, 0.6]) ACTIONS.push({ dir, move, jump: false });                 // caminar / dejarse caer
  for (const hold of [0.05, 0.18, 0.5]) for (const run of [false, true]) for (const move of [0.15, 0.4, 0.8])
    ACTIONS.push({ dir, move, jump: true, hold, run });
}
for (const hold of [0.05, 0.5]) ACTIONS.push({ dir: 0, move: 0, jump: true, hold });
ACTIONS.push({ dir: 0, move: 0.05, drop: true }); // bajar por un tablón (↓)
function checkRoom(lvId, rid) {
  SAVE_SLOT = -1; Object.assign(SAVE, newSaveData()); SAVE.unlocked = 99;
  startLevel(lvId); state = 'play'; setArea(ROOMS[rid]);
  const a = AR, key = n => n.c + ',' + n.r;
  // nodo de la salida: casilla bajo la puerta de salida
  const exit = { c: a.exit.c, r: a.exit.r + 1 };
  const edges = {}, nodes = {};
  const queue = [exit]; nodes[key(exit)] = exit;
  while (queue.length) { // nodos alcanzables desde la entrada (simulando)
    const n = queue.shift(); edges[key(n)] = [];
    for (const act of ACTIONS) {
      const to = simAction(a, n, act);
      if (!to) continue;
      const k = key(to);
      if (!edges[key(n)].includes(k)) edges[key(n)].push(k);
      if (!nodes[k]) { nodes[k] = to; queue.push(to); }
    }
  }
  // ¿desde cada nodo se puede volver a la salida? (alcanzabilidad inversa)
  const canExit = new Set([key(exit)]);
  let changed = true;
  while (changed) { changed = false; for (const k in edges) if (!canExit.has(k) && edges[k].some(e => canExit.has(e))) { canExit.add(k); changed = true; } }
  const traps = Object.keys(nodes).filter(k => !canExit.has(k));
  // ¿se pueden alcanzar la vida, el corazón dorado y los pescados?
  const reachCols = Object.values(nodes);
  const lifeOk = (a.lifes || []).every(l => reachCols.some(n => Math.abs(n.c - l.c) <= 1 && n.r - l.r <= 3 && n.r > l.r));
  return { level: lvId, room: rid, style: LV.rooms[rid].style, nodes: Object.keys(nodes).length, traps, lifeOk };
}
