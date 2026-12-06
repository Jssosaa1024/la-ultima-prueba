/**
 * «Ver parejas» de la sala 5 (T70): todas las formas de sacar dos fichas de la urna. Puro, para
 * probarlo.
 *
 * Es una herramienta del jugador para mirar qué pasa con su urna: no cuenta como intento ni
 * decide si la etapa está resuelta (eso lo hacen las reglas de `game/puzzles/urna.ts`).
 * Correcciones del 5 dic (tarde): el simulador de 100 extracciones se quitó porque confundía
 * al estudiante; queda solo esta herramienta.
 */

/** Una pareja de fichas: cada ficha es azul (`a`) o amarilla (`m`). */
export type Pareja = readonly ['a' | 'm', 'a' | 'm'];

/**
 * Todas las parejas que se pueden sacar de la urna, cada una una sola vez: es lo que dibuja
 * «ver parejas». Primero las del mismo color y después las de distinto color.
 */
export function listaDeParejas(
  azules: number,
  amarillas: number,
): { iguales: Pareja[]; distintas: Pareja[] } {
  const fichas: ('a' | 'm')[] = [
    ...Array.from({ length: azules }, () => 'a' as const),
    ...Array.from({ length: amarillas }, () => 'm' as const),
  ];
  const iguales: Pareja[] = [];
  const distintas: Pareja[] = [];
  for (let i = 0; i < fichas.length; i++) {
    for (let j = i + 1; j < fichas.length; j++) {
      const a = fichas[i];
      const b = fichas[j];
      if (!a || !b) continue;
      (a === b ? iguales : distintas).push([a, b]);
    }
  }
  return { iguales, distintas };
}
