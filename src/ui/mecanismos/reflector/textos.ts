import type { Alcance, LecturaPoste } from '../../../game/puzzles';

/**
 * Textos del panel del reflector (T58). Puros: se prueban sin navegador.
 *
 * La máquina nunca dice «incorrecto»: cuenta lo que se ve. Cuánto mide cada sombra, dónde
 * cae su punta frente al sensor y hasta qué altura subió el gancho.
 */

/** Metros como se escriben en Colombia: «2 m», «1,5 m», «10,7 m». */
export function metros(n: number): string {
  const redondo = Math.round(n * 10) / 10;
  return `${Number.isInteger(redondo) ? String(redondo) : redondo.toFixed(1).replace('.', ',')} m`;
}

/** «Poste de 2 m». */
export const nombrePoste = (altura: number): string => `Poste de ${metros(altura)}`;

/** Lo que se ve de un poste con la luz actual. */
export function textoPoste(l: LecturaPoste): string {
  const base = `${nombrePoste(l.altura)}: su sombra mide ${metros(l.sombra)}.`;
  if (l.alcance === null || l.distancia === null) return base;
  const sensor = `del sensor, que está a ${metros(l.distancia)}`;
  switch (l.alcance) {
    case 'toca':
      return `${base} La punta toca el sensor y suena.`;
    case 'corta':
      return `${base} La punta se queda antes ${sensor}.`;
    case 'larga':
      return `${base} La punta pasa de largo ${sensor}.`;
  }
}

/**
 * Largo de la cinta métrica del piso, en metros (correcciones del 5 dic, tarde): empieza en 0
 * justo debajo del marcador y llega casi a la pared sur. La cinta 3D mide lo mismo.
 */
export const LARGO_CINTA = 9;

/** Dónde cae la sombra del marcador en la cinta métrica del piso. */
export function textoMarcador(sombra: number): string {
  if (sombra > LARGO_CINTA) {
    return `Marcador: su sombra mide ${metros(sombra)} y pasa del final de la cinta, que llega a ${metros(LARGO_CINTA)}.`;
  }
  return `Marcador: su sombra llega hasta los ${metros(sombra)} de la cinta del piso.`;
}

/** Lo que dice el control del gancho: «Altura del gancho». */
export const ETIQUETA_GANCHO = 'Altura del gancho';

/**
 * Lo que pasó al subir el gancho (correcciones del 5 dic, tarde): hasta qué altura subió y
 * dónde quedó el marcador frente a él, sin decir cuánto faltó.
 */
export function textoGancho(altura: number, alcance: Alcance): string {
  const subio = `El gancho subió hasta ${metros(altura)}`;
  switch (alcance) {
    case 'toca':
      return `${subio} y enganchó el sello del marcador.`;
    case 'corta':
      return `${subio}. El marcador está más arriba.`;
    case 'larga':
      return `${subio}. El marcador está más abajo: el gancho pasó de largo.`;
  }
}

/** Nombre del sensor de un poste, para su indicador. */
export const nombreSensor = (altura: number): string => `Sensor del poste de ${metros(altura)}`;
