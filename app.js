(function(){'use strict';
const __mods = {};
const __cache = {};
function __r(n){ if (__cache[n]) return __cache[n]; const f = __mods[n]; if (!f) throw new Error('modulo ' + n); __cache[n] = {}; const ex = f(); __cache[n] = ex; return ex; }

/* ===== app.js ===== */
__mods['app.js'] = function () {
// Arranque de la aplicación: rutas, barra de pestañas, tema y service worker
const { initStore, S, on } = __r('store.js');
const { h, icon, clear, toast } = __r('ui.js');
const { here, bus } = __r('nav.js');
const { resumeRest, unlockAudio, onRest, rest, wakeOn } = __r('timer.js');
const { requestPersist } = __r('db.js');
const { fmtClock, debounce } = __r('util.js');
const { homeView, routineView } = __r('v-home.js');
const { historyView, workoutDetailView } = __r('v-history.js');
const { exercisesView, exerciseDetailView } = __r('v-exercises.js');
const { progressView } = __r('v-progress.js');
const { bodyView } = __r('v-body.js');
const { moreView, settingsView, dataView } = __r('v-more.js');
const { reportView } = __r('report.js');
const { editorView } = __r('editor.js');

const routes = [
  [/^\/$/, () => homeView(), 'home'],
  [/^\/history$/, () => historyView(), 'history'],
  [/^\/history\/(.+)$/, (m) => workoutDetailView(decodeURIComponent(m[1])), 'history'],
  [/^\/exercises$/, () => exercisesView(), 'exercises'],
  [/^\/exercise\/(.+)$/, (m) => exerciseDetailView(decodeURIComponent(m[1])), 'exercises'],
  [/^\/progress$/, () => progressView(), 'progress'],
  [/^\/more$/, () => moreView(), 'more'],
  [/^\/body$/, () => bodyView(), 'more'],
  [/^\/settings$/, () => settingsView(), 'more'],
  [/^\/data$/, () => dataView(), 'more'],
  [/^\/report$/, () => reportView(), 'more'],
  [/^\/routine\/(.+)$/, (m) => routineView(decodeURIComponent(m[1])), 'home'],
  [/^\/workout$/, () => editorView({ mode: 'live' }), 'editor'],
  [/^\/edit\/(.+)$/, (m) => editorView({ mode: 'edit', id: decodeURIComponent(m[1]) }), 'editor'],
];
const TABS = [['home', '/', 'dumbbell', 'Entrenar'], ['history', '/history', 'history', 'Historial'], ['exercises', '/exercises', 'list', 'Ejercicios'], ['progress', '/progress', 'chart', 'Progreso'], ['more', '/more', 'sliders', 'Más']];

let view, tabbar, pill, current = null, lastPath = null;

function applyTheme() {
  const t = S.settings.theme;
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', dark ? '#000000' : '#f2f2f7');
}

function render() {
  if (!S.ready) return;
  const path = here();
  const y = window.scrollY;
  if (current && current.destroy) { try { current.destroy(); } catch (e) { /* */ } }
  current = null;
  let route = routes.find(([re]) => re.test(path)) || routes[0];
  let el;
  try {
    const res = route[1](path.match(route[0]));
    if (res && res.el) { current = res; el = res.el; } else el = res;
  } catch (e) {
    console.error(e);
    el = h('div', { class: 'page' }, h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Algo salió mal'), h('div', { class: 'hint' }, String(e && e.message)), h('button', { class: 'btn primary', style: { marginTop: '10px' }, onclick: () => { location.hash = '#/'; location.reload(); } }, 'Recargar')));
  }
  clear(view); view.append(el);
  const tab = route[2];
  document.body.classList.toggle('in-editor', tab === 'editor');
  tabbar.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.k === tab));
  if (path === '/workout' && S.active) wakeOn();
  if (path !== lastPath) window.scrollTo(0, 0); else window.scrollTo(0, y);
  lastPath = path;
  updatePill();
}

function updatePill() {
  const path = here();
  const show = S.active && !/^\/(workout|edit)/.test(path);
  if (!show) { pill.style.display = 'none'; return; }
  pill.style.display = '';
  const el = fmtClock((Date.now() - S.active.start) / 1000);
  let txt = 'Entrenamiento en curso · ' + el;
  if (rest.on) { const left = Math.ceil((rest.endsAt - Date.now()) / 1000); txt = rest.done ? '¡Descanso completado!' : 'Descanso ' + fmtClock(left); }
  pill.firstChild.textContent = txt;
  pill.classList.toggle('done', rest.on && rest.done);
}

function buildChrome() {
  view = document.getElementById('view');
  tabbar = document.getElementById('tabbar');
  pill = document.getElementById('pill');
  TABS.forEach(([k, path, ic, label]) => {
    const b = h('button', { class: 'tab', 'data-k': k, onclick: () => { if (here() === path) { window.scrollTo({ top: 0, behavior: 'smooth' }); } else location.hash = '#' + path; } }, icon(ic, 24), h('span', {}, label));
    tabbar.append(b);
  });
  pill.append(h('span', {}), icon('right', 18));
  pill.addEventListener('click', () => { location.hash = '#/workout'; });
}

function iosInstallHint() {
  try {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (!ios || standalone || localStorage.getItem('hintInstall')) return;
    const box = h('div', { class: 'install-hint' }, h('div', {}, h('b', {}, 'Instálala en tu iPhone'), h('div', { class: 'hint' }, 'Toca Compartir → «Añadir a pantalla de inicio». Así funciona sin conexión y tus datos están más seguros.')),
      h('button', { class: 'icon-btn', onclick: () => { try { localStorage.setItem('hintInstall', '1'); } catch (e) { /* */ } box.remove(); } }, icon('x', 20)));
    document.body.append(box);
  } catch (e) { /* */ }
}

function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          toast('Nueva versión disponible', { ms: 12000, action: { label: 'Actualizar', fn: () => nw.postMessage('skip') } });
        }
      });
    });
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; location.reload(); });
}

async function boot() {
  buildChrome();
  await initStore();
  applyTheme();
  await resumeRest();
  const rr = debounce(render, 30);
  bus.rerender = render;
  on((type) => {
    if (type === 'active') { updatePill(); return; }
    if (type === 'settings') applyTheme();
    const p = here();
    if (/^\/(workout|edit|settings)/.test(p)) return;
    if (type === 'settings' && /^\/data/.test(p)) return;
    rr();
  });
  window.addEventListener('hashchange', render);
  onRest(updatePill);
  setInterval(updatePill, 1000);
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  if (window.matchMedia) { try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) { /* */ } }
  render();
  const boot = document.getElementById('boot'); if (boot) { boot.classList.add('hide'); setTimeout(() => boot.remove(), 400); }
  requestPersist();
  registerSW();
  iosInstallHint();
}
boot().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.innerHTML = '<div style="padding:24px;text-align:center">No se pudo iniciar la base de datos.<br><small>' + String(e && e.message) + '</small><br><br><button onclick="location.reload()">Reintentar</button></div>';
});

return {  };
};

/* ===== store.js ===== */
__mods['store.js'] = function () {
// Estado de la app en memoria + persistencia en IndexedDB
const { dbAll, dbPut, dbDel, dbPutMany, dbClear, kvGet, kvSet, kvDel } = __r('db.js');
const { baseExercises, CATALOG_VERSION } = __r('catalog.js');
const { computePRs } = __r('calc.js');
const { conv, deepClone } = __r('util.js');

const DEFAULTS = {
  theme: 'dark', defaultUnit: 'lb', bodyUnit: 'lb', lenUnit: 'cm', statsUnit: 'lb',
  restW: 45, restE: 120, restD: 45, restSwitch: 10, restAuto: true,
  alert: 'both', volume: 35, vibrate: true, wakeLock: true,
  showRpe: false, formula: 'epley', maxRepsRM: 12,
  suggest: true, repLo: 8, repHi: 12, incLb: 5, incKg: 2.5,
  bwInVolume: false, weekStart: 1, weeklyGoal: 3,
  bar: { lb: 45, kg: 20 },
  plates: { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] },
  backupDays: 7, lastBackup: 0, backupSnooze: 0,
  push: { on: false, url: '', key: '', pub: '', priv: '', minRest: 60 },
};

const S = {
  ready: false, ver: 0,
  settings: deepClone(DEFAULTS),
  exercises: [], exMap: new Map(),
  routines: [], workouts: [], body: [],
  active: null,
};

const listeners = new Set();
function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(type = 'data') {
  if (type !== 'active') S.ver++;
  listeners.forEach((f) => { try { f(type); } catch (e) { console.error(e); } });
}

function mergeDeep(base, extra) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!extra) return out;
  for (const k of Object.keys(extra)) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = mergeDeep(base[k], v);
    else out[k] = v;
  }
  return out;
}

function sortWorkouts() { S.workouts.sort((a, b) => b.start - a.start); }
function rebuildEx() { S.exMap = new Map(S.exercises.map((e) => [e.id, e])); }

async function initStore() {
  const [st, exs, routines, workouts, body, active, catVer] = await Promise.all([
    kvGet('settings', {}), dbAll('exercises'), dbAll('routines'), dbAll('workouts'), dbAll('body'),
    kvGet('active', null), kvGet('catVer', 0),
  ]);
  S.settings = mergeDeep(DEFAULTS, st);
  S.exercises = exs;
  if (catVer < CATALOG_VERSION) {
    const have = new Set(exs.map((e) => e.id));
    const add = baseExercises().filter((e) => !have.has(e.id));
    if (add.length) { await dbPutMany('exercises', add); S.exercises = exs.concat(add); }
    await kvSet('catVer', CATALOG_VERSION);
  }
  rebuildEx();
  S.routines = routines.sort((a, b) => (a.order || 0) - (b.order || 0));
  S.workouts = workouts; sortWorkouts();
  S.body = body.sort((a, b) => b.date - a.date);
  S.active = active;
  S.ready = true;
  emit('data');
}

// ----- Ajustes -----
function setSettings(patch) {
  S.settings = mergeDeep(S.settings, patch);
  kvSet('settings', S.settings);
  emit('settings');
}

// ----- Ejercicios -----
const getEx = (id) => S.exMap.get(id);
function upsertExercise(ex) {
  const i = S.exercises.findIndex((e) => e.id === ex.id);
  if (i >= 0) S.exercises[i] = ex; else S.exercises.push(ex);
  rebuildEx(); dbPut('exercises', ex); emit();
}
function exerciseInUse(id) {
  return S.workouts.some((w) => w.exercises.some((i) => i.exId === id)) || S.routines.some((r) => r.items.some((i) => i.exId === id));
}
function removeExercise(id) {
  const ex = S.exMap.get(id); if (!ex) return;
  if (exerciseInUse(id) || !ex.custom) { upsertExercise({ ...ex, archived: true }); return 'archived'; }
  S.exercises = S.exercises.filter((e) => e.id !== id); rebuildEx(); dbDel('exercises', id); emit(); return 'deleted';
}

// ----- Rutinas -----
function upsertRoutine(r) {
  const i = S.routines.findIndex((x) => x.id === r.id);
  if (i >= 0) S.routines[i] = r; else { r.order = S.routines.length; S.routines.push(r); }
  dbPut('routines', r); emit();
}
function removeRoutine(id) { S.routines = S.routines.filter((r) => r.id !== id); dbDel('routines', id); emit(); }
function reorderRoutines(list) { S.routines = list; list.forEach((r, i) => { r.order = i; }); dbPutMany('routines', list); emit(); }

// ----- Entrenamientos -----
function upsertWorkout(w) {
  const i = S.workouts.findIndex((x) => x.id === w.id);
  if (i >= 0) S.workouts[i] = w; else S.workouts.push(w);
  sortWorkouts(); dbPut('workouts', w); emit();
}
function removeWorkout(id) { S.workouts = S.workouts.filter((w) => w.id !== id); dbDel('workouts', id); emit(); }

// ----- Cuerpo -----
function upsertBody(b) {
  const i = S.body.findIndex((x) => x.id === b.id);
  if (i >= 0) S.body[i] = b; else S.body.push(b);
  S.body.sort((a, c) => c.date - a.date); dbPut('body', b); emit();
}
function removeBody(id) { S.body = S.body.filter((b) => b.id !== id); dbDel('body', id); emit(); }

// ----- Entrenamiento activo -----
function setActive(w) {
  S.active = w;
  if (w) kvSet('active', w); else kvDel('active');
  emit('active');
}
function persistActive() { if (S.active) kvSet('active', S.active); }

async function wipeAll() {
  for (const s of ['exercises', 'routines', 'workouts', 'body', 'photos']) await dbClear(s);
  await kvDel('active'); await kvDel('settings'); await kvDel('catVer'); await kvDel('rest');
}
async function reloadAll() { await initStore(); }

// ----- Selectores memoizados -----
const memo = { ver: -1, hist: null, bw: null, prs: null };
function sync() { if (memo.ver !== S.ver) { memo.ver = S.ver; memo.hist = null; memo.bw = null; memo.prs = null; } }

function history(exId) {
  sync();
  if (!memo.hist) {
    const m = new Map();
    for (let i = S.workouts.length - 1; i >= 0; i--) {
      const w = S.workouts[i];
      for (const inst of w.exercises) { if (!m.has(inst.exId)) m.set(inst.exId, []); m.get(inst.exId).push({ w, inst }); }
    }
    memo.hist = m;
  }
  return memo.hist.get(exId) || [];
}
function lastInst(exId, beforeTs = Infinity, excludeId = null) {
  const h = history(exId);
  for (let i = h.length - 1; i >= 0; i--) {
    if (h[i].w.start < beforeTs && h[i].w.id !== excludeId && h[i].inst.sets.some((s) => s.done)) return h[i];
  }
  return null;
}

function bwAt(ts) {
  sync();
  if (!memo.bw) memo.bw = S.body.filter((b) => b.weight).map((b) => ({ t: b.date, lb: conv(b.weight, b.unit || S.settings.bodyUnit, 'lb') })).sort((a, b) => a.t - b.t);
  const arr = memo.bw; if (!arr.length) return 0;
  let v = arr[0].lb;
  for (const x of arr) { if (x.t <= ts) v = x.lb; else break; }
  return v;
}
function ctx() {
  return { formula: S.settings.formula, maxRepsRM: S.settings.maxRepsRM, bwInVolume: S.settings.bwInVolume, bwAt };
}
function prData() {
  sync();
  if (!memo.prs) memo.prs = computePRs(S.workouts, S.exMap, ctx());
  return memo.prs;
}
// PRs incluyendo un entrenamiento en edición/en curso
function prsWith(w) {
  const list = S.workouts.filter((x) => x.id !== w.id).concat([w]);
  return computePRs(list, S.exMap, ctx());
}
const activeExercises = () => S.exercises.filter((e) => !e.archived);

function allData() {
  return { app: 'gymlog', version: 1, exportedAt: Date.now(), settings: S.settings, exercises: S.exercises, routines: S.routines, workouts: S.workouts, body: S.body };
}

return { get DEFAULTS() { return DEFAULTS; }, get S() { return S; }, get on() { return on; }, get emit() { return emit; }, get initStore() { return initStore; }, get setSettings() { return setSettings; }, get getEx() { return getEx; }, get upsertExercise() { return upsertExercise; }, get exerciseInUse() { return exerciseInUse; }, get removeExercise() { return removeExercise; }, get upsertRoutine() { return upsertRoutine; }, get removeRoutine() { return removeRoutine; }, get reorderRoutines() { return reorderRoutines; }, get upsertWorkout() { return upsertWorkout; }, get removeWorkout() { return removeWorkout; }, get upsertBody() { return upsertBody; }, get removeBody() { return removeBody; }, get setActive() { return setActive; }, get persistActive() { return persistActive; }, get wipeAll() { return wipeAll; }, get reloadAll() { return reloadAll; }, get history() { return history; }, get lastInst() { return lastInst; }, get bwAt() { return bwAt; }, get ctx() { return ctx; }, get prData() { return prData; }, get prsWith() { return prsWith; }, get activeExercises() { return activeExercises; }, get allData() { return allData; } };
};

/* ===== db.js ===== */
__mods['db.js'] = function () {
// Capa mínima sobre IndexedDB. Todos los datos viven en el teléfono.
const DB_NAME = 'gymlog';
const DB_VER = 1;
const STORES = ['exercises', 'routines', 'workouts', 'body', 'photos'];
let dbp = null;

function openDB() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      STORES.forEach((s) => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'k' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    let result;
    const r = fn(t.objectStore(store));
    if (r && 'onsuccess' in r) r.onsuccess = () => { result = r.result; };
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

const dbAll = (store) => tx(store, 'readonly', (s) => s.getAll());
const dbGet = (store, id) => tx(store, 'readonly', (s) => s.get(id));
const dbPut = (store, obj) => tx(store, 'readwrite', (s) => s.put(obj));
const dbDel = (store, id) => tx(store, 'readwrite', (s) => s.delete(id));
const dbClear = (store) => tx(store, 'readwrite', (s) => s.clear());

async function dbPutMany(store, list) {
  if (!list.length) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, 'readwrite');
    const s = t.objectStore(store);
    list.forEach((o) => s.put(o));
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

async function kvGet(k, def = null) {
  const r = await tx('kv', 'readonly', (s) => s.get(k));
  return r ? r.v : def;
}
const kvSet = (k, v) => tx('kv', 'readwrite', (s) => s.put({ k, v }));
const kvDel = (k) => tx('kv', 'readwrite', (s) => s.delete(k));

async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) { /* ignore */ }
  return false;
}
async function storageInfo() {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      const p = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      return { usage: e.usage || 0, quota: e.quota || 0, persisted: p };
    }
  } catch (e) { /* ignore */ }
  return { usage: 0, quota: 0, persisted: false };
}

return { get openDB() { return openDB; }, get dbAll() { return dbAll; }, get dbGet() { return dbGet; }, get dbPut() { return dbPut; }, get dbDel() { return dbDel; }, get dbClear() { return dbClear; }, get dbPutMany() { return dbPutMany; }, get kvGet() { return kvGet; }, get kvSet() { return kvSet; }, get kvDel() { return kvDel; }, get requestPersist() { return requestPersist; }, get storageInfo() { return storageInfo; } };
};

/* ===== catalog.js ===== */
__mods['catalog.js'] = function () {
const { slug, norm } = __r('util.js');

const MUSCLES = [
  { key: 'pecho', label: 'Pecho', color: '#ef4444' },
  { key: 'espalda', label: 'Espalda', color: '#3b82f6' },
  { key: 'hombro', label: 'Hombro', color: '#f59e0b' },
  { key: 'biceps', label: 'Bíceps', color: '#10b981' },
  { key: 'triceps', label: 'Tríceps', color: '#14b8a6' },
  { key: 'antebrazo', label: 'Antebrazo', color: '#a3a3a3' },
  { key: 'cuadriceps', label: 'Cuádriceps', color: '#8b5cf6' },
  { key: 'isquios', label: 'Isquiotibiales', color: '#ec4899' },
  { key: 'gluteos', label: 'Glúteos', color: '#f97316' },
  { key: 'pantorrillas', label: 'Pantorrillas', color: '#84cc16' },
  { key: 'core', label: 'Abdomen / Core', color: '#06b6d4' },
];
const MUSCLE_MAP = Object.fromEntries(MUSCLES.map((m) => [m.key, m]));
const muscleLabel = (k) => (MUSCLE_MAP[k] ? MUSCLE_MAP[k].label : k || '—');

const EQUIP = [
  { key: 'barra', label: 'Barra olímpica' },
  { key: 'ezbar', label: 'Barra Z' },
  { key: 'mancuernas', label: 'Mancuernas' },
  { key: 'maquina', label: 'Máquina' },
  { key: 'polea', label: 'Polea / Cable' },
  { key: 'smith', label: 'Multipower (Smith)' },
  { key: 'libre', label: 'Peso libre' },
  { key: 'lastrado', label: 'Lastrado' },
  { key: 'corporal', label: 'Peso corporal' },
  { key: 'kettlebell', label: 'Kettlebell' },
  { key: 'banda', label: 'Banda elástica' },
  { key: 'otro', label: 'Otro' },
];
const equipLabel = (k) => (EQUIP.find((e) => e.key === k) || { label: k || '—' }).label;

const CATALOG_VERSION = 1;

// [nombre, músculo, equipo, unilateral]
const B = [
  // Pecho
  ['Press de banca con barra', 'pecho', 'barra'],
  ['Press de banca inclinado con barra', 'pecho', 'barra'],
  ['Press de banca declinado con barra', 'pecho', 'barra'],
  ['Press de banca con mancuernas', 'pecho', 'mancuernas'],
  ['Press inclinado con mancuernas', 'pecho', 'mancuernas'],
  ['Press declinado con mancuernas', 'pecho', 'mancuernas'],
  ['Press en máquina de pecho', 'pecho', 'maquina'],
  ['Press inclinado en máquina', 'pecho', 'maquina'],
  ['Press en Smith', 'pecho', 'smith'],
  ['Press inclinado en Smith', 'pecho', 'smith'],
  ['Aperturas con mancuernas', 'pecho', 'mancuernas'],
  ['Aperturas inclinadas con mancuernas', 'pecho', 'mancuernas'],
  ['Pec deck (aperturas en máquina)', 'pecho', 'maquina'],
  ['Cruce de poleas alto', 'pecho', 'polea'],
  ['Cruce de poleas bajo', 'pecho', 'polea'],
  ['Press de pecho en polea a una mano', 'pecho', 'polea', true],
  ['Fondos en paralelas (pecho)', 'pecho', 'corporal'],
  ['Fondos lastrados (pecho)', 'pecho', 'lastrado'],
  ['Flexiones', 'pecho', 'corporal'],
  ['Pullover con mancuerna', 'pecho', 'mancuernas'],
  // Espalda
  ['Dominadas', 'espalda', 'corporal'],
  ['Dominadas lastradas', 'espalda', 'lastrado'],
  ['Dominadas supinas (chin-up)', 'espalda', 'corporal'],
  ['Jalón al pecho', 'espalda', 'polea'],
  ['Jalón al pecho agarre cerrado', 'espalda', 'polea'],
  ['Jalón a una mano', 'espalda', 'polea', true],
  ['Remo con barra', 'espalda', 'barra'],
  ['Remo Pendlay', 'espalda', 'barra'],
  ['Remo con mancuerna a una mano', 'espalda', 'mancuernas', true],
  ['Remo en polea baja', 'espalda', 'polea'],
  ['Remo en polea a una mano', 'espalda', 'polea', true],
  ['Remo en máquina', 'espalda', 'maquina'],
  ['Remo T con apoyo en pecho', 'espalda', 'maquina'],
  ['Remo con apoyo en pecho con mancuernas', 'espalda', 'mancuernas'],
  ['Pullover en polea', 'espalda', 'polea'],
  ['Peso muerto convencional', 'espalda', 'barra'],
  ['Peso muerto rumano', 'isquios', 'barra'],
  ['Peso muerto sumo', 'espalda', 'barra'],
  ['Hiperextensiones (lumbar)', 'espalda', 'corporal'],
  ['Encogimientos con mancuernas (trapecio)', 'espalda', 'mancuernas'],
  ['Encogimientos con barra (trapecio)', 'espalda', 'barra'],
  ['Face pull', 'hombro', 'polea'],
  // Hombro (deltoide anterior, lateral y posterior)
  ['Press militar con barra', 'hombro', 'barra'],
  ['Press de hombro con mancuernas', 'hombro', 'mancuernas'],
  ['Press de hombro en máquina', 'hombro', 'maquina'],
  ['Press Arnold', 'hombro', 'mancuernas'],
  ['Press de hombro en Smith', 'hombro', 'smith'],
  ['Elevaciones laterales con mancuernas', 'hombro', 'mancuernas'],
  ['Elevaciones laterales en polea', 'hombro', 'polea', true],
  ['Elevaciones laterales en máquina', 'hombro', 'maquina'],
  ['Elevaciones frontales con mancuernas', 'hombro', 'mancuernas'],
  ['Elevaciones frontales en polea', 'hombro', 'polea'],
  ['Pájaros con mancuernas (deltoide posterior)', 'hombro', 'mancuernas'],
  ['Pájaros en máquina (pec deck inverso)', 'hombro', 'maquina'],
  ['Pájaros en polea', 'hombro', 'polea'],
  ['Remo al mentón', 'hombro', 'barra'],
  // Bíceps
  ['Curl con barra', 'biceps', 'barra'],
  ['Curl con barra Z', 'biceps', 'ezbar'],
  ['Curl con mancuernas', 'biceps', 'mancuernas'],
  ['Curl alterno con mancuernas', 'biceps', 'mancuernas', true],
  ['Curl martillo', 'biceps', 'mancuernas'],
  ['Curl martillo en polea con cuerda', 'biceps', 'polea'],
  ['Curl inclinado con mancuernas', 'biceps', 'mancuernas'],
  ['Curl concentrado', 'biceps', 'mancuernas', true],
  ['Curl predicador con barra Z', 'biceps', 'ezbar'],
  ['Curl predicador en máquina', 'biceps', 'maquina'],
  ['Curl en polea baja', 'biceps', 'polea'],
  ['Curl en polea a una mano', 'biceps', 'polea', true],
  ['Curl Spider', 'biceps', 'mancuernas'],
  // Tríceps
  ['Jalón de tríceps en polea (barra recta)', 'triceps', 'polea'],
  ['Jalón de tríceps con cuerda', 'triceps', 'polea'],
  ['Extensión de tríceps a una mano en polea', 'triceps', 'polea', true],
  ['Press francés con barra Z', 'triceps', 'ezbar'],
  ['Press francés con mancuernas', 'triceps', 'mancuernas'],
  ['Extensión de tríceps sobre la cabeza con mancuerna', 'triceps', 'mancuernas'],
  ['Extensión de tríceps sobre la cabeza en polea', 'triceps', 'polea'],
  ['Fondos en banco', 'triceps', 'corporal'],
  ['Fondos en paralelas (tríceps)', 'triceps', 'corporal'],
  ['Press de banca agarre cerrado', 'triceps', 'barra'],
  ['Patada de tríceps', 'triceps', 'mancuernas', true],
  ['Extensión de tríceps en máquina', 'triceps', 'maquina'],
  // Antebrazo
  ['Curl de muñeca con barra', 'antebrazo', 'barra'],
  ['Curl de muñeca inverso', 'antebrazo', 'ezbar'],
  ['Curl inverso con barra Z', 'antebrazo', 'ezbar'],
  ['Paseo del granjero', 'antebrazo', 'mancuernas'],
  ['Colgado en barra (agarre)', 'antebrazo', 'corporal'],
  // Cuádriceps
  ['Sentadilla con barra', 'cuadriceps', 'barra'],
  ['Sentadilla frontal', 'cuadriceps', 'barra'],
  ['Sentadilla en Smith', 'cuadriceps', 'smith'],
  ['Sentadilla goblet', 'cuadriceps', 'mancuernas'],
  ['Sentadilla Hack', 'cuadriceps', 'maquina'],
  ['Prensa de piernas', 'cuadriceps', 'maquina'],
  ['Prensa de piernas a una pierna', 'cuadriceps', 'maquina', true],
  ['Extensión de cuádriceps', 'cuadriceps', 'maquina'],
  ['Extensión de cuádriceps a una pierna', 'cuadriceps', 'maquina', true],
  ['Sentadilla búlgara', 'cuadriceps', 'mancuernas', true],
  ['Zancadas con mancuernas', 'cuadriceps', 'mancuernas', true],
  ['Zancadas caminando', 'cuadriceps', 'mancuernas'],
  ['Sentadilla pistol / a una pierna', 'cuadriceps', 'corporal', true],
  ['Step-up con mancuernas', 'cuadriceps', 'mancuernas', true],
  // Isquiotibiales
  ['Curl femoral acostado', 'isquios', 'maquina'],
  ['Curl femoral sentado', 'isquios', 'maquina'],
  ['Curl femoral a una pierna', 'isquios', 'maquina', true],
  ['Peso muerto rumano con mancuernas', 'isquios', 'mancuernas'],
  ['Peso muerto a una pierna', 'isquios', 'mancuernas', true],
  ['Buenos días con barra', 'isquios', 'barra'],
  ['Curl nórdico', 'isquios', 'corporal'],
  // Glúteos
  ['Hip thrust con barra', 'gluteos', 'barra'],
  ['Hip thrust en máquina', 'gluteos', 'maquina'],
  ['Hip thrust a una pierna', 'gluteos', 'libre', true],
  ['Puente de glúteo', 'gluteos', 'corporal'],
  ['Patada de glúteo en polea', 'gluteos', 'polea', true],
  ['Abducción de cadera en máquina', 'gluteos', 'maquina'],
  ['Aducción de cadera en máquina', 'gluteos', 'maquina'],
  ['Extensión de cadera en polea', 'gluteos', 'polea', true],
  // Pantorrillas
  ['Elevación de talones de pie', 'pantorrillas', 'maquina'],
  ['Elevación de talones sentado', 'pantorrillas', 'maquina'],
  ['Elevación de talones en prensa', 'pantorrillas', 'maquina'],
  ['Elevación de talones a una pierna', 'pantorrillas', 'mancuernas', true],
  // Core
  ['Crunch abdominal', 'core', 'corporal'],
  ['Crunch en polea', 'core', 'polea'],
  ['Crunch en máquina', 'core', 'maquina'],
  ['Elevación de piernas colgado', 'core', 'corporal'],
  ['Elevación de rodillas colgado', 'core', 'corporal'],
  ['Plancha', 'core', 'corporal'],
  ['Rueda abdominal', 'core', 'otro'],
  ['Russian twist', 'core', 'libre'],
  ['Leñador en polea (woodchopper)', 'core', 'polea', true],
  ['Pallof press', 'core', 'polea', true],
  ['Oblicuos laterales en banco', 'core', 'corporal', true],
];

function baseExercises() {
  return B.map(([name, muscle, equipment, uni]) => ({
    id: 'b_' + slug(name), name, muscle, equipment, unilateral: !!uni,
    unit: null, note: '', rest: null, custom: false, archived: false,
  }));
}

// Heurística para clasificar nombres (importación de Strong u otros)
const KW = [
  ['pecho', /bench|chest|pec |pec$|fly|flye|push[- ]?up|dip|press de banca|pecho|apertura/],
  ['espalda', /row|pull[- ]?up|chin[- ]?up|lat |pulldown|deadlift|shrug|back ext|remo|domin|jalon|peso muerto|trapecio/],
  ['hombro', /shoulder|overhead|lateral raise|front raise|rear delt|face pull|arnold|military|upright|hombro|militar|elevacion/],
  ['biceps', /curl|bicep|hammer|preacher/],
  ['triceps', /tricep|pushdown|skull|extension de tri|kickback|frances/],
  ['antebrazo', /wrist|forearm|farmer|muneca|antebrazo/],
  ['cuadriceps', /squat|leg press|leg ext|lunge|hack|step[- ]?up|sentadilla|prensa|zancada|cuadricep/],
  ['isquios', /hamstring|leg curl|romanian|rdl|good morning|femoral|isquio/],
  ['gluteos', /glute|hip thrust|abduct|adduct|bridge|gluteo/],
  ['pantorrillas', /calf|calves|pantorrilla|talones/],
  ['core', /crunch|plank|sit[- ]?up|abs|ab wheel|leg raise|knee raise|twist|woodchop|core|abdom/],
];
function guessMuscle(name) {
  const n = norm(name);
  for (const [k, re] of KW) if (re.test(n)) return k;
  return 'espalda';
}
function guessEquip(name) {
  const n = norm(name);
  if (/barbell|barra|\bbar\b/.test(n)) return /ez|z\b/.test(n) ? 'ezbar' : 'barra';
  if (/dumbbell|mancuerna/.test(n)) return 'mancuernas';
  if (/cable|pulley|polea|pushdown/.test(n)) return 'polea';
  if (/machine|maquina|pec deck|leg press|smith/.test(n)) return /smith/.test(n) ? 'smith' : 'maquina';
  if (/kettlebell/.test(n)) return 'kettlebell';
  if (/band/.test(n)) return 'banda';
  if (/weighted|lastrad/.test(n)) return 'lastrado';
  if (/bodyweight|body weight|corporal|push[- ]?up|pull[- ]?up|chin[- ]?up/.test(n)) return 'corporal';
  return 'libre';
}

return { get MUSCLES() { return MUSCLES; }, get MUSCLE_MAP() { return MUSCLE_MAP; }, get muscleLabel() { return muscleLabel; }, get EQUIP() { return EQUIP; }, get equipLabel() { return equipLabel; }, get CATALOG_VERSION() { return CATALOG_VERSION; }, get baseExercises() { return baseExercises; }, get guessMuscle() { return guessMuscle; }, get guessEquip() { return guessEquip; } };
};

/* ===== util.js ===== */
__mods['util.js'] = function () {
// Utilidades puras (sin DOM)
const LB_PER_KG = 2.2046226218;

function conv(v, from, to) {
  if (v == null || from === to || !from || !to) return v;
  return from === 'kg' ? v * LB_PER_KG : v / LB_PER_KG;
}
const round = (v, d = 0) => { const m = Math.pow(10, d); return Math.round(v * m) / m; };
const r1 = (v) => round(v, 1);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
const deepClone = (o) => JSON.parse(JSON.stringify(o));
function debounce(fn, ms) { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.flush = () => { clearTimeout(t); fn(); }; return f; }

function fmtNum(n, d = 0) {
  if (n == null || isNaN(n)) return '–';
  return Number(n).toLocaleString('es-MX', { maximumFractionDigits: d, minimumFractionDigits: 0 });
}
// Peso para mostrar/editar: sin ceros sobrantes
function fmtW(n) { if (n == null || n === '' || isNaN(n)) return ''; return String(round(Number(n), 2)); }
function parseNum(s) {
  if (s == null) return null;
  const t = String(s).trim().replace(',', '.');
  if (t === '') return null;
  const v = parseFloat(t);
  return isNaN(v) ? null : v;
}
function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }

// ---------- Fechas ----------
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const WEEKDAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const parseDayKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const startOfDay = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };
const startOfWeek = (ts, ws = 1) => { const d = new Date(startOfDay(ts)); const diff = (d.getDay() - ws + 7) % 7; d.setDate(d.getDate() - diff); return d.getTime(); };
const startOfMonth = (ts) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
const addMonths = (ts, n) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };
const startOfYear = (ts) => new Date(new Date(ts).getFullYear(), 0, 1).getTime();

function fmtDate(ts, kind = 'short') {
  const d = new Date(ts);
  if (kind === 'dm') return d.getDate() + ' ' + MONTHS[d.getMonth()];
  if (kind === 'my') return MONTHS[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
  if (kind === 'month') return MONTHS_LONG[d.getMonth()] + ' ' + d.getFullYear();
  if (kind === 'long') return WEEKDAYS_LONG[d.getDay()] + ', ' + d.getDate() + ' de ' + MONTHS_LONG[d.getMonth()] + ' de ' + d.getFullYear();
  return WEEKDAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}
function fmtTime(ts) { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function fmtDur(sec) {
  if (sec == null || isNaN(sec)) return '–';
  const m = Math.round(sec / 60);
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h ' + pad(m % 60) + ' min';
}
function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
}
const toInputDate = (ts) => dayKey(ts);
const toInputDT = (ts) => { const d = new Date(ts); return dayKey(ts) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const fromInputDate = (s) => (s ? parseDayKey(s) : null);
function fromInputDT(s) { if (!s) return null; const t = new Date(s).getTime(); return isNaN(t) ? null : t; }

// ---------- CSV ----------
function csvEscape(v, sep = ',') {
  if (v == null) return '';
  const s = String(v);
  return (s.includes(sep) || s.includes('"') || s.includes('\n') || s.includes('\r')) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCSV(rows, sep = ',') { return rows.map((r) => r.map((c) => csvEscape(c, sep)).join(sep)).join('\r\n'); }
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const cnt = (ch) => first.split(ch).length - 1;
  const sep = cnt(';') > cnt(',') ? ';' : cnt('\t') > cnt(',') ? '\t' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

return { get LB_PER_KG() { return LB_PER_KG; }, get conv() { return conv; }, get round() { return round; }, get r1() { return r1; }, get clamp() { return clamp; }, get uid() { return uid; }, get deepClone() { return deepClone; }, get debounce() { return debounce; }, get fmtNum() { return fmtNum; }, get fmtW() { return fmtW; }, get parseNum() { return parseNum; }, get slug() { return slug; }, get norm() { return norm; }, get pad() { return pad; }, get MONTHS() { return MONTHS; }, get MONTHS_LONG() { return MONTHS_LONG; }, get WEEKDAYS() { return WEEKDAYS; }, get WEEKDAYS_LONG() { return WEEKDAYS_LONG; }, get dayKey() { return dayKey; }, get parseDayKey() { return parseDayKey; }, get startOfDay() { return startOfDay; }, get addDays() { return addDays; }, get startOfWeek() { return startOfWeek; }, get startOfMonth() { return startOfMonth; }, get addMonths() { return addMonths; }, get startOfYear() { return startOfYear; }, get fmtDate() { return fmtDate; }, get fmtTime() { return fmtTime; }, get fmtDur() { return fmtDur; }, get fmtClock() { return fmtClock; }, get toInputDate() { return toInputDate; }, get toInputDT() { return toInputDT; }, get fromInputDate() { return fromInputDate; }, get fromInputDT() { return fromInputDT; }, get csvEscape() { return csvEscape; }, get toCSV() { return toCSV; }, get parseCSV() { return parseCSV; } };
};

/* ===== calc.js ===== */
__mods['calc.js'] = function () {
// Cálculos puros: 1RM, tonelaje, récords, series de tiempo, balance muscular, etc.
const { conv, startOfDay, addDays, startOfWeek, startOfMonth, addMonths, startOfYear, dayKey } = __r('util.js');

function est1RM(w, r, formula = 'epley', maxReps = 12) {
  if (!w || !r || r < 1 || r > maxReps) return 0;
  if (r === 1) return w;
  const ep = w * (1 + r / 30);
  const br = r < 37 ? (w * 36) / (37 - r) : ep;
  if (formula === 'brzycki') return br;
  if (formula === 'promedio') return (ep + br) / 2;
  return ep;
}

// Serie de trabajo: completada y no calentamiento
const isWork = (s) => !!s.done && s.type !== 'W' && (s.reps || 0) > 0;
const weightLb = (s) => conv(s.weight || 0, s.unit || 'lb', 'lb');
function loadLb(s, ex, ctx, ts) {
  let w = weightLb(s);
  if (ctx && ctx.bwInVolume && ctx.bwAt && ex && (ex.equipment === 'corporal' || ex.equipment === 'lastrado')) w += ctx.bwAt(ts) || 0;
  return w;
}

// Agrupa filas en rondas (unilateral: L+R = una ronda)
function roundsOf(inst) {
  const map = new Map(); const out = [];
  inst.sets.forEach((s) => {
    if (s.side) {
      let r = map.get(s.round);
      if (!r) { r = { round: s.round, type: s.type, rows: [] }; map.set(s.round, r); out.push(r); }
      r.rows.push(s);
    } else out.push({ round: s.round, type: s.type, rows: [s] });
  });
  return out;
}
const roundDone = (r) => r.rows.length > 0 && r.rows.every((x) => x.done);

function instStats(inst, ex, ctx, ts) {
  const st = { sets: 0, warm: 0, reps: 0, ton: 0, maxLb: 0, e1rm: 0, rows: 0 };
  for (const r of roundsOf(inst)) {
    const done = roundDone(r);
    if (r.type === 'W') { if (done) st.warm++; continue; }
    if (done) st.sets++;
    for (const s of r.rows) {
      if (!isWork(s)) continue;
      const lb = loadLb(s, ex, ctx, ts);
      st.reps += s.reps; st.ton += lb * s.reps; st.rows++;
      st.maxLb = Math.max(st.maxLb, weightLb(s));
      st.e1rm = Math.max(st.e1rm, est1RM(lb, s.reps, ctx.formula, ctx.maxRepsRM));
    }
  }
  return st;
}

function workoutStats(w, exMap, ctx) {
  const t = { sets: 0, warm: 0, reps: 0, ton: 0, exCount: 0, dur: 0, byMuscle: {} };
  for (const inst of w.exercises) {
    const ex = exMap.get(inst.exId);
    const st = instStats(inst, ex, ctx, w.start);
    if (st.sets + st.warm + st.rows === 0) continue;
    t.exCount++; t.sets += st.sets; t.warm += st.warm; t.reps += st.reps; t.ton += st.ton;
    const m = (ex && ex.muscle) || 'otro';
    const b = t.byMuscle[m] || (t.byMuscle[m] = { sets: 0, reps: 0, ton: 0 });
    b.sets += st.sets; b.reps += st.reps; b.ton += st.ton;
  }
  t.dur = w.end ? Math.max(0, (w.end - w.start) / 1000) : 0;
  return t;
}

// ---------- Récords personales ----------
const PR_LABEL = { weight: 'Peso máx.', e1rm: '1RM est.', reps: 'Reps', setVol: 'Volumen de serie', sessVol: 'Volumen de sesión' };

function computePRs(workouts, exMap, ctx) {
  const ws = workouts.slice().sort((a, b) => a.start - b.start);
  const rec = new Map(); const bySet = new Map(); const events = []; const EPS = 0.01;
  const add = (w, inst, s, kind, value) => {
    if (!bySet.has(s.id)) bySet.set(s.id, []);
    bySet.get(s.id).push(kind);
    events.push({ ts: w.start, wid: w.id, exId: inst.exId, side: s.side || null, kind, value, setId: s.id, reps: s.reps, weightLb: weightLb(s) });
  };
  for (const w of ws) {
    for (const inst of w.exercises) {
      const ex = exMap.get(inst.exId);
      const sess = new Map();
      for (const s of inst.sets) {
        if (!isWork(s)) continue;
        const key = inst.exId + '|' + (s.side || '');
        let r = rec.get(key);
        if (!r) { r = { seen: false, weight: 0, e1rm: 0, setVol: 0, sessVol: 0, repsAt: [] }; rec.set(key, r); }
        const lb = loadLb(s, ex, ctx, w.start), wl = weightLb(s), vol = lb * s.reps;
        const e = est1RM(lb, s.reps, ctx.formula, ctx.maxRepsRM);
        if (r.seen) {
          if (wl > r.weight + EPS) add(w, inst, s, 'weight', wl);
          if (e > r.e1rm + EPS) add(w, inst, s, 'e1rm', e);
          let best = 0; for (const x of r.repsAt) if (x.w >= lb - EPS && x.r > best) best = x.r;
          if (s.reps > best) add(w, inst, s, 'reps', s.reps);
          if (vol > r.setVol + EPS) add(w, inst, s, 'setVol', vol);
        }
        r.weight = Math.max(r.weight, wl); r.e1rm = Math.max(r.e1rm, e); r.setVol = Math.max(r.setVol, vol);
        r.repsAt.push({ w: lb, r: s.reps });
        r.repsAt = r.repsAt.filter((a) => !r.repsAt.some((b) => b !== a && b.w >= a.w && b.r >= a.r && (b.w > a.w || b.r > a.r)));
        const ss = sess.get(key) || { vol: 0, last: s, r };
        ss.vol += vol; ss.last = s; sess.set(key, ss);
      }
      for (const [, ss] of sess) {
        const r = ss.r;
        if (r.seen && ss.vol > r.sessVol + EPS) add(w, inst, ss.last, 'sessVol', ss.vol);
        r.sessVol = Math.max(r.sessVol, ss.vol);
        r.seen = true;
      }
    }
  }
  return { bySet, events };
}

// Récords actuales por ejercicio (y lado)
function exerciseRecords(history, exId, ctx, exMap) {
  const out = {};
  const ex = exMap.get(exId);
  for (const { w, inst } of history) {
    for (const s of inst.sets) {
      if (!isWork(s)) continue;
      const k = s.side || '';
      const r = out[k] || (out[k] = { weight: null, e1rm: null, setVol: null, sessVol: null, repsAt: {} });
      const lb = loadLb(s, ex, ctx, w.start), wl = weightLb(s), vol = lb * s.reps;
      const e = est1RM(lb, s.reps, ctx.formula, ctx.maxRepsRM);
      const upd = (f, v, extra) => { if (!r[f] || v > r[f].value) r[f] = { value: v, ts: w.start, reps: s.reps, w: wl, ...extra }; };
      upd('weight', wl); if (e) upd('e1rm', e); upd('setVol', vol);
      const rk = String(Math.round(wl * 10) / 10);
      if (!r.repsAt[rk] || s.reps > r.repsAt[rk].reps) r.repsAt[rk] = { w: wl, reps: s.reps, ts: w.start };
    }
    const sides = {};
    for (const s of inst.sets) if (isWork(s)) { const k = s.side || ''; sides[k] = (sides[k] || 0) + loadLb(s, ex, ctx, w.start) * s.reps; }
    for (const k of Object.keys(sides)) { const r = out[k]; if (r && (!r.sessVol || sides[k] > r.sessVol.value)) r.sessVol = { value: sides[k], ts: w.start }; }
  }
  return out;
}

// ---------- Rangos y series ----------
function bucketStart(ts, gran, ws = 1) {
  if (gran === 'day') return startOfDay(ts);
  if (gran === 'week') return startOfWeek(ts, ws);
  if (gran === 'month') return startOfMonth(ts);
  return startOfYear(ts);
}
function nextBucket(s, gran) {
  if (gran === 'day') return addDays(s, 1);
  if (gran === 'week') return addDays(s, 7);
  if (gran === 'month') return addMonths(s, 1);
  return new Date(new Date(s).getFullYear() + 1, 0, 1).getTime();
}
function makeBuckets(from, to, gran, ws = 1) {
  const out = []; let s = bucketStart(from, gran, ws);
  let guard = 0;
  while (s <= to && guard++ < 800) { out.push(s); s = nextBucket(s, gran); }
  return out;
}
function autoGran(from, to) {
  const days = (to - from) / 86400000;
  return days <= 35 ? 'day' : days <= 130 ? 'week' : 'month';
}
function rangeFor(preset, now, ws, firstTs) {
  const end = addDays(startOfDay(now), 1) - 1;
  switch (preset) {
    case 'thisWeek': return { from: startOfWeek(now, ws), to: end };
    case 'thisMonth': return { from: startOfMonth(now), to: end };
    case 'lastMonth': { const f = addMonths(startOfMonth(now), -1); return { from: f, to: startOfMonth(now) - 1 }; }
    case '4w': return { from: addDays(startOfDay(now), -27), to: end };
    case '12w': return { from: addDays(startOfDay(now), -83), to: end };
    case '6m': return { from: addMonths(startOfMonth(now), -5), to: end };
    case '1y': return { from: addMonths(startOfMonth(now), -11), to: end };
    case 'year': return { from: startOfYear(now), to: end };
    case 'all': return { from: firstTs ? startOfDay(firstTs) : addDays(startOfDay(now), -83), to: end };
    default: return { from: addDays(startOfDay(now), -83), to: end };
  }
}
function prevRange(range, preset) {
  const { from, to } = range;
  if (preset === 'thisMonth' || preset === 'lastMonth') {
    const f = addMonths(startOfMonth(from), -1);
    const t = preset === 'thisMonth' ? Math.min(addMonths(f, 1) - 1, f + (to - from)) : startOfMonth(from) - 1;
    return { from: f, to: t };
  }
  if (preset === 'thisWeek') return { from: addDays(from, -7), to: addDays(from, -7) + (to - from) };
  if (preset === 'year') { const f = new Date(new Date(from).getFullYear() - 1, 0, 1).getTime(); return { from: f, to: f + (to - from) }; }
  const len = to - from;
  return { from: from - len - 1, to: from - 1 };
}

// Entradas por entrenamiento según el alcance
function collect(workouts, exMap, ctx, { from, to, scope }) {
  const out = [];
  for (const w of workouts) {
    if (w.start < from || w.start > to) continue;
    let e = null;
    if (!scope || scope.type === 'all') {
      const st = workoutStats(w, exMap, ctx);
      if (st.sets + st.warm + st.reps === 0) continue;
      let e1 = 0, mx = 0;
      e = { ts: w.start, wid: w.id, ton: st.ton, sets: st.sets, reps: st.reps, dur: st.dur, e1rm: e1, weight: mx };
    } else {
      e = { ts: w.start, wid: w.id, ton: 0, sets: 0, reps: 0, dur: 0, e1rm: 0, weight: 0 };
      let any = false;
      for (const inst of w.exercises) {
        const ex = exMap.get(inst.exId);
        const match = scope.type === 'ex' ? inst.exId === scope.id : ex && ex.muscle === scope.id;
        if (!match) continue;
        const st = instStats(inst, ex, ctx, w.start);
        if (st.sets + st.rows === 0) continue;
        any = true;
        e.ton += st.ton; e.sets += st.sets; e.reps += st.reps;
        e.e1rm = Math.max(e.e1rm, st.e1rm); e.weight = Math.max(e.weight, st.maxLb);
      }
      if (!any) continue;
      e.dur = w.end ? (w.end - w.start) / 1000 : 0;
    }
    out.push(e);
  }
  return out;
}

const SUM = new Set(['ton', 'sets', 'reps', 'dur']);
function bucketize(entries, buckets, gran, metric, ws = 1) {
  const idx = new Map(buckets.map((b, i) => [b, i]));
  const vals = buckets.map(() => ({ sum: 0, max: 0, n: 0 }));
  for (const e of entries) {
    const i = idx.get(bucketStart(e.ts, gran, ws));
    if (i == null) continue;
    const v = vals[i]; v.n++;
    if (metric === 'sessions') v.sum += 1;
    else if (SUM.has(metric)) v.sum += e[metric];
    else v.max = Math.max(v.max, e[metric]);
  }
  return buckets.map((start, i) => {
    const v = vals[i];
    const value = metric === 'sessions' || SUM.has(metric) ? v.sum : (v.n ? v.max : null);
    return { start, value: metric === 'dur' && value != null ? value / 60 : value, n: v.n };
  });
}
// Por sesión (sin agrupar): para un ejercicio
function perSession(entries, metric) {
  return entries.map((e) => ({ start: e.ts, value: metric === 'dur' ? e.dur / 60 : metric === 'sessions' ? 1 : e[metric], n: 1, wid: e.wid }));
}

function muscleTotals(workouts, exMap, ctx, from, to) {
  const out = {};
  for (const w of workouts) {
    if (w.start < from || w.start > to) continue;
    const st = workoutStats(w, exMap, ctx);
    for (const [m, b] of Object.entries(st.byMuscle)) {
      const o = out[m] || (out[m] = { sets: 0, reps: 0, ton: 0 });
      o.sets += b.sets; o.reps += b.reps; o.ton += b.ton;
    }
  }
  return out;
}

function dayStats(workouts, exMap, ctx) {
  const m = new Map();
  for (const w of workouts) {
    const k = dayKey(w.start);
    const st = workoutStats(w, exMap, ctx);
    const o = m.get(k) || { n: 0, ton: 0, dur: 0, sets: 0, names: [] };
    o.n++; o.ton += st.ton; o.dur += st.dur; o.sets += st.sets; o.names.push(w.name);
    m.set(k, o);
  }
  return m;
}

function weekStreak(workouts, ws, goal, now = Date.now()) {
  const counts = new Map();
  for (const w of workouts) { const k = startOfWeek(w.start, ws); counts.set(k, (counts.get(k) || 0) + 1); }
  let cur = startOfWeek(now, ws), n = 0;
  if ((counts.get(cur) || 0) < goal) cur = addDays(cur, -7);
  while ((counts.get(cur) || 0) >= goal) { n++; cur = addDays(cur, -7); }
  let best = 0, run = 0; const keys = [...counts.keys()].sort((a, b) => a - b);
  let prev = null;
  for (const k of keys) {
    if (counts.get(k) < goal) { run = 0; prev = k; continue; }
    run = prev != null && addDays(prev, 7) === k && counts.get(prev) >= goal ? run + 1 : 1;
    best = Math.max(best, run); prev = k;
  }
  return { current: n, best, thisWeek: counts.get(startOfWeek(now, ws)) || 0 };
}

// Balance izquierda / derecha en ejercicios unilaterales
function lrBalance(workouts, exMap, ctx, from, to) {
  const res = new Map();
  for (const w of workouts) {
    if (w.start < from || w.start > to) continue;
    for (const inst of w.exercises) {
      const ex = exMap.get(inst.exId);
      if (!ex || !ex.unilateral) continue;
      for (const s of inst.sets) {
        if (!isWork(s) || !s.side) continue;
        const r = res.get(inst.exId) || { exId: inst.exId, L: { ton: 0, reps: 0, e1rm: 0 }, R: { ton: 0, reps: 0, e1rm: 0 } };
        const o = r[s.side]; const lb = loadLb(s, ex, ctx, w.start);
        o.ton += lb * s.reps; o.reps += s.reps; o.e1rm = Math.max(o.e1rm, est1RM(lb, s.reps, ctx.formula, ctx.maxRepsRM));
        res.set(inst.exId, r);
      }
    }
  }
  return [...res.values()].map((r) => {
    const a = r.L.e1rm || r.L.ton, b = r.R.e1rm || r.R.ton;
    const mx = Math.max(a, b);
    return { ...r, diffPct: mx ? (Math.abs(a - b) / mx) * 100 : 0, weaker: a === b ? null : a < b ? 'L' : 'R' };
  }).filter((r) => r.L.reps + r.R.reps > 0);
}

// Serie de referencia ("Anterior") para una fila
function prevSetFor(prevInst, inst, set) {
  if (!prevInst) return null;
  const grp = (s) => (s.type === 'W' ? 'W' : 'N') + '|' + (s.side || '');
  const g = grp(set);
  const idx = inst.sets.filter((x) => grp(x) === g).indexOf(set);
  const cands = prevInst.sets.filter((x) => grp(x) === g && x.done !== false);
  return idx >= 0 ? cands[idx] || null : null;
}

// Progresión sugerida (doble progresión)
function suggestNext(prevInst, ex, settings) {
  if (!prevInst) return null;
  const work = prevInst.sets.filter((s) => isWork(s));
  if (!work.length) return null;
  const unit = (ex && ex.unit) || settings.defaultUnit || 'lb';
  const bySide = {};
  work.forEach((s) => { (bySide[s.side || ''] = bySide[s.side || ''] || []).push(s); });
  let res = null;
  for (const k of Object.keys(bySide)) {
    const sets = bySide[k];
    const top = Math.max(...sets.map((s) => conv(s.weight || 0, s.unit || 'lb', unit)));
    const atTop = sets.filter((s) => conv(s.weight || 0, s.unit || 'lb', unit) >= top - 0.01);
    const minReps = Math.min(...atTop.map((s) => s.reps));
    const rpes = sets.filter((s) => s.rpe != null).map((s) => s.rpe);
    const hard = rpes.length && rpes.reduce((a, b) => a + b, 0) / rpes.length >= 9.5;
    let r;
    const lo = settings.repLo || 8, hi = settings.repHi || 12;
    const inc = unit === 'kg' ? settings.incKg || 2.5 : settings.incLb || 5;
    if (top > 0 && minReps >= hi && !hard) r = { weight: top + inc, reps: lo, why: `Lograste ${minReps}+ reps en todas: sube ${inc} ${unit}` };
    else if (minReps >= lo) r = { weight: top, reps: Math.min(hi, minReps + 1), why: 'Mismo peso, busca +1 rep' };
    else r = { weight: top, reps: Math.max(lo, minReps), why: 'Repite el peso y llega al rango' };
    if (!res || r.weight < res.weight || (r.weight === res.weight && r.reps < res.reps)) res = r;
  }
  return res ? { ...res, unit } : null;
}

function bestE1rmIn(history, ex, ctx) {
  let b = 0;
  for (const { w, inst } of history) for (const s of inst.sets) if (isWork(s)) b = Math.max(b, est1RM(loadLb(s, ex, ctx, w.start), s.reps, ctx.formula, ctx.maxRepsRM));
  return b;
}

return { get est1RM() { return est1RM; }, get isWork() { return isWork; }, get weightLb() { return weightLb; }, get loadLb() { return loadLb; }, get roundsOf() { return roundsOf; }, get roundDone() { return roundDone; }, get instStats() { return instStats; }, get workoutStats() { return workoutStats; }, get PR_LABEL() { return PR_LABEL; }, get computePRs() { return computePRs; }, get exerciseRecords() { return exerciseRecords; }, get bucketStart() { return bucketStart; }, get nextBucket() { return nextBucket; }, get makeBuckets() { return makeBuckets; }, get autoGran() { return autoGran; }, get rangeFor() { return rangeFor; }, get prevRange() { return prevRange; }, get collect() { return collect; }, get bucketize() { return bucketize; }, get perSession() { return perSession; }, get muscleTotals() { return muscleTotals; }, get dayStats() { return dayStats; }, get weekStreak() { return weekStreak; }, get lrBalance() { return lrBalance; }, get prevSetFor() { return prevSetFor; }, get suggestNext() { return suggestNext; }, get bestE1rmIn() { return bestE1rmIn; } };
};

/* ===== ui.js ===== */
__mods['ui.js'] = function () {
// Helpers de interfaz: creación de nodos, hojas, avisos, iconos
const SVGNS = 'http://www.w3.org/2000/svg';
const DEFER = new Set(['value', 'checked', 'selectedIndex']);

function setAttrs(el, attrs, svg) {
  const deferred = [];
  for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') { if (svg) el.setAttribute('class', v); else el.className = v; }
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k.length > 2 && k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (!svg && DEFER.has(k)) deferred.push([k, v]);
    else el.setAttribute(k, v === true ? '' : v);
  }
  return deferred;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
}
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  const d = attrs ? setAttrs(el, attrs, false) : [];
  append(el, kids);
  d.forEach(([k, v]) => { el[k] = v; });
  return el;
}
function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  if (attrs) setAttrs(el, attrs, true);
  append(el, kids);
  return el;
}
const $ = (sel, root = document) => root.querySelector(sel);
function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

// ----- Iconos -----
const P = {
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M20 6L9 17l-5-5', x: 'M18 6L6 18M6 6l12 12',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  right: 'M9 6l6 6-6 6', left: 'M15 6l-6 6 6 6', down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  undo: 'M3 7v6h6M3 13a9 9 0 1 0 3-7',
  timer: 'M10 2h4M12 14l3-3M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
  search: 'M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  copy: 'M9 9h11v11H9zM5 15V4h11',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  bell: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  arrowUp: 'M12 19V5M5 12l7-7 7 7', arrowDown: 'M12 5v14M19 12l-7 7-7-7',
  skip: 'M5 4l10 8-10 8zM19 5v14',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  scale: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 9a4 4 0 0 1 8 0l-2 1.5h-4z',
  info: 'M12 16v-4M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  calc: 'M6 2h12a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8',
  swap: 'M7 16V4M3 8l4-4 4 4M17 8v12M21 16l-4 4-4-4',
  play: 'M6 4l14 8-14 8z', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', star: 'M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z',
};
function icon(name, size = 22, extra = '') {
  const el = document.createElement('span');
  el.className = 'ico ' + extra;
  el.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${P[name] || P.info}"/></svg>`;
  return el;
}

// ----- Avisos -----
let toastTimer = null;
function toast(msg, opts = {}) {
  let box = document.getElementById('toast');
  if (!box) { box = h('div', { id: 'toast', class: 'toast' }); document.body.append(box); }
  clear(box);
  box.append(h('span', { class: 'toast-msg' }, msg));
  if (opts.action) box.append(h('button', { class: 'toast-act', onclick: () => { box.classList.remove('show'); opts.action.fn(); } }, opts.action.label));
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), opts.ms || (opts.action ? 6500 : 2600));
}

// ----- Hojas (modales inferiores) -----
function openSheet({ title = '', body, footer = null, full = false, onClose = null, cls = '' }) {
  const back = h('div', { class: 'sheet-back' });
  const head = h('div', { class: 'sheet-head' },
    h('div', { class: 'sheet-title' }, title),
    h('button', { class: 'icon-btn', 'aria-label': 'Cerrar', onclick: () => close() }, icon('x', 22)));
  const content = h('div', { class: 'sheet-body' });
  const box = h('div', { class: 'sheet ' + (full ? 'full ' : '') + cls, role: 'dialog' }, head, content);
  const ctrl = { el: box, content, back, close, setTitle: (t) => { head.firstChild.textContent = t; } };
  let closed = false;
  function close(result) {
    if (closed) return; closed = true;
    box.classList.remove('open'); back.classList.remove('open');
    setTimeout(() => { back.remove(); }, 220);
    if (onClose) onClose(result);
  }
  const b = typeof body === 'function' ? body(ctrl) : body;
  if (b) content.append(b);
  if (footer) { const f = typeof footer === 'function' ? footer(ctrl) : footer; if (f) box.append(h('div', { class: 'sheet-foot' }, f)); }
  back.append(box);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  document.body.append(back);
  requestAnimationFrame(() => { back.classList.add('open'); box.classList.add('open'); });
  return ctrl;
}

function confirmBox(msg, { ok = 'Aceptar', danger = false, title = '', cancel = 'Cancelar' } = {}) {
  return new Promise((resolve) => {
    let res = false;
    openSheet({
      title, onClose: () => resolve(res),
      body: h('div', { class: 'confirm-msg' }, msg),
      footer: (c) => h('div', { class: 'row gap' },
        h('button', { class: 'btn ghost grow', onclick: () => c.close() }, cancel),
        h('button', { class: 'btn grow ' + (danger ? 'danger' : 'primary'), onclick: () => { res = true; c.close(); } }, ok)),
    });
  });
}

function promptBox({ title = '', label = '', value = '', placeholder = '', ok = 'Guardar', mode = 'text', multiline = false } = {}) {
  return new Promise((resolve) => {
    let res = null;
    const input = multiline
      ? h('textarea', { class: 'input', rows: 4, placeholder, value })
      : h('input', { class: 'input', type: 'text', inputmode: mode, placeholder, value, enterkeyhint: 'done' });
    const c = openSheet({
      title, onClose: () => resolve(res),
      body: h('div', {}, label ? h('label', { class: 'lbl' }, label) : null, input),
      footer: (cc) => h('button', { class: 'btn primary block', onclick: () => { res = input.value; cc.close(); } }, ok),
    });
    setTimeout(() => { try { input.focus(); input.select && input.select(); } catch (e) { /* */ } }, 250);
    if (!multiline) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { res = input.value; c.close(); } });
  });
}

// items: [{label, icon, danger, fn, sub}]
function menuSheet(title, items) {
  return openSheet({
    title, cls: 'menu',
    body: (c) => h('div', { class: 'menu-list' }, items.filter(Boolean).map((it) =>
      h('button', { class: 'menu-item' + (it.danger ? ' danger' : ''), onclick: () => { c.close(); setTimeout(() => it.fn && it.fn(), 60); } },
        it.icon ? icon(it.icon, 20) : null,
        h('span', { class: 'grow' }, it.label, it.sub ? h('small', {}, it.sub) : null)))),
  });
}

// ----- Controles -----
function seg(options, value, onChange) {
  const wrap = h('div', { class: 'seg' });
  const btns = options.map((o) => {
    const b = h('button', { type: 'button', class: 'seg-btn' + (o.value === value ? ' on' : ''), onclick: () => { set(o.value); onChange && onChange(o.value); } }, o.label);
    b.dataset.v = o.value; wrap.append(b); return b;
  });
  function set(v) { btns.forEach((b) => b.classList.toggle('on', b.dataset.v === String(v))); wrap.value = v; }
  wrap.value = value; wrap.set = set;
  return wrap;
}
function toggle(value, onChange) {
  const el = h('button', { type: 'button', class: 'switch' + (value ? ' on' : ''), role: 'switch', 'aria-checked': String(!!value) });
  el.addEventListener('click', () => { const v = !el.classList.contains('on'); el.classList.toggle('on', v); el.setAttribute('aria-checked', String(v)); onChange && onChange(v); });
  return el;
}
function select(options, value, onChange, cls = '') {
  const el = h('select', { class: 'input ' + cls, onchange: () => onChange && onChange(el.value) },
    options.map((o) => h('option', { value: o.value }, o.label)));
  el.value = value == null ? '' : value;
  return el;
}
function field(label, input, hint) {
  return h('div', { class: 'field' }, h('label', { class: 'lbl' }, label), input, hint ? h('div', { class: 'hint' }, hint) : null);
}
function settingRow(label, control, sub) {
  return h('div', { class: 'srow' }, h('div', { class: 'grow' }, h('div', { class: 'srow-t' }, label), sub ? h('div', { class: 'hint' }, sub) : null), control);
}
function numField({ value = '', placeholder = '', onInput, mode = 'decimal', cls = '', max = 6 } = {}) {
  const el = h('input', { class: 'input num ' + cls, type: 'text', inputmode: mode, autocomplete: 'off', placeholder, maxlength: max, value: value == null ? '' : value });
  el.addEventListener('input', () => onInput && onInput(el.value));
  el.addEventListener('focus', () => { setTimeout(() => { try { el.select(); } catch (e) { /* */ } }, 0); });
  return el;
}
function emptyState(ic, title, text, action) {
  return h('div', { class: 'empty' }, icon(ic, 40), h('div', { class: 'empty-t' }, title), text ? h('div', { class: 'hint' }, text) : null, action || null);
}
function pageHead(title, right) {
  return h('div', { class: 'page-head' }, h('h1', {}, title), right ? h('div', { class: 'row gap' }, right) : null);
}
function card(...kids) { return h('div', { class: 'card' }, ...kids); }
function chips(options, value, onChange) {
  const wrap = h('div', { class: 'chips' });
  options.forEach((o) => {
    const b = h('button', { type: 'button', class: 'chip' + (o.value === value ? ' on' : ''), onclick: () => { wrap.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onChange(o.value); } }, o.label);
    wrap.append(b);
  });
  return wrap;
}

function haptic(ms = 12) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* iOS no lo soporta */ } }

// Descarga o comparte un archivo (iPhone: hoja de compartir → Guardar en Archivos)
async function saveFile(name, data, mime = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  try {
    const file = new File([blob], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
  return true;
}
function pickFile(accept = '') {
  return new Promise((resolve) => {
    const inp = h('input', { type: 'file', accept, style: { display: 'none' } });
    inp.addEventListener('change', () => { resolve(inp.files && inp.files[0] ? inp.files[0] : null); inp.remove(); });
    document.body.append(inp); inp.click();
  });
}

return { get h() { return h; }, get s() { return s; }, get $() { return $; }, get clear() { return clear; }, get icon() { return icon; }, get toast() { return toast; }, get openSheet() { return openSheet; }, get confirmBox() { return confirmBox; }, get promptBox() { return promptBox; }, get menuSheet() { return menuSheet; }, get seg() { return seg; }, get toggle() { return toggle; }, get select() { return select; }, get field() { return field; }, get settingRow() { return settingRow; }, get numField() { return numField; }, get emptyState() { return emptyState; }, get pageHead() { return pageHead; }, get card() { return card; }, get chips() { return chips; }, get haptic() { return haptic; }, get saveFile() { return saveFile; }, get pickFile() { return pickFile; } };
};

/* ===== nav.js ===== */
__mods['nav.js'] = function () {
// Navegación por hash
const go = (path) => { location.hash = '#' + path; };
const goReplace = (path) => { location.replace('#' + path); };
const back = () => window.history.back();
const here = () => (location.hash.slice(1) || '/');
const bus = { rerender: () => {} };

return { get go() { return go; }, get goReplace() { return goReplace; }, get back() { return back; }, get here() { return here; }, get bus() { return bus; } };
};

/* ===== timer.js ===== */
__mods['timer.js'] = function () {
// Temporizador de descanso (por hora real, no por intervalos), sonido, vibración y pantalla encendida
const { S } = __r('store.js');
const { kvSet, kvGet, kvDel } = __r('db.js');
const { uid } = __r('util.js');
const { schedulePush, cancelPush } = __r('push.js');

const rest = { on: false, endsAt: 0, total: 0, done: false, fired: false, info: null, id: null };
const subs = new Set();
function onRest(fn) { subs.add(fn); return () => subs.delete(fn); }
function notify() { subs.forEach((f) => { try { f(rest); } catch (e) { console.error(e); } }); }
let iv = null;

function persist() {
  if (rest.on) kvSet('rest', { endsAt: rest.endsAt, total: rest.total, info: rest.info, id: rest.id });
  else kvDel('rest');
}
function ensureTick() { if (!iv) iv = setInterval(tick, 250); }
function stopTick() { if (iv) { clearInterval(iv); iv = null; } }

function tick() {
  if (!rest.on) { stopTick(); return; }
  if (!rest.done && Date.now() >= rest.endsAt) {
    rest.done = true;
    if (!rest.fired) { rest.fired = true; fire(); cancelPush(rest.id); }
  }
  notify();
}

function startRest(sec, info) {
  if (rest.on && rest.id) cancelPush(rest.id);
  rest.on = true; rest.done = false; rest.fired = false; rest.total = sec; rest.endsAt = Date.now() + sec * 1000;
  rest.info = info || null; rest.id = uid();
  persist(); ensureTick(); notify();
  const p = S.settings.push;
  if (p.on && sec >= (p.minRest || 60)) schedulePush(rest.id, rest.endsAt, rest.info);
}
function adjustRest(delta) {
  if (!rest.on) return;
  if (rest.done) {
    if (delta <= 0) return;
    rest.done = false; rest.fired = false; rest.endsAt = Date.now() + delta * 1000; rest.total = delta;
  } else {
    rest.endsAt += delta * 1000; rest.total = Math.max(1, rest.total + delta);
    if (rest.endsAt <= Date.now()) rest.endsAt = Date.now() + 1000;
  }
  const old = rest.id; rest.id = uid(); cancelPush(old);
  persist(); notify();
  const p = S.settings.push;
  if (p.on && (rest.endsAt - Date.now()) / 1000 >= (p.minRest || 60)) schedulePush(rest.id, rest.endsAt, rest.info);
}
function skipRest() {
  if (rest.id) cancelPush(rest.id);
  rest.on = false; rest.done = false; rest.info = null; rest.id = null;
  persist(); stopTick(); notify();
}
const remaining = () => (rest.on ? Math.ceil((rest.endsAt - Date.now()) / 1000) : 0);

async function resumeRest() {
  const r = await kvGet('rest', null);
  if (!r) return;
  if (Date.now() - r.endsAt > 10 * 60 * 1000) { kvDel('rest'); return; }
  rest.on = true; rest.endsAt = r.endsAt; rest.total = r.total; rest.info = r.info; rest.id = r.id;
  rest.done = Date.now() >= r.endsAt; rest.fired = rest.done;
  ensureTick(); notify();
}

// ----- Alertas -----
let actx = null;
function unlockAudio() {
  try {
    if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; actx = new C(); }
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { /* ignore */ }
}
function beep(times = 3) {
  if (!actx) return;
  const vol = Math.max(0, Math.min(1, (S.settings.volume || 0) / 100));
  if (vol <= 0) return;
  const t0 = actx.currentTime + 0.02;
  for (let i = 0; i < times; i++) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = i === times - 1 ? 1175 : 880;
    const t = t0 + i * 0.24;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.6), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.2);
  }
}
function fire() {
  const mode = S.settings.alert;
  if (mode === 'none') return;
  if (mode === 'visual' || mode === 'both') {
    document.body.classList.add('flash');
    setTimeout(() => document.body.classList.remove('flash'), 1400);
  }
  if (mode === 'sound' || mode === 'both') beep(3);
  if (S.settings.vibrate) { try { if (navigator.vibrate) navigator.vibrate([200, 80, 200]); } catch (e) { /* */ } }
}

// ----- Pantalla encendida -----
let wl = null, wantWake = false;
async function wakeOn() {
  wantWake = true;
  if (!S.settings.wakeLock) return;
  try {
    if ('wakeLock' in navigator && !wl) {
      wl = await navigator.wakeLock.request('screen');
      wl.addEventListener('release', () => { wl = null; });
    }
  } catch (e) { wl = null; }
}
function wakeOff() { wantWake = false; try { if (wl) wl.release(); } catch (e) { /* */ } wl = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (wantWake) wakeOn(); tick(); }
});

return { get rest() { return rest; }, get onRest() { return onRest; }, get tick() { return tick; }, get startRest() { return startRest; }, get adjustRest() { return adjustRest; }, get skipRest() { return skipRest; }, get remaining() { return remaining; }, get resumeRest() { return resumeRest; }, get unlockAudio() { return unlockAudio; }, get beep() { return beep; }, get fire() { return fire; }, get wakeOn() { return wakeOn; }, get wakeOff() { return wakeOff; } };
};

/* ===== push.js ===== */
__mods['push.js'] = function () {
// Aviso opcional con la pantalla bloqueada (Web Push). Solo viaja la hora del aviso; el historial nunca sale del teléfono.
const { S } = __r('store.js');
const { kvGet, kvSet } = __r('db.js');

const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromB64u(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

function pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }

// Genera el par de claves VAPID en el propio teléfono
async function generateVapid() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  return { pub: b64u(pub), priv: JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }) };
}

async function enablePush() {
  const p = S.settings.push;
  if (!pushSupported()) throw new Error('Este navegador no admite notificaciones push. En iPhone instala la app en la pantalla de inicio (iOS 16.4 o superior).');
  if (!p.pub) throw new Error('Falta la clave pública VAPID.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Permiso de notificaciones denegado.');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(p.pub) });
  await kvSet('pushSub', sub.toJSON());
  return true;
}

async function call(path, body) {
  const p = S.settings.push;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(p.url.replace(/\/$/, '') + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-key': p.key || '' }, body: JSON.stringify(body), signal: ctl.signal });
    return r.ok;
  } catch (e) { return false; } finally { clearTimeout(t); }
}

async function schedulePush(id, dueAt, info) {
  const p = S.settings.push;
  if (!p.on || !p.url || !navigator.onLine) return false;
  const sub = await kvGet('pushSub'); if (!sub) return false;
  const title = 'Descanso completado';
  const body = info ? [info.exName, info.text, info.label].filter(Boolean).join(' · ') : 'Es hora de la siguiente serie';
  await kvSet('restNotice', { id, dueAt, title, body });
  return call('/schedule', { id, dueAt, sub });
}
async function cancelPush(id) {
  const p = S.settings.push;
  if (!p.on || !p.url || !id) return false;
  return call('/cancel', { id });
}
async function testPush() {
  const sub = await kvGet('pushSub');
  if (!sub) throw new Error('Primero activa las notificaciones.');
  await kvSet('restNotice', { id: 'test', dueAt: Date.now(), title: 'Prueba de GymLog', body: 'Las notificaciones funcionan ✔' });
  const ok = await call('/send', { sub });
  if (!ok) throw new Error('No se pudo contactar al servidor. Revisa la URL y la clave.');
  return true;
}

return { get pushSupported() { return pushSupported; }, get generateVapid() { return generateVapid; }, get enablePush() { return enablePush; }, get schedulePush() { return schedulePush; }, get cancelPush() { return cancelPush; }, get testPush() { return testPush; } };
};

/* ===== v-home.js ===== */
__mods['v-home.js'] = function () {
// Pantalla "Entrenar": inicio rápido, rutinas y editor de rutinas
const { h, icon, pageHead, openSheet, menuSheet, confirmBox, toast, emptyState, field, numField } = __r('ui.js');
const { S, upsertRoutine, removeRoutine, getEx, setSettings } = __r('store.js');
const { newInstance, workoutFromRoutine, emptyWorkout, beginWorkout } = __r('editor.js');
const { pickExercises } = __r('picker.js');
const { go } = __r('nav.js');
const { weekStreak } = __r('calc.js');
const { uid, fmtDate, fmtClock, deepClone, parseNum } = __r('util.js');
const { muscleLabel } = __r('catalog.js');
const { exportJSON } = __r('backup.js');

async function tryStart(w) {
  if (S.active) {
    const ok = await confirmBox('Ya tienes un entrenamiento en curso. Si empiezas otro se descartará el actual.', { ok: 'Reemplazar', danger: true, title: 'Entrenamiento en curso' });
    if (!ok) return;
  }
  beginWorkout(w);
}

function lastDone(r) {
  const w = S.workouts.find((x) => x.routineId === r.id);
  return w ? w.start : null;
}

function routineSheet(r) {
  const rows = r.items.map((it) => {
    const ex = getEx(it.exId);
    return h('div', { class: 'hist-line' }, h('b', {}, (it.ss ? it.ss + ' · ' : '') + (ex ? ex.name : '?')), h('span', {}, (it.warm ? it.warm + ' cal. + ' : '') + it.sets + ' series'));
  });
  openSheet({
    title: r.name,
    body: h('div', {}, rows.length ? rows : h('div', { class: 'hint' }, 'Esta rutina no tiene ejercicios.')),
    footer: (c) => h('div', { class: 'row gap' },
      h('button', { class: 'btn ghost grow', onclick: () => { c.close(); go('/routine/' + r.id); } }, 'Editar'),
      h('button', { class: 'btn primary grow', disabled: !r.items.length, onclick: () => { c.close(); tryStart(workoutFromRoutine(r)); } }, 'Iniciar')),
  });
}

function homeView() {
  const root = h('div', { class: 'page' });
  root.append(pageHead('Entrenar'));
  const now = Date.now();

  // Recordatorio de respaldo
  const st = S.settings;
  if (S.workouts.length && now - (st.lastBackup || 0) > st.backupDays * 86400000 && now > (st.backupSnooze || 0)) {
    const days = st.lastBackup ? Math.floor((now - st.lastBackup) / 86400000) : null;
    root.append(h('div', { class: 'card warn-card' },
      h('div', { class: 'srow-t' }, 'Respalda tus datos'),
      h('div', { class: 'hint' }, (days == null ? 'Aún no has hecho un respaldo.' : `Último respaldo hace ${days} días.`) + ' En iPhone, Safari puede borrar datos de sitios que no uses.'),
      h('div', { class: 'row gap', style: { marginTop: '10px' } },
        h('button', { class: 'btn primary sm', onclick: async () => { await exportJSON(); } }, 'Respaldar ahora'),
        h('button', { class: 'btn ghost sm', onclick: () => setSettings({ backupSnooze: now + 86400000 }) }, 'Mañana'))));
  }

  // En curso
  if (S.active) {
    const a = S.active;
    const n = a.exercises.reduce((x, i) => x + i.sets.filter((s) => s.done).length, 0);
    root.append(h('button', { class: 'card active-card', onclick: () => go('/workout') },
      h('div', {}, h('div', { class: 'srow-t' }, 'Entrenamiento en curso'), h('div', { class: 'hint' }, a.name + ' · ' + n + ' series hechas · ' + fmtClock((now - a.start) / 1000))),
      icon('right', 22)));
  }

  // Semana
  const sk = weekStreak(S.workouts, st.weekStart, st.weeklyGoal);
  root.append(h('div', { class: 'week-strip' },
    h('div', {}, h('b', {}, sk.thisWeek + '/' + st.weeklyGoal), h('small', {}, 'esta semana')),
    h('div', {}, h('b', {}, String(sk.current)), h('small', {}, 'sem. seguidas')),
    h('div', {}, h('b', {}, String(S.workouts.length)), h('small', {}, 'entrenos'))));

  root.append(h('button', { class: 'btn primary block big', onclick: () => tryStart(emptyWorkout('Entrenamiento libre')) }, icon('plus', 20), 'Entrenamiento vacío'));

  root.append(h('div', { class: 'sec-head' }, h('h2', {}, 'Rutinas'),
    h('button', { class: 'btn ghost sm', onclick: () => go('/routine/new') }, icon('plus', 16), 'Nueva')));
  if (!S.routines.length) {
    root.append(emptyState('list', 'Aún no tienes rutinas', 'Crea una con tus ejercicios o termina un entrenamiento y guárdalo como rutina.'));
  }
  S.routines.forEach((r) => {
    const names = r.items.slice(0, 4).map((it) => { const ex = getEx(it.exId); return ex ? ex.name : '?'; });
    const ld = lastDone(r);
    root.append(h('div', { class: 'card routine', onclick: () => routineSheet(r) },
      h('div', { class: 'row between' },
        h('div', { class: 'srow-t' }, r.name),
        h('button', { class: 'icon-btn', 'aria-label': 'Opciones', onclick: (e) => { e.stopPropagation(); routineMenu(r); } }, icon('more', 22))),
      h('div', { class: 'hint ellip' }, names.join(', ') + (r.items.length > 4 ? ` +${r.items.length - 4}` : '')),
      h('div', { class: 'hint' }, r.items.length + ' ejercicios' + (ld ? ' · último: ' + fmtDate(ld, 'dm') : ''))));
  });
  return root;
}

function routineMenu(r) {
  menuSheet(r.name, [
    { label: 'Editar', icon: 'edit', fn: () => go('/routine/' + r.id) },
    { label: 'Duplicar', icon: 'copy', fn: () => { const c = deepClone(r); c.id = uid(); c.name = r.name + ' (copia)'; upsertRoutine(c); toast('Rutina duplicada'); } },
    { label: 'Eliminar', icon: 'trash', danger: true, fn: async () => {
      if (await confirmBox('Tu historial no se borra.', { ok: 'Eliminar', danger: true, title: '¿Eliminar «' + r.name + '»?' })) {
        const copy = deepClone(r); removeRoutine(r.id);
        toast('Rutina eliminada', { action: { label: 'Deshacer', fn: () => upsertRoutine(copy) } });
      }
    } },
  ]);
}

// ----- Editor de rutina -----
function routineView(id) {
  const existing = id === 'new' ? null : S.routines.find((r) => r.id === id);
  if (id !== 'new' && !existing) { go('/'); return h('div'); }
  const d = existing ? deepClone(existing) : { id: uid(), name: '', note: '', items: [] };
  const root = h('div', { class: 'page' });
  const nameIn = h('input', { class: 'input', placeholder: 'Nombre de la rutina (ej. Push A)', value: d.name, oninput: () => { d.name = nameIn.value; } });
  const list = h('div', {});
  function draw() {
    list.innerHTML = '';
    if (!d.items.length) list.append(emptyState('dumbbell', 'Sin ejercicios', 'Agrega los ejercicios que harás en esta rutina.'));
    d.items.forEach((it, i) => {
      const ex = getEx(it.exId);
      const step = (key, delta, min) => () => { it[key] = Math.max(min, (it[key] || 0) + delta); draw(); };
      list.append(h('div', { class: 'card ritem' + (it.ss ? ' ss' : '') },
        h('div', { class: 'row between' },
          h('div', { class: 'grow' }, h('div', { class: 'srow-t' }, (it.ss ? it.ss + ' · ' : '') + (ex ? ex.name : '(eliminado)')), h('div', { class: 'hint' }, ex ? muscleLabel(ex.muscle) + (ex.unilateral ? ' · Unilateral' : '') : '')),
          h('button', { class: 'icon-btn', onclick: () => itemMenu(i) }, icon('more', 22))),
        h('div', { class: 'row gap', style: { marginTop: '8px' } },
          h('div', { class: 'stepper' }, h('span', {}, 'Series'), h('button', { onclick: step('sets', -1, 1) }, '−'), h('b', {}, String(it.sets)), h('button', { onclick: step('sets', 1, 1) }, '+')),
          h('div', { class: 'stepper' }, h('span', {}, 'Calent.'), h('button', { onclick: step('warm', -1, 0) }, '−'), h('b', {}, String(it.warm || 0)), h('button', { onclick: step('warm', 1, 0) }, '+')))));
    });
  }
  function itemMenu(i) {
    const it = d.items[i]; const next = d.items[i + 1];
    menuSheet('Ejercicio', [
      it.ss ? { label: 'Quitar del superset', icon: 'link', fn: () => { it.ss = null; draw(); } }
        : (next ? { label: 'Superset con el siguiente', icon: 'link', fn: () => { const g = next.ss || String.fromCharCode(65 + new Set(d.items.map((x) => x.ss).filter(Boolean)).size); it.ss = g; next.ss = g; draw(); } } : null),
      i > 0 ? { label: 'Mover arriba', icon: 'arrowUp', fn: () => { d.items.splice(i, 1); d.items.splice(i - 1, 0, it); draw(); } } : null,
      next ? { label: 'Mover abajo', icon: 'arrowDown', fn: () => { d.items.splice(i, 1); d.items.splice(i + 1, 0, it); draw(); } } : null,
      { label: 'Quitar de la rutina', icon: 'trash', danger: true, fn: () => { d.items.splice(i, 1); draw(); } },
    ]);
  }
  root.append(
    h('div', { class: 'page-head' }, h('button', { class: 'icon-btn', onclick: () => go('/') }, icon('left', 26)), h('h1', {}, existing ? 'Editar rutina' : 'Nueva rutina'),
      h('button', { class: 'btn primary sm', onclick: () => {
        d.name = nameIn.value.trim();
        if (!d.name) { nameIn.focus(); toast('Ponle un nombre a la rutina'); return; }
        if (!d.items.length) { toast('Agrega al menos un ejercicio'); return; }
        upsertRoutine(d); toast('Rutina guardada'); go('/');
      } }, 'Guardar')),
    field('Nombre', nameIn), list,
    h('button', { class: 'btn ghost block', onclick: async () => { const ids = await pickExercises({}); ids.forEach((exId) => d.items.push({ exId, sets: 3, warm: 0, rest: null, ss: null })); draw(); } }, icon('plus', 18), 'Agregar ejercicios'));
  draw();
  return root;
}

return { get tryStart() { return tryStart; }, get lastDone() { return lastDone; }, get homeView() { return homeView; }, get routineView() { return routineView; } };
};

/* ===== editor.js ===== */
__mods['editor.js'] = function () {
// Registro de entrenamiento en vivo (y edición de sesiones pasadas)
const { h, icon, openSheet, menuSheet, confirmBox, promptBox, toast, haptic, clear, numField, toggle, seg, field } = __r('ui.js');
const { S, setActive, persistActive, upsertWorkout, getEx, upsertExercise, lastInst, prsWith, upsertRoutine, history: exHistory } = __r('store.js');
const { workoutStats, roundsOf, roundDone, prevSetFor, suggestNext, PR_LABEL } = __r('calc.js');
const { uid, fmtW, parseNum, conv, round, fmtClock, fmtNum, deepClone, debounce, fmtDur, toInputDT, fromInputDT, fmtDate } = __r('util.js');
const { pickExercises, exerciseForm } = __r('picker.js');
const { rest, startRest, skipRest, adjustRest, onRest, unlockAudio, wakeOn, wakeOff, remaining } = __r('timer.js');
const { openPlateCalc } = __r('plates.js');
const { go } = __r('nav.js');
const { muscleLabel } = __r('catalog.js');

// ---------- Construcción de datos ----------
function newSet(ex, type, round_, side) {
  return { id: uid(), type, round: round_, side: side || null, weight: null, reps: null, rpe: null, done: false, doneAt: null, unit: (ex && ex.unit) || S.settings.defaultUnit };
}
function pushRound(inst, ex, type, at) {
  const r = Math.max(-1, ...inst.sets.map((s) => s.round)) + 1;
  const rows = ex && ex.unilateral ? [newSet(ex, type, r, 'L'), newSet(ex, type, r, 'R')] : [newSet(ex, type, r, null)];
  if (at != null) inst.sets.splice(at, 0, ...rows); else inst.sets.push(...rows);
}
function newInstance(exId, { sets = 3, warm = 0, ss = null, rest: rs = null, note = '' } = {}) {
  const ex = getEx(exId);
  const inst = { id: uid(), exId, note, ss, rest: rs, sets: [] };
  for (let i = 0; i < warm; i++) pushRound(inst, ex, 'W');
  for (let i = 0; i < sets; i++) pushRound(inst, ex, 'E');
  return inst;
}
function workoutFromRoutine(r) {
  return { id: uid(), name: r.name, start: Date.now(), end: null, finished: false, routineId: r.id, note: '', exercises: r.items.map((it) => newInstance(it.exId, { sets: it.sets, warm: it.warm || 0, ss: it.ss || null, rest: it.rest || null })) };
}
function emptyWorkout(name) {
  return { id: uid(), name: name || 'Entrenamiento', start: Date.now(), end: null, finished: false, routineId: null, note: '', exercises: [] };
}
function routineFromWorkout(w, name) {
  return {
    id: uid(), name, note: '',
    items: w.exercises.map((inst) => {
      const rs = roundsOf(inst);
      return { exId: inst.exId, sets: Math.max(1, rs.filter((r) => r.type !== 'W').length), warm: rs.filter((r) => r.type === 'W').length, rest: inst.rest || null, ss: inst.ss || null };
    }),
  };
}
function repeatWorkout(w) {
  const nw = emptyWorkout(w.name);
  nw.routineId = w.routineId || null;
  nw.exercises = w.exercises.map((inst) => {
    const rs = roundsOf(inst);
    return newInstance(inst.exId, { sets: Math.max(1, rs.filter((r) => r.type !== 'W').length), warm: rs.filter((r) => r.type === 'W').length, ss: inst.ss || null, rest: inst.rest || null });
  });
  return nw;
}
function beginWorkout(w) {
  setActive(w); wakeOn(); go('/workout');
}
function prune(w, edit) {
  const o = deepClone(w);
  o.exercises = o.exercises.map((inst) => {
    const ex = getEx(inst.exId);
    inst.sets = inst.sets.filter((s) => {
      if (edit && !s.done && s.reps > 0 && (s.weight != null || (ex && ex.equipment === 'corporal'))) { s.done = true; s.doneAt = s.doneAt || o.start; }
      if (s.done && s.weight == null) s.weight = 0;
      return s.done;
    });
    return inst;
  }).filter((inst) => inst.sets.length);
  return o;
}

// ---------- Vista ----------
function editorView({ mode, id }) {
  let W, existing = null;
  if (mode === 'live') {
    if (!S.active) { go('/'); return h('div'); }
    W = S.active;
  } else if (id === 'new') {
    W = emptyWorkout('Entrenamiento'); W.start = Date.now() - 3600000; W.end = Date.now();
  } else {
    existing = S.workouts.find((w) => w.id === id);
    if (!existing) { go('/history'); return h('div'); }
    W = deepClone(existing);
  }
  const live = mode === 'live';
  const undo = [];
  const save = debounce(() => { if (live) persistActive(); }, 250);
  const snap = () => { undo.push(JSON.stringify(W)); if (undo.length > 30) undo.shift(); updateUndo(); };
  const doUndo = () => {
    const t = undo.pop(); if (!t) return;
    const o = JSON.parse(t); Object.keys(W).forEach((k) => delete W[k]); Object.assign(W, o);
    render(); save(); updateUndo();
  };
  const unitOf = (ex) => (ex && ex.unit) || S.settings.defaultUnit;
  const prevOf = (inst) => lastInst(inst.exId, W.start, W.id);

  const clockEl = h('span', { class: 'ed-clock' }, '0:00');
  const titleEl = h('button', { class: 'ed-title', onclick: rename }, W.name);
  const undoBtn = h('button', { class: 'icon-btn', 'aria-label': 'Deshacer', disabled: true, onclick: doUndo }, icon('undo', 22));
  const list = h('div', { class: 'ed-list' });
  const scroller = h('div', { class: 'ed-body' }, list);
  const rb = restBar();
  const header = h('div', { class: 'ed-head' },
    live ? h('button', { class: 'icon-btn', 'aria-label': 'Minimizar', onclick: () => go('/') }, icon('down', 26))
      : h('button', { class: 'icon-btn', 'aria-label': 'Cancelar', onclick: cancelEdit }, icon('x', 24)),
    h('div', { class: 'ed-mid' }, titleEl, live ? clockEl : h('span', { class: 'ed-clock' }, fmtDate(W.start, 'short'))),
    live ? h('button', { class: 'icon-btn', 'aria-label': 'Descanso', onclick: quickRest }, icon('timer', 22)) : null,
    undoBtn,
    h('button', { class: 'icon-btn', 'aria-label': 'Más', onclick: wMenu }, icon('more', 22)),
    h('button', { class: 'btn primary sm', onclick: finish }, live ? 'Finalizar' : 'Guardar'));
  const el = h('div', { class: 'editor' }, header, scroller, rb.el);

  function updateUndo() { undoBtn.disabled = !undo.length; }
  async function rename() {
    const v = await promptBox({ title: 'Nombre del entrenamiento', value: W.name, ok: 'Guardar' });
    if (v && v.trim()) { W.name = v.trim(); titleEl.textContent = W.name; save(); }
  }
  function quickRest() {
    menuSheet('Iniciar descanso', [30, 60, 90, 120, 180, 240].map((sec) => ({ label: sec >= 60 ? (sec / 60) + ' min' + (sec % 60 ? ' ' + (sec % 60) + ' s' : '') : sec + ' s', icon: 'timer', fn: () => { unlockAudio(); startRest(sec, null); } })));
  }
  function wMenu() {
    menuSheet('Opciones', [
      { label: 'Renombrar entrenamiento', icon: 'edit', fn: rename },
      { label: 'Nota del entrenamiento', icon: 'list', fn: async () => { const v = await promptBox({ title: 'Nota del entrenamiento', value: W.note || '', multiline: true }); if (v != null) { W.note = v.trim(); save(); toast('Nota guardada'); } } },
      !live || true ? { label: 'Fecha y duración', icon: 'clock', fn: dateSheet } : null,
      { label: 'Calculadora de discos', icon: 'calc', fn: () => openPlateCalc() },
      live ? { label: 'Cancelar entrenamiento', icon: 'trash', danger: true, fn: cancelLive } : null,
    ]);
  }
  function dateSheet() {
    const st = h('input', { class: 'input', type: 'datetime-local', value: toInputDT(W.start) });
    const durMin = W.end ? Math.round((W.end - W.start) / 60000) : Math.round((Date.now() - W.start) / 60000);
    const du = numField({ value: durMin, mode: 'numeric', max: 4, onInput: () => {} });
    openSheet({
      title: 'Fecha y duración',
      body: h('div', {}, field('Inicio', st), live ? h('div', { class: 'hint' }, 'La duración se calcula al finalizar.') : field('Duración (minutos)', du)),
      footer: (c) => h('button', { class: 'btn primary block', onclick: () => {
        const t = fromInputDT(st.value); if (t) W.start = t;
        if (!live) { const m = parseNum(du.value); W.end = W.start + Math.max(1, m || 60) * 60000; }
        save(); c.close(); render();
        header.querySelector('.ed-clock') && !live && (header.querySelector('.ed-clock').textContent = fmtDate(W.start, 'short'));
      } }, 'Guardar'),
    });
  }

  // ----- Referencias / placeholders -----
  function refFor(inst, ex, set, prevI) {
    const ps = prevSetFor(prevI && prevI.inst, inst, set);
    if (ps) return { weight: conv(ps.weight || 0, ps.unit || 'lb', set.unit), reps: ps.reps, from: ps };
    const idx = inst.sets.indexOf(set);
    for (let i = idx - 1; i >= 0; i--) { const o = inst.sets[i]; if (o.done && o.type !== 'W' && (o.side || null) === (set.side || null)) return { weight: o.weight, reps: o.reps, from: null }; }
    return null;
  }
  function labelFor(inst, set) {
    const rs = roundsOf(inst);
    const r = rs.find((x) => x.rows.includes(set));
    if (!r) return '';
    if (r.type === 'W') { const ws = rs.filter((x) => x.type === 'W'); return `Calentamiento ${ws.indexOf(r) + 1} de ${ws.length}`; }
    const ns = rs.filter((x) => x.type !== 'W');
    return `Serie ${ns.indexOf(r) + 1} de ${ns.length}` + (set.side ? (set.side === 'L' ? ' · izquierdo' : ' · derecho') : '');
  }
  function infoFor(inst, set) {
    const ex = getEx(inst.exId); const prevI = prevOf(inst);
    const ref = refFor(inst, ex, set, prevI);
    const w = set.weight != null ? set.weight : ref ? ref.weight : null;
    const r = set.reps != null ? set.reps : ref ? ref.reps : null;
    const txt = (w != null && w !== '' ? fmtW(w) + ' ' + set.unit : '') + (r != null ? (w != null ? ' × ' : '') + r : '');
    return { exName: ex ? ex.name : '', text: txt.trim(), label: labelFor(inst, set), setId: set.id };
  }
  function nextAfter(inst, set) {
    const ii = W.exercises.indexOf(inst);
    const si = inst.sets.indexOf(set);
    const sameGroup = inst.ss ? W.exercises.filter((x) => x.ss === inst.ss) : [];
    // superset: pasa al siguiente ejercicio del bloque
    if (inst.ss && sameGroup.length > 1) {
      const gi = sameGroup.indexOf(inst);
      const nxt = sameGroup[(gi + 1) % sameGroup.length];
      const ns = nxt.sets.find((s) => !s.done);
      if (ns && gi < sameGroup.length - 1) return { inst: nxt, set: ns, ss: true };
      const own = inst.sets.find((s, k) => k > si && !s.done) || null;
      const first = sameGroup[0].sets.find((s) => !s.done);
      if (own || first) return { inst: first ? sameGroup[0] : inst, set: first || own, ss: false };
    }
    for (let k = si + 1; k < inst.sets.length; k++) if (!inst.sets[k].done) return { inst, set: inst.sets[k], ss: false };
    for (let a = ii + 1; a < W.exercises.length; a++) { const s = W.exercises[a].sets.find((x) => !x.done); if (s) return { inst: W.exercises[a], set: s, ss: false }; }
    for (let a = 0; a < ii; a++) { const s = W.exercises[a].sets.find((x) => !x.done); if (s) return { inst: W.exercises[a], set: s, ss: false }; }
    return null;
  }
  function restSecs(inst, ex, set) {
    if (set.type === 'W') return S.settings.restW;
    if (set.type === 'D') return S.settings.restD;
    return inst.rest || (ex && ex.rest) || S.settings.restE;
  }

  // ----- Acciones -----
  function toggleDone(inst, ex, set) {
    unlockAudio();
    snap();
    if (set.done) { set.done = false; set.doneAt = null; render(); save(); return; }
    const ref = refFor(inst, ex, set, prevOf(inst));
    if (set.weight == null) {
      if (ref && ref.weight != null) set.weight = ref.weight; else if (ex && ex.equipment === 'corporal') set.weight = 0;
    }
    if (set.reps == null && ref && ref.reps != null) set.reps = ref.reps;
    if (set.weight == null || set.reps == null || set.reps <= 0) {
      undo.pop(); updateUndo();
      const row = el.querySelector(`[data-sid="${set.id}"]`);
      if (row) { row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); const inp = row.querySelector(set.weight == null ? '.w' : '.r'); inp && inp.focus(); }
      toast(set.weight == null ? 'Escribe el peso' : 'Escribe las repeticiones');
      return;
    }
    set.done = true; set.doneAt = Date.now(); haptic(15);
    let prMsg = null;
    if (live) {
      const prs = prsWith(W).bySet.get(set.id);
      if (prs && prs.length) prMsg = '🏆 Récord: ' + prs.map((k) => PR_LABEL[k]).join(', ');
    }
    render(); save();
    if (prMsg) toast(prMsg, { ms: 3200 });
    if (!live || !S.settings.restAuto) return;
    const nx = nextAfter(inst, set);
    const info = nx ? infoFor(nx.inst, nx.set) : { exName: '', text: 'Último descanso', label: 'Ya puedes finalizar' };
    if (nx && nx.ss) { focusSet(nx.set.id); return; } // superset: sin descanso entre ejercicios del bloque
    let sec;
    const partner = set.side ? inst.sets.find((s) => s.round === set.round && s.side && s.side !== set.side) : null;
    if (set.side && partner && !partner.done) sec = S.settings.restSwitch;
    else sec = restSecs(inst, ex, set);
    if (sec > 0) startRest(sec, info);
    if (nx && set.side && partner && !partner.done) focusSet(nx.set.id);
  }
  function focusSet(sid) {
    setTimeout(() => { const r = el.querySelector(`[data-sid="${sid}"]`); if (r) r.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 80);
  }
  function fillFrom(inst, set, ps) {
    snap();
    set.weight = round(conv(ps.weight || 0, ps.unit || 'lb', set.unit), 2); set.reps = ps.reps;
    if (S.settings.showRpe && ps.rpe != null) set.rpe = ps.rpe;
    render(); save();
  }
  function typeMenu(inst, ex, set) {
    const apply = (t) => { snap(); inst.sets.filter((s) => (set.side ? s.round === set.round : s === set)).forEach((s) => { s.type = t; }); render(); save(); };
    menuSheet('Tipo de serie', [
      { label: 'Calentamiento (W)', sub: 'No suma tonelaje ni récords', icon: 'bolt', fn: () => apply('W') },
      { label: 'Efectiva (E)', icon: 'check', fn: () => apply('E') },
      { label: 'Drop set (D)', icon: 'arrowDown', fn: () => apply('D') },
      { label: 'Eliminar serie', icon: 'trash', danger: true, fn: () => {
        snap(); inst.sets = inst.sets.filter((s) => (set.side ? s.round !== set.round : s !== set)); render(); save();
        toast('Serie eliminada', { action: { label: 'Deshacer', fn: doUndo } });
      } },
    ]);
  }
  function addSet(inst, ex, type) {
    snap();
    if (type === 'W') { const i = inst.sets.findIndex((s) => s.type !== 'W'); pushRound(inst, ex, 'W', i < 0 ? null : i); }
    else pushRound(inst, ex, type);
    render(); save();
  }
  async function addExercises() {
    const ids = await pickExercises({});
    if (!ids.length) return;
    snap(); ids.forEach((id) => W.exercises.push(newInstance(id, { sets: 3 })));
    render(); save();
    setTimeout(() => { scroller.scrollTop = scroller.scrollHeight; }, 60);
  }
  function convertUni(inst, ex, toUni) {
    snap();
    if (toUni) {
      const out = [];
      inst.sets.forEach((s) => {
        if (s.side) { out.push(s); return; }
        s.side = 'L'; out.push(s);
        out.push({ ...s, id: uid(), side: 'R', done: false, doneAt: null, reps: s.done ? s.reps : s.reps, weight: s.weight });
      });
      inst.sets = out;
    } else {
      inst.sets = inst.sets.filter((s) => s.side !== 'R').map((s) => ({ ...s, side: null }));
    }
    ex.unilateral = toUni; upsertExercise({ ...ex });
    render(); save();
  }
  function changeUnit(inst, ex) {
    const nu = unitOf(ex) === 'lb' ? 'kg' : 'lb';
    snap();
    inst.sets.forEach((s) => { if (!s.done) { if (s.weight != null) s.weight = round(conv(s.weight, s.unit, nu) * 2, 0) / 2; s.unit = nu; } });
    W.exercises.forEach((o) => { if (o.exId === inst.exId && o !== inst) o.sets.forEach((s) => { if (!s.done) { if (s.weight != null) s.weight = round(conv(s.weight, s.unit, nu) * 2, 0) / 2; s.unit = nu; } }); });
    upsertExercise({ ...ex, unit: nu });
    render(); save(); toast('Unidad de este ejercicio: ' + nu);
  }
  async function histSheet(inst, ex) {
    const hs = exHistory(inst.exId).slice().reverse().filter((x) => x.w.id !== W.id).slice(0, 8);
    openSheet({
      title: ex ? ex.name : 'Historial',
      body: h('div', {}, hs.length ? hs.map(({ w, inst: i }) => h('div', { class: 'hist-line' },
        h('b', {}, fmtDate(w.start, 'dm')),
        h('span', {}, i.sets.filter((s) => s.done).map((s) => (s.type === 'W' ? 'W ' : s.type === 'D' ? 'D ' : '') + fmtW(s.weight) + '×' + s.reps + (s.side ? s.side : '')).join(' · ')))) : h('div', { class: 'hint' }, 'Aún no hay sesiones anteriores.')),
    });
  }
  function exMenu(inst, ex, idx) {
    const ss = inst.ss; const next = W.exercises[idx + 1];
    menuSheet(ex ? ex.name : 'Ejercicio', [
      { label: 'Historial reciente', icon: 'history', fn: () => histSheet(inst, ex) },
      { label: 'Nota fija del ejercicio', icon: 'edit', fn: async () => { if (!ex) return; const v = await promptBox({ title: 'Nota fija', value: ex.note || '', multiline: true, placeholder: 'Se muestra siempre en este ejercicio' }); if (v != null) { upsertExercise({ ...ex, note: v.trim() }); render(); } } },
      { label: inst.note ? 'Editar nota de esta sesión' : 'Nota de esta sesión', icon: 'list', fn: async () => { const v = await promptBox({ title: 'Nota de la sesión', value: inst.note || '', multiline: true }); if (v != null) { inst.note = v.trim(); render(); save(); } } },
      ex ? { label: 'Unilateral: ' + (ex.unilateral ? 'convertir a bilateral' : 'convertir a unilateral'), icon: 'swap', fn: () => convertUni(inst, ex, !ex.unilateral) } : null,
      ex ? { label: 'Cambiar unidad a ' + (unitOf(ex) === 'lb' ? 'kg' : 'lb'), icon: 'scale', fn: () => changeUnit(inst, ex) } : null,
      ss ? { label: 'Quitar del superset', icon: 'link', fn: () => { snap(); inst.ss = null; render(); save(); } }
        : (next ? { label: 'Superset con el siguiente', icon: 'link', fn: () => { snap(); const g = next.ss || inst.ss || String.fromCharCode(65 + new Set(W.exercises.map((x) => x.ss).filter(Boolean)).size); inst.ss = g; next.ss = g; render(); save(); } } : null),
      { label: 'Descanso de este ejercicio', sub: (inst.rest || (ex && ex.rest)) ? (inst.rest || ex.rest) + ' s' : 'General: ' + S.settings.restE + ' s', icon: 'timer', fn: async () => { const v = await promptBox({ title: 'Descanso en segundos', value: inst.rest || (ex && ex.rest) || '', mode: 'numeric' }); if (v != null) { inst.rest = parseNum(v); if (ex) upsertExercise({ ...ex, rest: parseNum(v) }); save(); toast('Descanso guardado'); } } },
      { label: 'Calculadora de discos', icon: 'calc', fn: () => openPlateCalc(null, unitOf(ex)) },
      { label: 'Reemplazar ejercicio', icon: 'swap', fn: async () => { const ids = await pickExercises({ multi: false, title: 'Reemplazar por…' }); if (ids[0]) { snap(); const nx = getEx(ids[0]); inst.exId = ids[0]; inst.sets.forEach((s) => { if (!s.done) { s.unit = unitOf(nx); } }); render(); save(); } } },
      idx > 0 ? { label: 'Mover arriba', icon: 'arrowUp', fn: () => { snap(); W.exercises.splice(idx, 1); W.exercises.splice(idx - 1, 0, inst); render(); save(); } } : null,
      next ? { label: 'Mover abajo', icon: 'arrowDown', fn: () => { snap(); W.exercises.splice(idx, 1); W.exercises.splice(idx + 1, 0, inst); render(); save(); } } : null,
      { label: 'Eliminar ejercicio', icon: 'trash', danger: true, fn: () => { snap(); W.exercises.splice(idx, 1); render(); save(); toast('Ejercicio eliminado', { action: { label: 'Deshacer', fn: doUndo } }); } },
    ]);
  }
  async function cancelLive() {
    if (await confirmBox('Se perderá todo lo registrado en este entrenamiento.', { ok: 'Descartar', danger: true, title: '¿Cancelar entrenamiento?' })) {
      skipRest(); wakeOff(); setActive(null); go('/');
    }
  }
  async function cancelEdit() {
    if (undo.length && !(await confirmBox('Los cambios no guardados se perderán.', { ok: 'Salir sin guardar', danger: true }))) return;
    go(existing ? '/history/' + existing.id : '/history');
  }

  // ----- Render -----
  function exCard(inst, idx) {
    const ex = getEx(inst.exId);
    const unit = unitOf(ex);
    const prevI = prevOf(inst);
    const prs = prsMap();
    const rpe = S.settings.showRpe;
    let n = 0;
    const roundNo = new Map();
    inst.sets.forEach((s) => { if (s.type !== 'W' && !roundNo.has(s.round)) roundNo.set(s.round, ++n); });
    const sug = S.settings.suggest && prevI ? suggestNext(prevI.inst, ex, S.settings) : null;
    const hasUndone = inst.sets.some((s) => !s.done && s.type !== 'W');
    const card = h('div', { class: 'ex-card' + (inst.ss ? ' ss' : ''), 'data-ss': inst.ss || '' },
      h('div', { class: 'ex-head' },
        inst.ss ? h('span', { class: 'ss-badge' }, inst.ss) : null,
        h('button', { class: 'ex-name', onclick: () => exMenu(inst, ex, idx) }, ex ? ex.name : '(ejercicio eliminado)'),
        ex && ex.unilateral ? h('span', { class: 'tag' }, 'Unilateral') : null,
        h('button', { class: 'icon-btn', 'aria-label': 'Opciones del ejercicio', onclick: () => exMenu(inst, ex, idx) }, icon('more', 22))),
      ex && ex.note ? h('div', { class: 'ex-note' }, ex.note) : null,
      inst.note ? h('div', { class: 'ex-note sess' }, inst.note) : null,
      sug && hasUndone ? h('button', { class: 'sug', onclick: () => {
        snap();
        inst.sets.forEach((s) => { if (!s.done && s.type !== 'W') { if (s.weight == null) s.weight = round(sug.weight, 2); if (s.reps == null) s.reps = sug.reps; } });
        render(); save();
      } }, icon('star', 16), h('span', {}, 'Sugerido: ', h('b', {}, fmtW(sug.weight) + ' ' + sug.unit + ' × ' + sug.reps), h('small', {}, sug.why))) : null,
      h('div', { class: 'set-head' + (rpe ? ' rpe' : '') }, h('span', {}, 'SERIE'), h('span', {}, 'ANTERIOR'), h('span', {}, unit.toUpperCase()), h('span', {}, 'REPS'), rpe ? h('span', {}, 'RPE') : null, h('span', {})));
    inst.sets.forEach((set) => {
      const ps = prevSetFor(prevI && prevI.inst, inst, set);
      const ref = refFor(inst, ex, set, prevI);
      const pr = set.done ? prs.get(set.id) : null;
      const label = set.type === 'W' ? 'W' : set.type === 'D' ? 'D' : String(roundNo.get(set.round));
      const prevTxt = ps ? fmtW(ps.weight || 0) + (ps.unit && ps.unit !== set.unit ? ps.unit : '') + ' × ' + ps.reps : '–';
      const wIn = numField({ value: set.weight == null ? '' : fmtW(set.weight), placeholder: ref && ref.weight != null ? fmtW(round(ref.weight, 2)) : '', cls: 'w', max: 7, onInput: (v) => { set.weight = parseNum(v); save(); } });
      const rIn = numField({ value: set.reps == null ? '' : set.reps, placeholder: ref && ref.reps != null ? String(ref.reps) : '', cls: 'r', mode: 'numeric', max: 4, onInput: (v) => { const x = parseNum(v); set.reps = x == null ? null : Math.round(x); save(); } });
      const row = h('div', { class: 'set-row' + (set.done ? ' done' : '') + (rpe ? ' rpe' : '') + (set.side ? ' side-' + set.side : ''), 'data-sid': set.id },
        h('button', { class: 'set-badge t-' + set.type, onclick: () => typeMenu(inst, ex, set) }, label, set.side ? h('small', {}, set.side === 'L' ? 'IZQ' : 'DER') : null),
        h('button', { class: 'prev', disabled: !ps, onclick: () => ps && fillFrom(inst, set, ps) }, prevTxt),
        wIn, rIn,
        rpe ? numField({ value: set.rpe == null ? '' : set.rpe, placeholder: '–', cls: 'rp', max: 4, onInput: (v) => { set.rpe = parseNum(v); save(); } }) : null,
        h('button', { class: 'chk' + (set.done ? ' on' : ''), 'aria-label': 'Completar serie', onclick: () => toggleDone(inst, ex, set) }, icon('check', 22)));
      card.append(row);
      if (pr && pr.length) card.append(h('div', { class: 'pr-line' }, icon('trophy', 14), ' ' + pr.map((k) => PR_LABEL[k]).join(' · ')));
    });
    card.append(h('div', { class: 'add-row' },
      h('button', { class: 'btn ghost sm', onclick: () => addSet(inst, ex, 'E') }, icon('plus', 16), 'Serie'),
      h('button', { class: 'btn ghost sm', onclick: () => addSet(inst, ex, 'W') }, icon('plus', 16), 'Calent.'),
      h('button', { class: 'btn ghost sm', onclick: () => addSet(inst, ex, 'D') }, icon('plus', 16), 'Drop')));
    return card;
  }
  let prCache = { key: '', map: new Map() };
  function prsMap() {
    const key = JSON.stringify(W.exercises.map((i) => i.sets.map((s) => (s.done ? 1 : 0) + ':' + s.weight + ':' + s.reps + ':' + s.type)));
    if (prCache.key !== key) prCache = { key, map: prsWith(W).bySet };
    return prCache.map;
  }
  function render() {
    const sc = scroller.scrollTop;
    clear(list);
    if (!W.exercises.length) list.append(h('div', { class: 'empty small' }, icon('dumbbell', 36), h('div', { class: 'empty-t' }, 'Entrenamiento vacío'), h('div', { class: 'hint' }, 'Agrega tu primer ejercicio para empezar.')));
    W.exercises.forEach((inst, i) => list.append(exCard(inst, i)));
    list.append(h('div', { class: 'ed-actions' },
      h('button', { class: 'btn ghost block', onclick: addExercises }, icon('plus', 18), 'Agregar ejercicio'),
      h('button', { class: 'btn primary block', onclick: finish }, live ? 'Finalizar entrenamiento' : 'Guardar cambios'),
      live ? h('button', { class: 'btn danger-ghost block', onclick: cancelLive }, 'Cancelar entrenamiento') : null));
    scroller.scrollTop = sc;
    updateUndo();
  }

  // ----- Terminar -----
  async function finish() {
    const clean = prune(W, !live);
    if (!clean.exercises.length) {
      if (await confirmBox('No hay series completadas. ¿Quieres descartar este entrenamiento?', { ok: 'Descartar', danger: true })) {
        if (live) { skipRest(); wakeOff(); setActive(null); go('/'); } else go('/history');
      }
      return;
    }
    const undone = W.exercises.reduce((a, i) => a + i.sets.filter((s) => !s.done).length, 0);
    if (live) clean.end = Date.now(); else clean.end = W.end || clean.start + 3600000;
    clean.finished = true;
    const st = workoutStats(clean, S.exMap, { formula: S.settings.formula, maxRepsRM: S.settings.maxRepsRM, bwInVolume: S.settings.bwInVolume, bwAt: () => 0 });
    const prs = prsWith(clean);
    const prList = [];
    clean.exercises.forEach((inst) => inst.sets.forEach((s) => { const k = prs.bySet.get(s.id); if (k) k.forEach((kind) => prList.push({ ex: getEx(inst.exId), kind, s })); }));
    let name = clean.name, saveRoutine = false, routineName = clean.name, updateRoutine = false;
    const nameIn = h('input', { class: 'input', value: name, oninput: () => { name = nameIn.value; } });
    const routine = clean.routineId ? S.routines.find((r) => r.id === clean.routineId) : null;
    const u = S.settings.statsUnit;
    const body = h('div', {},
      field('Nombre', nameIn),
      h('div', { class: 'stat-grid' },
        h('div', { class: 'stat' }, h('b', {}, fmtDur(st.dur)), h('small', {}, 'Duración')),
        h('div', { class: 'stat' }, h('b', {}, String(st.sets)), h('small', {}, 'Series')),
        h('div', { class: 'stat' }, h('b', {}, fmtNum(st.reps)), h('small', {}, 'Reps')),
        h('div', { class: 'stat' }, h('b', {}, fmtNum(conv(st.ton, 'lb', u))), h('small', {}, 'Tonelaje ' + u)),
        h('div', { class: 'stat' }, h('b', {}, String(prList.length)), h('small', {}, 'Récords'))),
      undone ? h('div', { class: 'hint warn' }, `${undone} serie(s) sin completar se descartarán.`) : null,
      prList.length ? h('div', { class: 'pr-sum' }, h('div', { class: 'pick-h' }, '🏆 Récords'), prList.slice(0, 8).map((p) => h('div', { class: 'pr-item' }, h('b', {}, p.ex ? p.ex.name : ''), h('span', {}, PR_LABEL[p.kind] + ' · ' + fmtW(p.s.weight) + ' ' + p.s.unit + ' × ' + p.s.reps)))) : null,
      live && !routine ? h('div', { class: 'srow' }, h('div', { class: 'grow' }, 'Guardar como rutina'), toggle(false, (v) => { saveRoutine = v; })) : null,
      live && routine ? h('div', { class: 'srow' }, h('div', { class: 'grow' }, 'Actualizar la rutina «' + routine.name + '»', h('div', { class: 'hint' }, 'Con los ejercicios y series de hoy')), toggle(false, (v) => { updateRoutine = v; })) : null);
    openSheet({
      title: live ? '¡Buen trabajo!' : 'Guardar cambios', body,
      footer: (c) => h('button', { class: 'btn primary block', onclick: () => {
        clean.name = (name || '').trim() || 'Entrenamiento';
        upsertWorkout(clean);
        if (saveRoutine) upsertRoutine(routineFromWorkout(clean, clean.name));
        if (updateRoutine && routine) { const nr = routineFromWorkout(clean, routine.name); upsertRoutine({ ...routine, items: nr.items }); }
        if (live) { skipRest(); wakeOff(); setActive(null); }
        c.close(); toast(live ? 'Entrenamiento guardado' : 'Cambios guardados');
        go('/history/' + clean.id);
      } }, 'Guardar'),
    });
  }

  // ----- Barra de descanso -----
  function restBar() {
    const time = h('div', { class: 'rb-time' }, '0:00');
    const bar = h('i', {});
    const next = h('div', { class: 'rb-next' });
    const btnDone = h('button', { class: 'btn primary sm', onclick: () => { const sid = rest.info && rest.info.setId; skipRest(); if (sid) focusSet(sid); } }, 'Siguiente');
    const minus = h('button', { class: 'btn ghost sm', onclick: () => adjustRest(-15) }, '−15');
    const plus = h('button', { class: 'btn ghost sm', onclick: () => adjustRest(15) }, '+15');
    const skip = h('button', { class: 'icon-btn', 'aria-label': 'Saltar descanso', onclick: () => skipRest() }, icon('skip', 20));
    const wrap = h('div', { class: 'restbar', style: { display: 'none' } },
      h('div', { class: 'rb-top' }, time, h('div', { class: 'rb-btns' }, minus, plus, skip, btnDone)),
      h('div', { class: 'rb-prog' }, bar), next);
    function upd() {
      if (!rest.on) { wrap.style.display = 'none'; return; }
      wrap.style.display = '';
      const left = Math.ceil((rest.endsAt - Date.now()) / 1000);
      wrap.classList.toggle('done', rest.done);
      if (rest.done) { time.textContent = '¡Descanso completado! +' + fmtClock(-left); bar.style.width = '100%'; }
      else { time.textContent = fmtClock(left); bar.style.width = Math.min(100, Math.max(0, 100 - (left / Math.max(1, rest.total)) * 100)) + '%'; }
      btnDone.style.display = rest.done ? '' : 'none'; minus.style.display = rest.done ? 'none' : ''; plus.style.display = '';
      skip.style.display = rest.done ? 'none' : '';
      const i = rest.info;
      next.textContent = '';
      if (i) { next.append(h('span', { class: 'rb-l' }, 'Siguiente: '), h('b', {}, i.exName || ''), (i.text ? ' · ' + i.text : ''), (i.label ? ' · ' + i.label : '')); }
    }
    return { el: wrap, upd };
  }
  const offRest = live ? onRest(rb.upd) : () => {};
  rb.upd();
  let clk = null;
  if (live) { const tickClock = () => { clockEl.textContent = fmtClock((Date.now() - W.start) / 1000); }; tickClock(); clk = setInterval(tickClock, 1000); }
  render();
  return { el, destroy: () => { if (clk) clearInterval(clk); offRest(); save.flush && save.flush(); } };
}

return { get newSet() { return newSet; }, get newInstance() { return newInstance; }, get workoutFromRoutine() { return workoutFromRoutine; }, get emptyWorkout() { return emptyWorkout; }, get routineFromWorkout() { return routineFromWorkout; }, get repeatWorkout() { return repeatWorkout; }, get beginWorkout() { return beginWorkout; }, get editorView() { return editorView; } };
};

/* ===== picker.js ===== */
__mods['picker.js'] = function () {
// Selector de ejercicios y formulario de ejercicio
const { h, openSheet, seg, select, toggle, field, icon, toast, confirmBox, numField, clear } = __r('ui.js');
const { S, upsertExercise, removeExercise, activeExercises, exerciseInUse } = __r('store.js');
const { MUSCLES, EQUIP, muscleLabel, equipLabel } = __r('catalog.js');
const { uid, norm, parseNum } = __r('util.js');

function exerciseForm(ex) {
  return new Promise((resolve) => {
    const isNew = !ex;
    const d = ex ? { ...ex } : { id: 'c_' + uid(), name: '', muscle: 'pecho', equipment: 'mancuernas', unilateral: false, unit: null, note: '', rest: null, custom: true, archived: false };
    let saved = null;
    const name = h('input', { class: 'input', type: 'text', value: d.name, placeholder: 'Ej. Curl predicador a una mano', autocapitalize: 'sentences' });
    const muscle = select(MUSCLES.map((m) => ({ value: m.key, label: m.label })), d.muscle, (v) => { d.muscle = v; });
    const equip = select(EQUIP.map((e) => ({ value: e.key, label: e.label })), d.equipment, (v) => { d.equipment = v; });
    const unit = seg([{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }], d.unit || S.settings.defaultUnit, (v) => { d.unit = v; });
    const uni = toggle(d.unilateral, (v) => { d.unilateral = v; });
    const rest = numField({ value: d.rest || '', placeholder: 'Por defecto', mode: 'numeric', onInput: (v) => { d.rest = parseNum(v); } });
    const note = h('textarea', { class: 'input', rows: 3, placeholder: 'Ej. Agarre medio, codos pegados, pausa 1 s abajo…', value: d.note || '' });
    const body = h('div', {},
      field('Nombre', name),
      h('div', { class: 'grid2' }, field('Grupo muscular', muscle), field('Equipo', equip)),
      field('Unidad por defecto', unit),
      h('div', { class: 'srow' }, h('div', { class: 'grow' }, h('div', { class: 'srow-t' }, 'Unilateral'), h('div', { class: 'hint' }, 'Cada ronda se divide en fila izquierda y derecha.')), uni),
      field('Descanso propio (segundos)', rest, 'Déjalo vacío para usar el descanso general.'),
      field('Nota fija del ejercicio', note, 'Aparece siempre en este ejercicio.'));
    const c = openSheet({
      title: isNew ? 'Nuevo ejercicio' : 'Editar ejercicio', full: true, onClose: () => resolve(saved),
      body,
      footer: (cc) => h('div', { class: 'row gap' },
        !isNew ? h('button', { class: 'btn danger-ghost', onclick: async () => {
          const r = exerciseInUse(d.id) || !d.custom ? 'Se archivará (queda en tu historial pero ya no aparece al elegir).' : 'Se eliminará.';
          if (await confirmBox(r, { ok: 'Continuar', danger: true, title: '¿Quitar ejercicio?' })) { removeExercise(d.id); toast('Ejercicio quitado'); cc.close(); }
        } }, icon('trash', 18)) : null,
        h('button', { class: 'btn primary grow', onclick: () => {
          const nm = name.value.trim();
          if (!nm) { name.focus(); toast('Escribe un nombre'); return; }
          d.name = nm; d.note = note.value.trim();
          if (d.unit == null) d.unit = unit.value || S.settings.defaultUnit;
          upsertExercise(d); saved = d; cc.close();
        } }, 'Guardar')),
    });
    if (isNew) setTimeout(() => name.focus(), 300);
  });
}

// Devuelve ids seleccionados
function pickExercises({ multi = true, title = 'Agregar ejercicios', exclude = [] } = {}) {
  return new Promise((resolve) => {
    let result = [];
    const sel = new Set();
    let q = '', mus = '', eq = '';
    const listEl = h('div', { class: 'pick-list' });
    const countBtn = h('button', { class: 'btn primary block', disabled: true }, 'Agregar');
    const recents = () => {
      const seen = []; for (const w of S.workouts) { for (const i of w.exercises) if (!seen.includes(i.exId)) seen.push(i.exId); if (seen.length >= 8) break; }
      return seen.map((id) => S.exMap.get(id)).filter((e) => e && !e.archived && !exclude.includes(e.id));
    };
    function row(ex) {
      const on = sel.has(ex.id);
      return h('button', { class: 'pick-row' + (on ? ' on' : ''), onclick: () => {
        if (!multi) { result = [ex.id]; c.close(); return; }
        if (sel.has(ex.id)) sel.delete(ex.id); else sel.add(ex.id);
        draw();
      } },
      multi ? h('span', { class: 'pick-chk' }, on ? icon('check', 16) : null) : null,
      h('span', { class: 'grow' }, h('div', { class: 'pick-n' }, ex.name), h('small', {}, muscleLabel(ex.muscle) + ' · ' + equipLabel(ex.equipment) + (ex.unilateral ? ' · Unilateral' : ''))));
    }
    function draw() {
      clear(listEl);
      let items = activeExercises().filter((e) => !exclude.includes(e.id));
      if (mus) items = items.filter((e) => e.muscle === mus);
      if (eq) items = items.filter((e) => e.equipment === eq);
      const toks = norm(q).split(/\s+/).filter(Boolean);
      if (toks.length) items = items.filter((e) => { const n = norm(e.name + ' ' + muscleLabel(e.muscle) + ' ' + equipLabel(e.equipment)); return toks.every((t) => n.includes(t)); });
      if (!toks.length && !mus && !eq) {
        const rc = recents();
        if (rc.length) { listEl.append(h('div', { class: 'pick-h' }, 'Recientes')); rc.forEach((e) => listEl.append(row(e))); }
      }
      if (toks.length) items.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      const groups = toks.length ? [[null, items]] : MUSCLES.map((m) => [m, items.filter((e) => e.muscle === m.key).sort((a, b) => a.name.localeCompare(b.name, 'es'))]);
      groups.forEach(([m, arr]) => {
        if (!arr.length) return;
        if (m) listEl.append(h('div', { class: 'pick-h' }, m.label));
        arr.forEach((e) => listEl.append(row(e)));
      });
      if (!items.length) listEl.append(h('div', { class: 'hint center', style: { padding: '24px 0' } }, 'No hay resultados. Crea el ejercicio con el botón de arriba.'));
      countBtn.disabled = sel.size === 0;
      countBtn.textContent = sel.size ? `Agregar (${sel.size})` : 'Selecciona ejercicios';
    }
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar ejercicio…', oninput: () => { q = search.value; draw(); } });
    const chipBar = h('div', { class: 'chips scroll' }, [{ k: '', l: 'Todos' }, ...MUSCLES.map((m) => ({ k: m.key, l: m.label }))].map((o) => {
      const b = h('button', { class: 'chip' + (o.k === mus ? ' on' : ''), onclick: () => { mus = o.k; chipBar.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); b.classList.add('on'); draw(); } }, o.l);
      return b;
    }));
    const eqSel = select([{ value: '', label: 'Todo el equipo' }, ...EQUIP.map((e) => ({ value: e.key, label: e.label }))], '', (v) => { eq = v; draw(); });
    const body = h('div', {},
      h('div', { class: 'row gap' }, h('div', { class: 'grow' }, search),
        h('button', { class: 'btn ghost', onclick: async () => { const e = await exerciseForm(); if (e) { if (multi) sel.add(e.id); else { result = [e.id]; c.close(); return; } draw(); } } }, icon('plus', 18), 'Nuevo')),
      chipBar, eqSel, listEl);
    const c = openSheet({ title, full: true, body, footer: () => countBtn, onClose: () => resolve(result) });
    countBtn.addEventListener('click', () => { result = [...sel]; c.close(); });
    draw();
  });
}

return { get exerciseForm() { return exerciseForm; }, get pickExercises() { return pickExercises; } };
};

/* ===== plates.js ===== */
__mods['plates.js'] = function () {
// Calculadora de discos para barra
const { h, s, openSheet, seg, numField } = __r('ui.js');
const { S, setSettings } = __r('store.js');
const { round, fmtW, parseNum, conv } = __r('util.js');

function platesFor(total, unit, settings) {
  const bar = (settings.bar && settings.bar[unit]) || (unit === 'kg' ? 20 : 45);
  const plates = ((settings.plates && settings.plates[unit]) || []).slice().sort((a, b) => b - a);
  const side = (total - bar) / 2;
  if (!(total > 0) || side < 0) return { bar, perSide: [], remainder: Math.max(0, total - bar), total: bar, under: total > 0 && side < 0 };
  let rem = round(side, 3); const out = [];
  for (const p of plates) {
    const n = Math.floor((rem + 1e-9) / p);
    if (n > 0) { out.push({ plate: p, n }); rem = round(rem - n * p, 3); }
  }
  return { bar, perSide: out, remainder: round(rem * 2, 2), total: round(total - rem * 2, 2), under: false };
}

const COLORS = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#e5e7eb', '#a78bfa', '#f472b6'];

function barbell(res, unit) {
  const all = ((S.settings.plates && S.settings.plates[unit]) || []).slice().sort((a, b) => b - a);
  const svg = s('svg', { viewBox: '0 0 320 110', class: 'plate-svg' });
  svg.append(s('rect', { x: 0, y: 51, width: 320, height: 8, rx: 3, style: 'fill:var(--muted)' }));
  svg.append(s('rect', { x: 12, y: 40, width: 10, height: 30, rx: 2, style: 'fill:var(--muted)' }));
  let x = 26;
  res.perSide.forEach(({ plate, n }) => {
    const idx = all.indexOf(plate); const col = COLORS[(idx < 0 ? 0 : idx) % COLORS.length];
    const hgt = 30 + (all.length ? (plate / all[0]) * 62 : 40);
    for (let i = 0; i < n && x < 300; i++) {
      svg.append(s('rect', { x, y: 55 - hgt / 2, width: 12, height: hgt, rx: 3, style: `fill:${col}` }));
      x += 14;
    }
  });
  return svg;
}

function openPlateCalc(initial, initUnit) {
  let unit = initUnit || S.settings.defaultUnit;
  let val = initial || (unit === 'kg' ? 60 : 135);
  const out = h('div', { class: 'plate-out' });
  const input = numField({ value: fmtW(val), mode: 'decimal', cls: 'big', onInput: (v) => { val = parseNum(v) || 0; draw(); } });
  const barInfo = h('div', { class: 'hint center' });
  function draw() {
    const r = platesFor(val, unit, S.settings);
    out.innerHTML = '';
    barInfo.textContent = `Barra: ${fmtW(r.bar)} ${unit}`;
    out.append(barbell(r, unit));
    if (r.under) out.append(h('div', { class: 'warn' }, `El peso es menor que la barra (${fmtW(r.bar)} ${unit}).`));
    else if (!r.perSide.length) out.append(h('div', { class: 'hint center' }, 'Solo la barra.'));
    else {
      out.append(h('div', { class: 'plate-list' }, r.perSide.map((p) => h('div', { class: 'plate-chip' }, h('b', {}, p.n + ' ×'), ' ' + fmtW(p.plate) + ' ' + unit))));
      out.append(h('div', { class: 'hint center' }, 'Discos por lado'));
    }
    if (r.remainder > 0.01 && !r.under) out.append(h('div', { class: 'warn' }, `No se logra exacto con tus discos: te quedas en ${fmtW(r.total)} ${unit} (faltan ${fmtW(r.remainder)}).`));
  }
  const step = (d) => { val = Math.max(0, round((val || 0) + d, 2)); input.value = fmtW(val); draw(); };
  const body = h('div', {},
    seg([{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }], unit, (v) => { val = round(conv(val, unit, v) / (v === 'kg' ? 2.5 : 5), 0) * (v === 'kg' ? 2.5 : 5); unit = v; input.value = fmtW(val); draw(); }),
    h('div', { class: 'row gap center-y', style: { margin: '14px 0' } },
      h('button', { class: 'btn ghost', onclick: () => step(unit === 'kg' ? -5 : -10) }, unit === 'kg' ? '−5' : '−10'),
      input,
      h('button', { class: 'btn ghost', onclick: () => step(unit === 'kg' ? 5 : 10) }, unit === 'kg' ? '+5' : '+10')),
    barInfo, out);
  draw();
  openSheet({ title: 'Calculadora de discos', body });
}

return { get platesFor() { return platesFor; }, get openPlateCalc() { return openPlateCalc; } };
};

/* ===== backup.js ===== */
__mods['backup.js'] = function () {
// Respaldos JSON, exportación CSV e importación (incluye CSV de Strong)
const { S, allData, reloadAll, setSettings, prData } = __r('store.js');
const { dbAll, dbPutMany, dbClear, kvSet } = __r('db.js');
const { saveFile } = __r('ui.js');
const { toCSV, parseCSV, uid, dayKey, norm, slug, fmtW, pad } = __r('util.js');
const { est1RM, weightLb } = __r('calc.js');
const { guessMuscle, guessEquip, muscleLabel, equipLabel } = __r('catalog.js');

const stamp = () => dayKey(Date.now());
const blobToDataURL = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(b); });

async function buildBackup(includePhotos) {
  const d = allData();
  if (includePhotos) {
    const ph = await dbAll('photos');
    d.photos = [];
    for (const p of ph) d.photos.push({ id: p.id, date: p.date, tag: p.tag, note: p.note, data: await blobToDataURL(p.blob) });
  }
  return d;
}
async function exportJSON(includePhotos = false) {
  const d = await buildBackup(includePhotos);
  const ok = await saveFile(`gymlog-respaldo-${stamp()}.json`, JSON.stringify(d), 'application/json');
  if (ok) setSettings({ lastBackup: Date.now() });
  return ok;
}

async function importBackup(text, mode) {
  let d;
  try { d = JSON.parse(text); } catch (e) { throw new Error('El archivo no es un JSON válido.'); }
  if (!d || d.app !== 'gymlog' || !Array.isArray(d.workouts)) throw new Error('Este archivo no es un respaldo de GymLog.');
  if (mode === 'replace') for (const s of ['exercises', 'routines', 'workouts', 'body', 'photos']) await dbClear(s);
  await dbPutMany('exercises', d.exercises || []);
  await dbPutMany('routines', d.routines || []);
  await dbPutMany('workouts', d.workouts || []);
  await dbPutMany('body', d.body || []);
  if (d.photos && d.photos.length) {
    const list = [];
    for (const p of d.photos) { try { const blob = await (await fetch(p.data)).blob(); list.push({ id: p.id, date: p.date, tag: p.tag, note: p.note, blob }); } catch (e) { /* omitir */ } }
    await dbPutMany('photos', list);
  }
  if (mode === 'replace' && d.settings) await kvSet('settings', d.settings);
  await reloadAll();
  return { workouts: d.workouts.length, exercises: (d.exercises || []).length, body: (d.body || []).length, routines: (d.routines || []).length };
}

// ---------- CSV ----------
function workoutsCSV() {
  const rows = [['Fecha', 'Hora', 'Entrenamiento', 'Ejercicio', 'Grupo muscular', 'Equipo', 'Orden', 'Tipo', 'Lado', 'Peso', 'Unidad', 'Reps', 'RPE', '1RM estimado (lb)', 'Tonelaje (lb)', 'Récords']];
  const prs = prData().bySet;
  for (const w of S.workouts.slice().reverse()) {
    const d = new Date(w.start);
    for (const inst of w.exercises) {
      const ex = S.exMap.get(inst.exId);
      inst.sets.forEach((s, i) => {
        if (!s.done) return;
        const lb = weightLb(s);
        rows.push([dayKey(w.start), pad(d.getHours()) + ':' + pad(d.getMinutes()), w.name, ex ? ex.name : inst.exId, ex ? muscleLabel(ex.muscle) : '', ex ? equipLabel(ex.equipment) : '',
          i + 1, s.type, s.side || '', fmtW(s.weight), s.unit, s.reps, s.rpe == null ? '' : s.rpe,
          s.type === 'W' ? '' : fmtW(est1RM(lb, s.reps, S.settings.formula, S.settings.maxRepsRM)),
          s.type === 'W' ? 0 : fmtW(lb * s.reps), (prs.get(s.id) || []).join('|')]);
      });
    }
  }
  return '﻿' + toCSV(rows);
}
const BODY_MEASURES = [
  ['cuello', 'Cuello'], ['hombros', 'Hombros'], ['pecho', 'Pecho'], ['cintura', 'Cintura'], ['cadera', 'Cadera'],
  ['brazoI', 'Brazo izq.'], ['brazoD', 'Brazo der.'], ['antebrazoI', 'Antebrazo izq.'], ['antebrazoD', 'Antebrazo der.'],
  ['musloI', 'Muslo izq.'], ['musloD', 'Muslo der.'], ['pantorrillaI', 'Pantorrilla izq.'], ['pantorrillaD', 'Pantorrilla der.'],
];
function bodyCSV() {
  const rows = [['Fecha', 'Peso', 'Unidad peso', '% grasa', 'Masa muscular', ...BODY_MEASURES.map((m) => m[1] + ' (' + S.settings.lenUnit + ')'), 'Nota']];
  for (const b of S.body.slice().reverse()) {
    rows.push([dayKey(b.date), b.weight == null ? '' : b.weight, b.unit || S.settings.bodyUnit, b.fat == null ? '' : b.fat, b.muscle == null ? '' : b.muscle, ...BODY_MEASURES.map((m) => (b.measures && b.measures[m[0]] != null ? b.measures[m[0]] : '')), b.note || '']);
  }
  return '﻿' + toCSV(rows);
}

// ---------- Importar CSV de Strong ----------
function findCol(header, names) {
  for (const n of names) { const i = header.findIndex((h) => h === n); if (i >= 0) return i; }
  for (const n of names) { const i = header.findIndex((h) => h.includes(n)); if (i >= 0) return i; }
  return -1;
}
function parseDate(s) {
  if (!s) return null;
  s = String(s).trim();
  let t = new Date(s.replace(' ', 'T')).getTime();
  if (!isNaN(t)) return t;
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})[ T]?(\d{1,2})?:?(\d{2})?/);
  if (m) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; t = new Date(y, +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime(); if (!isNaN(t)) return t; }
  return null;
}
function parseDuration(s) {
  if (!s) return 0; s = String(s).toLowerCase();
  let sec = 0, hit = false;
  const hh = s.match(/(\d+)\s*h/), mm = s.match(/(\d+)\s*m/), ss = s.match(/(\d+)\s*s\b/);
  if (hh) { sec += +hh[1] * 3600; hit = true; } if (mm) { sec += +mm[1] * 60; hit = true; } if (ss) { sec += +ss[1]; hit = true; }
  if (hit) return sec;
  if (s.includes(':')) { const p = s.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }
  const n = parseFloat(s); return isNaN(n) ? 0 : (n > 300 ? n : n * 60);
}
function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

function parseStrongCSV(text, unit) {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('El archivo está vacío.');
  const hd = rows[0].map((x) => norm(x));
  const c = {
    date: findCol(hd, ['date', 'fecha']),
    wname: findCol(hd, ['workout name', 'nombre del entrenamiento', 'nombre de entrenamiento', 'entrenamiento']),
    dur: findCol(hd, ['duration', 'duracion']),
    ex: findCol(hd, ['exercise name', 'nombre del ejercicio', 'nombre de ejercicio', 'ejercicio']),
    ord: findCol(hd, ['set order', 'orden de serie', 'orden de la serie', 'serie']),
    w: findCol(hd, ['weight', 'peso']),
    r: findCol(hd, ['reps', 'repeticiones']),
    rpe: findCol(hd, ['rpe']),
  };
  if (c.date < 0 || c.ex < 0 || c.w < 0 || c.r < 0) throw new Error('No reconozco las columnas. Debe incluir fecha, ejercicio, peso y repeticiones.');
  const byNorm = new Map(S.exercises.map((e) => [norm(e.name), e]));
  const newEx = new Map(); const groups = new Map();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const exName = (r[c.ex] || '').trim();
    const dateStr = (r[c.date] || '').trim();
    if (!exName || !dateStr) continue;
    const wt = parseFloat(String(r[c.w] || '').replace(',', '.'));
    const rp = parseFloat(String(r[c.r] || '').replace(',', '.'));
    if (isNaN(rp) && isNaN(wt)) continue;
    const wname = c.wname >= 0 ? (r[c.wname] || 'Entrenamiento').trim() : 'Entrenamiento';
    const key = dateStr + '|' + wname;
    let g = groups.get(key);
    if (!g) { g = { key, dateStr, wname, dur: c.dur >= 0 ? parseDuration(r[c.dur]) : 0, insts: new Map() }; groups.set(key, g); }
    let ex = byNorm.get(norm(exName)) || newEx.get(norm(exName));
    if (!ex) {
      ex = { id: 'imp_' + slug(exName), name: exName, muscle: guessMuscle(exName), equipment: guessEquip(exName), unilateral: false, unit, note: '', rest: null, custom: true, archived: false };
      newEx.set(norm(exName), ex);
    }
    let inst = g.insts.get(ex.id);
    if (!inst) { inst = { id: uid(), exId: ex.id, note: '', ss: null, rest: null, sets: [] }; g.insts.set(ex.id, inst); }
    const o = String(c.ord >= 0 ? r[c.ord] : '').trim().toUpperCase();
    const type = o.startsWith('W') ? 'W' : o.startsWith('D') ? 'D' : 'E';
    const rpeV = c.rpe >= 0 ? parseFloat(String(r[c.rpe] || '').replace(',', '.')) : NaN;
    inst.sets.push({ id: uid(), type, round: inst.sets.length, side: null, weight: isNaN(wt) ? 0 : wt, reps: isNaN(rp) ? 0 : Math.round(rp), rpe: isNaN(rpeV) ? null : rpeV, done: true, doneAt: null, unit });
  }
  const workouts = [];
  for (const g of groups.values()) {
    const start = parseDate(g.dateStr); if (!start) continue;
    const exercises = [...g.insts.values()].filter((i) => i.sets.some((s) => s.reps > 0));
    if (!exercises.length) continue;
    const dur = g.dur || exercises.reduce((a, i) => a + i.sets.length, 0) * 150;
    exercises.forEach((i) => i.sets.forEach((s) => { s.doneAt = start; }));
    workouts.push({ id: 'st_' + hash(g.key), name: g.wname, start, end: start + dur * 1000, finished: true, routineId: null, note: '', exercises });
  }
  return { workouts, newExercises: [...newEx.values()], sets: workouts.reduce((a, w) => a + w.exercises.reduce((b, i) => b + i.sets.length, 0), 0) };
}
async function applyImport(parsed) {
  await dbPutMany('exercises', parsed.newExercises);
  await dbPutMany('workouts', parsed.workouts);
  await reloadAll();
}

return { get buildBackup() { return buildBackup; }, get exportJSON() { return exportJSON; }, get importBackup() { return importBackup; }, get workoutsCSV() { return workoutsCSV; }, get BODY_MEASURES() { return BODY_MEASURES; }, get bodyCSV() { return bodyCSV; }, get parseStrongCSV() { return parseStrongCSV; }, get applyImport() { return applyImport; } };
};

/* ===== v-history.js ===== */
__mods['v-history.js'] = function () {
// Historial de entrenamientos y detalle
const { h, icon, pageHead, menuSheet, confirmBox, promptBox, toast, emptyState } = __r('ui.js');
const { S, prData, ctx, removeWorkout, upsertWorkout, upsertRoutine, getEx, ctx: getCtx } = __r('store.js');
const { workoutStats, est1RM, weightLb, roundsOf, PR_LABEL, isWork } = __r('calc.js');
const { fmtDate, fmtDur, fmtNum, fmtW, conv, deepClone, fmtTime, round } = __r('util.js');
const { go } = __r('nav.js');
const { routineFromWorkout, repeatWorkout } = __r('editor.js');
const { tryStart } = __r('v-home.js');
const { muscleLabel, MUSCLE_MAP } = __r('catalog.js');
const { hbars } = __r('charts.js');

function historyView() {
  const root = h('div', { class: 'page' });
  root.append(pageHead('Historial', h('button', { class: 'btn ghost sm', onclick: () => go('/edit/new') }, icon('plus', 16), 'Sesión pasada')));
  if (!S.workouts.length) { root.append(emptyState('history', 'Todavía no hay entrenamientos', 'Cuando termines tu primera sesión aparecerá aquí.')); return root; }
  const u = S.settings.statsUnit, c = ctx(), prs = prData().bySet;
  let curMonth = '';
  S.workouts.forEach((w) => {
    const m = fmtDate(w.start, 'month');
    if (m !== curMonth) { curMonth = m; root.append(h('div', { class: 'month-h' }, m)); }
    const st = workoutStats(w, S.exMap, c);
    let prn = 0; w.exercises.forEach((i) => i.sets.forEach((s) => { if (prs.has(s.id)) prn++; }));
    const names = w.exercises.slice(0, 3).map((i) => { const e = getEx(i.exId); return e ? e.name : '?'; });
    root.append(h('button', { class: 'card hist-card', onclick: () => go('/history/' + w.id) },
      h('div', { class: 'row between' }, h('div', { class: 'srow-t' }, w.name), h('div', { class: 'hint' }, fmtDate(w.start, 'short'))),
      h('div', { class: 'hint ellip' }, names.join(', ') + (w.exercises.length > 3 ? ` +${w.exercises.length - 3}` : '')),
      h('div', { class: 'chips-row' },
        h('span', {}, icon('clock', 14), ' ' + fmtDur(st.dur)),
        h('span', {}, st.sets + ' series'),
        h('span', {}, fmtNum(conv(st.ton, 'lb', u)) + ' ' + u),
        prn ? h('span', { class: 'gold' }, icon('trophy', 14), ' ' + prn) : null)));
  });
  return root;
}

function workoutDetailView(id) {
  const w = S.workouts.find((x) => x.id === id);
  if (!w) { go('/history'); return h('div'); }
  const c = ctx(), st = workoutStats(w, S.exMap, c), prs = prData().bySet, u = S.settings.statsUnit;
  const root = h('div', { class: 'page' });
  root.append(h('div', { class: 'page-head' },
    h('button', { class: 'icon-btn', onclick: () => go('/history') }, icon('left', 26)),
    h('h1', { class: 'ellip' }, w.name),
    h('button', { class: 'icon-btn', onclick: () => menu() }, icon('more', 24))));
  root.append(h('div', { class: 'hint', style: { margin: '-6px 0 10px' } }, fmtDate(w.start, 'long') + ' · ' + fmtTime(w.start)));
  let prn = 0; w.exercises.forEach((i) => i.sets.forEach((s) => { if (prs.has(s.id)) prn++; }));
  root.append(h('div', { class: 'stat-grid' },
    h('div', { class: 'stat' }, h('b', {}, fmtDur(st.dur)), h('small', {}, 'Duración')),
    h('div', { class: 'stat' }, h('b', {}, String(st.sets)), h('small', {}, 'Series')),
    h('div', { class: 'stat' }, h('b', {}, fmtNum(st.reps)), h('small', {}, 'Reps')),
    h('div', { class: 'stat' }, h('b', {}, fmtNum(conv(st.ton, 'lb', u))), h('small', {}, 'Tonelaje ' + u)),
    h('div', { class: 'stat' }, h('b', {}, String(prn)), h('small', {}, 'Récords'))));
  const mus = Object.entries(st.byMuscle).sort((a, b) => b[1].sets - a[1].sets);
  if (mus.length) root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t', style: { marginBottom: '8px' } }, 'Series por músculo'),
    hbars(mus.map(([k, v]) => ({ label: muscleLabel(k), value: v.sets, color: MUSCLE_MAP[k] ? MUSCLE_MAP[k].color : undefined, text: String(v.sets) })))));
  if (w.note) root.append(h('div', { class: 'card hint' }, w.note));
  w.exercises.forEach((inst) => {
    const ex = getEx(inst.exId);
    const card = h('div', { class: 'card' }, h('div', { class: 'row between' }, h('div', { class: 'srow-t' }, (inst.ss ? inst.ss + ' · ' : '') + (ex ? ex.name : '?')), h('div', { class: 'hint' }, ex ? muscleLabel(ex.muscle) : '')));
    if (inst.note) card.append(h('div', { class: 'ex-note sess' }, inst.note));
    let n = 0; const seen = new Map();
    inst.sets.forEach((s) => {
      if (!s.done) return;
      let lab;
      if (s.type === 'W') lab = 'W'; else if (s.type === 'D') lab = 'D'; else { if (!seen.has(s.round)) seen.set(s.round, ++n); lab = String(seen.get(s.round)); }
      const lb = weightLb(s) + (c.bwInVolume && c.bwAt && ex && (ex.equipment === 'corporal' || ex.equipment === 'lastrado') ? c.bwAt(w.start) : 0);
      const e = s.type === 'W' ? 0 : est1RM(lb, s.reps, c.formula, c.maxRepsRM);
      const pr = prs.get(s.id);
      card.append(h('div', { class: 'dset' + (s.type === 'W' ? ' w' : '') },
        h('span', { class: 'set-badge sm t-' + s.type }, lab, s.side ? h('small', {}, s.side === 'L' ? 'IZQ' : 'DER') : null),
        h('span', { class: 'grow' }, fmtW(s.weight) + ' ' + s.unit + ' × ' + s.reps + (s.rpe != null ? ' @' + s.rpe : '')),
        h('span', { class: 'hint' }, e ? '1RM ' + fmtW(round(conv(e, 'lb', s.unit), 1)) : ''),
        pr ? h('span', { class: 'gold', title: pr.map((k) => PR_LABEL[k]).join(', ') }, icon('trophy', 15)) : null));
    });
    root.append(card);
  });
  function menu() {
    menuSheet(w.name, [
      { label: 'Editar sesión', icon: 'edit', fn: () => go('/edit/' + w.id) },
      { label: 'Repetir entrenamiento', icon: 'play', fn: () => tryStart(repeatWorkout(w)) },
      { label: 'Guardar como rutina', icon: 'list', fn: async () => { const n = await promptBox({ title: 'Nombre de la rutina', value: w.name }); if (n && n.trim()) { upsertRoutine(routineFromWorkout(w, n.trim())); toast('Rutina guardada'); } } },
      { label: 'Eliminar', icon: 'trash', danger: true, fn: async () => {
        if (await confirmBox('Se borrará esta sesión del historial.', { ok: 'Eliminar', danger: true, title: '¿Eliminar entrenamiento?' })) {
          const copy = deepClone(w); removeWorkout(w.id); go('/history');
          toast('Entrenamiento eliminado', { action: { label: 'Deshacer', fn: () => upsertWorkout(copy) } });
        }
      } },
    ]);
  }
  return root;
}

return { get historyView() { return historyView; }, get workoutDetailView() { return workoutDetailView; } };
};

/* ===== charts.js ===== */
__mods['charts.js'] = function () {
// Gráficas SVG propias (sin librerías): líneas, barras, radar, mapa de calor
const { h, s } = __r('ui.js');
const { fmtNum, addDays, startOfWeek, dayKey, MONTHS, WEEKDAYS } = __r('util.js');

function compact(v) {
  if (v == null || isNaN(v)) return '';
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (a >= 1e4) return (v / 1e3).toFixed(0) + 'k';
  if (a >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(Math.round(v * 10) / 10);
}

function niceNum(range, round) {
  const exp = Math.floor(Math.log10(range || 1));
  const f = range / Math.pow(10, exp);
  let nf;
  if (round) nf = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10; else nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * Math.pow(10, exp);
}
function niceScale(min, max, n = 4) {
  if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1; }
  if (min === max) { max = min + (min === 0 ? 1 : Math.abs(min) * 0.1); min = min - (min === 0 ? 0 : Math.abs(min) * 0.1); }
  const step = niceNum(niceNum(max - min, false) / n, true);
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { lo, hi, ticks };
}

function tooltipBox() { return h('div', { class: 'ch-tip', style: { display: 'none' } }); }
function empty(msg = 'Sin datos en este rango') { return h('div', { class: 'ch-empty' }, msg); }

// opts: {series:[{name,color,data:[{x,y,tip}],dashed,area}], xTicks:[{x,label}], yFmt, height, zero, bars}
function plotChart(opts) {
  const series = (opts.series || []).filter((sr) => sr.data && sr.data.some((p) => p.y != null));
  if (!series.length) return empty(opts.emptyMsg);
  const Wd = 340, Ht = opts.height || 210, m = { l: 40, r: 10, t: 12, b: 24 };
  const iw = Wd - m.l - m.r, ih = Ht - m.t - m.b;
  const pts = series.flatMap((sr) => sr.data.filter((p) => p.y != null));
  let ymin = Math.min(...pts.map((p) => p.y)), ymax = Math.max(...pts.map((p) => p.y));
  if (opts.zero !== false && (opts.zero || opts.bars)) ymin = Math.min(0, ymin);
  const sc = niceScale(ymin, ymax, 4);
  const xs = [...new Set(series.flatMap((sr) => sr.data.map((p) => p.x)))].sort((a, b) => a - b);
  const bars = !!opts.bars;
  let X;
  if (bars) { const band = iw / xs.length; X = (x) => m.l + band * (xs.indexOf(x) + 0.5); }
  else {
    const x0 = xs[0], x1 = xs[xs.length - 1];
    X = (x) => (x1 === x0 ? m.l + iw / 2 : m.l + ((x - x0) / (x1 - x0)) * iw);
  }
  const Y = (y) => m.t + ih - ((y - sc.lo) / (sc.hi - sc.lo || 1)) * ih;
  const fmtY = opts.yFmt || compact;

  const svg = s('svg', { viewBox: `0 0 ${Wd} ${Ht}`, class: 'ch-svg', role: 'img' });
  sc.ticks.forEach((t) => {
    svg.append(s('line', { x1: m.l, x2: Wd - m.r, y1: Y(t), y2: Y(t), class: 'ch-grid' }));
    svg.append(s('text', { x: m.l - 6, y: Y(t) + 4, class: 'ch-ax', 'text-anchor': 'end' }, fmtY(t)));
  });
  let ticks = opts.xTicks || [];
  if (ticks.length > 6) { const step = Math.ceil(ticks.length / 6); ticks = ticks.filter((_, i) => i % step === 0); }
  ticks.forEach((t) => svg.append(s('text', { x: X(t.x), y: Ht - 6, class: 'ch-ax', 'text-anchor': 'middle' }, t.label)));

  const ns = series.length;
  series.forEach((sr, si) => {
    const col = sr.color || 'var(--accent)';
    const data = sr.data.filter((p) => p.y != null);
    if (bars) {
      const band = iw / xs.length, bw = Math.max(2, Math.min(26, (band * 0.78) / ns));
      data.forEach((p) => {
        const cx = X(p.x) - (bw * ns) / 2 + bw * si;
        const y0 = Y(Math.max(0, sc.lo)), y1 = Y(p.y);
        svg.append(s('rect', { x: cx, y: Math.min(y0, y1), width: bw - 1, height: Math.max(1, Math.abs(y0 - y1)), rx: 2, style: `fill:${col};opacity:${sr.dim ? 0.45 : 1}` }));
      });
    } else {
      const d = data.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
      if (sr.area && data.length > 1) {
        svg.append(s('path', { d: d + ` L${X(data[data.length - 1].x).toFixed(1)} ${Y(sc.lo)} L${X(data[0].x).toFixed(1)} ${Y(sc.lo)}Z`, style: `fill:${col};opacity:.12` }));
      }
      svg.append(s('path', { d, class: 'ch-line', style: `stroke:${col}` + (sr.dashed ? ';stroke-dasharray:5 4;opacity:.8' : '') }));
      if (data.length <= 60) data.forEach((p) => svg.append(s('circle', { cx: X(p.x), cy: Y(p.y), r: data.length > 30 ? 2 : 3, style: `fill:${col}` })));
    }
  });
  const guide = s('line', { y1: m.t, y2: m.t + ih, class: 'ch-guide', style: 'display:none' });
  svg.append(guide);

  const tip = tooltipBox();
  const wrap = h('div', { class: 'ch-wrap' }, svg, tip);
  function show(ev) {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * Wd;
    let best = xs[0], bd = Infinity;
    xs.forEach((x) => { const d = Math.abs(X(x) - px); if (d < bd) { bd = d; best = x; } });
    guide.setAttribute('x1', X(best)); guide.setAttribute('x2', X(best)); guide.style.display = '';
    tip.innerHTML = '';
    series.forEach((sr) => {
      const p = sr.data.find((q) => q.x === best);
      if (!p || p.y == null) return;
      tip.append(h('div', { class: 'ch-tl' }, h('i', { style: { background: sr.color || 'var(--accent)' } }), sr.name ? h('b', {}, sr.name + ' · ') : null, p.tip || fmtNum(p.y, 1)));
    });
    tip.style.display = tip.childNodes.length ? '' : 'none';
    const left = Math.min(Math.max((X(best) / Wd) * r.width, 70), r.width - 70);
    tip.style.left = left + 'px';
  }
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') show(e); });
  return wrap;
}
const lineChart = (o) => plotChart({ ...o, bars: false });
const barChart = (o) => plotChart({ ...o, bars: true });

// Radar: axes [{key,label}], series [{name,color,values:[...]}]
function radarChart({ axes, series, max, fmt = (v) => fmtNum(v, 1) }) {
  const n = axes.length;
  const mx = max || Math.max(1, ...series.flatMap((sr) => sr.values));
  if (!series.some((sr) => sr.values.some((v) => v > 0))) return empty('Sin datos en este periodo');
  const Wd = 340, Ht = 300, cx = Wd / 2, cy = Ht / 2 + 4, R = 96;
  const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i, v) => [cx + Math.cos(ang(i)) * R * (v / mx), cy + Math.sin(ang(i)) * R * (v / mx)];
  const svg = s('svg', { viewBox: `0 0 ${Wd} ${Ht}`, class: 'ch-svg', role: 'img' });
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    svg.append(s('polygon', { points: axes.map((_, i) => pt(i, mx * f).join(',')).join(' '), class: 'ch-ring' }));
  });
  axes.forEach((a, i) => {
    const [x, y] = pt(i, mx);
    svg.append(s('line', { x1: cx, y1: cy, x2: x, y2: y, class: 'ch-grid' }));
    const lx = cx + Math.cos(ang(i)) * (R + 16), ly = cy + Math.sin(ang(i)) * (R + 16) + 4;
    const c = Math.cos(ang(i));
    svg.append(s('text', { x: lx, y: ly, class: 'ch-ax lbl', 'text-anchor': c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle' }, a.label));
  });
  series.forEach((sr) => {
    const col = sr.color || 'var(--accent)';
    svg.append(s('polygon', { points: sr.values.map((v, i) => pt(i, v).join(',')).join(' '), style: `fill:${col};fill-opacity:.2;stroke:${col};stroke-width:2;${sr.dashed ? 'stroke-dasharray:5 4;' : ''}` }));
    sr.values.forEach((v, i) => { const [x, y] = pt(i, v); svg.append(s('circle', { cx: x, cy: y, r: 3, style: `fill:${col}` })); });
  });
  const tip = tooltipBox();
  const wrap = h('div', { class: 'ch-wrap' }, svg, tip);
  svg.addEventListener('pointerdown', (ev) => {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * Wd - cx, py = ((ev.clientY - r.top) / r.height) * Ht - cy;
    let a = Math.atan2(py, px) + Math.PI / 2; if (a < 0) a += Math.PI * 2;
    const i = Math.round(a / ((2 * Math.PI) / n)) % n;
    tip.innerHTML = '';
    tip.append(h('div', { class: 'ch-tl' }, h('b', {}, axes[i].label)));
    series.forEach((sr) => tip.append(h('div', { class: 'ch-tl' }, h('i', { style: { background: sr.color || 'var(--accent)' } }), (sr.name ? sr.name + ': ' : '') + fmt(sr.values[i]))));
    tip.style.display = ''; tip.style.left = '50%'; tip.style.top = '4px';
  });
  return wrap;
}

// Mapa de calor estilo GitHub. data: Map dayKey -> valor; level(v)->0..4
function heatmap({ from, to, data, level, tip, weekStart = 1 }) {
  const cell = 13, gap = 3, left = 26, top = 16;
  const start = startOfWeek(from, weekStart);
  const weeks = Math.ceil((to - start) / (7 * 86400000)) + 1;
  const Wd = left + weeks * (cell + gap), Ht = top + 7 * (cell + gap);
  const svg = s('svg', { viewBox: `0 0 ${Wd} ${Ht}`, width: Wd, height: Ht, class: 'hm-svg' });
  const label = h('div', { class: 'hm-tip' }, 'Toca un día');
  let lastMonth = -1;
  for (let w = 0; w < weeks; w++) {
    const wk = addDays(start, w * 7);
    const m = new Date(wk).getMonth();
    if (m !== lastMonth) { if (w < weeks - 1 || lastMonth === -1) svg.append(s('text', { x: left + w * (cell + gap), y: 10, class: 'ch-ax' }, MONTHS[m])); lastMonth = m; }
    for (let d = 0; d < 7; d++) {
      const ts = addDays(wk, d);
      if (ts < from - 1 || ts > to) continue;
      const k = dayKey(ts), v = data.get(k);
      const lv = v == null ? 0 : level(v);
      const r = s('rect', { x: left + w * (cell + gap), y: top + d * (cell + gap), width: cell, height: cell, rx: 3, class: 'hm hm' + lv });
      r.addEventListener('pointerdown', () => { label.textContent = tip(k, v); });
      svg.append(r);
    }
  }
  [0, 2, 4].forEach((d) => svg.append(s('text', { x: 0, y: top + ((d) * (cell + gap)) + 10, class: 'ch-ax' }, WEEKDAYS[(weekStart + d) % 7])));
  const scroll = h('div', { class: 'hm-scroll' }, svg);
  setTimeout(() => { scroll.scrollLeft = scroll.scrollWidth; }, 30);
  const legend = h('div', { class: 'hm-legend' }, 'Menos ', [0, 1, 2, 3, 4].map((i) => h('i', { class: 'hm hm' + i })), ' Más');
  return h('div', {}, scroll, h('div', { class: 'row between' }, label, legend));
}

// Barras horizontales con marcas (series por semana, etc.)
function hbars(items, { max, markers = [] } = {}) {
  const mx = max || Math.max(1, ...items.map((i) => i.value));
  return h('div', { class: 'hbars' }, items.map((it) =>
    h('div', { class: 'hb-row' },
      h('div', { class: 'hb-l' }, it.label),
      h('div', { class: 'hb-track' },
        h('div', { class: 'hb-fill', style: { width: Math.min(100, (it.value / mx) * 100) + '%', background: it.color || 'var(--accent)' } }),
        markers.map((m) => h('i', { class: 'hb-mk', style: { left: (m / mx) * 100 + '%' } }))),
      h('div', { class: 'hb-v' }, it.text != null ? it.text : fmtNum(it.value, 1)))));
}


return { get compact() { return compact; }, get plotChart() { return plotChart; }, get lineChart() { return lineChart; }, get barChart() { return barChart; }, get radarChart() { return radarChart; }, get heatmap() { return heatmap; }, get hbars() { return hbars; } };
};

/* ===== v-exercises.js ===== */
__mods['v-exercises.js'] = function () {
// Catálogo de ejercicios y detalle
const { h, icon, pageHead, seg, emptyState, toast, chips, clear } = __r('ui.js');
const { S, history, ctx, getEx, upsertExercise, prData, bwAt } = __r('store.js');
const { instStats, exerciseRecords, est1RM, weightLb, lrBalance, PR_LABEL, isWork, bestE1rmIn } = __r('calc.js');
const { MUSCLES, muscleLabel, equipLabel } = __r('catalog.js');
const { exerciseForm } = __r('picker.js');
const { lineChart, hbars } = __r('charts.js');
const { go } = __r('nav.js');
const { fmtDate, fmtW, fmtNum, conv, round, norm, startOfDay } = __r('util.js');

function exercisesView() {
  const root = h('div', { class: 'page' });
  root.append(pageHead('Ejercicios', h('button', { class: 'btn ghost sm', onclick: async () => { const e = await exerciseForm(); if (e) go('/exercise/' + e.id); } }, icon('plus', 16), 'Nuevo')));
  let q = '', mus = '';
  const list = h('div', {});
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar ejercicio…', oninput: () => { q = search.value; draw(); } });
  const chipBar = h('div', { class: 'chips scroll' }, [{ k: '', l: 'Todos' }, ...MUSCLES.map((m) => ({ k: m.key, l: m.label }))].map((o) => {
    const b = h('button', { class: 'chip' + (o.k === mus ? ' on' : ''), onclick: () => { mus = o.k; chipBar.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); b.classList.add('on'); draw(); } }, o.l);
    return b;
  }));
  function row(e) {
    const hs = history(e.id);
    return h('button', { class: 'pick-row', onclick: () => go('/exercise/' + e.id) },
      h('span', { class: 'grow' }, h('div', { class: 'pick-n' }, e.name), h('small', {}, muscleLabel(e.muscle) + ' · ' + equipLabel(e.equipment) + (e.unilateral ? ' · Unilateral' : ''))),
      hs.length ? h('small', { class: 'hint' }, hs.length + '×') : null, icon('right', 18));
  }
  function draw() {
    clear(list);
    const toks = norm(q).split(/\s+/).filter(Boolean);
    let items = S.exercises.filter((e) => !e.archived);
    if (mus) items = items.filter((e) => e.muscle === mus);
    if (toks.length) items = items.filter((e) => { const n = norm(e.name + ' ' + muscleLabel(e.muscle) + ' ' + equipLabel(e.equipment)); return toks.every((t) => n.includes(t)); });
    const groups = toks.length ? [[null, items.sort((a, b) => a.name.localeCompare(b.name, 'es'))]] : MUSCLES.map((m) => [m, items.filter((e) => e.muscle === m.key).sort((a, b) => a.name.localeCompare(b.name, 'es'))]);
    groups.forEach(([m, arr]) => { if (!arr.length) return; if (m) list.append(h('div', { class: 'pick-h' }, m.label + ' · ' + arr.length)); arr.forEach((e) => list.append(row(e))); });
    if (!items.length) list.append(emptyState('search', 'Sin resultados', 'Prueba otra búsqueda o crea el ejercicio.'));
    const arch = S.exercises.filter((e) => e.archived);
    if (arch.length && !toks.length && !mus) {
      list.append(h('div', { class: 'pick-h' }, 'Archivados'));
      arch.forEach((e) => list.append(h('div', { class: 'pick-row' }, h('span', { class: 'grow' }, h('div', { class: 'pick-n' }, e.name)), h('button', { class: 'btn ghost sm', onclick: () => { upsertExercise({ ...e, archived: false }); toast('Ejercicio restaurado'); } }, 'Restaurar'))));
    }
  }
  root.append(search, chipBar, list);
  draw();
  return root;
}

function exerciseDetailView(id) {
  const ex = getEx(id);
  if (!ex) { go('/exercises'); return h('div'); }
  const c = ctx(); const unit = ex.unit || S.settings.defaultUnit;
  const hs = history(id);
  const root = h('div', { class: 'page' });
  root.append(h('div', { class: 'page-head' },
    h('button', { class: 'icon-btn', onclick: () => go('/exercises') }, icon('left', 26)),
    h('h1', { class: 'ellip' }, ex.name),
    h('button', { class: 'icon-btn', onclick: () => exerciseForm(ex) }, icon('edit', 22))));
  root.append(h('div', { class: 'chips-row', style: { marginBottom: '8px' } }, h('span', {}, muscleLabel(ex.muscle)), h('span', {}, equipLabel(ex.equipment)), h('span', {}, unit), ex.unilateral ? h('span', {}, 'Unilateral') : null));
  if (ex.note) root.append(h('div', { class: 'ex-note' }, ex.note));
  if (!hs.length) { root.append(emptyState('chart', 'Sin historial', 'Cuando registres este ejercicio verás aquí tus gráficas y récords.')); return root; }

  const body = h('div', {});
  let tab = 'resumen';
  const tabs = seg([{ value: 'resumen', label: 'Resumen' }, { value: 'records', label: 'Récords' }, { value: 'historial', label: 'Historial' }], tab, (v) => { tab = v; draw(); });
  root.append(tabs, body);

  function sessionSeries(metric) {
    return hs.map(({ w, inst }) => {
      const st = instStats(inst, ex, c, w.start);
      const v = metric === 'e1rm' ? st.e1rm : metric === 'weight' ? st.maxLb : metric === 'ton' ? st.ton : st.reps;
      return { ts: w.start, v: metric === 'reps' ? v : conv(v, 'lb', unit), raw: v };
    }).filter((p) => p.v > 0);
  }
  function ticksFor(data) {
    if (!data.length) return [];
    const n = Math.min(5, data.length);
    return Array.from({ length: n }, (_, i) => { const p = data[Math.round((i * (data.length - 1)) / Math.max(1, n - 1))]; return { x: p.ts, label: fmtDate(p.ts, 'dm') }; });
  }
  let metric = 'e1rm';
  function drawSummary() {
    const ml = { e1rm: '1RM estimado', weight: 'Peso máx.', ton: 'Volumen', reps: 'Repeticiones' };
    body.append(chips(Object.keys(ml).map((k) => ({ value: k, label: ml[k] })), metric, (v) => { metric = v; draw(); }));
    const data = sessionSeries(metric);
    const last = data.slice(-30);
    body.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, ml[metric] + (metric === 'reps' ? '' : ' (' + unit + ')') + ' por sesión'),
      lineChart({ series: [{ name: '', color: 'var(--accent)', area: true, data: last.map((p) => ({ x: p.ts, y: round(p.v, 1), tip: fmtDate(p.ts, 'dm') + ': ' + fmtNum(p.v, 1) + (metric === 'reps' ? ' reps' : ' ' + unit) })) }], xTicks: ticksFor(last), yFmt: (v) => fmtNum(v, 0), height: 200 })));
    const best = bestE1rmIn(hs, ex, c);
    const bw = bwAt(Date.now());
    const sess = hs.length;
    body.append(h('div', { class: 'stat-grid' },
      h('div', { class: 'stat' }, h('b', {}, String(sess)), h('small', {}, 'Sesiones')),
      h('div', { class: 'stat' }, h('b', {}, best ? fmtNum(conv(best, 'lb', unit), 1) : '–'), h('small', {}, '1RM est. ' + unit)),
      h('div', { class: 'stat' }, h('b', {}, best && bw ? (best / bw).toFixed(2) + '×' : '–'), h('small', {}, 'Fuerza relativa'))));
    if (ex.unilateral) {
      const lr = lrBalance(S.workouts, S.exMap, c, 0, Date.now()).find((r) => r.exId === id);
      if (lr) body.append(h('div', { class: 'card' }, h('div', { class: 'srow-t', style: { marginBottom: '8px' } }, 'Balance izquierda / derecha'),
        hbars([{ label: 'Izq.', value: lr.L.e1rm || lr.L.ton, text: lr.L.e1rm ? fmtNum(conv(lr.L.e1rm, 'lb', unit), 1) + ' ' + unit : fmtNum(lr.L.ton) }, { label: 'Der.', value: lr.R.e1rm || lr.R.ton, text: lr.R.e1rm ? fmtNum(conv(lr.R.e1rm, 'lb', unit), 1) + ' ' + unit : fmtNum(lr.R.ton) }]),
        lr.diffPct > 10 ? h('div', { class: 'hint warn' }, `Diferencia de ${lr.diffPct.toFixed(0)}%: el lado ${lr.weaker === 'L' ? 'izquierdo' : 'derecho'} está más débil. Empieza por ese lado.`) : h('div', { class: 'hint' }, `Diferencia de ${lr.diffPct.toFixed(0)}%: balance bueno.`)));
    }
  }
  function drawRecords() {
    const rec = exerciseRecords(hs, id, c, S.exMap);
    const sides = Object.keys(rec).sort();
    sides.forEach((k) => {
      const r = rec[k];
      const rows = [['Peso máx.', r.weight, (x) => fmtW(round(conv(x.value, 'lb', unit), 1)) + ' ' + unit + ' × ' + x.reps],
        ['1RM estimado', r.e1rm, (x) => fmtW(round(conv(x.value, 'lb', unit), 1)) + ' ' + unit],
        ['Volumen de serie', r.setVol, (x) => fmtNum(conv(x.value, 'lb', unit)) + ' ' + unit],
        ['Volumen de sesión', r.sessVol, (x) => fmtNum(conv(x.value, 'lb', unit)) + ' ' + unit]];
      body.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Récords' + (k ? (k === 'L' ? ' · izquierdo' : ' · derecho') : '')),
        rows.map(([l, x, f]) => h('div', { class: 'dset' }, h('span', { class: 'grow' }, l), x ? h('b', {}, f(x)) : h('span', {}, '–'), x ? h('span', { class: 'hint' }, fmtDate(x.ts, 'dm')) : null)),
        h('div', { class: 'pick-h' }, 'Mejores repeticiones por peso'),
        Object.values(r.repsAt).sort((a, b) => b.w - a.w).slice(0, 8).map((x) => h('div', { class: 'dset' }, h('span', { class: 'grow' }, fmtW(round(conv(x.w, 'lb', unit), 1)) + ' ' + unit), h('b', {}, x.reps + ' reps'), h('span', { class: 'hint' }, fmtDate(x.ts, 'dm'))))));
    });
    const ev = prData().events.filter((e) => e.exId === id).slice(-8).reverse();
    if (ev.length) body.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Últimos récords'), ev.map((e) => h('div', { class: 'dset' }, icon('trophy', 15, 'gold'), h('span', { class: 'grow' }, PR_LABEL[e.kind] + (e.side ? ' (' + e.side + ')' : '')), h('span', { class: 'hint' }, fmtDate(e.ts, 'dm'))))));
  }
  function drawHist() {
    hs.slice().reverse().slice(0, 40).forEach(({ w, inst }) => {
      body.append(h('button', { class: 'card hist-card', onclick: () => go('/history/' + w.id) },
        h('div', { class: 'row between' }, h('b', {}, fmtDate(w.start, 'short')), h('span', { class: 'hint' }, w.name)),
        h('div', { class: 'hint' }, inst.sets.filter((s) => s.done).map((s) => (s.type === 'W' ? 'W ' : s.type === 'D' ? 'D ' : '') + fmtW(s.weight) + '×' + s.reps + (s.side || '')).join(' · '))));
    });
  }
  function draw() { clear(body); if (tab === 'resumen') drawSummary(); else if (tab === 'records') drawRecords(); else drawHist(); }
  draw();
  return root;
}

return { get exercisesView() { return exercisesView; }, get exerciseDetailView() { return exerciseDetailView; } };
};

/* ===== v-progress.js ===== */
__mods['v-progress.js'] = function () {
// Progreso: resumen, gráficas filtrables, balance muscular, constancia y récords
const { h, icon, pageHead, seg, select, chips, clear, emptyState, card, toggle, settingRow, field } = __r('ui.js');
const { S, ctx, getEx, prData, setSettings } = __r('store.js');
const { collect, bucketize, makeBuckets, perSession, autoGran, rangeFor, prevRange, muscleTotals, dayStats, weekStreak, lrBalance, PR_LABEL, bucketStart } = __r('calc.js');
const { plotChart, radarChart, heatmap, hbars, compact } = __r('charts.js');
const { pickExercises } = __r('picker.js');
const { MUSCLES, MUSCLE_MAP, muscleLabel } = __r('catalog.js');
const { go } = __r('nav.js');
const { fmtNum, fmtDate, conv, round, addDays, startOfDay, startOfWeek, startOfYear, dayKey, toInputDate, fromInputDate, fmtDur, WEEKDAYS_LONG } = __r('util.js');

const P = {
  tab: 'resumen', scope: { type: 'all' }, metric: 'ton', preset: '12w', cf: '', ct: '', gran: 'auto',
  compare: 'none', c2f: '', c2t: '', rMetric: 'sets', rPreset: '12w', rCompare: false, year: new Date().getFullYear(), hmMode: 'n', prKind: '',
};
const PRESETS = [{ value: 'thisWeek', label: 'Esta semana' }, { value: 'thisMonth', label: 'Este mes' }, { value: 'lastMonth', label: 'Mes pasado' }, { value: '4w', label: '4 sem' }, { value: '12w', label: '12 sem' }, { value: '6m', label: '6 meses' }, { value: '1y', label: '1 año' }, { value: 'all', label: 'Todo' }, { value: 'custom', label: 'Personalizado' }];
const firstTs = () => (S.workouts.length ? S.workouts[S.workouts.length - 1].start : null);

function getRange(preset, cf, ct) {
  if (preset === 'custom') {
    const f = fromInputDate(cf) || addDays(startOfDay(Date.now()), -83);
    const t = ct ? addDays(fromInputDate(ct), 1) - 1 : addDays(startOfDay(Date.now()), 1) - 1;
    return { from: f, to: Math.max(f, t) };
  }
  return rangeFor(preset, Date.now(), S.settings.weekStart, firstTs());
}
function delta(a, b) {
  if (!b) return a > 0 ? h('span', { class: 'dl up' }, 'nuevo') : h('span', { class: 'dl' }, '–');
  const p = ((a - b) / b) * 100;
  if (Math.abs(p) < 0.5) return h('span', { class: 'dl' }, '= 0%');
  return h('span', { class: 'dl ' + (p > 0 ? 'up' : 'down') }, (p > 0 ? '▲ ' : '▼ ') + Math.abs(p).toFixed(0) + '%');
}
function totalsFor(from, to) {
  const es = collect(S.workouts, S.exMap, ctx(), { from, to, scope: { type: 'all' } });
  return es.reduce((t, e) => ({ n: t.n + 1, sets: t.sets + e.sets, reps: t.reps + e.reps, ton: t.ton + e.ton, dur: t.dur + e.dur }), { n: 0, sets: 0, reps: 0, ton: 0, dur: 0 });
}
function dateInputs(f, t, onF, onT) {
  return h('div', { class: 'grid2' },
    field('Desde', h('input', { class: 'input', type: 'date', value: f, onchange: (e) => onF(e.target.value) })),
    field('Hasta', h('input', { class: 'input', type: 'date', value: t, onchange: (e) => onT(e.target.value) })));
}

function progressView() {
  const root = h('div', { class: 'page' });
  root.append(pageHead('Progreso'));
  if (!S.workouts.length) { root.append(emptyState('chart', 'Aún no hay datos', 'Registra tu primer entrenamiento para ver tus métricas.')); return root; }
  const body = h('div', {});
  const tabBar = h('div', { class: 'chips scroll' });
  [['resumen', 'Resumen'], ['graficas', 'Gráficas'], ['musculos', 'Músculos'], ['constancia', 'Constancia'], ['records', 'Récords']].forEach(([k, l]) => {
    const b = h('button', { class: 'chip' + (P.tab === k ? ' on' : ''), onclick: () => { P.tab = k; tabBar.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); b.classList.add('on'); draw(); } }, l);
    tabBar.append(b);
  });
  root.append(tabBar, body);
  function draw() {
    clear(body);
    ({ resumen: tabResumen, graficas: tabGraficas, musculos: tabMusculos, constancia: tabConstancia, records: tabRecords })[P.tab](body, draw);
  }
  draw();
  return root;
}

// ---------------- Resumen ----------------
function tabResumen(box) {
  const u = S.settings.statsUnit, ws = S.settings.weekStart;
  const wk = rangeFor('thisWeek', Date.now(), ws), wkp = prevRange(wk, 'thisWeek');
  const mo = rangeFor('thisMonth', Date.now(), ws), mop = prevRange(mo, 'thisMonth');
  const rowFor = (title, cur, prev, sub) => {
    const a = totalsFor(cur.from, cur.to), b = totalsFor(prev.from, prev.to);
    return h('div', { class: 'card' }, h('div', { class: 'row between' }, h('div', { class: 'srow-t' }, title), h('div', { class: 'hint' }, sub)),
      h('div', { class: 'cmp-grid' },
        [['Entrenos', a.n, b.n, (x) => String(x)], ['Series', a.sets, b.sets, (x) => String(x)], ['Reps', a.reps, b.reps, (x) => fmtNum(x)], ['Tonelaje ' + u, conv(a.ton, 'lb', u), conv(b.ton, 'lb', u), (x) => fmtNum(x)]]
          .map(([l, x, y, f]) => h('div', { class: 'cmp' }, h('small', {}, l), h('b', {}, f(x)), delta(x, y), h('small', { class: 'hint' }, 'antes: ' + f(y))))));
  };
  box.append(rowFor('Esta semana', wk, wkp, 'vs. semana anterior'), rowFor('Este mes', mo, mop, 'vs. mismo tramo del mes anterior'));
  // Series semanales por músculo
  const to = Date.now(), from = addDays(startOfDay(to), -27);
  const mt = muscleTotals(S.workouts, S.exMap, ctx(), from, to);
  const items = MUSCLES.map((m) => ({ label: m.label, value: (mt[m.key] ? mt[m.key].sets : 0) / 4, color: m.color, text: ((mt[m.key] ? mt[m.key].sets : 0) / 4).toFixed(1) }));
  box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Series efectivas por semana'), h('div', { class: 'hint' }, 'Promedio de las últimas 4 semanas. Las marcas indican 10 y 20 series: un rango común para hipertrofia.'),
    hbars(items, { max: 24, markers: [10, 20] })));
  const sk = weekStreak(S.workouts, ws, S.settings.weeklyGoal);
  box.append(h('div', { class: 'stat-grid' },
    h('div', { class: 'stat' }, h('b', {}, sk.thisWeek + '/' + S.settings.weeklyGoal), h('small', {}, 'Esta semana')),
    h('div', { class: 'stat' }, h('b', {}, String(sk.current)), h('small', {}, 'Racha (sem.)')),
    h('div', { class: 'stat' }, h('b', {}, String(sk.best)), h('small', {}, 'Mejor racha'))));
  const lr = lrBalance(S.workouts, S.exMap, ctx(), addDays(startOfDay(to), -89), to).filter((r) => r.diffPct >= 10).sort((a, b) => b.diffPct - a.diffPct).slice(0, 4);
  if (lr.length) box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Desbalance izquierda / derecha'), h('div', { class: 'hint' }, 'Últimos 90 días, ejercicios unilaterales'),
    lr.map((r) => { const ex = getEx(r.exId); return h('button', { class: 'dset btn-reset', onclick: () => go('/exercise/' + r.exId) }, h('span', { class: 'grow' }, ex ? ex.name : '?'), h('b', { class: r.diffPct > 20 ? 'down' : '' }, r.diffPct.toFixed(0) + '%'), h('span', { class: 'hint' }, 'más débil: ' + (r.weaker === 'L' ? 'izq.' : 'der.'))); })));
}

// ---------------- Gráficas ----------------
const M_ALL = [['ton', 'Tonelaje'], ['sets', 'Series'], ['reps', 'Reps'], ['sessions', 'Sesiones'], ['dur', 'Minutos']];
const M_MUS = [['ton', 'Tonelaje'], ['sets', 'Series'], ['reps', 'Reps'], ['sessions', 'Sesiones']];
const M_EX = [['e1rm', '1RM est.'], ['weight', 'Peso máx.'], ['ton', 'Volumen'], ['reps', 'Reps'], ['sets', 'Series']];
const SUMS = new Set(['ton', 'sets', 'reps', 'sessions', 'dur']);

function tabGraficas(box, redraw) {
  const sc = P.scope;
  const exSel = sc.type === 'ex' ? getEx(sc.id) : null;
  const metrics = sc.type === 'ex' ? M_EX : sc.type === 'muscle' ? M_MUS : M_ALL;
  if (!metrics.some((m) => m[0] === P.metric)) P.metric = metrics[0][0];
  const head = h('div', { class: 'card' });
  head.append(seg([{ value: 'all', label: 'Global' }, { value: 'muscle', label: 'Músculo' }, { value: 'ex', label: 'Ejercicio' }], sc.type, (v) => {
    if (v === 'all') P.scope = { type: 'all' }; else if (v === 'muscle') P.scope = { type: 'muscle', id: sc.type === 'muscle' ? sc.id : MUSCLES[0].key };
    else { if (sc.type !== 'ex') { pickExercises({ multi: false, title: 'Elige un ejercicio' }).then((ids) => { if (ids[0]) { P.scope = { type: 'ex', id: ids[0] }; } else P.scope = { type: 'all' }; redraw(); }); return; } }
    redraw();
  }));
  if (sc.type === 'muscle') head.append(h('div', { style: { marginTop: '10px' } }, select(MUSCLES.map((m) => ({ value: m.key, label: m.label })), sc.id, (v) => { P.scope = { type: 'muscle', id: v }; redraw(); })));
  if (sc.type === 'ex') head.append(h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: async () => { const ids = await pickExercises({ multi: false, title: 'Elige un ejercicio' }); if (ids[0]) { P.scope = { type: 'ex', id: ids[0] }; redraw(); } } }, exSel ? exSel.name : 'Elegir ejercicio'));
  head.append(h('div', { style: { marginTop: '10px' } }, chips(metrics.map(([k, l]) => ({ value: k, label: l })), P.metric, (v) => { P.metric = v; redraw(); })));
  head.append(h('div', { style: { marginTop: '10px' }, class: 'lbl' }, 'Periodo'), chips(PRESETS, P.preset, (v) => { P.preset = v; redraw(); }));
  if (P.preset === 'custom') head.append(dateInputs(P.cf, P.ct, (v) => { P.cf = v; redraw(); }, (v) => { P.ct = v; redraw(); }));
  const grans = [{ value: 'auto', label: 'Auto' }, { value: 'day', label: 'Día' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }];
  if (sc.type === 'ex') grans.push({ value: 'sesion', label: 'Sesión' });
  head.append(h('div', { class: 'lbl', style: { marginTop: '10px' } }, 'Agrupar por'), seg(grans, grans.some((g) => g.value === P.gran) ? P.gran : 'auto', (v) => { P.gran = v; redraw(); }));
  head.append(h('div', { class: 'lbl', style: { marginTop: '10px' } }, 'Comparar'), seg([{ value: 'none', label: 'No' }, { value: 'prev', label: 'Periodo anterior' }, { value: 'custom', label: 'Otro rango' }], P.compare, (v) => { P.compare = v; redraw(); }));
  if (P.compare === 'custom') head.append(dateInputs(P.c2f, P.c2t, (v) => { P.c2f = v; redraw(); }, (v) => { P.c2t = v; redraw(); }));
  box.append(head);

  // --- Datos ---
  const wsd = S.settings.weekStart, c = ctx(), metric = P.metric;
  const r1 = getRange(P.preset, P.cf, P.ct);
  const gran = P.gran === 'auto' || (P.gran === 'sesion' && sc.type !== 'ex') ? autoGran(r1.from, r1.to) : P.gran;
  const unit = sc.type === 'ex' && exSel ? exSel.unit || S.settings.defaultUnit : S.settings.statsUnit;
  const needsUnit = metric === 'ton' || metric === 'e1rm' || metric === 'weight';
  const cv = (v) => (v == null ? null : needsUnit ? conv(v, 'lb', unit) : v);
  const unitTxt = needsUnit ? ' ' + unit : metric === 'dur' ? ' min' : metric === 'reps' ? ' reps' : metric === 'sets' ? ' series' : metric === 'sessions' ? ' ses.' : '';
  const lbl = (ts) => (gran === 'month' ? fmtDate(ts, 'my') : gran === 'year' ? String(new Date(ts).getFullYear()) : fmtDate(ts, 'dm'));
  function build(range, name, color, dashed) {
    const entries = collect(S.workouts, S.exMap, c, { from: range.from, to: range.to, scope: sc.type === 'all' ? { type: 'all' } : sc });
    let pts;
    if (gran === 'sesion') pts = perSession(entries, metric).map((p) => ({ start: p.start, value: p.value }));
    else pts = bucketize(entries, makeBuckets(range.from, range.to, gran, wsd), gran, metric, wsd);
    const data = pts.map((p, i) => ({ x: gran === 'sesion' ? p.start : i, y: p.value == null ? null : round(cv(p.value), 2), tip: lbl(p.start) + ': ' + fmtNum(cv(p.value), metric === 'e1rm' || metric === 'weight' ? 1 : 0) + unitTxt, ts: p.start }));
    const vals = data.filter((d) => d.y != null).map((d) => d.y);
    const agg = !vals.length ? 0 : SUMS.has(metric) ? vals.reduce((a, b) => a + b, 0) : Math.max(...vals);
    return { name, color, dashed, data, agg, n: entries.length };
  }
  const main = build(r1, P.compare === 'none' ? '' : 'Actual', 'var(--accent)', false);
  const series = [main];
  let cmp = null;
  if (P.compare !== 'none') {
    const r2 = P.compare === 'prev' ? prevRange(r1, P.preset === 'custom' ? '' : P.preset) : getRange('custom', P.c2f, P.c2t);
    cmp = build(r2, 'Comparado', 'var(--muted2)', true);
    if (gran !== 'sesion') cmp.dim = true;
    series.push(cmp);
  }
  const ticksSrc = main.data;
  const xTicks = (() => { const n = Math.min(6, ticksSrc.length); return Array.from({ length: n }, (_, i) => { const d = ticksSrc[Math.round((i * (ticksSrc.length - 1)) / Math.max(1, n - 1))]; return { x: d.x, label: lbl(d.ts) }; }); })();
  const bars = SUMS.has(metric) && gran !== 'sesion';
  const ch = plotChart({ series: series.map((s) => ({ ...s, dim: s.dim })), xTicks, bars, zero: bars, height: 230, yFmt: (v) => compact(v), emptyMsg: 'Sin datos para este filtro. Prueba otro periodo.' });
  const title = (sc.type === 'all' ? 'Global' : sc.type === 'muscle' ? muscleLabel(sc.id) : exSel ? exSel.name : '') + ' · ' + (metrics.find((m) => m[0] === metric) || [0, ''])[1] + (needsUnit ? ' (' + unit + ')' : '');
  box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, title), h('div', { class: 'hint' }, fmtDate(r1.from, 'dm') + ' – ' + fmtDate(r1.to, 'dm') + ' · ' + main.n + ' sesiones'), ch));
  const lab = SUMS.has(metric) ? 'Total' : 'Mejor';
  box.append(h('div', { class: 'stat-grid' },
    h('div', { class: 'stat' }, h('b', {}, fmtNum(main.agg, metric === 'e1rm' || metric === 'weight' ? 1 : 0)), h('small', {}, lab + ' (actual)')),
    cmp ? h('div', { class: 'stat' }, h('b', {}, fmtNum(cmp.agg, metric === 'e1rm' || metric === 'weight' ? 1 : 0)), h('small', {}, lab + ' (comparado)')) : null,
    cmp ? h('div', { class: 'stat' }, h('b', {}, delta(main.agg, cmp.agg)), h('small', {}, 'Cambio')) : null));
}

// ---------------- Músculos ----------------
function tabMusculos(box, redraw) {
  const u = S.settings.statsUnit;
  const r1 = getRange(P.rPreset, P.cf, P.ct);
  const metric = P.rMetric;
  const calc = (r) => muscleTotals(S.workouts, S.exMap, ctx(), r.from, r.to);
  const a = calc(r1);
  const r2 = prevRange(r1, ['thisWeek', 'thisMonth', 'lastMonth', 'year'].includes(P.rPreset) ? P.rPreset : '');
  const b = P.rCompare ? calc(r2) : null;
  const val = (t, k) => { const x = t && t[k]; if (!x) return 0; return metric === 'ton' ? conv(x.ton, 'lb', u) : x[metric]; };
  box.append(h('div', { class: 'card' },
    chips(PRESETS.filter((p) => p.value !== 'custom'), P.rPreset, (v) => { P.rPreset = v; redraw(); }),
    h('div', { style: { height: '8px' } }),
    seg([{ value: 'sets', label: 'Series' }, { value: 'ton', label: 'Tonelaje' }, { value: 'reps', label: 'Reps' }], metric, (v) => { P.rMetric = v; redraw(); }),
    settingRow('Comparar con el periodo anterior', toggle(P.rCompare, (v) => { P.rCompare = v; redraw(); }))));
  const axes = MUSCLES.map((m) => ({ key: m.key, label: m.label.replace('Abdomen / ', '').replace('Isquiotibiales', 'Isquios').replace('Pantorrillas', 'Pantor.').replace('Cuádriceps', 'Cuádr.') }));
  const series = [{ name: 'Actual', color: 'var(--accent)', values: MUSCLES.map((m) => val(a, m.key)) }];
  if (b) series.push({ name: 'Anterior', color: 'var(--muted2)', dashed: true, values: MUSCLES.map((m) => val(b, m.key)) });
  const fmt = (v) => fmtNum(v, metric === 'ton' ? 0 : 0) + (metric === 'ton' ? ' ' + u : metric === 'sets' ? ' series' : ' reps');
  box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Balance muscular'), h('div', { class: 'hint' }, fmtDate(r1.from, 'dm') + ' – ' + fmtDate(r1.to, 'dm') + ' · toca el gráfico para ver valores'), radarChart({ axes, series, fmt })));
  const total = MUSCLES.reduce((s, m) => s + val(a, m.key), 0) || 1;
  const rows = MUSCLES.map((m) => ({ m, v: val(a, m.key), p: val(b, m.key) })).sort((x, y) => y.v - x.v);
  const weeks = Math.max(1, (r1.to - r1.from) / (7 * 86400000));
  box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Detalle por músculo'),
    rows.map((r) => h('div', { class: 'dset' }, h('i', { class: 'dot', style: { background: r.m.color } }), h('span', { class: 'grow' }, r.m.label),
      h('b', {}, fmtNum(r.v)), h('span', { class: 'hint' }, ((r.v / total) * 100).toFixed(0) + '%'), b ? delta(r.v, r.p) : (metric === 'sets' ? h('span', { class: 'hint' }, (r.v / weeks).toFixed(1) + '/sem') : null)))));
  const g = (keys) => keys.reduce((s, k) => s + val(a, k), 0);
  const push = g(['pecho', 'hombro', 'triceps']), pull = g(['espalda', 'biceps', 'antebrazo']), up = push + pull, low = g(['cuadriceps', 'isquios', 'gluteos', 'pantorrillas']);
  box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Proporciones'),
    h('div', { class: 'dset' }, h('span', { class: 'grow' }, 'Empuje : Tirón'), h('b', {}, pull ? (push / pull).toFixed(2) + ' : 1' : '–')),
    h('div', { class: 'dset' }, h('span', { class: 'grow' }, 'Tren superior : inferior'), h('b', {}, low ? (up / low).toFixed(2) + ' : 1' : '–')),
    h('div', { class: 'hint' }, 'Como referencia, un empuje:tirón cercano a 1 : 1 suele ser saludable para los hombros.')));
}

// ---------------- Constancia ----------------
function tabConstancia(box, redraw) {
  const c = ctx(), ds = dayStats(S.workouts, S.exMap, c);
  const y = P.year, from = new Date(y, 0, 1).getTime(), to = Math.min(new Date(y, 11, 31, 23, 59).getTime(), Date.now() + 86400000);
  const inYear = S.workouts.filter((w) => new Date(w.start).getFullYear() === y);
  const tons = [...ds.entries()].filter(([k, v]) => k.startsWith(String(y)) && v.ton > 0).map(([, v]) => v.ton).sort((a, b) => a - b);
  const q = (p) => tons.length ? tons[Math.min(tons.length - 1, Math.floor(p * tons.length))] : 0;
  const level = (v) => {
    if (P.hmMode === 'n') return Math.min(4, v.n + (v.n > 1 ? 1 : 0));
    if (!tons.length) return 1; const t = v.ton; return t >= q(0.75) ? 4 : t >= q(0.5) ? 3 : t >= q(0.25) ? 2 : 1;
  };
  const u = S.settings.statsUnit;
  box.append(h('div', { class: 'card' },
    h('div', { class: 'row between' },
      h('button', { class: 'icon-btn', onclick: () => { P.year--; redraw(); } }, icon('left', 22)), h('div', { class: 'srow-t' }, String(y)),
      h('button', { class: 'icon-btn', disabled: y >= new Date().getFullYear(), onclick: () => { P.year++; redraw(); } }, icon('right', 22))),
    seg([{ value: 'n', label: 'Entrenos' }, { value: 'ton', label: 'Tonelaje' }], P.hmMode, (v) => { P.hmMode = v; redraw(); }),
    h('div', { style: { height: '8px' } }),
    heatmap({ from, to, data: ds, level, weekStart: S.settings.weekStart, tip: (k, v) => (v ? `${fmtDate(new Date(k + 'T00:00').getTime(), 'short')}: ${v.n} entreno(s) · ${v.sets} series · ${fmtNum(conv(v.ton, 'lb', u))} ${u}` : fmtDate(new Date(k + 'T00:00').getTime(), 'short') + ': descanso') })));
  const sk = weekStreak(S.workouts, S.settings.weekStart, S.settings.weeklyGoal);
  const weeksElapsed = Math.max(1, Math.min(52, (Math.min(Date.now(), to) - from) / (7 * 86400000)));
  const days = [...ds.keys()].filter((k) => k.startsWith(String(y))).sort();
  let gap = 0; for (let i = 1; i < days.length; i++) gap = Math.max(gap, Math.round((new Date(days[i] + 'T00:00') - new Date(days[i - 1] + 'T00:00')) / 86400000) - 1);
  box.append(h('div', { class: 'stat-grid' },
    h('div', { class: 'stat' }, h('b', {}, String(inYear.length)), h('small', {}, 'Entrenos ' + y)),
    h('div', { class: 'stat' }, h('b', {}, (inYear.length / weeksElapsed).toFixed(1)), h('small', {}, 'Por semana')),
    h('div', { class: 'stat' }, h('b', {}, String(sk.current)), h('small', {}, 'Racha (sem.)')),
    h('div', { class: 'stat' }, h('b', {}, String(sk.best)), h('small', {}, 'Mejor racha')),
    h('div', { class: 'stat' }, h('b', {}, String(gap)), h('small', {}, 'Mayor pausa (días)'))));
  const wd = Array(7).fill(0); inYear.forEach((w) => { wd[new Date(w.start).getDay()]++; });
  const order = [0, 1, 2, 3, 4, 5, 6].map((i) => (i + S.settings.weekStart) % 7);
  box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Días que más entrenas'),
    hbars(order.map((d) => ({ label: WEEKDAYS_LONG[d].slice(0, 3), value: wd[d], text: String(wd[d]) })), { max: Math.max(1, ...wd) })));
  box.append(h('div', { class: 'card' }, settingRow('Meta semanal de entrenos', h('div', { class: 'stepper' }, h('button', { onclick: () => { setSettings({ weeklyGoal: Math.max(1, S.settings.weeklyGoal - 1) }); redraw(); } }, '−'), h('b', {}, String(S.settings.weeklyGoal)), h('button', { onclick: () => { setSettings({ weeklyGoal: Math.min(14, S.settings.weeklyGoal + 1) }); redraw(); } }, '+')), 'Define cuántas semanas seguidas cuentan para tu racha')));
}

// ---------------- Récords ----------------
function tabRecords(box, redraw) {
  const ev = prData().events.slice().sort((a, b) => b.ts - a.ts);
  box.append(chips([{ value: '', label: 'Todos' }, ...Object.keys(PR_LABEL).map((k) => ({ value: k, label: PR_LABEL[k] }))], P.prKind, (v) => { P.prKind = v; redraw(); }));
  const list = ev.filter((e) => !P.prKind || e.kind === P.prKind).slice(0, 60);
  if (!list.length) { box.append(emptyState('trophy', 'Aún no hay récords', 'Se detectan al superar tus marcas anteriores en un ejercicio. Las series de calentamiento no cuentan.')); return; }
  let day = '';
  list.forEach((e) => {
    const k = dayKey(e.ts);
    if (k !== day) { day = k; box.append(h('div', { class: 'month-h' }, fmtDate(e.ts, 'short'))); }
    const ex = getEx(e.exId); const unit = (ex && ex.unit) || S.settings.defaultUnit;
    const v = e.kind === 'reps' ? e.value + ' reps' : e.kind === 'weight' || e.kind === 'e1rm' ? fmtNum(conv(e.value, 'lb', unit), 1) + ' ' + unit : fmtNum(conv(e.value, 'lb', unit)) + ' ' + unit;
    box.append(h('button', { class: 'card hist-card', onclick: () => go('/exercise/' + e.exId) },
      h('div', { class: 'row between' }, h('div', { class: 'srow-t' }, ex ? ex.name : '?'), icon('trophy', 18, 'gold')),
      h('div', { class: 'hint' }, PR_LABEL[e.kind] + (e.side ? ' · ' + (e.side === 'L' ? 'izq.' : 'der.') : '') + ' → ' + v)));
  });
}

return { get progressView() { return progressView; } };
};

/* ===== v-body.js ===== */
__mods['v-body.js'] = function () {
// Seguimiento corporal: báscula, medidas y fotos de progreso
const { h, icon, pageHead, seg, chips, select, openSheet, confirmBox, toast, emptyState, numField, field, clear, pickFile } = __r('ui.js');
const { S, upsertBody, removeBody } = __r('store.js');
const { dbAll, dbPut, dbDel } = __r('db.js');
const { plotChart, compact } = __r('charts.js');
const { BODY_MEASURES } = __r('backup.js');
const { uid, fmtDate, fmtNum, round, parseNum, toInputDate, fromInputDate, addDays, startOfDay, addMonths, startOfMonth, deepClone } = __r('util.js');

const B = { tab: 'bascula', metric: 'weight', range: '6m', measure: 'cintura' };

function bodyForm(entry) {
  const isNew = !entry;
  const d = entry ? deepClone(entry) : { id: uid(), date: Date.now(), unit: S.settings.bodyUnit, weight: null, fat: null, muscle: null, measures: {}, note: '' };
  const bu = d.unit || S.settings.bodyUnit, lu = S.settings.lenUnit;
  let dateStr = toInputDate(d.date);
  const dateIn = h('input', { class: 'input', type: 'date', value: dateStr, onchange: () => { dateStr = dateIn.value; } });
  const w = numField({ value: d.weight == null ? '' : d.weight, placeholder: bu, cls: 'big', onInput: (v) => { d.weight = parseNum(v); }, max: 7 });
  const f = numField({ value: d.fat == null ? '' : d.fat, placeholder: '%', onInput: (v) => { d.fat = parseNum(v); }, max: 5 });
  const m = numField({ value: d.muscle == null ? '' : d.muscle, placeholder: bu, onInput: (v) => { d.muscle = parseNum(v); }, max: 6 });
  const note = h('input', { class: 'input', placeholder: 'Nota (opcional)', value: d.note || '', oninput: () => { d.note = note.value; } });
  d.measures = d.measures || {};
  const grid = h('div', { class: 'grid2' }, BODY_MEASURES.map(([k, l]) => field(l + ' (' + lu + ')', numField({ value: d.measures[k] == null ? '' : d.measures[k], placeholder: lu, onInput: (v) => { const x = parseNum(v); if (x == null) delete d.measures[k]; else d.measures[k] = x; }, max: 6 }))));
  const det = h('details', { class: 'details' }, h('summary', {}, 'Medidas corporales (opcional)'), grid);
  if (Object.keys(d.measures).length) det.open = true;
  openSheet({
    title: isNew ? 'Nuevo registro' : 'Editar registro', full: true,
    body: h('div', {}, field('Fecha', dateIn), field('Peso (' + bu + ')', w), h('div', { class: 'grid2' }, field('% de grasa', f), field('Masa muscular (' + bu + ')', m)), note, h('div', { style: { height: '10px' } }), det),
    footer: (c) => h('div', { class: 'row gap' },
      !isNew ? h('button', { class: 'btn danger-ghost', onclick: () => { const copy = deepClone(entry); removeBody(entry.id); c.close(); toast('Registro eliminado', { action: { label: 'Deshacer', fn: () => upsertBody(copy) } }); } }, icon('trash', 18)) : null,
      h('button', { class: 'btn primary grow', onclick: () => {
        const hasMeasure = Object.keys(d.measures).length > 0;
        if (d.weight == null && d.fat == null && d.muscle == null && !hasMeasure) { toast('Escribe al menos un dato'); return; }
        const base = fromInputDate(dateStr) || startOfDay(Date.now());
        const old = new Date(d.date);
        d.date = isNew ? base + (Date.now() - startOfDay(Date.now())) : base + old.getHours() * 3600000 + old.getMinutes() * 60000;
        upsertBody(d); c.close(); toast('Registro guardado');
      } }, 'Guardar')),
  });
}

function rangeStart(r) {
  const now = Date.now();
  return r === '1m' ? addDays(now, -30) : r === '3m' ? addMonths(startOfMonth(now), -2) : r === '6m' ? addMonths(startOfMonth(now), -5) : r === '1y' ? addMonths(startOfMonth(now), -11) : 0;
}
const RANGES = [{ value: '1m', label: '1 mes' }, { value: '3m', label: '3 meses' }, { value: '6m', label: '6 meses' }, { value: '1y', label: '1 año' }, { value: 'all', label: 'Todo' }];

function series(entries, getter, name, color, dashed, unit) {
  const data = entries.filter((e) => getter(e) != null).map((e) => ({ x: e.date, y: round(getter(e), 2), tip: fmtDate(e.date, 'dm') + ': ' + fmtNum(getter(e), 1) + ' ' + unit }));
  return { name, color, dashed, data };
}
function ticks(data) {
  if (!data.length) return [];
  const n = Math.min(5, data.length);
  return Array.from({ length: n }, (_, i) => { const p = data[Math.round((i * (data.length - 1)) / Math.max(1, n - 1))]; return { x: p.x, label: fmtDate(p.x, 'dm') }; });
}

function tabBascula(box) {
  const mets = [['weight', 'Peso'], ['fat', '% grasa'], ['muscle', 'Masa muscular']];
  const bu = S.settings.bodyUnit;
  const unitOf = { weight: bu, fat: '%', muscle: bu };
  const get = (k) => (e) => e[k];
  box.append(chips(mets.map(([k, l]) => ({ value: k, label: l })), B.metric, (v) => { B.metric = v; redraw(); }), chips(RANGES, B.range, (v) => { B.range = v; redraw(); }));
  const ent = S.body.filter((e) => e.date >= rangeStart(B.range) && e[B.metric] != null).sort((a, b) => a.date - b.date);
  const all = S.body.filter((e) => e[B.metric] != null).sort((a, b) => a.date - b.date);
  if (!all.length) { box.append(emptyState('scale', 'Sin registros', 'Anota tu peso, % de grasa y masa muscular de la báscula digital.')); }
  else {
    const main = series(ent, get(B.metric), '', 'var(--accent)', false, unitOf[B.metric]);
    const sr = [{ ...main, area: true }];
    if (ent.length >= 5) {
      const avg = ent.map((e, i) => { const sl = ent.slice(Math.max(0, i - 6), i + 1); return { ...e, _avg: sl.reduce((a, b) => a + b[B.metric], 0) / sl.length }; });
      sr.push(series(avg, (e) => e._avg, 'Tendencia', 'var(--gold)', true, unitOf[B.metric]));
    }
    const last = all[all.length - 1], prev = all[all.length - 2];
    const d30 = all.filter((e) => e.date <= last.date - 25 * 86400000).pop();
    const dl = (a, b) => (b ? (a - b > 0 ? '+' : '') + round(a - b, 1) + ' ' + unitOf[B.metric] : '–');
    box.append(h('div', { class: 'stat-grid' },
      h('div', { class: 'stat' }, h('b', {}, fmtNum(last[B.metric], 1)), h('small', {}, 'Último (' + unitOf[B.metric] + ')')),
      h('div', { class: 'stat' }, h('b', {}, dl(last[B.metric], prev && prev[B.metric])), h('small', {}, 'vs. anterior')),
      h('div', { class: 'stat' }, h('b', {}, dl(last[B.metric], d30 && d30[B.metric])), h('small', {}, 'vs. ~30 días'))));
    box.append(h('div', { class: 'card' }, plotChart({ series: sr, xTicks: ticks(main.data), height: 220, zero: false, yFmt: (v) => compact(v), emptyMsg: 'Sin datos en este rango.' })));
  }
  S.body.slice(0, 40).forEach((e) => box.append(h('button', { class: 'card hist-card', onclick: () => bodyForm(e) },
    h('div', { class: 'row between' }, h('b', {}, fmtDate(e.date, 'short')), h('span', { class: 'hint' }, [e.weight != null ? e.weight + ' ' + (e.unit || bu) : null, e.fat != null ? e.fat + '%' : null, e.muscle != null ? 'músc. ' + e.muscle : null].filter(Boolean).join(' · '))),
    e.note ? h('div', { class: 'hint' }, e.note) : null)));
}

function tabMedidas(box) {
  const lu = S.settings.lenUnit;
  box.append(select(BODY_MEASURES.map(([k, l]) => ({ value: k, label: l })), B.measure, (v) => { B.measure = v; redraw(); }), chips(RANGES, B.range, (v) => { B.range = v; redraw(); }));
  const ent = S.body.filter((e) => e.measures && e.measures[B.measure] != null && e.date >= rangeStart(B.range)).sort((a, b) => a.date - b.date);
  const main = series(ent, (e) => e.measures[B.measure], '', 'var(--accent)', false, lu);
  box.append(h('div', { class: 'card' }, plotChart({ series: [{ ...main, area: true }], xTicks: ticks(main.data), height: 200, zero: false, yFmt: (v) => compact(v), emptyMsg: 'Aún no hay registros de esta medida.' })));
  // Última lectura de cada medida
  const rows = BODY_MEASURES.map(([k, l]) => {
    const arr = S.body.filter((e) => e.measures && e.measures[k] != null);
    return arr.length ? { k, l, last: arr[0], prev: arr[1] } : null;
  }).filter(Boolean);
  if (rows.length) box.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Últimas medidas'), rows.map((r) => {
    const v = r.last.measures[r.k], d = r.prev ? v - r.prev.measures[r.k] : null;
    return h('button', { class: 'dset btn-reset', onclick: () => { B.measure = r.k; redraw(); } }, h('span', { class: 'grow' }, r.l), h('b', {}, v + ' ' + lu), h('span', { class: 'hint' }, fmtDate(r.last.date, 'dm')), d != null ? h('span', { class: 'dl ' + (d > 0 ? 'up' : d < 0 ? 'down' : '') }, (d > 0 ? '+' : '') + round(d, 1)) : null);
  })));
}

// ---------- Fotos ----------
async function resizeImage(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return await new Promise((res) => cv.toBlob((b) => res(b || file), 'image/jpeg', 0.82));
  } catch (e) { return file; } finally { URL.revokeObjectURL(url); }
}
const TAGS = [{ value: 'frente', label: 'Frente' }, { value: 'lado', label: 'Lado' }, { value: 'espalda', label: 'Espalda' }, { value: 'otra', label: 'Otra' }];

async function addPhoto() {
  const file = await pickFile('image/*');
  if (!file) return;
  const blob = await resizeImage(file);
  let tag = 'frente', dateStr = toInputDate(Date.now());
  const dateIn = h('input', { class: 'input', type: 'date', value: dateStr, onchange: () => { dateStr = dateIn.value; } });
  const url = URL.createObjectURL(blob);
  openSheet({
    title: 'Nueva foto', onClose: () => URL.revokeObjectURL(url),
    body: h('div', {}, h('img', { class: 'photo-prev', src: url }), field('Fecha', dateIn), field('Vista', chips(TAGS, tag, (v) => { tag = v; }))),
    footer: (c) => h('button', { class: 'btn primary block', onclick: async () => { await dbPut('photos', { id: uid(), date: fromInputDate(dateStr) || Date.now(), tag, note: '', blob }); c.close(); toast('Foto guardada'); redraw(); } }, 'Guardar'),
  });
}
async function tabFotos(box) {
  const photos = (await dbAll('photos')).sort((a, b) => b.date - a.date);
  box.append(h('div', { class: 'row gap' },
    h('button', { class: 'btn ghost grow', onclick: addPhoto }, icon('camera', 18), 'Agregar foto'),
    photos.length >= 2 ? h('button', { class: 'btn ghost grow', onclick: () => compare(photos) }, icon('swap', 18), 'Comparar') : null));
  if (!photos.length) { box.append(emptyState('camera', 'Sin fotos', 'Guarda fotos de progreso: se quedan en tu teléfono, nunca se suben.')); return; }
  const grid = h('div', { class: 'photo-grid' });
  photos.forEach((p) => {
    const url = URL.createObjectURL(p.blob);
    grid.append(h('button', { class: 'photo', onclick: () => viewer(p, url) }, h('img', { src: url, loading: 'lazy' }), h('span', {}, fmtDate(p.date, 'dm') + ' · ' + p.tag)));
  });
  box.append(grid);
}
function viewer(p, url) {
  openSheet({
    title: fmtDate(p.date, 'short') + ' · ' + p.tag, full: true,
    body: h('img', { class: 'photo-full', src: url }),
    footer: (c) => h('button', { class: 'btn danger-ghost block', onclick: async () => { if (await confirmBox('Se eliminará esta foto de forma permanente.', { ok: 'Eliminar', danger: true })) { await dbDel('photos', p.id); c.close(); redraw(); } } }, 'Eliminar foto'),
  });
}
function compare(photos) {
  const old = photos[photos.length - 1], cur = photos[0];
  let a = old, b = cur;
  const wrap = h('div', {});
  const urls = new Map();
  const u = (p) => { if (!urls.has(p.id)) urls.set(p.id, URL.createObjectURL(p.blob)); return urls.get(p.id); };
  function draw() {
    clear(wrap);
    const mk = (p, set) => h('div', { class: 'cmp-photo' }, h('img', { src: u(p) }), select(photos.map((x) => ({ value: x.id, label: fmtDate(x.date, 'dm') + ' · ' + x.tag })), p.id, (v) => { set(photos.find((x) => x.id === v)); draw(); }));
    wrap.append(h('div', { class: 'grid2' }, mk(a, (p) => { a = p; }), mk(b, (p) => { b = p; })));
    const days = Math.round((b.date - a.date) / 86400000);
    wrap.append(h('div', { class: 'hint center' }, days + ' días entre ambas fotos'));
  }
  draw();
  openSheet({ title: 'Comparar fotos', full: true, body: wrap, onClose: () => urls.forEach((x) => URL.revokeObjectURL(x)) });
}

let current = null;
function redraw() { if (current) current(); }

function bodyView() {
  const root = h('div', { class: 'page' });
  root.append(pageHead('Cuerpo', h('button', { class: 'btn primary sm', onclick: () => bodyForm(null) }, icon('plus', 16), 'Registro')));
  const box = h('div', {});
  root.append(seg([{ value: 'bascula', label: 'Báscula' }, { value: 'medidas', label: 'Medidas' }, { value: 'fotos', label: 'Fotos' }], B.tab, (v) => { B.tab = v; redraw(); }), box);
  current = async () => {
    clear(box);
    if (B.tab === 'bascula') tabBascula(box); else if (B.tab === 'medidas') tabMedidas(box); else await tabFotos(box);
  };
  current();
  return { el: root, destroy: () => { current = null; } };
}

return { get bodyView() { return bodyView; } };
};

/* ===== v-more.js ===== */
__mods['v-more.js'] = function () {
// Menú "Más", ajustes y gestión de datos
const { h, icon, pageHead, seg, select, toggle, settingRow, field, card, openSheet, confirmBox, promptBox, toast, numField, pickFile, saveFile } = __r('ui.js');
const { S, setSettings, wipeAll, reloadAll } = __r('store.js');
const { storageInfo, requestPersist } = __r('db.js');
const { exportJSON, importBackup, workoutsCSV, bodyCSV, parseStrongCSV, applyImport } = __r('backup.js');
const { openPlateCalc } = __r('plates.js');
const { unlockAudio, beep, fire } = __r('timer.js');
const { generateVapid, enablePush, testPush, pushSupported } = __r('push.js');
const { go, bus } = __r('nav.js');
const { fmtNum, fmtDate, dayKey, parseNum } = __r('util.js');

function link(ic, title, sub, fn) {
  return h('button', { class: 'card link-card', onclick: fn }, icon(ic, 24), h('div', { class: 'grow' }, h('div', { class: 'srow-t' }, title), sub ? h('div', { class: 'hint' }, sub) : null), icon('right', 20));
}

function moreView() {
  const root = h('div', { class: 'page' });
  root.append(pageHead('Más'));
  root.append(
    link('scale', 'Cuerpo', 'Báscula, medidas y fotos de progreso', () => go('/body')),
    link('calc', 'Calculadora de discos', 'Qué discos poner en la barra', () => openPlateCalc()),
    link('file', 'Reporte en PDF', 'Métricas y gráficas para imprimir o guardar', () => go('/report')),
    link('sliders', 'Ajustes', 'Temporizador, unidades, tema, avisos', () => go('/settings')),
    link('download', 'Datos y respaldo', 'Exportar, importar, CSV, importar de Strong', () => go('/data')),
    h('div', { class: 'hint center', style: { marginTop: '18px' } }, 'GymLog · tus datos viven solo en este teléfono'));
  return root;
}

function numSetting(label, key, suffix, sub, mode = 'numeric') {
  const inp = numField({ value: S.settings[key], mode, max: 5, onInput: (v) => { const x = parseNum(v); if (x != null && x >= 0) setSettings({ [key]: x }); } });
  inp.classList.add('sm');
  return settingRow(label, h('div', { class: 'row gap center-y' }, inp, suffix ? h('span', { class: 'hint' }, suffix) : null), sub);
}
function sw(label, key, sub) { return settingRow(label, toggle(S.settings[key], (v) => setSettings({ [key]: v })), sub); }
function listInput(unit, kind) {
  const val = (kind === 'bar' ? [S.settings.bar[unit]] : S.settings.plates[unit]).join(', ');
  const inp = h('input', { class: 'input', value: val, inputmode: 'decimal', onchange: () => {
    const nums = inp.value.split(/[,;\s]+/).map((x) => parseFloat(x.replace(',', '.'))).filter((x) => x > 0);
    if (!nums.length) return;
    if (kind === 'bar') setSettings({ bar: { ...S.settings.bar, [unit]: nums[0] } });
    else setSettings({ plates: { ...S.settings.plates, [unit]: [...new Set(nums)].sort((a, b) => b - a) } });
  } });
  return inp;
}

function settingsView() {
  const s = S.settings;
  const root = h('div', { class: 'page' });
  root.append(h('div', { class: 'page-head' }, h('button', { class: 'icon-btn', onclick: () => go('/more') }, icon('left', 26)), h('h1', {}, 'Ajustes')));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Apariencia'),
    seg([{ value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }, { value: 'auto', label: 'Automático' }], s.theme, (v) => setSettings({ theme: v }))));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Unidades'),
    settingRow('Unidad de peso por defecto', seg([{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }], s.defaultUnit, (v) => setSettings({ defaultUnit: v })), 'Cada ejercicio puede tener la suya.'),
    settingRow('Tonelaje y estadísticas', seg([{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }], s.statsUnit, (v) => setSettings({ statsUnit: v }))),
    settingRow('Peso corporal', seg([{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }], s.bodyUnit, (v) => setSettings({ bodyUnit: v }))),
    settingRow('Medidas corporales', seg([{ value: 'cm', label: 'cm' }, { value: 'in', label: 'in' }], s.lenUnit, (v) => setSettings({ lenUnit: v }))),
    settingRow('La semana empieza en', seg([{ value: 1, label: 'Lunes' }, { value: 0, label: 'Domingo' }], s.weekStart, (v) => setSettings({ weekStart: Number(v) })))));

  const vol = h('input', { type: 'range', min: 0, max: 100, value: s.volume, class: 'range', oninput: () => setSettings({ volume: Number(vol.value) }) });
  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Temporizador de descanso'),
    sw('Iniciar descanso al completar una serie', 'restAuto'),
    numSetting('Después de calentamiento (W)', 'restW', 's'),
    numSetting('Después de serie efectiva (E)', 'restE', 's', 'También puedes fijar un descanso distinto por ejercicio.'),
    numSetting('Después de drop set (D)', 'restD', 's'),
    numSetting('Cambio de lado (unilaterales)', 'restSwitch', 's', '0 para no descansar entre lados.'),
    h('div', { class: 'lbl', style: { marginTop: '10px' } }, 'Cómo avisar al terminar'),
    seg([{ value: 'none', label: 'Nada' }, { value: 'visual', label: 'Solo pantalla' }, { value: 'sound', label: 'Sonido' }, { value: 'both', label: 'Ambos' }], s.alert, (v) => setSettings({ alert: v })),
    h('div', { class: 'srow' }, h('div', { class: 'grow' }, h('div', { class: 'srow-t' }, 'Volumen del tono'), h('div', { class: 'hint' }, 'Bájalo para que sea discreto. Con el interruptor de silencio del iPhone puesto, no sonará.')), h('button', { class: 'btn ghost sm', onclick: () => { unlockAudio(); beep(2); } }, 'Probar')),
    vol,
    sw('Vibrar (si el dispositivo lo permite)', 'vibrate', 'iPhone no permite vibrar desde páginas web.'),
    sw('Mantener la pantalla encendida entrenando', 'wakeLock')));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Registro y métricas'),
    sw('Mostrar columna RPE', 'showRpe', 'Esfuerzo percibido por serie (opcional).'),
    sw('Progresión sugerida', 'suggest', 'Te propone peso y reps según tu última sesión.'),
    numSetting('Rango de repeticiones (mín.)', 'repLo', 'reps'), numSetting('Rango de repeticiones (máx.)', 'repHi', 'reps'),
    numSetting('Incremento sugerido en lb', 'incLb', 'lb', null, 'decimal'), numSetting('Incremento sugerido en kg', 'incKg', 'kg', null, 'decimal'),
    settingRow('Fórmula de 1RM estimado', select([{ value: 'epley', label: 'Epley' }, { value: 'brzycki', label: 'Brzycki' }, { value: 'promedio', label: 'Promedio' }], s.formula, (v) => setSettings({ formula: v })), 'Es una estimación; es más precisa con pocas repeticiones.'),
    numSetting('Máx. repeticiones para estimar 1RM', 'maxRepsRM', 'reps'),
    sw('Sumar peso corporal al tonelaje', 'bwInVolume', 'Solo en ejercicios de peso corporal y lastrados, con tu último peso registrado.')));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Calculadora de discos'),
    h('div', { class: 'hint' }, 'Separa los valores con comas.'),
    field('Barra (lb)', listInput('lb', 'bar')), field('Discos en lb', listInput('lb', 'plates')),
    field('Barra (kg)', listInput('kg', 'bar')), field('Discos en kg', listInput('kg', 'plates'))));

  root.append(pushCard());
  return root;
}

function pushCard() {
  const p = S.settings.push;
  const upd = (patch) => setSettings({ push: patch });
  const url = h('input', { class: 'input', placeholder: 'https://gymlog-push.tuusuario.workers.dev', value: p.url, autocapitalize: 'none', onchange: () => upd({ url: url.value.trim() }) });
  const key = h('input', { class: 'input', placeholder: 'Clave secreta que elijas', value: p.key, autocapitalize: 'none', onchange: () => upd({ key: key.value.trim() }) });
  const pub = h('textarea', { class: 'input mono', rows: 2, readonly: true, value: p.pub });
  const priv = h('textarea', { class: 'input mono', rows: 3, readonly: true, value: p.priv });
  const copy = async (t, label) => { try { await navigator.clipboard.writeText(t); toast(label + ' copiada'); } catch (e) { toast('Mantén presionado el texto para copiar'); } };
  return h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Aviso con la pantalla bloqueada (opcional)'),
    h('div', { class: 'hint' }, 'Manda una notificación cuando termine el descanso. Necesita un pequeño servidor gratuito (guía incluida en PUSH-GUIA.md) e internet al iniciar el descanso. Si no hay señal, la app sigue funcionando con el aviso dentro de la pantalla.'),
    settingRow('Activar notificaciones', toggle(p.on, async (v) => {
      if (!v) { upd({ on: false }); return; }
      if (!S.settings.push.url || !S.settings.push.key || !S.settings.push.pub) { toast('Primero llena el servidor, la clave y genera las claves VAPID'); bus.rerender(); return; }
      try { await enablePush(); upd({ on: true }); toast('Notificaciones activadas'); } catch (e) { toast(e.message || 'No se pudo activar'); }
    })),
    field('URL del servidor', url), field('Clave compartida', key),
    h('div', { class: 'row gap' },
      h('button', { class: 'btn ghost grow', onclick: async () => { const k = await generateVapid(); upd({ pub: k.pub, priv: k.priv }); toast('Claves generadas'); bus.rerender(); } }, 'Generar claves VAPID'),
      h('button', { class: 'btn ghost grow', onclick: async () => { try { await testPush(); toast('Enviada: revisa tus notificaciones'); } catch (e) { toast(e.message); } } }, 'Probar')),
    p.pub ? h('div', {}, h('div', { class: 'lbl' }, 'Clave pública (la usa la app)'), pub, h('button', { class: 'btn ghost sm', onclick: () => copy(p.pub, 'Clave pública') }, 'Copiar'),
      h('div', { class: 'lbl' }, 'Clave privada (pégala en Cloudflare como VAPID_PRIVATE_JWK)'), priv, h('button', { class: 'btn ghost sm', onclick: () => copy(p.priv, 'Clave privada') }, 'Copiar')) : null,
    !pushSupported() ? h('div', { class: 'hint warn' }, 'Este navegador no admite push. En iPhone, instala la app en la pantalla de inicio (iOS 16.4 o superior).') : null);
}

function dataView() {
  const root = h('div', { class: 'page' });
  root.append(h('div', { class: 'page-head' }, h('button', { class: 'icon-btn', onclick: () => go('/more') }, icon('left', 26)), h('h1', {}, 'Datos y respaldo')));
  const last = S.settings.lastBackup;
  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Respaldo completo (JSON)'),
    h('div', { class: 'hint' }, last ? 'Último respaldo: ' + fmtDate(last, 'short') : 'Aún no has hecho un respaldo.'),
    h('div', { class: 'hint' }, 'Se abre la hoja de compartir: elige «Guardar en Archivos» (iCloud Drive) o envíatelo.'),
    h('div', { class: 'row gap', style: { marginTop: '10px' } },
      h('button', { class: 'btn primary grow', onclick: async () => { if (await exportJSON(false)) toast('Respaldo listo'); } }, icon('download', 18), 'Exportar'),
      h('button', { class: 'btn ghost grow', onclick: async () => { if (await exportJSON(true)) toast('Respaldo con fotos listo'); } }, 'Con fotos')),
    numSetting('Recordarme respaldar cada', 'backupDays', 'días'),
    h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: importJSON }, icon('upload', 18), 'Importar respaldo')));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Exportar a CSV'),
    h('div', { class: 'hint' }, 'Para abrir en Excel o Numbers.'),
    h('div', { class: 'row gap', style: { marginTop: '10px' } },
      h('button', { class: 'btn ghost grow', onclick: () => saveFile(`gymlog-entrenamientos-${dayKey(Date.now())}.csv`, workoutsCSV(), 'text/csv') }, 'Entrenamientos'),
      h('button', { class: 'btn ghost grow', onclick: () => saveFile(`gymlog-cuerpo-${dayKey(Date.now())}.csv`, bodyCSV(), 'text/csv') }, 'Cuerpo'))));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Importar historial de Strong'),
    h('div', { class: 'hint' }, 'En Strong: Perfil → Ajustes → Exportar datos de Strong (CSV). Aquí elige ese archivo. Los ejercicios se crean con el mismo nombre que tenían en Strong.'),
    h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: importStrong }, icon('upload', 18), 'Importar CSV de Strong')));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Reporte en PDF'),
    h('div', { class: 'hint' }, 'Genera un reporte con métricas y gráficas; desde la vista de impresión elige «Guardar como PDF».'),
    h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: () => go('/report') }, icon('file', 18), 'Crear reporte')));

  const st = h('div', { class: 'hint' }, 'Calculando…');
  storageInfo().then((i) => { st.textContent = `Ocupa ${(i.usage / 1048576).toFixed(1)} MB. Almacenamiento persistente: ${i.persisted ? 'sí ✔' : 'no (pide que no se borre)'}`; });
  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Almacenamiento'), st,
    h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: async () => { const ok = await requestPersist(); toast(ok ? 'Almacenamiento protegido ✔' : 'El sistema no lo concedió; haz respaldos seguido'); } }, 'Proteger datos contra borrado')));

  root.append(h('div', { class: 'card' }, h('div', { class: 'srow-t' }, 'Zona de peligro'),
    h('button', { class: 'btn danger-ghost block', style: { marginTop: '8px' }, onclick: async () => {
      if (!(await confirmBox('Se borrarán todos tus entrenamientos, rutinas, ejercicios y registros corporales de este teléfono. Haz un respaldo antes.', { ok: 'Borrar todo', danger: true, title: '¿Borrar todos los datos?' }))) return;
      if (!(await confirmBox('Esta acción no se puede deshacer.', { ok: 'Sí, borrar', danger: true, title: 'Última confirmación' }))) return;
      await wipeAll(); await reloadAll(); toast('Datos borrados'); go('/');
    } }, icon('trash', 18), 'Borrar todos los datos')));
  return root;
}

async function importJSON() {
  const f = await pickFile('.json,application/json');
  if (!f) return;
  const text = await f.text();
  let mode = 'merge';
  openSheet({
    title: 'Importar respaldo',
    body: h('div', {}, h('div', { class: 'hint' }, f.name), h('div', { style: { height: '10px' } }),
      seg([{ value: 'merge', label: 'Combinar' }, { value: 'replace', label: 'Reemplazar todo' }], mode, (v) => { mode = v; }),
      h('div', { class: 'hint', style: { marginTop: '8px' } }, 'Combinar agrega lo del archivo y conserva lo que ya tienes. Reemplazar borra tus datos actuales primero.')),
    footer: (c) => h('button', { class: 'btn primary block', onclick: async () => { try { const r = await importBackup(text, mode); c.close(); toast(`Importado: ${r.workouts} entrenamientos, ${r.body} registros corporales`); go('/'); } catch (e) { toast(e.message); } } }, 'Importar'),
  });
}
async function importStrong() {
  const f = await pickFile('.csv,text/csv,text/plain');
  if (!f) return;
  const text = await f.text();
  let unit = S.settings.defaultUnit;
  openSheet({
    title: 'Importar de Strong',
    body: h('div', {}, h('div', { class: 'hint' }, f.name), h('div', { class: 'lbl', style: { marginTop: '10px' } }, 'Unidad de peso del archivo'),
      seg([{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }], unit, (v) => { unit = v; })),
    footer: (c) => h('button', { class: 'btn primary block', onclick: async () => {
      try {
        const parsed = parseStrongCSV(text, unit);
        c.close();
        if (!parsed.workouts.length) { toast('No encontré entrenamientos en el archivo'); return; }
        if (await confirmBox(`${parsed.workouts.length} entrenamientos, ${parsed.sets} series y ${parsed.newExercises.length} ejercicios nuevos.`, { ok: 'Importar', title: 'Listo para importar' })) {
          await applyImport(parsed); toast('Historial importado'); go('/history');
        }
      } catch (e) { toast(e.message); }
    } }, 'Leer archivo'),
  });
}

return { get moreView() { return moreView; }, get settingsView() { return settingsView; }, get dataView() { return dataView; } };
};

/* ===== report.js ===== */
__mods['report.js'] = function () {
// Reporte imprimible (Guardar como PDF desde la hoja de impresión)
const { h, icon, chips, toggle, settingRow, clear } = __r('ui.js');
const { S, ctx, getEx, prData, history } = __r('store.js');
const { collect, bucketize, makeBuckets, autoGran, rangeFor, muscleTotals, dayStats, PR_LABEL, instStats, workoutStats, weekStreak } = __r('calc.js');
const { plotChart, radarChart, heatmap, compact } = __r('charts.js');
const { MUSCLES, muscleLabel } = __r('catalog.js');
const { go } = __r('nav.js');
const { fmtNum, fmtDate, fmtDur, conv, round, addDays, startOfDay } = __r('util.js');

const R = { preset: '12w', sections: { kpi: true, tonnage: true, radar: true, heat: true, top: true, prs: true, body: true } };
const PRE = [{ value: 'thisMonth', label: 'Este mes' }, { value: '4w', label: '4 sem' }, { value: '12w', label: '12 sem' }, { value: '6m', label: '6 meses' }, { value: '1y', label: '1 año' }, { value: 'all', label: 'Todo' }];
const SEC = [['kpi', 'Resumen numérico'], ['tonnage', 'Gráfica de tonelaje'], ['radar', 'Balance muscular'], ['heat', 'Mapa de constancia'], ['top', 'Ejercicios principales'], ['prs', 'Récords del periodo'], ['body', 'Cuerpo']];

function reportView() {
  const root = h('div', { class: 'page' });
  const paper = h('div', { class: 'report' });
  root.append(h('div', { class: 'page-head no-print' }, h('button', { class: 'icon-btn', onclick: () => go('/more') }, icon('left', 26)), h('h1', {}, 'Reporte'),
    h('button', { class: 'btn primary sm', onclick: () => window.print() }, icon('file', 16), 'PDF')));
  root.append(h('div', { class: 'card no-print' },
    chips(PRE, R.preset, (v) => { R.preset = v; build(); }),
    SEC.map(([k, l]) => settingRow(l, toggle(R.sections[k], (v) => { R.sections[k] = v; build(); }))),
    h('div', { class: 'hint' }, 'Toca «PDF» y en la hoja de impresión elige compartir → «Guardar en Archivos» (o imprimir como PDF).')), paper);

  function build() {
    clear(paper);
    const c = ctx(), u = S.settings.statsUnit, ws = S.settings.weekStart;
    const r = rangeFor(R.preset, Date.now(), ws, S.workouts.length ? S.workouts[S.workouts.length - 1].start : null);
    const inR = S.workouts.filter((w) => w.start >= r.from && w.start <= r.to);
    paper.append(h('h2', { class: 'rp-title' }, 'Reporte de entrenamiento'), h('div', { class: 'rp-sub' }, fmtDate(r.from, 'short') + ' – ' + fmtDate(r.to, 'short') + ' · generado el ' + fmtDate(Date.now(), 'short')));
    if (!inR.length) { paper.append(h('p', {}, 'No hay entrenamientos en este periodo.')); return; }
    const tot = inR.reduce((t, w) => { const s = workoutStats(w, S.exMap, c); return { sets: t.sets + s.sets, reps: t.reps + s.reps, ton: t.ton + s.ton, dur: t.dur + s.dur }; }, { sets: 0, reps: 0, ton: 0, dur: 0 });
    const weeks = Math.max(1, (r.to - r.from) / (7 * 86400000));
    const prs = prData().events.filter((e) => e.ts >= r.from && e.ts <= r.to);
    if (R.sections.kpi) paper.append(h('div', { class: 'kpis' },
      [['Entrenos', inR.length], ['Por semana', (inR.length / weeks).toFixed(1)], ['Series', fmtNum(tot.sets)], ['Repeticiones', fmtNum(tot.reps)], ['Tonelaje (' + u + ')', fmtNum(conv(tot.ton, 'lb', u))], ['Duración media', fmtDur(tot.dur / inR.length)], ['Récords', prs.length]]
        .map(([l, v]) => h('div', { class: 'kpi' }, h('b', {}, String(v)), h('small', {}, l)))));
    if (R.sections.tonnage) {
      const gran = autoGran(r.from, r.to), bk = makeBuckets(r.from, r.to, gran, ws);
      const data = bucketize(collect(S.workouts, S.exMap, c, { from: r.from, to: r.to, scope: { type: 'all' } }), bk, gran, 'ton', ws).map((p, i) => ({ x: i, y: round(conv(p.value, 'lb', u), 0), tip: fmtDate(p.start, 'dm') + ': ' + fmtNum(conv(p.value, 'lb', u)) + ' ' + u }));
      const step = Math.ceil(data.length / 6);
      paper.append(h('h3', {}, 'Tonelaje por ' + (gran === 'day' ? 'día' : gran === 'week' ? 'semana' : 'mes') + ' (' + u + ')'),
        plotChart({ series: [{ name: '', color: 'var(--accent)', data }], bars: true, zero: true, height: 190, yFmt: compact, xTicks: bk.map((b, i) => ({ x: i, label: fmtDate(b, gran === 'month' ? 'my' : 'dm') })).filter((_, i) => i % step === 0) }));
    }
    if (R.sections.radar) {
      const mt = muscleTotals(S.workouts, S.exMap, c, r.from, r.to);
      paper.append(h('h3', {}, 'Balance muscular (series efectivas)'),
        radarChart({ axes: MUSCLES.map((m) => ({ key: m.key, label: m.label.replace('Abdomen / ', '').replace('Isquiotibiales', 'Isquios') })), series: [{ name: 'Series', color: 'var(--accent)', values: MUSCLES.map((m) => (mt[m.key] ? mt[m.key].sets : 0)) }], fmt: (v) => v + ' series' }));
    }
    if (R.sections.heat) {
      const ds = dayStats(S.workouts, S.exMap, c);
      paper.append(h('h3', {}, 'Constancia'), heatmap({ from: Math.max(r.from, addDays(startOfDay(Date.now()), -365)), to: r.to, data: ds, level: (v) => Math.min(4, v.n + (v.n > 1 ? 1 : 0)), weekStart: ws, tip: (k, v) => (v ? v.n + ' entreno(s)' : 'Descanso') }));
    }
    if (R.sections.top) {
      const map = new Map();
      inR.forEach((w) => w.exercises.forEach((inst) => {
        const ex = getEx(inst.exId); const st = instStats(inst, ex, c, w.start);
        if (!st.rows) return;
        const o = map.get(inst.exId) || { ex, n: 0, ton: 0, sets: 0, e1: 0 };
        o.n++; o.ton += st.ton; o.sets += st.sets; o.e1 = Math.max(o.e1, st.e1rm); map.set(inst.exId, o);
      }));
      const rows = [...map.values()].sort((a, b) => b.ton - a.ton).slice(0, 10);
      paper.append(h('h3', {}, 'Ejercicios principales'), h('table', { class: 'rp-table' },
        h('thead', {}, h('tr', {}, ['Ejercicio', 'Sesiones', 'Series', 'Tonelaje ' + u, '1RM est.'].map((x) => h('th', {}, x)))),
        h('tbody', {}, rows.map((o) => h('tr', {}, h('td', {}, o.ex ? o.ex.name : '?'), h('td', {}, String(o.n)), h('td', {}, String(o.sets)), h('td', {}, fmtNum(conv(o.ton, 'lb', u))), h('td', {}, o.e1 ? fmtNum(conv(o.e1, 'lb', (o.ex && o.ex.unit) || u), 1) + ' ' + ((o.ex && o.ex.unit) || u) : '–'))))));
    }
    if (R.sections.prs && prs.length) {
      paper.append(h('h3', {}, 'Récords del periodo'), h('table', { class: 'rp-table' }, h('tbody', {}, prs.slice().sort((a, b) => b.ts - a.ts).slice(0, 12).map((e) => {
        const ex = getEx(e.exId); const un = (ex && ex.unit) || u;
        const v = e.kind === 'reps' ? e.value + ' reps' : fmtNum(conv(e.value, 'lb', un), e.kind === 'weight' || e.kind === 'e1rm' ? 1 : 0) + ' ' + un;
        return h('tr', {}, h('td', {}, fmtDate(e.ts, 'dm')), h('td', {}, ex ? ex.name : '?'), h('td', {}, PR_LABEL[e.kind]), h('td', {}, v));
      }))));
    }
    if (R.sections.body) {
      const ent = S.body.filter((b) => b.weight != null && b.date >= r.from && b.date <= r.to).sort((a, b) => a.date - b.date);
      if (ent.length) {
        const bu = S.settings.bodyUnit;
        const data = ent.map((e) => ({ x: e.date, y: round(conv(e.weight, e.unit || bu, bu), 1), tip: fmtDate(e.date, 'dm') + ': ' + conv(e.weight, e.unit || bu, bu).toFixed(1) + ' ' + bu }));
        const a = data[0].y, b = data[data.length - 1].y;
        paper.append(h('h3', {}, 'Peso corporal (' + bu + ')'), h('div', { class: 'rp-sub' }, 'De ' + a + ' a ' + b + ' (' + (b - a > 0 ? '+' : '') + round(b - a, 1) + ')'),
          plotChart({ series: [{ name: '', color: 'var(--accent)', data }], height: 170, zero: false, yFmt: compact, xTicks: data.filter((_, i) => i % Math.ceil(data.length / 5) === 0).map((d) => ({ x: d.x, label: fmtDate(d.x, 'dm') })) }));
      }
    }
  }
  build();
  return root;
}

return { get reportView() { return reportView; } };
};

__r('app.js');
})();
