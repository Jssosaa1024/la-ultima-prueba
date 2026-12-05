import { describe, expect, it } from 'vitest';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { salaPorId } from '../../src/content/salas';
import {
  cajaDe,
  crearEncuadre,
  DURACION_ENCUADRE_S,
  FRACCION_LIBRE,
  grupoDeMaquina,
  limitesDeSala,
  MAQUINAS,
  ORBITA_ELEVACION_MAX,
  ORBITA_GIRO_MAX,
  poseDeEncuadre,
  poseDeOrbita,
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

describe('grupoDeMaquina', () => {
  it('encuadra el grupo del objeto que se usó, o el primero', () => {
    expect(grupoDeMaquina('s3-gimnasio', 's3-polea')).toContain('s3-polea');
    expect(grupoDeMaquina('s3-gimnasio', 's3-reflector')).toContain('s3-postes');
    expect(grupoDeMaquina('s3-gimnasio', null)).toContain('s3-postes');
    expect(grupoDeMaquina('porteria', 'porteria-salida')).toBeNull();
  });

  it('cada pieza nombrada existe en su sala', () => {
    for (const [lugar, grupos] of Object.entries(MAQUINAS)) {
      const ids = new Set(salaPorId(lugar as never).objetos.map((o) => o.id));
      for (const id of (grupos ?? []).flat()) expect(ids.has(id), `${lugar}: ${id}`).toBe(true);
    }
  });

  it('la caja de la etiquetadora sale de la sala armada', () => {
    const { raiz } = construirSala(salaPorId('s1-cooperativa'));
    raiz.updateMatrixWorld(true);
    const grupo = grupoDeMaquina('s1-cooperativa', 's1-palanca');
    const caja = grupo ? cajaDe(raiz, grupo) : null;
    expect(caja).not.toBeNull();
    expect(caja?.containsPoint(new Vector3(0.55, 1.1, -0.6))).toBe(true);
  });
});

describe('poseDeEncuadre', () => {
  const caja = new Box3(new Vector3(-0.3, 0.9, -1.2), new Vector3(0.3, 1.3, -0.8));

  it('se acerca desde el lado del jugador y mira el centro de la máquina', () => {
    const ojo = new Vector3(0, 1.6, 3);
    const { posicion, mira } = poseDeEncuadre(ojo, caja, 70, 16 / 9, FRACCION_LIBRE);
    expect(mira.toArray()).toEqual([0, 1.1, -1]);
    expect(posicion.distanceTo(mira)).toBeLessThan(ojo.distanceTo(mira));
    // Del mismo lado (+Z) y un poco por encima.
    expect(posicion.z).toBeGreaterThan(mira.z);
    expect(posicion.y).toBeGreaterThan(mira.y);
  });

  it('la máquina cabe en la parte libre de la pantalla', () => {
    const ojo = new Vector3(0, 1.6, 6);
    const { posicion, mira } = poseDeEncuadre(ojo, caja, 70, 16 / 9, FRACCION_LIBRE);
    const radio = caja.getSize(new Vector3()).length() / 2;
    const medioH = Math.atan(Math.tan((35 * Math.PI) / 180) * (16 / 9) * FRACCION_LIBRE);
    expect(Math.asin(radio / posicion.distanceTo(mira))).toBeLessThan(medioH);
  });

  it('nunca se aleja: si el jugador ya está cerca, se queda a esa distancia', () => {
    const ojo = new Vector3(0, 1.3, -0.55);
    const { posicion, mira } = poseDeEncuadre(ojo, caja, 70, 16 / 9, FRACCION_LIBRE);
    expect(posicion.distanceTo(mira)).toBeCloseTo(ojo.distanceTo(mira), 5);
  });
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
    expect(llego.view?.offsetX).toBeCloseTo((1 - FRACCION_LIBRE) / 2, 2);
    // La cámara del jugador no se movió.
    expect(jugador.position.toArray()).toEqual([0, 1.6, 2]);

    e.volver();
    e.actualizar(DURACION_ENCUADRE_S / 2, jugador);
    expect(e.estado).toBe('volviendo');
    expect(e.actualizar(DURACION_ENCUADRE_S, jugador)).toBe(jugador);
    expect(e.estado).toBe('libre');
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
