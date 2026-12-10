'use strict';
/* =========================================================
   Gym — rutinas y registro de entrenamientos

   Lo guardado en el teléfono (localStorage, clave CLAVE):
     rutinas   [{ id, nombre, items: [{ eid, series, reps }] }]
               reps es el objetivo: repeticiones, segundos o minutos según la medida del ejercicio.
     sesiones  entrenamientos terminados:
               [{ id, rutinaId, rutina, fecha, inicio, fin, items: [ITEM] }]
               fecha: el día que cuenta (se puede cambiar); inicio y fin: lo que duró.
               ITEM = { eid, nombre, grupo, medida, obj: { series, reps }, series: [{ a, b, ok }] }
               a y b: los dos números de cada serie (kg y reps; ver MEDIDAS en ejercicios.js).
               nombre, grupo y medida quedan copiados: el registro se entiende aunque
               después se borre un ejercicio propio.
     propios   ejercicios creados por la persona: [{ id, nombre, grupo, medida }]
     enCurso   el entrenamiento que se está haciendo (misma forma que una sesión), o null.

   Todo se guarda a medida que se anota: se puede cerrar la app en medio
   del entrenamiento y seguir después.
   ========================================================= */

const $ = s => document.querySelector(s);

/** Crea un nodo. Los textos van siempre como texto (nunca como HTML): los nombres los escribe la gente. */
function el(tag, attrs, ...hijos) {
  const n = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;           // sólo para dibujos SVG fijos del código
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos.flat(Infinity)) if (h != null && h !== false) n.append(h);
  return n;
}
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
function animar(nodo, clase) {
  nodo.classList.remove(clase);
  void nodo.offsetWidth;
  nodo.classList.add(clase);
}
const DUR_SALIDA = 200;
const nuevoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const copia = o => JSON.parse(JSON.stringify(o));
const normal = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const SVG = {
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  arriba: '<svg viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg>',
  abajo: '<svg viewBox="0 0 24 24"><path d="M6 10l6 6 6-6"/></svg>',
  mas: '<svg viewBox="0 0 24 24"><circle class="punto" cx="5.5" cy="12" r="1.6"/><circle class="punto" cx="12" cy="12" r="1.6"/><circle class="punto" cx="18.5" cy="12" r="1.6"/></svg>',
  pesa: '<svg viewBox="0 0 24 24"><g transform="rotate(-45 12 12)"><path d="M2.5 12h1.5M20 12h1.5M4.5 9.5v5M7.5 7v10M16.5 7v10M19.5 9.5v5M7.5 12h9"/></g></svg>',
  logo: '<svg class="logo" viewBox="0 0 100 100"><g transform="translate(50 50) rotate(-45) scale(.8) translate(-50 -50)"><rect x="4" y="46" width="8" height="8" rx="2.5"/><rect x="11" y="33" width="10" height="34" rx="4"/><rect x="23" y="22" width="11" height="56" rx="4.5"/><rect x="32" y="46" width="36" height="8" rx="2"/><rect x="66" y="22" width="11" height="56" rx="4.5"/><rect x="79" y="33" width="10" height="34" rx="4"/><rect x="88" y="46" width="8" height="8" rx="2.5"/></g></svg>',
  copa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.4A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 8.4 12H8a4 4 0 0 1-4-4V5h3zm0 4H6v1a2 2 0 0 0 1 1.7zm10 0v2.7A2 2 0 0 0 18 8V7z"/></svg>',
};

// ---------------- Estado ----------------
const CLAVE = 'gym.v1';
let estado = (() => {
  const base = { rutinas: [], sesiones: [], propios: [], enCurso: null };
  try {
    const e = JSON.parse(localStorage.getItem(CLAVE));
    if (e && typeof e === 'object') Object.assign(base, e);
  } catch (err) { /* sin datos guardados se empieza de cero */ }
  for (const k of ['rutinas', 'sesiones', 'propios']) if (!Array.isArray(base[k])) base[k] = [];
  if (base.enCurso && !Array.isArray(base.enCurso.items)) base.enCurso = null;
  return base;
})();
function guardar() {
  clearTimeout(guardarT);
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); }
  catch (e) { if (!sinGuardar) { sinGuardar = true; toast('Este navegador no deja guardar: lo anotado se pierde al cerrar'); } }
}
let guardarT, sinGuardar = false;
/** Para lo que se escribe tecla a tecla: guarda un instante después. */
function guardarPronto() { clearTimeout(guardarT); guardarT = setTimeout(guardar, 350); }
window.addEventListener('pagehide', guardar);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardar(); });

// ---------------- Ejercicios ----------------
const GRUPO = Object.fromEntries(GRUPOS.map(g => [g.id, g]));
const nombreGrupo = id => (GRUPO[id] ? GRUPO[id].nombre : 'Otro');
let EJ = {};
function armarEjercicios() {
  EJ = {};
  for (const [id, nombre, grupo, medida] of CATALOGO) EJ[id] = { id, nombre, grupo, medida: medida || 'kg', foto: true };
  for (const p of estado.propios) EJ[p.id] = { id: p.id, nombre: p.nombre, grupo: p.grupo, medida: p.medida || 'kg', foto: false, propio: true };
}
/** El ejercicio; si ya no existe (un propio borrado), lo que quedó copiado en el registro. */
function ej(id, copiaItem) {
  return EJ[id] || {
    id, nombre: (copiaItem && copiaItem.nombre) || 'Ejercicio borrado',
    grupo: (copiaItem && copiaItem.grupo) || '', medida: (copiaItem && copiaItem.medida) || 'kg', foto: false, borrado: true,
  };
}
const medidaDe = it => (MEDIDAS[it.medida] ? it.medida : 'kg');
/** Objetivo por defecto al agregar un ejercicio a una rutina. */
function objetivoInicial(eid) {
  const m = ej(eid).medida;
  return m === 'seg' ? { series: 3, reps: 30 } : m === 'cardio' ? { series: 1, reps: 20 } : { series: 3, reps: 10 };
}

// ---------------- Números y fechas ----------------
const fmt = v => Number(v).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const enCampo = v => (v == null ? '' : String(v).replace('.', ','));
/** Lee lo escrito en un campo: null si está vacío, NaN si no es un número válido. */
function leerNum(txt) {
  const s = String(txt).trim().replace(',', '.');
  if (!s) return null;
  if (!/^\d{0,4}(\.\d{0,2})?$/.test(s) || s === '.') return NaN;
  return Math.round(Number(s) * 100) / 100;
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const otroAnio = d => d.getFullYear() !== new Date().getFullYear();
function fechaLarga(ms) {
  const d = new Date(ms);
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}` + (otroAnio(d) ? ` de ${d.getFullYear()}` : '');
}
function fechaCorta(ms) {
  const d = new Date(ms);
  return `${DIAS_C[d.getDay()]} ${d.getDate()} ${MESES_C[d.getMonth()]}` + (otroAnio(d) ? ` ${String(d.getFullYear()).slice(2)}` : '');
}
const hora = ms => new Date(ms).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function inicioDia(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }
function hace(ms) {
  const dias = Math.round((inicioDia(Date.now()) - inicioDia(ms)) / 864e5);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  if (dias < 14) return 'hace 1 semana';
  if (dias < 60) return `hace ${Math.floor(dias / 7)} semanas`;
  return fechaCorta(ms);
}
function duracion(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}
function reloj(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
const isoDia = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const plural = (n, uno, varios) => `${fmt(n)} ${n === 1 ? uno : varios}`;

// ---------------- Series y registros anteriores ----------------
/** Una serie cuenta si tiene lo necesario: reps (o segundos o minutos) y, si va con peso, los kg. */
const valida = (m, s) => !!s && s.b != null && s.b > 0 && !Number.isNaN(s.b) && !Number.isNaN(s.a) && (m !== 'kg' || s.a != null);
/** Una serie en pocas letras: «60 × 10», «+10 × 8», «45 s», «20 min · 3,5 km». */
function compacta(m, s) {
  const a = s.a, b = s.b;
  if (m === 'kg') return `${fmt(a || 0)} × ${fmt(b)}`;
  if (m === 'corp') return a ? `+${fmt(a)} × ${fmt(b)}` : `${fmt(b)} reps`;
  if (m === 'seg') return (a ? `+${fmt(a)} kg · ` : '') + `${fmt(b)} s`;
  return `${fmt(b)} min` + (a ? ` · ${fmt(a)} km` : '');
}
/** 1 si `s` mejora a `p` (más peso, o el mismo peso con más reps), 0 si es igual, -1 si es menos. */
function comparar(s, p) {
  const sa = s.a || 0, pa = p.a || 0;
  if (sa !== pa) return sa > pa ? 1 : -1;
  return s.b === p.b ? 0 : s.b > p.b ? 1 : -1;
}
const unoRM = s => (s.b <= 1 ? s.a : s.a * (1 + s.b / 30));     // fórmula de Epley
const seriesValidas = it => it.series.filter(s => valida(medidaDe(it), s));

/** Todas las veces que se hizo un ejercicio, de la más nueva a la más vieja. */
function historialDe(eid, excluirId) {
  const res = [];
  for (const ses of estado.sesiones) {
    if (ses.id === excluirId) continue;
    for (const it of ses.items) if (it.eid === eid && seriesValidas(it).length) res.push({ ses, item: it });
  }
  return res.sort((x, y) => y.ses.fecha - x.ses.fecha);
}
/** La última vez que se hizo el ejercicio antes de `antesDe` (sin contar la sesión `excluirId`). */
function previo(eid, antesDe, excluirId) {
  return historialDe(eid, excluirId).find(h => h.ses.fecha < antesDe) || null;
}
/** Mayor peso levantado en un ejercicio de kg, sin contar una sesión. null si nunca se hizo. */
function mayorPeso(eid, excluirId) {
  let max = null;
  for (const h of historialDe(eid, excluirId)) for (const s of seriesValidas(h.item)) if (max == null || s.a > max) max = s.a;
  return max;
}

/** Lo que conviene intentar hoy, mirando la última vez: la sobrecarga progresiva. */
function sugerencia(it, prev) {
  if (!prev) return null;
  const m = medidaDe(it), ser = seriesValidas(prev.item);
  if (!ser.length) return null;
  if (m === 'kg') {
    const top = Math.max(...ser.map(s => s.a || 0));
    const cumplio = ser.length >= it.obj.series && ser.every(s => s.b >= it.obj.reps);
    if (cumplio && top > 0) return { sube: true, txt: `Cumpliste el objetivo: probá con ${fmt(top + (top >= 20 ? 2.5 : 1))} kg` };
    return { txt: `Repetí ${fmt(top)} kg y buscá ${fmt(it.obj.reps)} reps en cada serie` };
  }
  const mejor = Math.max(...ser.map(s => s.b));
  return { txt: `Superá tu marca de la última vez: ${fmt(mejor)} ${MEDIDAS[m].b}` };
}

// ---------------- Avisos, vibración y pantalla encendida ----------------
let toastT, toastSale;
function toast(msg) {
  const t = $('#toast');
  clearTimeout(toastT); clearTimeout(toastSale);
  t.textContent = msg;
  t.classList.remove('se-va');
  t.hidden = false;
  t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  toastT = setTimeout(() => {
    t.classList.add('se-va');
    toastSale = setTimeout(() => { t.hidden = true; t.classList.remove('se-va'); }, DUR_SALIDA);
  }, 2400);
}
const CLAVE_VIBRAR = 'gym.vibrar';
const puedeVibrar = typeof navigator.vibrate === 'function';
function vibraActiva() {
  try { return localStorage.getItem(CLAVE_VIBRAR) !== '0'; } catch (e) { return true; }
}
function vibrar(patron) {
  if (!puedeVibrar || !vibraActiva()) return;
  try { navigator.vibrate(patron); } catch (e) { /* nada */ }
}
// Mientras se entrena la pantalla no se apaga (en el APK lo hace el propio Android).
let candado = null;
async function despierto(si) {
  if (!('wakeLock' in navigator)) return;
  try {
    if (si && !candado && document.visibilityState === 'visible') {
      const c = await navigator.wakeLock.request('screen');
      candado = c;
      c.addEventListener('release', () => { if (candado === c) candado = null; });
    } else if (!si && candado) {
      const c = candado; candado = null;
      await c.release();
    }
  } catch (e) { /* batería baja o navegador que no deja: no es grave */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && sesModo === 'curso') despierto(true);
});
// Con el teclado abierto las hojas se apoyan arriba del teclado (si el sistema no achica la pantalla solo).
if (window.visualViewport) {
  const vv = window.visualViewport;
  const medir = () => {
    const tapado = Math.round(window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--teclado', (tapado > 60 ? tapado : 0) + 'px');
  };
  vv.addEventListener('resize', medir);
  vv.addEventListener('scroll', medir);
}

// ---------------- Navegación (el botón Atrás de Android cierra pantallas) ----------------
/* Cada pantalla abierta es un paso en el historial del navegador, con la cantidad de capas
   que quedan abiertas en ese paso. Atrás (o cerrarCapa) vuelve un paso y se cierra lo que sobra. */
const pila = [];
const salidas = {};
function marcarCuerpo() {
  document.body.classList.toggle('con-hoja', pila.some(c => $(c.id).classList.contains('hoja')));
}
function mostrarCapa(id) {
  const n = $(id);
  clearTimeout(salidas[id]);
  n.classList.remove('se-va');
  n.hidden = false;
}
function abrirCapa(id, alCerrar) {
  mostrarCapa(id);
  pila.push({ id, alCerrar });
  history.pushState({ n: pila.length }, '');
  marcarCuerpo();
}
/** La capa de arriba le deja el lugar a otra sin sumar un paso al botón Atrás. */
function reemplazarCapa(id, alCerrar) {
  const c = pila[pila.length - 1];
  if (!c) return abrirCapa(id, alCerrar);
  if (c.id !== id) $(c.id).hidden = true;
  if (c.alCerrar) c.alCerrar();
  mostrarCapa(id);
  pila[pila.length - 1] = { id, alCerrar };
  history.replaceState({ n: pila.length }, '');
  marcarCuerpo();
}
function cerrarCapa(n = 1) {
  n = Math.min(n, pila.length);
  if (n) history.go(-n);
}
const capaAbierta = id => pila.some(c => c.id === id);
function cerrarTope() {
  const c = pila.pop();
  const n = $(c.id);
  if (c.alCerrar) c.alCerrar();
  n.classList.add('se-va');
  salidas[c.id] = setTimeout(() => { n.hidden = true; n.classList.remove('se-va'); }, DUR_SALIDA);
}
window.addEventListener('popstate', e => {
  const quedan = (e.state && e.state.n) || 0;
  while (pila.length > quedan) cerrarTope();
  marcarCuerpo();
});
document.addEventListener('click', e => { if (e.target.closest('[data-cerrar]')) cerrarCapa(); });
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"]')) {
    e.preventDefault(); e.target.click();
  }
});

// ---------------- Tema ----------------
const TEMAS = ['auto', 'light', 'dark'];
function temaGuardado() {
  try { const t = localStorage.getItem('gym-tema'); return TEMAS.includes(t) ? t : 'auto'; } catch (e) { return 'auto'; }
}
function pintarBarra() {
  requestAnimationFrame(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--page').trim() || '#f1f1ed';
  });
}
function aplicarTema(t) {
  const raiz = document.documentElement;
  if (t === 'auto') raiz.removeAttribute('data-theme'); else raiz.setAttribute('data-theme', t);
  document.querySelectorAll('[data-tema]').forEach(b => b.classList.toggle('sel', b.dataset.tema === t));
  $('#seg-tema').style.setProperty('--pos', TEMAS.indexOf(t));
  pintarBarra();
}
document.querySelectorAll('[data-tema]').forEach(b => b.addEventListener('click', () => {
  try { localStorage.setItem('gym-tema', b.dataset.tema); } catch (e) {}
  aplicarTema(b.dataset.tema);
  Sonidos.tocar('toque');
}));
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', () => { if (temaGuardado() === 'auto') aplicarTema('auto'); });
}

// ---------------- Piezas de formulario ----------------
/** Control segmentado: opciones = [{ v, t }]. */
function seg(opciones, valor, alCambiar, etiqueta) {
  const s = el('div', { class: 'seg', role: 'group', 'aria-label': etiqueta }, el('span', { class: 'seg-pastilla' }));
  s.style.setProperty('--n', opciones.length);
  const pintar = () => opciones.forEach((o, i) => {
    s.children[i + 1].classList.toggle('sel', o.v === valor);
    s.children[i + 1].setAttribute('aria-pressed', o.v === valor);
    if (o.v === valor) s.style.setProperty('--pos', i);
  });
  opciones.forEach(o => s.append(el('button', {
    class: 'seg-btn', type: 'button',
    onclick: () => { if (valor === o.v) return; valor = o.v; pintar(); alCambiar(valor); Sonidos.tocar('toque'); },
  }, o.t)));
  pintar();
  return s;
}
function prenderInterruptor(btn, valor, alCambiar) {
  btn.setAttribute('aria-checked', valor);
  btn.addEventListener('click', () => {
    valor = !valor;
    btn.setAttribute('aria-checked', valor);
    alCambiar(valor);
    Sonidos.tocar('toque');
  });
}
const campo = (etiqueta, ...hijos) => el('div', { class: 'field' }, el('span', { class: 'field-label' }, etiqueta), hijos);

/** Botón que pide un segundo toque antes de hacer algo que no tiene vuelta. */
function dosToques(btn, pregunta, accion, pedir = true) {
  const original = btn.textContent;
  let t;
  btn.addEventListener('click', () => {
    if (!pedir || btn.classList.contains('confirmando')) { clearTimeout(t); accion(); return; }
    btn.classList.add('confirmando');
    btn.textContent = pregunta;
    t = setTimeout(() => { btn.classList.remove('confirmando'); btn.textContent = original; }, 3200);
  });
  return btn;
}

/** Número con − y + a los costados, que también se puede escribir. */
function stepper(etiqueta, valor, { min = 1, max = 999, paso = 1 }, alCambiar) {
  const inp = el('input', {
    class: 'stepper-num', type: 'text', inputmode: 'numeric', value: String(valor), 'aria-label': etiqueta, enterkeyhint: 'done',
  });
  const poner = v => {
    valor = limitar(Math.round(v), min, max);
    inp.value = String(valor);
    alCambiar(valor);
  };
  inp.addEventListener('change', () => { const v = parseInt(inp.value, 10); poner(Number.isFinite(v) ? v : valor); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  inp.addEventListener('focus', () => inp.select());
  const btn = (txt, d, lbl) => el('button', {
    class: 'stepper-btn', type: 'button', 'aria-label': lbl,
    onclick: () => { poner((d < 0 && valor % paso ? Math.floor(valor / paso) * paso + paso : valor) + d); Sonidos.tocar('toque'); },
  }, txt);
  return el('div', { class: 'stepper' }, el('span', { class: 'stepper-lbl' }, etiqueta),
    el('div', { class: 'stepper-ctl' }, btn('−', -paso, 'Menos ' + etiqueta), inp, btn('+', paso, 'Más ' + etiqueta)));
}

/** Foto del ejercicio (la posición inicial). Los ejercicios propios llevan sus iniciales. */
function foto(eid, clase, alTocar, copiaItem) {
  const e = ej(eid, copiaItem);
  const caja = el(alTocar ? 'button' : 'span', {
    class: 'foto ' + (clase || ''), type: alTocar ? 'button' : null,
    'aria-label': alTocar ? 'Ver fotos e historial de ' + e.nombre : null,
    onclick: alTocar ? ev => { ev.stopPropagation(); alTocar(); } : null,
  });
  if (e.foto) caja.append(el('img', { src: `img/ej/${eid}-0.jpg`, alt: '', loading: 'lazy', decoding: 'async' }));
  else caja.append(el('span', { class: 'foto-inicial' }, e.nombre.split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase()));
  return caja;
}

// ---------------- Hoja genérica ----------------
function abrirHoja({ titulo, sub }, construir) {
  const w = $('#h-hoja'), c = $('#hoja-cuerpo');
  $('#hoja-titulo').textContent = titulo;
  $('#hoja-sub').textContent = sub || '';
  $('#hoja-sub').hidden = !sub;
  c.innerHTML = '';
  construir(c);
  if (capaAbierta('#h-hoja')) { animar(c, 'cambia'); w.querySelector('.sheet').scrollTop = 0; }
  else abrirCapa('#h-hoja');
}
const boton = (texto, clase, onclick) => el('button', { class: 'btn ' + clase, type: 'button', onclick }, texto);

// =========================================================
//   Pestañas
// =========================================================
const VISTAS = { rutinas: 'Rutinas', historial: 'Historial', ejercicios: 'Ejercicios' };
let vista = 'rutinas';
function irA(v) {
  vista = v;
  for (const k in VISTAS) $('#v-' + k).hidden = k !== v;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('is-on', b.dataset.vista === v));
  $('#titulo').textContent = VISTAS[v];
  $('#fab-rutina').hidden = v !== 'rutinas';
  animar($('#v-' + v), 'cambia');
  window.scrollTo(0, 0);
}
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.vista !== vista) { irA(b.dataset.vista); Sonidos.tocar('toque'); }
}));

function pintarTodo() {
  pintarEnCurso();
  pintarRutinas();
  pintarHistorial();
  if (explorarVista) explorarVista.repintar();
}

// Entrenamiento en curso, arriba de todo
function pintarEnCurso() {
  const b = $('#en-curso'), s = estado.enCurso;
  b.hidden = !s;
  if (!s) return;
  const hechas = s.items.reduce((n, it) => n + it.series.filter(x => x.ok).length, 0);
  const total = s.items.reduce((n, it) => n + it.series.length, 0);
  b.innerHTML = '';
  b.append(
    el('span', { class: 'en-curso-punto' }),
    el('span', { class: 'en-curso-txt' }, el('b', null, s.rutina), el('small', null, `En curso · ${duracion(Date.now() - s.inicio)} · ${hechas} de ${total} series`)),
    el('span', { class: 'en-curso-ir' }, 'Continuar'));
}
$('#en-curso').addEventListener('click', () => { if (estado.enCurso) abrirSesion(estado.enCurso, 'curso'); });
setInterval(() => { if (document.visibilityState === 'visible' && estado.enCurso && !pila.length) pintarEnCurso(); }, 30000);

// =========================================================
//   Rutinas
// =========================================================
const EJEMPLOS = [
  { nombre: 'Pecho, hombros y tríceps', items: [['press-banca', 4, 8], ['press-inclinado-mancuernas', 3, 10], ['press-hombros-mancuernas', 3, 10], ['vuelos-laterales', 3, 12], ['triceps-soga', 3, 12], ['press-frances', 3, 10]] },
  { nombre: 'Espalda y bíceps', items: [['dominadas', 3, 8], ['remo-barra', 4, 8], ['jalon-pecho', 3, 10], ['remo-polea', 3, 12], ['face-pull', 3, 15], ['curl-barra', 3, 10], ['curl-martillo', 3, 12]] },
  { nombre: 'Piernas y abdomen', items: [['sentadilla', 4, 8], ['prensa', 3, 10], ['peso-muerto-rumano', 3, 10], ['sillon-cuadriceps', 3, 12], ['camilla-isquios', 3, 12], ['gemelos-parado', 4, 15], ['plancha', 3, 45]] },
];
const gruposDe = items => [...new Set(items.map(i => ej(i.eid).grupo))].map(nombreGrupo);
const ultimaDe = rid => estado.sesiones.filter(s => s.rutinaId === rid).sort((a, b) => b.fecha - a.fecha)[0] || null;

function pintarRutinas() {
  const v = $('#v-rutinas');
  v.innerHTML = '';
  if (!estado.rutinas.length) {
    v.append(el('div', { class: 'vacio' },
      el('span', { class: 'vacio-arte', html: SVG.logo }),
      el('h2', null, 'Armá tu primera rutina'),
      el('p', null, 'Elegí los ejercicios por grupo muscular, con sus series y repeticiones. Después la registrás cada vez que entrenás y la app te muestra lo que hiciste la vez anterior.'),
      el('div', { class: 'vacio-botones' },
        boton('Crear rutina', 'btn-primary btn-grande', () => abrirEditor(null)),
        boton('Usar rutinas de ejemplo', 'btn-ghost', () => {
          for (const e of EJEMPLOS) estado.rutinas.push({ id: nuevoId('r'), nombre: e.nombre, items: e.items.map(([eid, series, reps]) => ({ eid, series, reps })) });
          guardar(); pintarRutinas(); Sonidos.tocar('serie'); toast('Listo: 3 rutinas para arrancar. Editalas a tu gusto.');
        }))));
    return;
  }
  v.append(el('p', { class: 'inicio-sub' }, 'Elegí una rutina para entrenar'));
  estado.rutinas.forEach((r, i) => {
    const ult = ultimaDe(r.id);
    const fotos = el('div', { class: 'rut-fotos' }, r.items.slice(0, 5).map(it => foto(it.eid, 'mini')));
    if (r.items.length > 5) fotos.append(el('span', { class: 'foto mini rut-mas' }, '+' + (r.items.length - 5)));
    const card = el('article', {
      class: 'rut-card', role: 'button', tabindex: '0', 'aria-label': 'Editar ' + r.nombre,
      onclick: () => abrirEditor(r),
    },
    el('div', { class: 'rut-cab' },
      el('h2', null, r.nombre),
      el('span', { class: 'rut-cuando' + (ult ? '' : ' nunca') }, ult ? hace(ult.fecha) : 'Sin hacer')),
    el('p', { class: 'rut-info' }, [plural(r.items.length, 'ejercicio', 'ejercicios')].concat(gruposDe(r.items)).join(' · ')),
    r.items.length ? fotos : null,
    el('div', { class: 'rut-botones' },
      el('button', {
        class: 'btn btn-primary', type: 'button', disabled: !r.items.length,
        onclick: e => { e.stopPropagation(); empezar(r); },
      }, el('span', { class: 'ico', html: SVG.pesa }), 'Entrenar'),
      el('button', { class: 'btn btn-ghost', type: 'button', onclick: e => { e.stopPropagation(); abrirEditor(r); } }, 'Editar')));
    card.style.animationDelay = Math.min(i, 6) * 0.04 + 's';
    v.append(card);
  });
}
$('#fab-rutina').addEventListener('click', () => abrirEditor(null));

// ---------------- Editor de rutina ----------------
let borrador = null;      // copia de la rutina que se edita: se guarda al salir
function abrirEditor(rutina) {
  borrador = rutina ? copia(rutina) : { id: null, nombre: '', items: [] };
  $('#editor-titulo').textContent = rutina ? 'Editar rutina' : 'Nueva rutina';
  $('#editor-mas').hidden = !rutina;
  pintarEditor();
  abrirCapa('#h-editor', guardarBorrador);
  Sonidos.tocar('toque');
}
function guardarBorrador() {
  const b = borrador;
  borrador = null;
  if (!b || b.borrada) { pintarTodo(); return; }
  b.nombre = b.nombre.trim().replace(/\s+/g, ' ');
  if (!b.nombre && !b.items.length) { pintarTodo(); return; }       // rutina nueva sin nada: no se guarda
  if (!b.nombre) b.nombre = gruposDe(b.items).join(', ') || 'Mi rutina';
  const i = estado.rutinas.findIndex(r => r.id === b.id);
  const original = i >= 0 ? JSON.stringify(estado.rutinas[i]) : null;
  if (i >= 0) estado.rutinas[i] = b;
  else { b.id = nuevoId('r'); estado.rutinas.push(b); }
  guardar();
  pintarTodo();
  if (original !== JSON.stringify(b)) toast(i >= 0 ? 'Rutina guardada' : 'Rutina creada');
}
$('#editor-listo').addEventListener('click', () => cerrarCapa());

function pintarEditor() {
  const c = $('#editor-cuerpo'), b = borrador;
  c.innerHTML = '';
  const nombre = el('input', {
    class: 'campo campo-nombre', type: 'text', maxlength: '40', value: b.nombre,
    placeholder: 'Ej.: Pecho y tríceps', autocapitalize: 'sentences', enterkeyhint: 'done', 'aria-label': 'Nombre de la rutina',
  });
  nombre.addEventListener('input', () => { b.nombre = nombre.value; });
  nombre.addEventListener('keydown', e => { if (e.key === 'Enter') nombre.blur(); });
  c.append(campo('Nombre', nombre));

  const lista = el('div', { class: 'ed-lista' });
  if (!b.items.length) {
    lista.append(el('p', { class: 'ed-vacio' }, 'Todavía no tiene ejercicios. Agregalos eligiendo por grupo muscular.'));
  }
  b.items.forEach((it, i) => {
    const e = ej(it.eid), M = MEDIDAS[e.medida];
    const mover = d => { const [x] = b.items.splice(i, 1); b.items.splice(i + d, 0, x); pintarEditor(); Sonidos.tocar('toque'); };
    lista.append(el('div', { class: 'ed-item' },
      el('div', { class: 'ed-cab' },
        el('span', { class: 'ed-num' }, String(i + 1)),
        foto(it.eid, 'mini', () => abrirDetalle(it.eid)),
        el('div', { class: 'ed-txt' }, el('b', null, e.nombre), el('small', null, nombreGrupo(e.grupo))),
        el('div', { class: 'ed-orden' },
          el('button', { class: 'icon-btn chico', type: 'button', html: SVG.arriba, 'aria-label': 'Subir ' + e.nombre, disabled: i === 0, onclick: () => mover(-1) }),
          el('button', { class: 'icon-btn chico', type: 'button', html: SVG.abajo, 'aria-label': 'Bajar ' + e.nombre, disabled: i === b.items.length - 1, onclick: () => mover(1) })),
        el('button', {
          class: 'icon-btn chico', type: 'button', html: SVG.x, 'aria-label': 'Quitar ' + e.nombre,
          onclick: () => { b.items.splice(i, 1); pintarEditor(); Sonidos.tocar('deshacer'); },
        })),
      el('div', { class: 'ed-objetivo' },
        stepper('Series', it.series, { min: 1, max: 20 }, v => { it.series = v; }),
        stepper(M.objetivo === 'reps' ? 'Repeticiones' : M.objetivo === 'seg' ? 'Segundos' : 'Minutos', it.reps,
          { min: 1, max: 999, paso: M.objetivo === 'seg' ? 5 : 1 }, v => { it.reps = v; }))));
  });
  c.append(lista, el('button', {
    class: 'btn btn-ghost btn-block btn-agregar', type: 'button', onclick: () => abrirElegir('rutina'),
  }, '+ Agregar ejercicios'));
  if (b.items.length) c.append(el('p', { class: 'field-help centro' }, `${plural(b.items.length, 'ejercicio', 'ejercicios')} · ${plural(b.items.reduce((n, x) => n + x.series, 0), 'serie', 'series')} en total`));
}

$('#editor-mas').addEventListener('click', () => {
  const b = borrador;
  if (!b || !b.id) return;
  abrirHoja({ titulo: 'Rutina', sub: b.nombre || 'Sin nombre' }, c => {
    const duplicar = boton('Duplicar rutina', 'btn-ghost btn-block', () => {
      const n = copia(b);
      n.id = nuevoId('r');
      n.nombre = ((b.nombre.trim() || 'Rutina') + ' (copia)').slice(0, 40);
      estado.rutinas.push(n);
      guardar();
      cerrarCapa(2);
      toast('Rutina duplicada');
    });
    const borrar = dosToques(boton('Eliminar rutina', 'btn-ghost btn-block btn-peligro'), '¿Eliminarla? Tocá de nuevo', () => {
      estado.rutinas = estado.rutinas.filter(r => r.id !== b.id);
      b.borrada = true;
      guardar();
      cerrarCapa(2);
      toast('Rutina eliminada');
    });
    c.append(el('div', { class: 'opciones' }, duplicar, borrar),
      el('p', { class: 'field-help' }, 'Al eliminar la rutina, los entrenamientos que ya registraste siguen en el historial.'));
  });
});

// ---------------- Elegir ejercicios ----------------
/** Lista de ejercicios con buscador y grupos musculares. Devuelve { repintar }. */
function explorador(cont, { alTocar, marca, conFotoBoton, alCrear }) {
  const f = { q: '', g: '' };
  const buscar = el('input', {
    class: 'campo buscar', type: 'search', placeholder: 'Buscar ejercicio', autocomplete: 'off',
    enterkeyhint: 'search', 'aria-label': 'Buscar ejercicio',
  });
  // Al buscar, se busca en todos los grupos
  buscar.addEventListener('input', () => { f.q = buscar.value; if (f.g && f.q.trim()) { f.g = ''; pintarChips(); } pintarLista(); });
  buscar.addEventListener('keydown', e => { if (e.key === 'Enter') buscar.blur(); });
  const chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Grupo muscular' });
  const lista = el('div', { class: 'ej-lista' });
  function pintarChips() {
    chips.innerHTML = '';
    [{ id: '', nombre: 'Todos' }].concat(GRUPOS).forEach(g => chips.append(el('button', {
      class: 'chip' + (f.g === g.id ? ' sel' : ''), type: 'button', 'aria-pressed': f.g === g.id,
      onclick: ev => {
        f.g = g.id; pintarChips(); pintarLista(); Sonidos.tocar('toque');
        const b = chips.children[[{ id: '' }].concat(GRUPOS).findIndex(x => x.id === g.id)];
        if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
        ev.currentTarget.blur();
      },
    }, g.nombre)));
  }
  function pintarLista() {
    lista.innerHTML = '';
    const palabras = normal(f.q).split(/\s+/).filter(Boolean);
    const todos = Object.values(EJ).filter(e => (!f.g || e.grupo === f.g) && palabras.every(p => normal(e.nombre).includes(p)));
    for (const g of GRUPOS) {
      const delGrupo = todos.filter(e => e.grupo === g.id);
      if (!delGrupo.length) continue;
      lista.append(el('h4', { class: 'ej-grupo' }, g.nombre, el('span', null, String(delGrupo.length))));
      for (const e of delGrupo) {
        const est = marca ? marca(e.id) : null;    // 'sel', 'ya' o null
        const ult = !marca && historialDe(e.id)[0];
        lista.append(el('div', {
          class: 'ej-fila' + (est ? ' ' + est : ''), role: 'button', tabindex: '0',
          'aria-pressed': marca ? est === 'sel' : null,
          onclick: () => alTocar(e),
        },
        foto(e.id, 'mini', conFotoBoton ? () => abrirDetalle(e.id) : null),
        el('span', { class: 'ej-txt' },
          el('b', null, e.nombre),
          el('small', null, est === 'ya' ? 'Ya está en la lista'
            : ult ? `Última vez ${hace(ult.ses.fecha)} · ${compacta(medidaDe(ult.item), mejorSerie(seriesValidas(ult.item)))}`
              : (e.propio ? 'Propio · ' : '') + nombreGrupo(e.grupo))),
        marca ? el('span', { class: 'ej-check', html: SVG.check }) : null));
      }
    }
    if (!todos.length) lista.append(el('p', { class: 'ed-vacio' }, f.q ? `No hay ejercicios que coincidan con «${f.q.trim()}».` : 'No hay ejercicios en este grupo.'));
    lista.append(el('button', {
      class: 'btn btn-ghost btn-block btn-agregar', type: 'button',
      onclick: () => abrirPropio(null, f.g || (todos[0] && todos[0].grupo) || 'pecho', f.q.trim(), alCrear),
    }, '+ Crear un ejercicio propio'));
  }
  pintarChips();
  pintarLista();
  cont.append(el('div', { class: 'explorar-cab' }, buscar, chips), lista);
  return { repintar: pintarLista };
}

let eleccion = null;     // { modo: 'rutina' | 'sesion', sel: [ids], ya: Set }
function abrirElegir(modo, reemplazando) {
  const items = modo === 'rutina' ? borrador.items : sesObj.items;
  eleccion = { modo, sel: [], ya: new Set(items.map(i => i.eid)) };
  const c = $('#elegir-cuerpo');
  c.innerHTML = '';
  const exp = explorador(c, {
    marca: id => (eleccion.sel.includes(id) ? 'sel' : eleccion.ya.has(id) ? 'ya' : null),
    conFotoBoton: true,
    alTocar: e => {
      if (eleccion.ya.has(e.id)) { toast('Ya está en la lista'); return; }
      const i = eleccion.sel.indexOf(e.id);
      if (i >= 0) eleccion.sel.splice(i, 1); else eleccion.sel.push(e.id);
      Sonidos.tocar('toque');
      exp.repintar();
      pintarBotonElegir();
    },
    alCrear: id => { eleccion.sel.push(id); exp.repintar(); pintarBotonElegir(); },
  });
  pintarBotonElegir();
  (reemplazando ? reemplazarCapa : abrirCapa)('#h-elegir', () => { eleccion = null; });
}
function pintarBotonElegir() {
  const n = eleccion.sel.length, b = $('#elegir-listo');
  b.disabled = !n;
  b.textContent = n ? `Agregar ${plural(n, 'ejercicio', 'ejercicios')}` : 'Elegí ejercicios';
}
$('#elegir-listo').addEventListener('click', () => {
  if (!eleccion || !eleccion.sel.length) return;
  const ids = eleccion.sel.slice();
  if (eleccion.modo === 'rutina' && borrador) {
    for (const eid of ids) { const o = objetivoInicial(eid); borrador.items.push({ eid, series: o.series, reps: o.reps }); }
    pintarEditor();
  } else if (eleccion.modo === 'sesion' && sesObj) {
    for (const eid of ids) { const o = objetivoInicial(eid); sesObj.items.push(itemSesion(eid, o.series, o.reps)); }
    guardar();
    pintarSesion();
  }
  cerrarCapa();
  Sonidos.tocar('serie');
  toast(plural(ids.length, 'ejercicio agregado', 'ejercicios agregados'));
});

// ---------------- Ejercicios propios ----------------
const NOMBRE_MEDIDA = { kg: 'Peso y reps', corp: 'Corporal', seg: 'Tiempo', cardio: 'Cardio' };
const AYUDA_MEDIDA = {
  kg: 'Cada serie se anota con kg y repeticiones.',
  corp: 'Con el peso del cuerpo: repeticiones y, si usás lastre, los kg extra.',
  seg: 'Cada serie se anota en segundos (y kg extra, si usás).',
  cardio: 'Se anota en minutos y, si querés, kilómetros.',
};
function abrirPropio(propio, grupo, nombreInicial, alCrear) {
  const d = propio ? copia(propio) : { id: null, nombre: nombreInicial || '', grupo, medida: 'kg' };
  abrirHoja({ titulo: propio ? 'Editar ejercicio' : 'Ejercicio propio', sub: propio ? null : 'Para lo que no está en la lista' }, c => {
    const nom = el('input', { class: 'campo', type: 'text', maxlength: '40', value: d.nombre, placeholder: 'Ej.: Remo en máquina Hammer', autocapitalize: 'sentences', enterkeyhint: 'done' });
    nom.addEventListener('input', () => { d.nombre = nom.value; nom.classList.remove('campo-error'); });
    nom.addEventListener('keydown', e => { if (e.key === 'Enter') nom.blur(); });
    const chips = el('div', { class: 'chips chips-envolver' });
    const pintarChips = () => {
      chips.innerHTML = '';
      GRUPOS.forEach(g => chips.append(el('button', {
        class: 'chip' + (d.grupo === g.id ? ' sel' : ''), type: 'button', 'aria-pressed': d.grupo === g.id,
        onclick: () => { d.grupo = g.id; pintarChips(); Sonidos.tocar('toque'); },
      }, g.nombre)));
    };
    pintarChips();
    const ayuda = el('p', { class: 'field-help' }, AYUDA_MEDIDA[d.medida]);
    const error = el('p', { class: 'error', role: 'alert' });
    c.append(campo('Nombre', nom), campo('Grupo muscular', chips),
      campo('Cómo se anota', seg(Object.keys(NOMBRE_MEDIDA).map(v => ({ v, t: NOMBRE_MEDIDA[v] })), d.medida, v => { d.medida = v; ayuda.textContent = AYUDA_MEDIDA[v]; }, 'Cómo se anota'), ayuda),
      error,
      boton(propio ? 'Guardar cambios' : 'Crear ejercicio', 'btn-primary btn-block btn-grande', () => {
        d.nombre = d.nombre.trim().replace(/\s+/g, ' ');
        if (!d.nombre) { error.textContent = 'Ponele un nombre.'; nom.classList.add('campo-error'); Sonidos.tocar('error'); return; }
        if (Object.values(EJ).some(e => e.id !== d.id && normal(e.nombre) === normal(d.nombre))) {
          error.textContent = 'Ya hay un ejercicio con ese nombre.'; Sonidos.tocar('error'); return;
        }
        if (propio) Object.assign(estado.propios.find(p => p.id === d.id), d);
        else { d.id = nuevoId('p'); estado.propios.push(d); }
        guardar();
        armarEjercicios();
        cerrarCapa();
        if (alCrear && !propio) alCrear(d.id);
        pintarTodo();
        if (capaAbierta('#h-editor') && borrador) pintarEditor();
        toast(propio ? 'Ejercicio guardado' : 'Ejercicio creado');
      }));
    if (!propio) setTimeout(() => nom.focus(), 350);
  });
}

// ---------------- Fotos e historial de un ejercicio ----------------
function abrirDetalle(eid) {
  const e = ej(eid), m = e.medida;
  const hist = historialDe(eid);
  abrirHoja({ titulo: e.nombre, sub: nombreGrupo(e.grupo) + (e.propio ? ' · ejercicio propio' : '') }, c => {
    if (e.foto) {
      c.append(el('figure', { class: 'det-fotos' },
        el('img', { src: `img/ej/${eid}-0.jpg`, alt: e.nombre + ': posición inicial' }),
        el('img', { class: 'det-b', src: `img/ej/${eid}-1.jpg`, alt: e.nombre + ': posición final' }),
        el('figcaption', null, 'Inicio y final del movimiento')));
    }
    if (hist.length) {
      const todas = hist.flatMap(h => seriesValidas(h.item));
      const tiles = [];
      if (m === 'kg') {
        const mejor = todas.reduce((x, s) => (!x || comparar(s, x) > 0 ? s : x), null);
        const rm = Math.max(...todas.map(unoRM));
        tiles.push(['Mejor serie', `${fmt(mejor.a)} kg × ${fmt(mejor.b)}`], ['1RM estimado', `${fmt(Math.round(rm * 2) / 2)} kg`]);
      } else {
        const mejor = Math.max(...todas.map(s => s.b));
        tiles.push(['Mejor marca', `${fmt(mejor)} ${MEDIDAS[m].b}`]);
      }
      tiles.push(['Veces', String(hist.length)]);
      c.append(el('div', { class: 'tiles' }, tiles.map(([t, v]) => el('div', { class: 'tile' }, el('small', null, t), el('b', null, v)))));
      const lista = el('div', { class: 'det-hist' });
      hist.slice(0, 12).forEach((h, i) => {
        const ser = seriesValidas(h.item), ant = hist[i + 1];
        const cmp = ant ? comparar(mejorSerie(ser), mejorSerie(seriesValidas(ant.item))) : 0;
        lista.append(el('div', { class: 'det-fila' },
          el('div', { class: 'det-fecha' }, el('b', null, fechaCorta(h.ses.fecha)), el('small', null, h.ses.rutina),
            cmp ? el('span', { class: 'cmp ' + (cmp > 0 ? 'sube' : 'baja'), 'aria-label': cmp > 0 ? 'mejor que la vez anterior' : 'menos que la vez anterior' }, cmp > 0 ? '▲' : '▼') : null),
          el('div', { class: 'det-series' }, ser.map(s => el('span', { class: 'serie-chip' }, compacta(medidaDe(h.item), s))))));
      });
      c.append(campo('Historial', lista));
    } else {
      c.append(el('p', { class: 'aviso' }, 'Todavía no lo registraste. Cuando lo hagas en un entrenamiento, acá vas a ver tus marcas y cómo vas progresando.'));
    }
    if (e.propio) {
      const enUso = estado.rutinas.filter(r => r.items.some(i => i.eid === eid));
      const editar = boton('Editar ejercicio', 'btn-ghost btn-block', () => abrirPropio(estado.propios.find(p => p.id === eid)));
      const borrar = dosToques(boton('Eliminar ejercicio', 'btn-ghost btn-block btn-peligro'), '¿Eliminarlo? Tocá de nuevo', () => {
        estado.propios = estado.propios.filter(p => p.id !== eid);
        guardar(); armarEjercicios(); cerrarCapa(); pintarTodo(); toast('Ejercicio eliminado');
      });
      borrar.disabled = enUso.length > 0;
      c.append(el('div', { class: 'opciones' }, editar, borrar));
      if (enUso.length) c.append(el('p', { class: 'field-help' }, `Para eliminarlo, primero sacalo de: ${enUso.map(r => r.nombre).join(', ')}.`));
    }
  });
}
const mejorSerie = ser => ser.reduce((x, s) => (!x || comparar(s, x) > 0 ? s : x), null);

// =========================================================
//   Entrenamiento
// =========================================================
let sesObj = null;          // la sesión que se ve: estado.enCurso, o una del historial que se corrige
let sesModo = null;         // 'curso' | 'editar'
let tic = null;

function itemSesion(eid, series, reps) {
  const e = ej(eid);
  return {
    eid, nombre: e.nombre, grupo: e.grupo, medida: e.medida, obj: { series, reps },
    series: Array.from({ length: series }, () => ({ a: null, b: null, ok: false })),
  };
}

function empezar(r) {
  const actual = estado.enCurso;
  if (actual) {
    abrirHoja({ titulo: 'Ya hay un entrenamiento en curso', sub: `${actual.rutina} · empezado ${hace(actual.inicio)} a las ${hora(actual.inicio)}` }, c => {
      c.append(el('div', { class: 'opciones' },
        boton('Continuar ' + actual.rutina, 'btn-primary btn-block btn-grande', () => abrirSesion(actual, 'curso', true)),
        dosToques(boton(`Descartarlo y empezar ${r.nombre}`, 'btn-ghost btn-block btn-peligro'), '¿Descartar lo anotado? Tocá de nuevo', () => {
          estado.enCurso = null;
          arrancar(r, true);
        })),
      el('p', { class: 'field-help' }, 'Si lo terminás, queda guardado en el historial con lo que anotaste.'));
    });
    return;
  }
  arrancar(r);
}
function arrancar(r, reemplazando) {
  const ahora = Date.now();
  estado.enCurso = {
    id: nuevoId('s'), rutinaId: r.id, rutina: r.nombre, fecha: ahora, inicio: ahora, fin: null, descanso: null,
    items: r.items.map(it => itemSesion(it.eid, it.series, it.reps)),
  };
  guardar();
  Sonidos.tocar('toque');
  abrirSesion(estado.enCurso, 'curso', reemplazando);
}

function abrirSesion(ses, modo, reemplazando) {
  sesObj = ses;
  sesModo = modo;
  pintarSesion();
  $('#sesion-cuerpo').scrollTop = 0;
  (reemplazando ? reemplazarCapa : abrirCapa)('#h-sesion', alCerrarSesion);
  clearInterval(tic);
  tic = setInterval(tictac, 250);
  tictac();
  if (modo === 'curso') despierto(true);
}
function alCerrarSesion() {
  clearInterval(tic);
  if (sesModo === 'editar' && sesObj && !sesObj.borrada) {
    limpiar(sesObj);
    if (!sesObj.items.length) {
      estado.sesiones = estado.sesiones.filter(s => s !== sesObj);
      toast('El registro quedó vacío y se eliminó');
    }
    guardar();
  }
  sesObj = null;
  sesModo = null;
  despierto(false);
  pintarTodo();
}
/** Deja sólo las series anotadas (aunque no se hayan tildado) y los ejercicios con alguna serie. */
function limpiar(ses) {
  ses.items.forEach(it => { it.series = seriesValidas(it).map(s => ({ a: s.a, b: s.b, ok: true })); });
  ses.items = ses.items.filter(it => it.series.length);
}

function pintarSesion() {
  const ses = sesObj;
  $('#sesion-titulo').textContent = ses.rutina;
  $('#sesion-fecha').textContent = (sesModo === 'editar' ? 'Corrigiendo · ' : '') + fechaLarga(ses.fecha);
  $('#sesion-terminar').textContent = sesModo === 'editar' ? 'Listo' : 'Terminar entrenamiento';
  $('#sesion-terminar').classList.remove('confirmando');
  const c = $('#sesion-cuerpo');
  c.innerHTML = '';
  ses.items.forEach((it, i) => c.append(tarjeta(it, i)));
  if (!ses.items.length) c.append(el('p', { class: 'ed-vacio' }, 'No quedan ejercicios en este entrenamiento.'));
  c.append(el('button', { class: 'btn btn-ghost btn-block btn-agregar', type: 'button', onclick: () => abrirElegir('sesion') }, '+ Agregar ejercicio'));
}
function repintarTarjeta(i) {
  const vieja = $('#sesion-cuerpo').querySelector(`.ses-card[data-i="${i}"]`);
  if (vieja) vieja.replaceWith(tarjeta(sesObj.items[i], i));
}

/** Lo que se sugiere en una serie vacía: la misma serie de la vez anterior, la serie de arriba, o el objetivo. */
function sugeridoPara(it, k, prev) {
  const pv = prev ? seriesValidas(prev.item) : [];
  const p = pv[k] || pv[pv.length - 1];
  if (p) return { a: p.a, b: p.b };
  const arriba = it.series[k - 1];
  if (arriba && valida(medidaDe(it), arriba)) return { a: arriba.a, b: arriba.b };
  return { a: null, b: it.obj.reps };
}

function tarjeta(it, i) {
  const ses = sesObj, m = medidaDe(it), M = MEDIDAS[m];
  const prev = previo(it.eid, ses.fecha, ses.id);
  const pv = prev ? seriesValidas(prev.item) : [];
  const hechas = it.series.filter(s => s.ok).length;

  // Lo que hizo la vez anterior y lo que conviene intentar hoy
  let bloque;
  if (prev) {
    const sug = sugerencia(it, prev);
    bloque = el('div', { class: 'previo' },
      el('span', { class: 'previo-tit' }, `Última vez · ${fechaCorta(prev.ses.fecha)}` + (prev.ses.rutinaId !== ses.rutinaId ? ` · ${prev.ses.rutina}` : '')),
      el('span', { class: 'previo-series' }, pv.map(s => compacta(m, s)).join('  ·  ')),
      sug && el('span', { class: 'previo-sug' + (sug.sube ? ' sube' : '') }, sug.txt));
  } else {
    bloque = el('div', { class: 'previo primera' }, el('span', { class: 'previo-tit' }, 'Primera vez: anotá con qué arrancás y la próxima vas a tener con qué comparar.'));
  }

  const tabla = el('div', { class: 'series', role: 'table', 'aria-label': 'Series de ' + it.nombre },
    el('div', { class: 'serie cab', role: 'row' },
      el('span', { role: 'columnheader' }, 'Serie'), el('span', { role: 'columnheader' }, 'Anterior'),
      el('span', { role: 'columnheader' }, M.a), el('span', { role: 'columnheader' }, M.b),
      el('span', { role: 'columnheader', class: 'sr' }, 'Hecha')));
  it.series.forEach((s, k) => {
    const p = pv[k];
    const sug = sugeridoPara(it, k, prev);
    const entrada = (cual, modo, etiqueta) => {
      const inp = el('input', {
        class: 'campo campo-set', type: 'text', inputmode: modo, autocomplete: 'off', enterkeyhint: 'next',
        value: enCampo(s[cual]), placeholder: enCampo(sug[cual]), 'aria-label': `${etiqueta}, serie ${k + 1}`,
      });
      inp.addEventListener('input', () => {
        const v = leerNum(inp.value);
        s[cual] = v;
        inp.classList.toggle('campo-error', Number.isNaN(v));
        if (s.ok && !valida(m, s)) { s.ok = false; fila.classList.remove('hecha'); }
        guardarPronto();
      });
      inp.addEventListener('change', () => { if (!Number.isNaN(s[cual])) inp.value = enCampo(s[cual]); guardar(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
      return inp;
    };
    const cmp = s.ok && p ? comparar(s, p) : 0;
    const fila = el('div', { class: 'serie' + (s.ok ? ' hecha' : ''), role: 'row' },
      el('span', { class: 'serie-n', role: 'cell' }, String(k + 1)),
      el('button', {
        class: 'serie-prev', type: 'button', role: 'cell', disabled: !p,
        'aria-label': p ? `Anterior: ${compacta(m, p)}. Tocá para copiarla` : 'Sin serie anterior',
        onclick: () => { s.a = p.a; s.b = p.b; repintarTarjeta(i); guardar(); Sonidos.tocar('toque'); },
      }, p ? compacta(m, p) : '—', cmp ? el('span', { class: 'cmp ' + (cmp > 0 ? 'sube' : 'baja') }, cmp > 0 ? '▲' : '▼') : null),
      el('span', { role: 'cell' }, entrada('a', 'decimal', M.a)),
      el('span', { role: 'cell' }, entrada('b', m === 'cardio' ? 'decimal' : 'numeric', M.b)),
      el('span', { role: 'cell' }, el('button', {
        class: 'serie-ok', type: 'button', html: SVG.check, 'aria-pressed': s.ok,
        'aria-label': s.ok ? `Serie ${k + 1} hecha. Tocá para desmarcarla` : `Marcar la serie ${k + 1} como hecha`,
        onclick: () => marcar(it, i, k, sugeridoPara(it, k, prev)),
      })));
    tabla.append(fila);
  });

  return el('article', { class: 'ses-card' + (hechas && hechas === it.series.length ? ' completa' : ''), 'data-i': String(i) },
    el('div', { class: 'ses-cab' },
      foto(it.eid, 'media', () => abrirDetalle(it.eid), it),
      el('div', { class: 'ses-nombre' },
        el('h4', null, it.nombre),
        el('span', null, `${nombreGrupo(it.grupo)} · objetivo ${it.obj.series} × ${fmt(it.obj.reps)}${M.objetivo === 'reps' ? '' : ' ' + M.objetivo}`)),
      el('span', { class: 'ses-cuenta' }, `${hechas}/${it.series.length}`),
      el('button', { class: 'icon-btn chico', type: 'button', html: SVG.mas, 'aria-label': 'Opciones de ' + it.nombre, onclick: () => opcionesEjercicio(i) })),
    bloque,
    tabla,
    el('div', { class: 'ses-acciones' },
      el('button', {
        class: 'btn btn-ghost btn-chico', type: 'button',
        onclick: () => { it.series.push({ a: null, b: null, ok: false }); guardar(); repintarTarjeta(i); Sonidos.tocar('toque'); },
      }, '+ Serie'),
      el('button', {
        class: 'btn btn-ghost btn-chico', type: 'button', disabled: it.series.length <= 1,
        onclick: () => { it.series.pop(); guardar(); repintarTarjeta(i); Sonidos.tocar('deshacer'); },
      }, '− Serie')));
}

function marcar(it, i, k, sug) {
  const s = it.series[k], m = medidaDe(it);
  if (s.ok) {
    s.ok = false;
    guardar(); repintarTarjeta(i); Sonidos.tocar('deshacer');
    return;
  }
  // Tildar una serie vacía usa lo sugerido (lo de la vez anterior): un solo toque si repetís
  if (s.a == null && sug.a != null) s.a = sug.a;
  if (s.b == null && sug.b != null) s.b = sug.b;
  if (!valida(m, s)) {
    toast(m === 'kg' && s.a == null ? 'Anotá los kg de la serie' : `Anotá ${MEDIDAS[m].b === 'seg' ? 'los segundos' : MEDIDAS[m].b === 'min' ? 'los minutos' : 'las repeticiones'} de la serie`);
    Sonidos.tocar('error');
    return;
  }
  s.ok = true;
  let record = false;
  if (m === 'kg') {
    const antes = mayorPeso(it.eid, sesObj.id);
    const hoy = it.series.filter((x, j) => j !== k && x.ok).reduce((mx, x) => Math.max(mx, x.a || 0), 0);
    record = antes != null && s.a > antes && s.a > hoy;
  }
  guardar();
  repintarTarjeta(i);
  if (record) { toast(`¡Nuevo récord! ${fmt(s.a)} kg en ${it.nombre}`); Sonidos.tocar('record'); vibrar([30, 60, 30]); }
  else { Sonidos.tocar('serie'); vibrar(25); }
  if (sesModo === 'curso') arrancarDescanso();
}

function opcionesEjercicio(i) {
  const it = sesObj.items[i];
  abrirHoja({ titulo: it.nombre, sub: nombreGrupo(it.grupo) }, c => {
    const mover = d => { const [x] = sesObj.items.splice(i, 1); sesObj.items.splice(i + d, 0, x); guardar(); cerrarCapa(); pintarSesion(); };
    const quitar = dosToques(boton('Quitar de este entrenamiento', 'btn-ghost btn-block btn-peligro'), '¿Quitarlo con lo anotado? Tocá de nuevo', () => {
      sesObj.items.splice(i, 1); guardar(); cerrarCapa(); pintarSesion(); toast('Ejercicio quitado');
    }, it.series.some(s => valida(medidaDe(it), s)));
    c.append(el('div', { class: 'opciones' },
      boton('Ver fotos e historial', 'btn-ghost btn-block', () => abrirDetalle(it.eid)),
      i > 0 ? boton('Subir', 'btn-ghost btn-block', () => mover(-1)) : null,
      i < sesObj.items.length - 1 ? boton('Bajar', 'btn-ghost btn-block', () => mover(1)) : null,
      quitar));
  });
}

$('#sesion-mas').addEventListener('click', () => {
  const ses = sesObj, editando = sesModo === 'editar';
  const rutina = estado.rutinas.find(r => r.id === ses.rutinaId);
  abrirHoja({ titulo: editando ? 'Registro' : 'Entrenamiento', sub: `${ses.rutina} · ${fechaLarga(ses.fecha)}` }, c => {
    const ops = el('div', { class: 'opciones' },
      boton('+ Agregar ejercicio', 'btn-ghost btn-block', () => abrirElegir('sesion', true)),
      boton('Cambiar la fecha', 'btn-ghost btn-block', () => cambiarFecha()));
    if (rutina && !editando) {
      ops.append(boton('Guardar estos ejercicios en la rutina', 'btn-ghost btn-block', () => {
        rutina.items = ses.items.map(it => ({ eid: it.eid, series: Math.max(1, it.series.length), reps: it.obj.reps }));
        guardar(); cerrarCapa(); toast(`«${rutina.nombre}» actualizada`);
      }));
    }
    ops.append(dosToques(boton(editando ? 'Eliminar este registro' : 'Descartar entrenamiento', 'btn-ghost btn-block btn-peligro'),
      editando ? '¿Eliminarlo? Tocá de nuevo' : '¿Descartar lo anotado? Tocá de nuevo', () => {
        if (editando) { ses.borrada = true; estado.sesiones = estado.sesiones.filter(s => s !== ses); }
        else estado.enCurso = null;
        guardar();
        cerrarCapa(2);
        toast(editando ? 'Registro eliminado' : 'Entrenamiento descartado');
      }));
    c.append(ops);
    if (rutina && !editando) c.append(el('p', { class: 'field-help' }, '«Guardar en la rutina» copia a la rutina los ejercicios de hoy, en este orden y con esta cantidad de series.'));
  });
});

function cambiarFecha() {
  const ses = sesObj;
  abrirHoja({ titulo: 'Fecha del entrenamiento', sub: 'Se anota sola el día que empezás: cambiala si lo registrás después.' }, c => {
    const inp = el('input', { class: 'campo', type: 'date', value: isoDia(ses.fecha), max: isoDia(Date.now()) });
    const error = el('p', { class: 'error', role: 'alert' });
    c.append(campo('Día', inp), error, boton('Guardar fecha', 'btn-primary btn-block btn-grande', () => {
      const [y, mm, d] = inp.value.split('-').map(Number);
      if (!y || !mm || !d) { error.textContent = 'Elegí un día.'; return; }
      const f = new Date(ses.fecha);
      f.setFullYear(y, mm - 1, d);
      if (f.getTime() > Date.now()) { error.textContent = 'No puede ser un día que todavía no llegó.'; return; }
      ses.fecha = f.getTime();
      guardar();
      cerrarCapa();
      pintarSesion();
      toast('Fecha: ' + fechaLarga(ses.fecha));
    }));
  });
}
$('#sesion-fecha').addEventListener('click', cambiarFecha);

// ---------------- Descanso entre series ----------------
const CLAVE_DESCANSO = 'gym.descanso';
function descansoSeg() {
  try { const v = localStorage.getItem(CLAVE_DESCANSO); return v == null ? 90 : Number(v) || 0; } catch (e) { return 90; }
}
function arrancarDescanso() {
  const t = descansoSeg();
  if (!t || !sesObj) return;
  sesObj.descanso = { desde: Date.now(), hasta: Date.now() + t * 1000 };
  guardar();
  tictac();
}
document.querySelectorAll('[data-descanso]').forEach(b => b.addEventListener('click', () => {
  const d = sesObj && sesObj.descanso;
  if (!d) return;
  const n = Number(b.dataset.descanso);
  if (!n) sesObj.descanso = null;
  else d.hasta = Math.max(Date.now() + 1000, d.hasta + n * 1000);
  guardar(); tictac(); Sonidos.tocar('toque');
}));
function tictac() {
  const ses = sesObj;
  if (!ses) return;
  $('#sesion-reloj').textContent = sesModo === 'curso' ? reloj(Date.now() - ses.inicio) : ses.fin ? duracion(ses.fin - ses.inicio) : '';
  const d = sesModo === 'curso' ? ses.descanso : null;
  const caja = $('#descanso');
  if (!d) { caja.hidden = true; return; }
  const falta = d.hasta - Date.now();
  if (falta <= 0) {
    ses.descanso = null;
    guardar();
    caja.hidden = true;
    if (falta > -5000) {            // si la app estaba en segundo plano hace rato, no suena tarde
      Sonidos.tocar('descanso');
      vibrar([180, 90, 180]);
      toast('¡Terminó el descanso! A la próxima serie');
    }
    return;
  }
  caja.hidden = false;
  $('#descanso-tiempo').textContent = reloj(falta + 999);
  $('#descanso-progreso').style.transform = `scaleX(${limitar(falta / (d.hasta - d.desde), 0, 1)})`;
}

// ---------------- Terminar ----------------
$('#sesion-terminar').addEventListener('click', () => {
  if (sesModo === 'editar') { cerrarCapa(); return; }
  const ses = sesObj, btn = $('#sesion-terminar');
  const anotadas = ses.items.reduce((n, it) => n + seriesValidas(it).length, 0);
  if (!anotadas) {
    abrirHoja({ titulo: 'No anotaste ninguna serie', sub: ses.rutina }, c => {
      c.append(el('div', { class: 'opciones' },
        boton('Seguir entrenando', 'btn-primary btn-block btn-grande', () => cerrarCapa()),
        boton('Descartar entrenamiento', 'btn-ghost btn-block btn-peligro', () => { estado.enCurso = null; guardar(); cerrarCapa(2); toast('Entrenamiento descartado'); })));
    });
    return;
  }
  const faltan = ses.items.reduce((n, it) => n + it.series.filter(s => !valida(medidaDe(it), s)).length, 0);
  if (faltan && !btn.classList.contains('confirmando')) {
    btn.classList.add('confirmando');
    btn.textContent = `${plural(faltan, 'serie sin anotar', 'series sin anotar')} · ¿Terminar igual?`;
    setTimeout(() => { if (sesModo === 'curso') { btn.classList.remove('confirmando'); btn.textContent = 'Terminar entrenamiento'; } }, 3500);
    return;
  }
  terminar();
});
function terminar() {
  const ses = estado.enCurso;
  // Récords: se comparan contra todo lo anterior antes de guardar este entrenamiento
  limpiar(ses);
  const records = [];
  for (const it of ses.items) {
    if (medidaDe(it) !== 'kg') continue;
    const antes = mayorPeso(it.eid, ses.id);
    const top = mejorSerie(it.series);
    if (antes != null && top.a > antes) records.push(`${it.nombre}: ${fmt(top.a)} kg × ${fmt(top.b)}`);
  }
  const anterior = ultimaDe(ses.rutinaId);
  ses.fin = Date.now();
  delete ses.descanso;
  estado.sesiones.push(ses);
  estado.enCurso = null;
  guardar();
  const res = resumen(ses);
  const resAnt = anterior ? resumen(anterior) : null;
  reemplazarCapa('#h-hoja');
  abrirHoja({ titulo: '¡Entrenamiento terminado!', sub: `${ses.rutina} · ${fechaLarga(ses.fecha)}` }, c => {
    c.append(el('div', { class: 'fin' },
      el('span', { class: 'fin-copa', html: SVG.copa }),
      el('div', { class: 'tiles' },
        el('div', { class: 'tile' }, el('small', null, 'Duración'), el('b', null, duracion(ses.fin - ses.inicio))),
        el('div', { class: 'tile' }, el('small', null, 'Series'), el('b', null, String(res.series))),
        el('div', { class: 'tile' }, el('small', null, 'Volumen'), el('b', null, `${fmt(Math.round(res.volumen))} kg`)))));
    if (resAnt && resAnt.volumen > 0 && res.volumen > 0) {
      const dif = Math.round((res.volumen / resAnt.volumen - 1) * 100);
      c.append(el('p', { class: 'aviso ' + (dif > 0 ? 'sube' : '') },
        dif > 0 ? `Moviste un ${dif}% más de peso total que la vez anterior (${fechaCorta(anterior.fecha)}).`
          : dif < 0 ? `Moviste un ${-dif}% menos de peso total que la vez anterior (${fechaCorta(anterior.fecha)}).`
            : `El mismo volumen que la vez anterior (${fechaCorta(anterior.fecha)}).`));
    }
    if (records.length) c.append(campo('Nuevos récords', el('ul', { class: 'records' }, records.map(r => el('li', null, r)))));
    c.append(boton('Listo', 'btn-primary btn-block btn-grande', () => cerrarCapa()));
  });
  Sonidos.tocar('ganar');
  vibrar([40, 70, 40, 70, 140]);
}
function resumen(ses) {
  let series = 0, volumen = 0;
  for (const it of ses.items) {
    const ser = seriesValidas(it);
    series += ser.length;
    if (medidaDe(it) === 'kg') for (const s of ser) volumen += (s.a || 0) * s.b;
  }
  return { series, volumen };
}

// =========================================================
//   Historial
// =========================================================
function pintarHistorial() {
  const v = $('#v-historial');
  v.innerHTML = '';
  const ses = estado.sesiones.slice().sort((a, b) => b.fecha - a.fecha);
  if (!ses.length) {
    v.append(el('div', { class: 'vacio' },
      el('span', { class: 'vacio-arte', html: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.5 3.5v3M15.5 3.5v3"/><path d="M8.5 14.5l2 2 4-4"/></svg>' }),
      el('h2', null, 'Sin entrenamientos todavía'),
      el('p', null, 'Cuando termines un entrenamiento aparece acá, con la fecha, cada serie y el peso que usaste.')));
    return;
  }
  const hoy = new Date();
  const lunes = inicioDia(Date.now()) - ((hoy.getDay() + 6) % 7) * 864e5;
  const mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1).getTime();
  v.append(el('div', { class: 'tiles' },
    el('div', { class: 'tile' }, el('small', null, 'Esta semana'), el('b', null, String(ses.filter(s => s.fecha >= lunes).length))),
    el('div', { class: 'tile' }, el('small', null, 'Este mes'), el('b', null, String(ses.filter(s => s.fecha >= mes).length))),
    el('div', { class: 'tile' }, el('small', null, 'En total'), el('b', null, String(ses.length)))));
  let mesActual = '';
  ses.forEach(s => {
    const d = new Date(s.fecha);
    const etiqueta = MESES[d.getMonth()] + (otroAnio(d) || d.getFullYear() !== hoy.getFullYear() ? ' ' + d.getFullYear() : '');
    if (etiqueta !== mesActual) { mesActual = etiqueta; v.append(el('h3', { class: 'mes' }, etiqueta)); }
    const r = resumen(s);
    v.append(el('article', { class: 'hist-card', role: 'button', tabindex: '0', onclick: () => abrirRegistro(s) },
      el('div', { class: 'hist-dia' }, el('b', null, String(d.getDate())), el('small', null, DIAS_C[d.getDay()])),
      el('div', { class: 'hist-txt' },
        el('b', null, s.rutina),
        el('small', null, [plural(s.items.length, 'ejercicio', 'ejercicios'), plural(r.series, 'serie', 'series'), s.fin ? duracion(s.fin - s.inicio) : null].filter(Boolean).join(' · '))),
      r.volumen > 0 ? el('span', { class: 'hist-vol' }, `${fmt(Math.round(r.volumen))} kg`) : null));
  });
}

function abrirRegistro(s) {
  abrirHoja({ titulo: s.rutina, sub: `${fechaLarga(s.fecha)} · ${hora(s.inicio)}${s.fin ? ' · ' + duracion(s.fin - s.inicio) : ''}` }, c => {
    const lista = el('div', { class: 'det-hist' });
    for (const it of s.items) {
      const m = medidaDe(it), ser = seriesValidas(it);
      lista.append(el('div', { class: 'det-fila con-foto' },
        foto(it.eid, 'mini', () => abrirDetalle(it.eid), it),
        el('div', null,
          el('div', { class: 'det-fecha' }, el('b', null, it.nombre)),
          el('div', { class: 'det-series' }, ser.map(x => el('span', { class: 'serie-chip' }, compacta(m, x)))))));
    }
    const r = resumen(s);
    if (r.volumen > 0) c.append(el('p', { class: 'field-help' }, `Volumen: ${fmt(Math.round(r.volumen))} kg (kg × reps de todas las series con peso).`));
    c.append(lista, el('div', { class: 'opciones' },
      boton('Corregir este registro', 'btn-ghost btn-block', () => abrirSesion(s, 'editar', true)),
      dosToques(boton('Eliminar registro', 'btn-ghost btn-block btn-peligro'), '¿Eliminarlo? Tocá de nuevo', () => {
        estado.sesiones = estado.sesiones.filter(x => x !== s);
        guardar(); cerrarCapa(); pintarTodo(); toast('Registro eliminado');
      })));
  });
}

// =========================================================
//   Ejercicios (catálogo)
// =========================================================
let explorarVista = null;

// =========================================================
//   Arranque
// =========================================================
window.addEventListener('DOMContentLoaded', () => {
  history.replaceState({ n: 0 }, '');
  armarEjercicios();
  aplicarTema(temaGuardado());
  $('#btn-ajustes').addEventListener('click', () => abrirCapa('#h-ajustes'));
  prenderInterruptor($('#aj-sonidos'), Sonidos.activo(), v => Sonidos.setActivo(v));
  prenderInterruptor($('#aj-vibrar'), vibraActiva(), v => {
    try { localStorage.setItem(CLAVE_VIBRAR, v ? '1' : '0'); } catch (e) {}
    if (v) vibrar(20);
  });
  $('#aj-fila-vibrar').hidden = !puedeVibrar;
  $('#aj-descanso').append(
    seg([{ v: 0, t: 'No' }, { v: 60, t: '1:00' }, { v: 90, t: '1:30' }, { v: 120, t: '2:00' }, { v: 180, t: '3:00' }], descansoSeg(), v => {
      try { localStorage.setItem(CLAVE_DESCANSO, String(v)); } catch (e) {}
    }, 'Descanso entre series'),
    el('p', { class: 'field-help' }, 'Al tildar una serie arranca la cuenta regresiva, y suena cuando termina.'));

  const ve = $('#v-ejercicios');
  explorarVista = explorador(ve, { alTocar: e => abrirDetalle(e.id), alCrear: null });
  pintarTodo();
  // Si se cerró la app en medio de un entrenamiento, vuelve a él
  if (estado.enCurso) abrirSesion(estado.enCurso, 'curso');
});
