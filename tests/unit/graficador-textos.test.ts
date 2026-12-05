import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EtapaDe, PuzzleDe } from '../../src/content/esquema';
import { PUZZLES } from '../../src/content/puzzles';
import { EJE_S } from '../../src/ui/mecanismos/tanques/corrida';
import {
  ALTO,
  ANCHO,
  LETRA,
  cabe,
  cajaDe,
  disenoGraficador,
  seCruzan,
  type DatosGraficador,
} from '../../src/ui/mecanismos/tanques/diseno-graficador';

// Correcciones del 5 dic (sesión C): en el graficador de la sala 2 ningún texto se cruza con
// otro ni se sale del dibujo. La prueba e2e (capturas-5dic.spec.ts) lo revisa también con las
// cajas reales del navegador en 740×360, 915×412 y escritorio.

const puzzle = PUZZLES.find((p): p is PuzzleDe<'tanques'> => p.mecanismo === 'tanques');
if (!puzzle) throw new Error('falta el puzzle de los tanques');

const datosDe = (etapa: EtapaDe<'tanques'>, conAyer: boolean): DatosGraficador => ({
  alto: etapa.controles.altura_cm,
  campana: etapa.exito.campana_s,
  linea: etapa.exito.objetivo.tipo === 'linea' ? etapa.exito.objetivo.nivel : null,
  ayer: conAyer ? (etapa.estado_inicial.b?.registro ?? []) : [],
});

/** Las tres etapas, con y sin la hoja de ayer, y cada segundo posible de la campana. */
const casos: { nombre: string; datos: DatosGraficador }[] = [
  ...puzzle.etapas.flatMap((etapa, i) => [
    { nombre: `etapa ${i + 1}`, datos: datosDe(etapa, false) },
    { nombre: `etapa ${i + 1} con la hoja de ayer`, datos: datosDe(etapa, true) },
  ]),
  ...Array.from({ length: EJE_S + 1 }, (_, campana) => ({
    nombre: `campana a los ${campana} s, línea roja a 30 cm y la hoja de ayer`,
    datos: {
      alto: 60,
      campana,
      linea: 30,
      ayer: [
        { t: 2, nivel: 44 },
        { t: 6, nivel: 36 },
      ],
    },
  })),
];

describe('graficador de los tanques: los textos', () => {
  it.each(casos)('$nombre: ninguno se sale del dibujo ni se cruza con otro', ({ datos }) => {
    const { textos } = disenoGraficador(datos);
    for (const t of textos) expect(cabe(cajaDe(t)), `«${t.texto}» se sale`).toBe(true);
    for (const [i, a] of textos.entries()) {
      for (const b of textos.slice(i + 1)) {
        expect(seCruzan(cajaDe(a), cajaDe(b)), `«${a.texto}» y «${b.texto}» se cruzan`).toBe(false);
      }
    }
  });

  it('están todos: alturas, segundos, unidad, campana, línea roja y marcas de ayer', () => {
    const primera = casos[0]?.datos;
    const ultima = casos.at(-1)?.datos;
    if (!primera || !ultima) throw new Error('sin casos');
    const dichos = disenoGraficador(primera).textos.map((t) => t.texto);
    expect(dichos).toEqual(expect.arrayContaining(['0', '60', '0 s', '15 s', 'cm', 'campana']));
    const conTodo = disenoGraficador(ultima).textos.map((t) => t.texto);
    expect(conTodo.filter((t) => t === 'ayer')).toHaveLength(2);
    expect(conTodo).toContain('línea roja');
  });

  it('la letra de tanques.css es la misma con la que se calcula el lugar de cada texto', () => {
    const css = readFileSync('src/ui/mecanismos/tanques/tanques.css', 'utf8');
    const tamanos = [
      ...css.matchAll(/\.graficador-(?:numero|rotulo)[^{]*\{[^}]*font-size:\s*(\d+)px/g),
    ];
    expect(tamanos.length).toBeGreaterThan(0);
    for (const m of tamanos) expect(Number(m[1])).toBe(LETRA);
  });

  it('en la columna más angosta (740×360) la letra se ve a 14 px o más', () => {
    // La columna mide el 35 % de 740 px, menos su borde (3 px) y su relleno (12 px a cada lado).
    const anchoSvg = 740 * 0.35 - 3 - 24;
    expect((LETRA * anchoSvg) / ANCHO).toBeGreaterThanOrEqual(14);
    expect(ALTO).toBeLessThan(ANCHO);
  });
});
