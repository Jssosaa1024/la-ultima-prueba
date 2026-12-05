import { EJE_S } from './corrida';

/**
 * Dónde va cada texto del graficador de los tanques (correcciones del 5 dic, sesión C). Puro:
 * se prueba sin navegador que ningún texto se cruce con otro ni se salga del dibujo.
 *
 * El graficador es un SVG que se escala al ancho de la columna: todo se mide en unidades del
 * viewBox, así que lo que no se cruza en 740×360 tampoco se cruza en una pantalla más ancha ni
 * en escritorio. La letra va a 20 unidades: en la columna más angosta (740×360) se ve a 14 px
 * o más.
 */

export const ANCHO = 320;
export const ALTO = 214;
/** Tamaño de la letra, en unidades del viewBox (`font-size` en tanques.css). */
export const LETRA = 20;
const IZQ = 34;
const DER = 12;
const ARRIBA = 14;
const ABAJO = 28;
/** Aire mínimo entre dos textos y contra el borde del dibujo. */
export const AIRE = 2;

export type Ancla = 'start' | 'middle' | 'end';

export interface Texto {
  clave: string;
  texto: string;
  x: number;
  /** La línea base del texto. */
  y: number;
  ancla: Ancla;
  /** `numero` (ejes) o `rotulo` (campana, línea roja, ayer, unidad). */
  tipo: 'numero' | 'rotulo' | 'meta';
}

export interface Caja {
  izq: number;
  der: number;
  arriba: number;
  abajo: number;
}

export interface DatosGraficador {
  /** Altura de los tanques, en cm. */
  alto: number;
  /** Segundo en que suena la campana. */
  campana: number;
  /** Nivel de la línea roja, si la etapa la tiene. */
  linea: number | null;
  /** Marcas de la hoja de ayer. */
  ayer: readonly { t: number; nivel: number }[];
}

export interface Diseno {
  papel: Caja;
  x: (s: number) => number;
  y: (cm: number) => number;
  segundos: number[];
  alturas: number[];
  textos: Texto[];
}

/**
 * Lo que ocupa un texto a lo ancho, de sobra: en la letra del juego (Atkinson Hyperlegible)
 * ninguna cifra ni letra de los rótulos pasa de 0,6 de letra, y el espacio mide menos.
 */
export function anchoTexto(texto: string): number {
  return [...texto].length * 0.62 * LETRA;
}

/** La caja de un texto: de la parte más alta de las letras a la más baja. */
export function cajaDe(t: Pick<Texto, 'texto' | 'x' | 'y' | 'ancla'>): Caja {
  const ancho = anchoTexto(t.texto);
  const izq = t.ancla === 'start' ? t.x : t.ancla === 'end' ? t.x - ancho : t.x - ancho / 2;
  return { izq, der: izq + ancho, arriba: t.y - 0.95 * LETRA, abajo: t.y + 0.25 * LETRA };
}

export function seCruzan(a: Caja, b: Caja, aire = AIRE): boolean {
  return (
    a.izq < b.der + aire &&
    b.izq < a.der + aire &&
    a.arriba < b.abajo + aire &&
    b.arriba < a.abajo + aire
  );
}

export function cabe(c: Caja, aire = AIRE): boolean {
  return c.izq >= aire && c.arriba >= aire && c.der <= ANCHO - aire && c.abajo <= ALTO - aire;
}

export function disenoGraficador({ alto, campana, linea, ayer }: DatosGraficador): Diseno {
  const papel: Caja = { izq: IZQ, der: ANCHO - DER, arriba: ARRIBA, abajo: ALTO - ABAJO };
  const x = (s: number): number => IZQ + (s / EJE_S) * (papel.der - IZQ);
  const y = (cm: number): number => ARRIBA + (1 - cm / alto) * (papel.abajo - ARRIBA);
  const segundos = Array.from({ length: EJE_S / 5 + 1 }, (_, i) => i * 5);
  const alturas = Array.from({ length: Math.floor(alto / 20) + 1 }, (_, i) => i * 20);

  // Los números de los ejes van fijos: las alturas a la izquierda del papel y los segundos
  // debajo (el primero y el último, alineados hacia adentro para no salirse).
  const textos: Texto[] = [
    ...alturas.map((cm): Texto => ({
      clave: `h${cm}`,
      texto: `${cm}`,
      x: IZQ - 5,
      y: y(cm) + 0.35 * LETRA,
      ancla: 'end',
      tipo: 'numero',
    })),
    ...segundos.map((s, i): Texto => ({
      clave: `s${s}`,
      texto: `${s} s`,
      x: x(s),
      y: ALTO - 8,
      ancla: i === 0 ? 'start' : i === segundos.length - 1 ? 'end' : 'middle',
      tipo: 'numero',
    })),
  ];
  const ocupadas = textos.map(cajaDe);

  /** Pone un rótulo en el primer lugar donde cabe sin cruzarse con lo ya puesto. */
  const poner = (
    clave: string,
    texto: string,
    tipo: Texto['tipo'],
    lugares: readonly Pick<Texto, 'x' | 'y' | 'ancla'>[],
  ): void => {
    const libre =
      lugares.find((l) => {
        const c = cajaDe({ texto, ...l });
        return cabe(c) && !ocupadas.some((o) => seCruzan(o, c));
      }) ?? lugares[0];
    if (!libre) return;
    const t: Texto = { clave, texto, tipo, ...libre };
    textos.push(t);
    ocupadas.push(cajaDe(t));
  };

  // La unidad de las alturas, arriba a la izquierda dentro del papel.
  poner('cm', 'cm', 'rotulo', [
    { x: IZQ + 4, y: ARRIBA + LETRA, ancla: 'start' },
    { x: IZQ + 4, y: ARRIBA + 2 * LETRA, ancla: 'start' },
  ]);
  // Las marcas de ayer van pegadas a su punto: se ponen antes que los rótulos que se pueden mover.
  for (const m of ayer) {
    const xm = x(m.t);
    const ym = y(m.nivel);
    poner(`ayer${m.t}`, 'ayer', 'rotulo', [
      { x: xm + 7, y: ym - 5, ancla: 'start' },
      { x: xm - 7, y: ym - 5, ancla: 'end' },
      { x: xm + 7, y: ym + LETRA, ancla: 'start' },
      { x: xm - 7, y: ym + LETRA, ancla: 'end' },
    ]);
  }

  // La campana: junto a su línea, arriba y a la derecha si cabe; si no, a la izquierda, más
  // abajo o al pie del papel.
  const xc = x(campana);
  const filas = [1, 2, 3].map((n) => ARRIBA + n * LETRA).concat(papel.abajo - 8);
  poner(
    'campana',
    'campana',
    'rotulo',
    filas.flatMap((fila) => [
      { x: xc + 4, y: fila, ancla: 'start' as const },
      { x: xc - 4, y: fila, ancla: 'end' as const },
    ]),
  );
  if (linea !== null) {
    const yl = y(linea);
    poner('linea', 'línea roja', 'meta', [
      { x: IZQ + 4, y: yl - 4, ancla: 'start' },
      { x: IZQ + 4, y: yl + LETRA, ancla: 'start' },
      { x: papel.der - 4, y: yl - 4, ancla: 'end' },
      { x: papel.der - 4, y: yl + LETRA, ancla: 'end' },
    ]);
  }

  return { papel, x, y, segundos, alturas, textos };
}
