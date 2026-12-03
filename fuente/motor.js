/* =====================================================================
   MOTOR — decide en qué está cada alumno y qué le conviene hacer
   ===================================================================== */
const COLS = ['min', 'esp', 'ideal'];
/* Link ?llamada: solo los primeros dos videos (arpegios base) y la animación de cuerdas, con el doc de Previa técnica */
const PASOS_LLAMADA = ['p2', 'p3', 'p3c', 'p4', 'llt1', 'llfin', 'llt2'];
if (!new URLSearchParams(location.search).has('llamada')) PROGRAMA.pasos = PROGRAMA.pasos.filter(p => !p.soloLlamada);
/* Links de entrenamiento gratuito, sin usuario: ?gratis (unidades rítmicas) y ?gratis=intervalos.
   Abren solo sus pasos; el resto del programa se ve con candado.
   Cada uno se cierra cuando Andy lo apaga en gratis.json ("ritmo": false) o, si tiene «hasta», al terminar ese día (hora de Buenos Aires). */
const GRATIS = {
  ritmo: { pasos: ['r7'], hasta: '2026-12-14', modulos: '3', nombre: 'Unidades rítmicas', tema: 'unidades rítmicas', envio: 'mi impro con unidades rítmicas' },
  intervalos: { pasos: ['p2', 'p3', 'p3c', 'p4'], modulos: '0', nombre: 'Intervalos por posición', tema: 'intervalos por posición', envio: 'mi video de intervalos' },
};
const GRATIS_TIPO = (() => { const q = new URLSearchParams(location.search); if (!q.has('gratis')) return null; const t = (q.get('gratis') || '').toLowerCase().replace(/[^a-z]/g, ''); return GRATIS[t] ? t : 'ritmo'; })();
const GR = GRATIS_TIPO ? GRATIS[GRATIS_TIPO] : null;
const PASOS_GRATIS = GR ? GR.pasos : [];
const gratisVencido = () => !!(GR && GR.hasta && Date.now() > new Date(GR.hasta + 'T23:59:59-03:00').getTime());
const PASOS_TODOS = PROGRAMA.pasos.slice();   // para mostrar con candado lo que hay en el programa
if (GR) {
  PROGRAMA.pasos = PROGRAMA.pasos.filter(p => PASOS_GRATIS.includes(p.id));
  for (const k in PROGRAMA.esperado) for (const c of ['min', 'esp', 'ideal']) if (PROGRAMA.esperado[k][c]) PROGRAMA.esperado[k][c] = PROGRAMA.esperado[k][c].filter(id => PASOS_GRATIS.includes(id));
}
if (new URLSearchParams(location.search).has('llamada')) {
  PROGRAMA.pasos = PROGRAMA.pasos.filter(p => PASOS_LLAMADA.includes(p.id));
  for (const k in PROGRAMA.esperado) for (const c of COLS) if (PROGRAMA.esperado[k][c]) PROGRAMA.esperado[k][c] = PROGRAMA.esperado[k][c].filter(id => PASOS_LLAMADA.includes(id));
}
const ORDEN = PROGRAMA.pasos.map(p => p.id);
const PASO = Object.fromEntries(PROGRAMA.pasos.map(p => [p.id, p]));
const MAX_K = PROGRAMA.clases + 1; // 5 = módulo 2

function requeridos(k, col) {
  const s = new Set();
  for (let j = 1; j <= Math.min(k, MAX_K); j++) {
    for (let c = 0; c <= col; c++) (PROGRAMA.esperado[j]?.[COLS[c]] || []).forEach(id => s.add(id));
  }
  return ORDEN.filter(id => s.has(id));
}

/* Módulos: 0 = antes de la clase 1, 1 = enlaces/anticipaciones/superposiciones, 2 = ADN del Jazz,
   3 = entrenamiento rítmico, 4 = Curva del Solo.
   st.modulos guarda los habilitados ('0', '01', '012'). Vacío = alumno de antes: todo habilitado. */
const MODULO_DE = { pre: 0, enlaces: 1, antic: 1, super: 1, m2: 2, ritmo: 3, curva: 4 };
const MODULOS = [
  { n: 0, titulo: 'Módulo 0', sub: 'Antes de la primera clase', nombre: 'Antes de la primera clase', color: '#E883AE' },
  { n: 1, titulo: 'Módulo 1', sub: 'Enlaces, anticipaciones y superposiciones', nombre: 'Cambios de acorde', color: '#5D7BB6' },
  { n: 2, titulo: 'Módulo 2', sub: 'ADN del Jazz', nombre: 'ADN del Jazz', color: '#5BC8D9' },
  { n: 3, titulo: 'Módulo 3', sub: 'Entrenamiento rítmico', nombre: 'Entrenamiento rítmico', color: '#5BD49A' },
  { n: 4, titulo: 'Módulo 4', sub: 'Curva del Solo', nombre: 'Curva del Solo', color: '#C7A6F2' },
];
const sinModulos = st => st.modulos === undefined || st.modulos === null || st.modulos === '';
// En la vista de prueba del panel se ve todo abierto
const moduloHabilitado = (st, n) => (typeof modo !== 'undefined' && modo === 'admin-prueba' && !(typeof esLlamada !== 'undefined' && esLlamada) && !(typeof esGratis !== 'undefined' && esGratis)) || sinModulos(st) || String(st.modulos).includes(String(n));
const pasoHabilitado = (st, id) => moduloHabilitado(st, MODULO_DE[PASO[id].etapa]);

const hecho = (st, id) => !!(st.prog[id] && st.prog[id].hecho && st.prog[id].como !== 'cuesta');
const tocado = (st, id) => !!(st.prog[id] && st.prog[id].hecho);

function diasDesde(fecha) {
  if (!fecha) return 0;
  const d0 = new Date(fecha + 'T12:00:00');
  const hoy = new Date(); hoy.setHours(12, 0, 0, 0);
  return Math.max(0, Math.round((hoy - d0) / 86400000));
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* Sin número de clase ni «Vas bien / Hay que meterle» (Andy lo pidió sacar, nov 2026): solo queda la pausa. */
function estado(st) {
  return { tipo: st.pausa ? 'pausa' : 'normal' };
}

/* Recomendaciones: el primero es el recomendado, el resto son alternativas */
function recomendaciones(st, n = 3) {
  const e = estado(st);
  const out = []; const ya = new Set();
  const push = (id, motivo) => { if (!ya.has(id) && PASO[id] && pasoHabilitado(st, id)) { ya.add(id); out.push({ id, motivo }); } };
  // primero lo que marcó que le cuesta, después lo que sigue en orden
  ORDEN.filter(id => st.prog[id]?.como === 'cuesta').forEach(id => push(id, 'seguir'));
  ORDEN.filter(id => !hecho(st, id) && !PASO[id].opcional).forEach(id => push(id, 'falta'));
  return { e, lista: out.slice(0, n) };
}

/* Posición en el mapa: 0 = inicio, 1..4 = listo para la clase N, 5 = módulo 2 */
function posicion(st) {
  const col = clamp((st.nivel || 2) - 1, 0, 2);
  let base = 0;
  for (let i = 1; i <= MAX_K; i++) {
    if (requeridos(i, col).every(id => hecho(st, id))) base = i; else break;
  }
  if (base >= MAX_K) return MAX_K;
  const prev = new Set(requeridos(base, col));
  const sig = requeridos(base + 1, col).filter(id => !prev.has(id));
  const f = sig.length ? sig.filter(id => hecho(st, id)).length / sig.length : 0;
  return base + f * 0.85;
}

/* Mensaje de WhatsApp en el estilo de Andy */
/* Mensaje corto para WhatsApp: (si viene de un video) lugar para la devolución + solo el paso que sigue */
function mensajeWhatsApp(st, link, pasoVideo) {
  const { e, lista } = recomendaciones(st, 3);
  const nombre = (st.nombre || '').split(' ')[0];
  const limpio = t => String(t || '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1: $2')
    .replace(/^# (.+)$/gm, '*$1*').replace(/\*\*(.+?)\*\*/g, '*$1*');   // al estilo WhatsApp
  let txt = pasoVideo && PASO[pasoVideo] ? `${nombre}! Ya vi tu video de «${PASO[pasoVideo].titulo}».\n\n\n\n` : `${nombre}! `;
  const extra = (st.extras || []).find(x => !x.hecho);
  const r = lista.find(x => x.id !== pasoVideo || x.motivo === 'seguir');
  if (extra) txt += `Lo que sigue: ${extra.titulo}${extra.detalle ? '\n' + extra.detalle : ''}`;
  else if (r) {
    const p = PASO[r.id];
    txt += `${r.motivo === 'seguir' ? 'Seguimos con' : 'Lo que sigue'}: ${p.titulo}\n${limpio(p.detalle)}`;
    if (p.entrega) txt += `\n\nCuando lo tengas, mandame ${p.envia || 'el ' + p.entrega} ${p.entrega === 'audio' ? '🎧' : '📹'}`;
  } else txt += 'Ya tenés todo lo que hay por ahora 🙌';
  if (st.nota) txt += '\n\n' + st.nota;
  if (link) txt += `\n\nEn el aula tenés el paso con el video: ${link}`;
  return txt;
}

if (typeof module !== 'undefined') module.exports = { requeridos, estado, recomendaciones, posicion, mensajeWhatsApp, PROGRAMA };
