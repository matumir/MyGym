/* =========================================================
   Gym — sonidos

   Todos se sintetizan con Web Audio: no hay archivos de audio que
   bajar ni que pesen en el APK, y suenan igual en el teléfono y en
   el navegador. Cortos, bajitos y con envolvente suave.

   Se apagan desde Ajustes → Sonidos (se guarda en este dispositivo).
   ========================================================= */
(function (global) {
  'use strict';

  const CLAVE = 'gym.sonidos';
  let ctx = null;

  function activo() {
    try { return localStorage.getItem(CLAVE) !== '0'; } catch (e) { return true; }
  }
  function setActivo(si) {
    try { localStorage.setItem(CLAVE, si ? '1' : '0'); } catch (e) { /* nada */ }
  }

  function contexto() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /** Una nota con ataque y caída suaves. `f2` hace un barrido de f a f2. */
  function nota(c, { f, f2 = null, t = 0, dur = 0.12, vol = 0.1, forma = 'sine' }) {
    const o = c.createOscillator(), g = c.createGain();
    const ini = c.currentTime + t;
    o.type = forma;
    o.frequency.setValueAtTime(f, ini);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, ini + dur);
    g.gain.setValueAtTime(0.0001, ini);
    g.gain.exponentialRampToValueAtTime(vol, ini + Math.min(0.012, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, ini + dur);
    o.connect(g); g.connect(c.destination);
    o.start(ini); o.stop(ini + dur + 0.02);
  }

  /** Ruido filtrado: un golpe seco, metálico. */
  function ruido(c, { t = 0, dur = 0.05, vol = 0.07, desde = 1800 }) {
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(), filtro = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf;
    filtro.type = 'highpass'; filtro.frequency.value = desde;
    g.gain.value = vol;
    src.connect(filtro); filtro.connect(g); g.connect(c.destination);
    src.start(c.currentTime + t);
  }

  const SONIDOS = {
    // Serie hecha: el disco que apoya en el soporte
    serie:   c => { ruido(c, { dur: 0.05, vol: 0.07, desde: 1400 }); nota(c, { f: 523, dur: 0.08, vol: 0.06, forma: 'triangle' }); nota(c, { f: 784, t: 0.07, dur: 0.12, vol: 0.06, forma: 'triangle' }); },
    // Se acabó el descanso: tres pitidos, como un reloj de gimnasio
    descanso: c => { [0, 0.22, 0.44].forEach((t, i) => nota(c, { f: i === 2 ? 1175 : 880, t, dur: i === 2 ? 0.3 : 0.12, vol: 0.1, forma: 'square' })); },
    // Récord personal
    record:  c => { nota(c, { f: 784, dur: 0.1, vol: 0.07 }); nota(c, { f: 1047, t: 0.09, dur: 0.18, vol: 0.08 }); },
    deshacer: c => { nota(c, { f: 480, f2: 300, dur: 0.12, vol: 0.06 }); },
    toque:   c => { nota(c, { f: 660, dur: 0.045, vol: 0.035 }); },
    error:   c => { nota(c, { f: 220, dur: 0.1, vol: 0.07, forma: 'triangle' }); nota(c, { f: 196, t: 0.11, dur: 0.14, vol: 0.07, forma: 'triangle' }); },
    // Entrenamiento terminado: un arpegio que sube
    ganar:   c => { [523, 659, 784, 1047].forEach((f, i) => nota(c, { f, t: i * 0.1, dur: i === 3 ? 0.4 : 0.14, vol: 0.09, forma: 'triangle' })); },
  };

  function tocar(nombre) {
    if (!activo() || !SONIDOS[nombre]) return;
    const c = contexto();
    if (!c) return;
    try { SONIDOS[nombre](c); } catch (e) { /* sin sonido no pasa nada */ }
  }

  global.Sonidos = { tocar, activo, setActivo };
})(window);
