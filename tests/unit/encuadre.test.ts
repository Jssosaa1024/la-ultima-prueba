import { describe, expect, it } from 'vitest';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { salaPorId } from '../../src/content/salas';
import {
  cajasDe,
  crearEncuadre,
  DURACION_ENCUADRE_S,
  etapaEncuadrada,
  FRACCION_LIBRE,
  limitesDeSala,
  ORBITA_ELEVACION_MAX,
  ORBITA_GIRO_MAX,
  poseDeOrbita,
  poseDeVista,
  VISTAS,
  vistaDeMaquina,
} from '../../src/engine/jugador/encuadre';
import { esDobleToque } from '../../src/input/orbita';
import { construirSala } from '../../src/engine/salas/construir';

// Corrección del 25 de noviembre: con el panel de una máquina abierto, la cámara se acerca y la
// deja en los dos tercios izquierdos; al cerrarlo, vuelve. Con movimiento reducido, corte directo.

const DT = 1 / 60;

function camaraJugador(): PerspectiveCamera {
  const c = new PerspectiveCamera(70, 16 / 9, 0.05, 50);
  c.position.set(0, 1.6, 2);
  c.updateMatrixWorld();
  return c;
}

describe('vistaDeMaquina', () => {
  it('cada etapa tiene su vista; con la sala resuelta, la última', () => {
    expect(vistaDeMaquina('s3-gimnasio', 0)?.piezas).toContain('s3-postes');
    expect(vistaDeMaquina('s3-gimnasio', 1)?.piezas).toContain('s3-reflector');
    expect(vistaDeMaquina('s3-gimnasio', 2)?.piezas).toContain('s3-polea');
    expect(vistaDeMaquina('s3-gimnasio', null)?.piezas).toContain('s3-polea');
    expect(vistaDeMaquina('s2-laboratorio', 1)?.piezas).toContain('s2-tablero-2');
    // Una sola vista sirve para las tres etapas.
    expect(vistaDeMaquina('s1-cooperativa', 2)?.piezas).toContain('s1-etiquetadora');
    expect(vistaDeMaquina('porteria', 0)).toBeNull();
  });

  it('cada pieza nombrada existe en su sala', () => {
    for (const [lugar, vistas] of Object.entries(VISTAS)) {
      const ids = new Set(salaPorId(lugar as never).objetos.map((o) => o.id));
      for (const v of vistas ?? []) {
        for (const id of v.piezas) expect(ids.has(id), `${lugar}: ${id}`).toBe(true);
      }
    }
  });

  it('las cajas de la etiquetadora salen de la sala armada', () => {
    const { raiz } = construirSala(salaPorId('s1-cooperativa'));
    raiz.updateMatrixWorld(true);
    const vista = vistaDeMaquina('s1-cooperativa', 0);
    const cajas = vista ? cajasDe(raiz, vista.piezas, vista.puntos) : null;
    expect(cajas).not.toBeNull();
    expect(cajas?.some((c) => c.containsPoint(new Vector3(0.55, 1.1, -0.6)))).toBe(true);
  });
});

/** Dónde cae un punto en la pantalla con esa pose: x de 0 a 1 en la parte libre, y de −1 a 1. */
function enPantalla(
  pose: { posicion: Vector3; mira: Vector3 },
  punto: Vector3,
  aspecto: number,
  libre: number,
): { x: number; y: number; delante: boolean } {
  const c = new PerspectiveCamera(70, aspecto * libre, 0.05, 50);
  c.position.copy(pose.posicion);
  c.lookAt(pose.mira);
  c.updateMatrixWorld();
  const p = punto.clone().project(c);
  return { x: p.x, y: p.y, delante: p.z < 1 };
}

describe('etapaEncuadrada', () => {
  // Correcciones del 5 dic (tarde): se encuadra la etapa que muestra el panel.
  const etapa = { sala: 's3-gimnasio', puzzle: 's3-reflector', etapa: 2 } as const;
  const resuelta = {
    n: 7,
    sala: 's3-gimnasio',
    puzzle: 's3-reflector',
    etapa: 1,
    estado: {},
    condiciones: {},
    resuelta: true,
    sello: false,
  } as const;

  it('la etapa resuelta mientras no se toca «Seguir», y después la nueva', () => {
    expect(etapaEncuadrada('s3-gimnasio', etapa, resuelta, 6)).toBe(1);
    expect(etapaEncuadrada('s3-gimnasio', etapa, resuelta, 7)).toBe(2);
    // Un resultado que no resolvió no cambia nada.
    expect(etapaEncuadrada('s3-gimnasio', etapa, { ...resuelta, resuelta: false }, 0)).toBe(2);
  });

  it('solo cuenta lo de esta sala; con la sala resuelta, null', () => {
    expect(etapaEncuadrada('s4-biblioteca', etapa, resuelta, 0)).toBeNull();
    expect(etapaEncuadrada('s3-gimnasio', null, null, 0)).toBeNull();
    expect(vistaDeMaquina('s3-gimnasio', etapaEncuadrada('s3-gimnasio', etapa, null, 0))).toBe(
      vistaDeMaquina('s3-gimnasio', null),
    );
  });
});

describe('poseDeVista', () => {
  const caja = new Box3(new Vector3(-0.3, 0.9, -1.2), new Vector3(0.3, 1.3, -0.8));

  it('mira el centro desde el rumbo y la elevación pedidos', () => {
    const { posicion, mira } = poseDeVista(caja, 90, 30, 70, 16 / 9, FRACCION_LIBRE);
    expect(mira.distanceTo(new Vector3(0, 1.1, -1))).toBeLessThan(1e-9);
    // Desde el este y desde arriba.
    expect(posicion.x).toBeGreaterThan(mira.x + 0.3);
    expect(Math.abs(posicion.z - mira.z)).toBeLessThan(1e-9);
    const d = posicion.distanceTo(mira);
    expect(Math.asin((posicion.y - mira.y) / d)).toBeCloseTo((30 * Math.PI) / 180, 5);
  });

  it('toda la caja cabe en la parte libre de la pantalla', () => {
    for (const [rumbo, elevacion] of [
      [0, 20],
      [62, 38],
      [-80, 8],
    ] as const) {
      const larga = new Box3(new Vector3(-0.5, 0, -5.8), new Vector3(4.5, 3, 2.2));
      const pose = poseDeVista(larga, rumbo, elevacion, 70, 740 / 360, 0.65);
      for (let i = 0; i < 8; i++) {
        const esquina = new Vector3(
          i & 1 ? larga.max.x : larga.min.x,
          i & 2 ? larga.max.y : larga.min.y,
          i & 4 ? larga.max.z : larga.min.z,
        );
        const p = enPantalla(pose, esquina, 740 / 360, 0.65);
        expect(p.delante).toBe(true);
        expect(Math.abs(p.x), `${rumbo}: x`).toBeLessThanOrEqual(1);
        expect(Math.abs(p.y), `${rumbo}: y`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('si una pared queda en medio, se acerca sin salir de la sala', () => {
    const sala = limitesDeSala(4, 4, 3);
    const lejos = new Box3(new Vector3(-1.8, 0, -1.8), new Vector3(1.8, 2, -1));
    const { posicion } = poseDeVista(lejos, 0, 20, 70, 16 / 9, FRACCION_LIBRE, sala);
    expect(sala.containsPoint(posicion)).toBe(true);
  });
});

/**
 * El encuadre de la etapa con la sala armada: la caja de lo que se pide mirar en la parte libre
 * de un celular de 740 × 360 con el panel en franja, y la cámara dentro de la sala.
 */
describe('las vistas de las cinco salas', () => {
  for (const [lugar, vistas] of Object.entries(VISTAS)) {
    it(`${lugar}: lo que se pide mirar cabe en la pantalla`, () => {
      const datos = salaPorId(lugar as never);
      const { raiz } = construirSala(datos);
      raiz.updateMatrixWorld(true);
      const sala = limitesDeSala(datos.ancho, datos.fondo, datos.alto);
      for (const v of vistas ?? []) {
        const cajas = cajasDe(raiz, v.piezas, v.puntos);
        expect(cajas).not.toBeNull();
        if (!cajas) continue;
        const pose = poseDeVista(cajas, v.rumbo, v.elevacion, 70, 740 / 360, 0.65, sala);
        expect(sala.containsPoint(pose.posicion)).toBe(true);
        // Cada esquina de cada pieza (y cada punto, como la punta de una sombra) en la pantalla,
        // y lo que se ve centrado: sobra lo mismo a la izquierda que a la derecha.
        let izquierda = Infinity;
        let derecha = -Infinity;
        for (const c of cajas) {
          for (let i = 0; i < 8; i++) {
            const esquina = new Vector3(
              i & 1 ? c.max.x : c.min.x,
              i & 2 ? c.max.y : c.min.y,
              i & 4 ? c.max.z : c.min.z,
            );
            const q = enPantalla(pose, esquina, 740 / 360, 0.65);
            expect(q.delante, lugar).toBe(true);
            expect(Math.abs(q.x), `${lugar}: x`).toBeLessThanOrEqual(1);
            expect(Math.abs(q.y), `${lugar}: y`).toBeLessThanOrEqual(1);
            izquierda = Math.min(izquierda, q.x);
            derecha = Math.max(derecha, q.x);
          }
        }
        expect(Math.abs(izquierda + derecha), `${lugar}: centrado`).toBeLessThan(0.25);
      }
    });
  }
});

describe('crearEncuadre', () => {
  const objetivo = { posicion: new Vector3(0, 1.4, 0.2), mira: new Vector3(0, 1.1, -1) };

  it('se acerca suave, se queda encuadrada y vuelve a la cámara del jugador', () => {
    const jugador = camaraJugador();
    const e = crearEncuadre(() => false);
    expect(e.actualizar(DT, jugador)).toBe(jugador);
    expect(e.estado).toBe('libre');

    e.acercar(objetivo, FRACCION_LIBRE);
    const enCamino = e.actualizar(DURACION_ENCUADRE_S / 2, jugador);
    expect(e.estado).toBe('acercando');
    expect(enCamino).not.toBe(jugador);
    // A medio camino, entre el jugador y el destino.
    expect(enCamino.position.z).toBeLessThan(2);
    expect(enCamino.position.z).toBeGreaterThan(0.2);

    const llego = e.actualizar(DURACION_ENCUADRE_S, jugador);
    expect(e.estado).toBe('encuadrada');
    expect(llego.position.distanceTo(objetivo.posicion)).toBeLessThan(1e-6);
    // La máquina queda corrida a la izquierda: el cuadro se mueve a la derecha.
    for (let i = 0; i < 60; i++) e.actualizar(DT, jugador);
    expect(llego.view?.enabled).toBe(true);
    const vista = llego.view;
    expect((vista?.offsetX ?? 0) / (vista?.fullWidth ?? 1)).toBeCloseTo(
      (1 - FRACCION_LIBRE) / 2,
      2,
    );
    // Sin estirar la escena: el aspecto sigue siendo el de la pantalla (16:9).
    expect(llego.aspect).toBeCloseTo(16 / 9, 5);
    // La cámara del jugador no se movió.
    expect(jugador.position.toArray()).toEqual([0, 1.6, 2]);

    e.volver();
    e.actualizar(DURACION_ENCUADRE_S / 2, jugador);
    expect(e.estado).toBe('volviendo');
    expect(e.actualizar(DURACION_ENCUADRE_S, jugador)).toBe(jugador);
    expect(e.estado).toBe('libre');
  });

  it('al cambiar de etapa va del encuadre anterior al nuevo sin pasar por el jugador', () => {
    // Correcciones del 5 dic (tarde): en el gimnasio, de la etapa 2 a la 3 con el panel abierto.
    const jugador = camaraJugador();
    const e = crearEncuadre(() => false);
    e.acercar(objetivo, FRACCION_LIBRE);
    const antes = e.actualizar(DURACION_ENCUADRE_S, jugador).position.clone();
    expect(e.estado).toBe('encuadrada');

    const otra = { posicion: new Vector3(1.5, 1.2, -0.5), mira: new Vector3(2, 1, -2) };
    e.acercar(otra, FRACCION_LIBRE);
    // El primer cuadro sale de donde estaba la cámara: no salta ni vuelve al jugador.
    const primero = e.actualizar(DT, jugador).position.clone();
    expect(e.estado).toBe('acercando');
    expect(primero.distanceTo(antes)).toBeLessThan(0.15);
    expect(primero.distanceTo(jugador.position)).toBeGreaterThan(1);
    // A medio camino, entre los dos encuadres.
    const medio = e.actualizar(DURACION_ENCUADRE_S / 2, jugador).position.clone();
    expect(medio.x).toBeGreaterThan(antes.x);
    expect(medio.x).toBeLessThan(otra.posicion.x);
    // Y llega al nuevo en el mismo tiempo que al abrir.
    const llego = e.actualizar(DURACION_ENCUADRE_S, jugador);
    expect(e.estado).toBe('encuadrada');
    expect(llego.position.distanceTo(otra.posicion)).toBeLessThan(1e-6);
  });

  it('al cambiar de etapa con movimiento reducido, corte directo al encuadre nuevo', () => {
    const jugador = camaraJugador();
    const e = crearEncuadre(() => true);
    e.acercar(objetivo, FRACCION_LIBRE);
    e.actualizar(DT, jugador);
    const otra = { posicion: new Vector3(1.5, 1.2, -0.5), mira: new Vector3(2, 1, -2) };
    e.acercar(otra, FRACCION_LIBRE);
    expect(e.estado).toBe('encuadrada');
    expect(e.actualizar(DT, jugador).position.distanceTo(otra.posicion)).toBeLessThan(1e-6);
  });

  it('con movimiento reducido, corte directo al abrir y al cerrar', () => {
    const jugador = camaraJugador();
    const e = crearEncuadre(() => true);
    e.acercar(objetivo, FRACCION_LIBRE);
    expect(e.estado).toBe('encuadrada');
    const vista = e.actualizar(DT, jugador);
    expect(vista.position.distanceTo(objetivo.posicion)).toBeLessThan(1e-6);
    e.volver();
    expect(e.estado).toBe('libre');
    expect(e.actualizar(DT, jugador)).toBe(jugador);
  });
});

// Correcciones del 5 dic: con la máquina encuadrada, la cámara gira alrededor de ella.
describe('órbita de la cámara', () => {
  const objetivo = { posicion: new Vector3(0, 1.4, 0.2), mira: new Vector3(0, 1.1, -1) };
  const sala = limitesDeSala(6, 10, 3.2);

  function encuadrada(reducido = false): {
    e: ReturnType<typeof crearEncuadre>;
    jugador: PerspectiveCamera;
  } {
    const jugador = camaraJugador();
    const e = crearEncuadre(() => reducido);
    e.acercar(objetivo, FRACCION_LIBRE, sala);
    e.actualizar(DURACION_ENCUADRE_S * 2, jugador);
    return { e, jugador };
  }

  it('al arrastrar gira alrededor de la máquina sin alejarse y sigue mirándola', () => {
    const { e, jugador } = encuadrada();
    const distancia = objetivo.posicion.distanceTo(objetivo.mira);
    e.girar(-120, 0);
    expect(e.girada).toBe(true);
    expect(e.moviendo).toBe(true);
    const vista = e.actualizar(DT, jugador);
    // Arrastrar a la izquierda lleva la cámara a la derecha de la máquina.
    expect(vista.position.x).toBeGreaterThan(0.3);
    expect(vista.position.distanceTo(objetivo.mira)).toBeCloseTo(distancia, 5);
    const adelante = new Vector3(0, 0, -1).applyQuaternion(vista.quaternion);
    const haciaMaquina = objetivo.mira.clone().sub(vista.position).normalize();
    expect(adelante.dot(haciaMaquina)).toBeGreaterThan(0.999);
    // La cámara del jugador no se movió.
    expect(jugador.position.toArray()).toEqual([0, 1.6, 2]);
  });

  it('tiene topes: no da la vuelta, no baja del piso y no pasa por encima', () => {
    const { e, jugador } = encuadrada();
    e.girar(-100_000, 0);
    let vista = e.actualizar(DT, jugador);
    const az = Math.atan2(vista.position.x - objetivo.mira.x, vista.position.z - objetivo.mira.z);
    expect(az).toBeCloseTo(ORBITA_GIRO_MAX, 5);
    e.girar(0, -100_000);
    vista = e.actualizar(DT, jugador);
    expect(vista.position.y).toBeGreaterThanOrEqual(objetivo.mira.y);
    e.girar(0, 100_000);
    vista = e.actualizar(DT, jugador);
    const d = vista.position.distanceTo(objetivo.mira);
    expect(Math.asin((vista.position.y - objetivo.mira.y) / d)).toBeCloseTo(
      ORBITA_ELEVACION_MAX,
      5,
    );
  });

  it('no atraviesa las paredes ni el piso: se acerca a la máquina', () => {
    // Una máquina contra la pared norte de una sala de 4 × 4: girando, la pared queda detrás.
    const cerca = limitesDeSala(4, 4, 3);
    const mira = new Vector3(0, 0.6, -1.5);
    const base = new Vector3(0, 1.4, 0.3);
    for (const giro of [-ORBITA_GIRO_MAX, -1, 0, 1, ORBITA_GIRO_MAX]) {
      for (const inclinacion of [-1, 0, 1]) {
        const p = poseDeOrbita(base, mira, giro, inclinacion, cerca);
        expect(cerca.containsPoint(p), `${giro}, ${inclinacion}`).toBe(true);
        expect(p.distanceTo(mira)).toBeLessThanOrEqual(base.distanceTo(mira) + 1e-9);
        expect(p.y).toBeGreaterThan(0);
      }
    }
  });

  it('vuelve al encuadre inicial suave, y en un corte con movimiento reducido', () => {
    const { e, jugador } = encuadrada();
    e.girar(200, 50);
    e.actualizar(DT, jugador);
    e.volverAlInicio();
    expect(e.girada).toBe(false);
    const aMedias = e.actualizar(DT, jugador).position.clone();
    expect(aMedias.distanceTo(objetivo.posicion)).toBeGreaterThan(0.01);
    expect(e.moviendo).toBe(true);
    for (let i = 0; i < 60; i++) e.actualizar(DT, jugador);
    expect(e.moviendo).toBe(false);
    expect(e.actualizar(DT, jugador).position.distanceTo(objetivo.posicion)).toBeLessThan(1e-6);

    const reducida = encuadrada(true);
    reducida.e.girar(200, 50);
    reducida.e.actualizar(DT, reducida.jugador);
    reducida.e.volverAlInicio();
    const corte = reducida.e.actualizar(DT, reducida.jugador);
    expect(corte.position.distanceTo(objetivo.posicion)).toBeLessThan(1e-6);
  });

  it('también gira mientras se acerca, y al abrir otra vez empieza sin giro', () => {
    const jugador = camaraJugador();
    const e = crearEncuadre(() => false);
    e.girar(100, 0);
    expect(e.girada).toBe(false);
    e.acercar(objetivo, FRACCION_LIBRE, sala);
    e.girar(100, 0);
    expect(e.girada).toBe(true);
    e.volver();
    e.actualizar(DURACION_ENCUADRE_S * 2, jugador);
    e.acercar(objetivo, FRACCION_LIBRE, sala);
    expect(e.girada).toBe(false);
  });
});

describe('esDobleToque', () => {
  it('dos toques cortos seguidos en el mismo lugar', () => {
    expect(esDobleToque(null, { x: 10, y: 10, tiempo: 100 })).toBe(false);
    expect(esDobleToque({ x: 10, y: 10, tiempo: 0 }, { x: 14, y: 12, tiempo: 250 })).toBe(true);
    expect(esDobleToque({ x: 10, y: 10, tiempo: 0 }, { x: 10, y: 10, tiempo: 900 })).toBe(false);
    expect(esDobleToque({ x: 10, y: 10, tiempo: 0 }, { x: 200, y: 10, tiempo: 100 })).toBe(false);
  });
});
