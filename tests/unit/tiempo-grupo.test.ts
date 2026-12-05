import { afterEach, describe, expect, it } from 'vitest';
import { duracionDeFoto } from '../../src/game/coop/replica';
import { rangoDuracion } from '../../src/game/analitica';
import {
  BORRADO_MIN,
  DURACION_MS,
  duracionParaJugadores,
  horaDeLaNoche,
  inicioDeLaNoche,
  restante,
} from '../../src/game/reloj';
import type { ClienteCoop } from '../../src/net/cliente';
import type { ClienteMemoria } from '../../src/net/memoria';
import { duracion, reiniciarPartida } from '../../src/signals/partida';
import { textoTiempoGrupo } from '../../src/ui/coop/textos';
import { horaDeCierre } from '../../src/ui/finales/textos';
import { mesa, type Mesa } from './coop-mesa';

/**
 * Correcciones del 5 de diciembre de 2026 (sesión B): el reloj depende de cuántos jugadores
 * empiezan. Solo, 40 minutos; en grupo, 25 con 2, 20 con 3 y 15 con 4. Se fija al arrancar y no
 * cambia si alguien se va o se reconecta. El archivo se borra siempre a las 00:40: en grupo la
 * noche empieza más tarde y el acta cuenta la hora desde ahí.
 */

const MIN = 60_000;
const red = (c: ClienteCoop) => c.t as ClienteMemoria;

/** Jugadores, minutos de reloj y hora en que empieza la noche. */
const CASOS = [
  [1, 40, '23:59'],
  [2, 25, '00:15'],
  [3, 20, '00:20'],
  [4, 15, '00:25'],
] as const;

async function empezar(m: Mesa): Promise<void> {
  for (const c of m.clientes) await m.hacer(c, { t: 'listo', p: { listo: true } });
  expect(m.clientes.every((c) => c.foto?.fase === 'jugando')).toBe(true);
}

afterEach(() => reiniciarPartida());

describe.each(CASOS)('con %i jugador(es)', (n, minutos, entran) => {
  it(`el reloj es de ${minutos} minutos y la noche empieza a las ${entran}`, () => {
    expect(duracionParaJugadores(n)).toBe(minutos * MIN);
    expect(horaDeLaNoche(inicioDeLaNoche(minutos * MIN))).toBe(entran);
  });

  it('el acta cuenta la hora desde que empezó la noche y el borrado es a las 00:40', () => {
    const d = duracionParaJugadores(n);
    expect(horaDeCierre('el_legado', 0, d)).toBe(entran);
    // Termina justo antes de que se acabe el reloj: el último minuto antes del borrado (en
    // solitario, las 00:38, porque la noche empieza a las 23:59, como antes).
    expect(horaDeCierre('justo_a_tiempo', d - 1, d)).toBe(n === 1 ? '00:38' : '00:39');
    expect(horaDeCierre('justo_a_tiempo', 10 * MIN, d)).toBe(
      horaDeLaNoche(inicioDeLaNoche(d) + 10),
    );
    expect(horaDeCierre('tiempo_cumplido', d, d)).toBe('00:40');
    // Nada pasa de la hora del borrado, aunque llegue un «usado» mayor.
    expect(horaDeCierre('pedir_ayuda', d + 10 * MIN, d)).toBe(n === 1 ? '00:39' : '00:40');
  });

  it('la sala de espera dice cuánto tiempo tendrá el grupo', () => {
    if (n === 1) {
      expect(textoTiempoGrupo(1)).toBe(
        'En grupo hay menos tiempo: 25 minutos con 2 jugadores, 20 con 3 y 15 con 4.',
      );
      return;
    }
    expect(textoTiempoGrupo(n)).toBe(
      `Si empiezan ${n}, tendrán ${minutos} minutos: entran a las ${entran} y el archivo se borra a las 00:40.`,
    );
  });
});

describe('duración del reloj', () => {
  it('fuera de 1 a 4 jugadores se queda en los extremos', () => {
    expect(duracionParaJugadores(0)).toBe(40 * MIN);
    expect(duracionParaJugadores(Number.NaN)).toBe(40 * MIN);
    expect(duracionParaJugadores(7)).toBe(15 * MIN);
    expect(duracionParaJugadores(2.9)).toBe(25 * MIN);
  });

  it('el borrado es a las 00:40 y la hora da la vuelta a la medianoche', () => {
    expect(horaDeLaNoche(BORRADO_MIN)).toBe('00:40');
    expect(horaDeLaNoche(-1)).toBe('23:59');
    expect(horaDeLaNoche(0)).toBe('00:00');
    expect(inicioDeLaNoche(DURACION_MS)).toBe(-1);
  });

  it('en la espera la foto vale 40 minutos; al jugar, según el orden fijo', () => {
    expect(duracionDeFoto({ fase: 'espera', orden: ['a', 'b', 'c'] })).toBe(40 * MIN);
    expect(duracionDeFoto({ fase: 'jugando', orden: ['a', 'b'] })).toBe(25 * MIN);
    expect(duracionDeFoto({ fase: 'final', orden: ['a', 'b', 'c', 'd'] })).toBe(15 * MIN);
  });

  it('volver al menú deja la duración en 40 minutos para la próxima partida sola', () => {
    duracion.value = 15 * MIN;
    reiniciarPartida();
    expect(duracion.value).toBe(DURACION_MS);
  });

  it('los rangos de la analítica siguen sirviendo con el reloj corto', () => {
    expect(rangoDuracion(15 * MIN)).toBe('10-20');
    expect(rangoDuracion(25 * MIN)).toBe('20-30');
  });
});

describe.each([2, 3, 4])('anfitrión con %i jugadores', (n) => {
  const minutos = duracionParaJugadores(n) / MIN;

  it(`arranca con ${minutos} minutos y se agota justo ahí`, async () => {
    const m = await mesa(n, { retrasoMs: 0 });
    await empezar(m);
    const inicio = m.eventos.find((e) => e.t === 'inicio');
    expect(inicio?.p).toMatchObject({ restante_ms: minutos * MIN });
    expect(m.host.anfitrion?.sesion.duracionMs).toBe(minutos * MIN);
    for (const c of m.clientes)
      expect(duracionDeFoto(c.foto ?? { fase: 'espera', orden: [] })).toBe(minutos * MIN);

    m.avanzar(minutos * MIN - 2000);
    expect(m.clientes.every((c) => c.foto?.fase === 'jugando')).toBe(true);
    m.avanzar(3000);
    expect(m.clientes.every((c) => c.foto?.final === 'tiempo_cumplido')).toBe(true);
  });
});

describe('el tiempo no cambia después de arrancar', () => {
  it('si alguien se va y vuelve, el grupo de 3 sigue con 20 minutos', async () => {
    const m = await mesa(3, { retrasoMs: 0 });
    await empezar(m);
    const tercero = m.clientes[2] as ClienteCoop;
    red(tercero).desconectar();
    m.red.vaciar();
    m.avanzar(10_000);
    // Ahora hay 2 conectados, pero el reloj no pasa a 25 minutos.
    expect(m.host.anfitrion?.sesion.duracionMs).toBe(20 * MIN);
    const sesion = m.host.anfitrion?.sesion;
    expect(sesion && restante(sesion.reloj, m.red.ahora)).toBe(20 * MIN - 10_000);
    await tercero.reconectar();
    m.red.vaciar();
    expect(duracionDeFoto(tercero.foto ?? { fase: 'espera', orden: [] })).toBe(20 * MIN);
    expect(tercero.foto?.reloj.restante_ms).toBeLessThanOrEqual(20 * MIN - 10_000);
    m.avanzar(20 * MIN - 10_000 + 1000);
    expect(m.clientes.every((c) => c.foto?.final === 'tiempo_cumplido')).toBe(true);
  });

  it('un nuevo anfitrión (T90) conserva los 15 minutos del grupo de 4', async () => {
    const m = await mesa(4, { retrasoMs: 0 });
    await empezar(m);
    const [viejo, sucesor] = m.clientes as [ClienteCoop, ClienteCoop];
    m.avanzar(60_000);
    red(viejo).desconectar();
    m.red.vaciar();
    m.avanzar(10_000);
    expect(sucesor.anfitrion?.sesion.duracionMs).toBe(15 * MIN);
    const queda = sucesor.foto?.reloj.restante_ms ?? 0;
    // La última foto que tenía el sucesor (el reloj de la foto no anda entre una y otra).
    expect(queda).toBeLessThanOrEqual(14 * MIN);
    expect(queda).toBeGreaterThan(13 * MIN);
  });

  it('quien se une a la espera cambia el tiempo que se anuncia; al empezar queda fijo', async () => {
    const m = await mesa(2, { retrasoMs: 0 });
    expect(duracionDeFoto(m.host.foto ?? { fase: 'espera', orden: [] })).toBe(40 * MIN);
    await empezar(m);
    expect(m.host.anfitrion?.sesion.duracionMs).toBe(25 * MIN);
  });
});
