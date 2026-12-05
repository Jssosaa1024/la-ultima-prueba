/**
 * Reloj de la partida (T25): 40 minutos activos con pausa en solitario; en grupo, menos
 * (`duracionParaJugadores`, correcciones del 5 de diciembre de 2026).
 *
 * No tiene ticks: guarda cuánto quedaba en el instante `desde` y si estaba en pausa, igual
 * que el evento `reloj` del protocolo cooperativo y el signal `reloj` de
 * `src/signals/partida.ts`. Quien lo usa pasa la hora actual (`ahora`, en ms de un reloj
 * monótono como `performance.now()`), así que todo se prueba sin esperar.
 */

/** 40 minutos activos: la partida en solitario. */
export const DURACION_MS = 40 * 60 * 1000;

const MINUTO_MS = 60 * 1000;

/**
 * Minutos de reloj según cuántos jugadores empiezan la partida (decisión de Alex, 5 de
 * diciembre de 2026): en grupo se reparten el trabajo, así que tienen menos tiempo.
 */
export const MINUTOS_POR_JUGADORES: Readonly<Record<1 | 2 | 3 | 4, number>> = {
  1: 40,
  2: 25,
  3: 20,
  4: 15,
};

/**
 * Duración del reloj, en ms, para `jugadores` al arrancar. Se fija una sola vez, al empezar: si
 * después alguien se va o se reconecta, no cambia. Menos de 1 cuenta como 1 y más de 4 como 4.
 */
export function duracionParaJugadores(jugadores: number): number {
  const n = Number.isFinite(jugadores) ? Math.min(4, Math.max(1, Math.floor(jugadores))) : 1;
  return MINUTOS_POR_JUGADORES[n as 1 | 2 | 3 | 4] * MINUTO_MS;
}

/**
 * La historia (`docs/historia.md`): el archivo se borra siempre a las 00:40. En solitario la
 * noche empieza a las 23:59; en grupo, cuando faltan justo los minutos del reloj (00:15, 00:20
 * o 00:25). Minutos desde la medianoche del miércoles (23:59 = −1).
 */
export const BORRADO_MIN = 40;

/** Minuto de la noche en que empieza una partida de esta duración (−1 = 23:59). */
export function inicioDeLaNoche(duracionMs: number): number {
  if (duracionMs >= DURACION_MS) return -1;
  return BORRADO_MIN - Math.round(duracionMs / MINUTO_MS);
}

/** Un minuto de la noche (−1 = 23:59) en reloj de 24 horas: «23:59», «00:15». */
export function horaDeLaNoche(minuto: number): string {
  const m = ((Math.floor(minuto) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export interface Reloj {
  /** Milisegundos que quedaban en el instante `desde`. */
  restanteMs: number;
  pausado: boolean;
  /** Instante (ms) en que se tomó `restanteMs`. */
  desde: number;
}

/** Reloj nuevo, en pausa y con los 40 minutos completos. */
export function crearReloj(duracionMs = DURACION_MS, ahora = 0): Reloj {
  return { restanteMs: Math.max(0, duracionMs), pausado: true, desde: ahora };
}

/** Milisegundos que quedan en el instante `ahora`, nunca negativos. */
export function restante(r: Reloj, ahora: number): number {
  const ms = r.pausado ? r.restanteMs : r.restanteMs - Math.max(0, ahora - r.desde);
  return Math.max(0, ms);
}

/** Milisegundos activos ya jugados en el instante `ahora`. */
export function transcurrido(r: Reloj, ahora: number, duracionMs = DURACION_MS): number {
  return Math.max(0, duracionMs - restante(r, ahora));
}

export const agotado = (r: Reloj, ahora: number): boolean => restante(r, ahora) === 0;

/** Pausa el reloj y congela lo que queda. Si ya estaba en pausa, lo devuelve igual. */
export function pausar(r: Reloj, ahora: number): Reloj {
  if (r.pausado) return r;
  return { restanteMs: restante(r, ahora), pausado: true, desde: ahora };
}

/** Arranca o reanuda el reloj. Si ya corría o se agotó, lo devuelve igual. */
export function reanudar(r: Reloj, ahora: number): Reloj {
  if (!r.pausado || r.restanteMs === 0) return r;
  return { ...r, pausado: false, desde: ahora };
}

/**
 * Lo que queda, en minutos y segundos para mostrar (`mm:ss`). Redondea hacia arriba para
 * que «00:00» solo aparezca cuando de verdad se acabó el tiempo.
 */
export function formatoRestante(r: Reloj, ahora: number): string {
  const s = Math.ceil(restante(r, ahora) / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
