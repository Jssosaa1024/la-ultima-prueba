import { describe, expect, it } from 'vitest';
import type { PuzzleDe } from '../../src/content/esquema';
import { PUZZLES } from '../../src/content/puzzles';
import { parejas } from '../../src/game/puzzles';
import { listaDeParejas } from '../../src/ui/mecanismos/urna/parejas';
import { textoRespuesta, textoUrna } from '../../src/ui/mecanismos/urna/textos';

// T70: «ver parejas» y lo que dice la caja fuerte de la sala 5. El simulador de 100
// extracciones se quitó en las correcciones del 5 dic (tarde): confundía al estudiante.

const urna = PUZZLES[4] as PuzzleDe<'urna'>;
const [presentar, torcer, dominar] = urna.etapas.map((e) => e.exito);
if (!presentar || !torcer || !dominar) throw new Error('faltan etapas de la urna');

describe('ver parejas', () => {
  it('lista cada pareja una vez, y cuenta lo mismo que las reglas del juego', () => {
    for (const [a, m] of [
      [0, 0],
      [1, 0],
      [3, 0],
      [2, 2],
      [3, 1],
      [6, 3],
      [10, 10],
    ] as const) {
      const lista = listaDeParejas(a, m);
      const reglas = parejas(a, m);
      expect(lista.iguales, `${a} y ${m}`).toHaveLength(reglas.iguales);
      expect(lista.distintas, `${a} y ${m}`).toHaveLength(reglas.distintas);
    }
  });

  it('las iguales son del mismo color y las distintas, una de cada uno', () => {
    const { iguales, distintas } = listaDeParejas(3, 1);
    expect(iguales).toEqual([
      ['a', 'a'],
      ['a', 'a'],
      ['a', 'a'],
    ]);
    expect(distintas).toEqual([
      ['a', 'm'],
      ['a', 'm'],
      ['a', 'm'],
    ]);
  });
});

describe('textos del panel de la urna', () => {
  it('describe la urna para el lector de pantalla', () => {
    expect(textoUrna({ azules: 0, amarillas: 0 })).toBe('La urna está vacía.');
    expect(textoUrna({ azules: 1, amarillas: 0 })).toBe('En la urna hay 1 ficha azul.');
    expect(textoUrna({ azules: 3, amarillas: 1 })).toBe(
      'En la urna hay 3 fichas azules y 1 ficha amarilla.',
    );
  });

  it('la caja fuerte cuenta lo que hizo, sin decir «incorrecto»', () => {
    const casos = [
      textoRespuesta({ azules: 0, amarillas: 0 }, presentar, false),
      textoRespuesta({ azules: 2, amarillas: 0 }, presentar, false),
      textoRespuesta({ azules: 2, amarillas: 1 }, presentar, false),
      textoRespuesta({ azules: 2, amarillas: 2 }, torcer, false),
      textoRespuesta({ azules: 4, amarillas: 0 }, torcer, false),
      textoRespuesta({ azules: 5, amarillas: 4 }, dominar, false),
    ];
    for (const frases of casos) {
      const texto = frases.join(' ');
      expect(texto).not.toMatch(/incorrect|error|mal\b|equivoca|fall/i);
      expect(texto).toMatch(/caja/);
    }
  });

  it('con otra cantidad de fichas, dice cuántas contó y cuántas pide la placa', () => {
    const frases = textoRespuesta({ azules: 2, amarillas: 0 }, presentar, false);
    expect(frases[0]).toBe('La caja fuerte contó 2 fichas en la urna. La placa pide 3.');
    expect(frases[1]).toBe('Revisó todas las parejas: 1 del mismo color y 0 de distinto color.');
    expect(frases[2]).toMatch(/No es la cantidad de fichas de la placa/);
  });

  it('con 2 y 2 en la etapa «torcer», muestra que La Voz gana más veces', () => {
    const frases = textoRespuesta({ azules: 2, amarillas: 2 }, torcer, false);
    expect(frases[1]).toBe('Revisó todas las parejas: 2 del mismo color y 4 de distinto color.');
    expect(frases[2]).toMatch(/La Voz gana más veces que tú/);
  });

  it('con 4 del mismo color en un juego que debía ser justo, gana más el jugador', () => {
    expect(textoRespuesta({ azules: 4, amarillas: 0 }, torcer, false)[2]).toMatch(
      /ganas tú más veces que La Voz/,
    );
  });

  it('en «que ganes siempre», una ficha de otro color deja ganar a La Voz', () => {
    expect(textoRespuesta({ azules: 2, amarillas: 1 }, presentar, false)[2]).toMatch(
      /a veces gana La Voz/,
    );
  });

  it('al resolver, la caja se abre', () => {
    const frases = textoRespuesta({ azules: 6, amarillas: 3 }, dominar, true);
    expect(frases[1]).toBe('Revisó todas las parejas: 18 del mismo color y 18 de distinto color.');
    expect(frases[2]).toMatch(/se abrió/);
  });
});

describe('sin simulador (correcciones del 5 dic, tarde)', () => {
  it('ni las pistas, ni el cuaderno, ni las etapas, ni los encargos lo mencionan', () => {
    const textos = [
      ...urna.pistas.map((p) => p.texto),
      urna.cuaderno.concepto,
      urna.cuaderno.texto,
      urna.concepto,
      ...urna.etapas.flatMap((e) => [e.situacion, e.aja]),
      ...Object.values(urna.pista_por_jugador).map((p) => p.texto),
    ];
    for (const t of textos) expect(t).not.toMatch(/simula|100 veces|de 100/i);
    expect(Object.values(urna.pista_por_jugador).map((p) => p.objeto)).not.toContain(
      's5-simulador',
    );
  });
});
