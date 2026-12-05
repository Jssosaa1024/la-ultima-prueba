/**
 * Encuadre de la máquina (corrección del 25 de noviembre, con la sesión C).
 *
 * Al abrir el panel de una máquina, la cámara se acerca suave y deja la máquina en la parte de
 * la pantalla que el panel no tapa (los dos tercios izquierdos, o lo que diga `franja`); al
 * cerrarlo, vuelve a donde estaba. Con `prefers-reduced-motion`, corte directo.
 *
 * Se dibuja con una cámara aparte: la del jugador no se mueve. Así su posición, sus choques, lo
 * que toca, su pose en el cooperativo y los atributos de las e2e siguen siendo los del jugador.
 */
import { Box3, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { ESTACIONES, piezasDeEstacion } from '../../content/estaciones';
import type { Lugar } from '../../content/esquema-salas';
import type { EstadoEncuadre } from '../../signals/motor';

/** Lo que tarda en acercarse o en volver. */
export const DURACION_ENCUADRE_S = 0.6;
/** Parte del ancho que queda libre si el panel no dice otra cosa: los dos tercios izquierdos. */
export const FRACCION_LIBRE = 2 / 3;
/** Aire alrededor de la máquina. */
const MARGEN = 1.2;
/** Nunca más cerca que esto del centro de la máquina. */
const DISTANCIA_MIN = 0.7;
/** Se mira la máquina un poco desde arriba. */
const ELEVACION = (22 * Math.PI) / 180;

/*
 * Cámara libre durante el ejercicio (correcciones del 5 dic): con la máquina encuadrada, el
 * jugador gira la cámara alrededor de ella arrastrando el dedo o el ratón. Es una órbita con
 * límites: no da la vuelta completa, no baja del piso, no se sale de la sala y nunca queda más
 * lejos de la máquina que el encuadre inicial.
 */
/** Cuánto puede girar a cada lado del encuadre inicial. */
export const ORBITA_GIRO_MAX = (80 * Math.PI) / 180;
/** La cámara nunca mira la máquina desde más abajo ni desde más arriba que esto. */
export const ORBITA_ELEVACION_MIN = (3 * Math.PI) / 180;
export const ORBITA_ELEVACION_MAX = (72 * Math.PI) / 180;
/** Giro por píxel arrastrado (con la sensibilidad normal). */
export const RADIANES_POR_PIXEL = 0.008;
/** Lo que tarda en volver al encuadre inicial. */
export const DURACION_VUELTA_S = 0.45;
/** Distancia mínima de la cámara a las paredes, al piso y al techo. */
export const MARGEN_PAREDES = 0.25;

/**
 * Las piezas que forman la máquina de cada sala, por grupos. El grupo que se encuadra es el del
 * objeto que se usó; si el objeto no está en ninguno, el de la etapa en curso (o el último).
 * En la sala 2 hay un grupo por estación; en la 3, los postes y, aparte, la polea.
 */
export const MAQUINAS: Partial<Record<Lugar, readonly (readonly string[])[]>> = {
  's1-cooperativa': [['s1-etiquetadora', 's1-palanca']],
  's2-laboratorio': ESTACIONES.map(piezasDeEstacion),
  's3-gimnasio': [
    ['s3-postes', 's3-sensores', 's3-reflector'],
    ['s3-polea', 's3-cinta-metrica'],
  ],
  's4-biblioteca': [['s4-carritos', 's4-pila-libros']],
  's5-rectoria': [['s5-urna', 's5-dispensadores', 's5-simulador', 's5-ver-parejas']],
};

export function grupoDeMaquina(
  lugar: Lugar,
  objeto: string | null,
  etapa = 0,
): readonly string[] | null {
  const grupos = MAQUINAS[lugar];
  if (!grupos) return null;
  const delObjeto = grupos.find((g) => objeto !== null && g.includes(objeto));
  return delObjeto ?? grupos[Math.min(etapa, grupos.length - 1)] ?? null;
}

/** La caja que envuelve esas piezas en la sala, o `null` si no hay ninguna. */
export function cajaDe(raiz: Object3D, ids: readonly string[]): Box3 | null {
  const caja = new Box3();
  const parte = new Box3();
  for (const id of ids) {
    const o = raiz.getObjectByName(id);
    if (!o) continue;
    parte.setFromObject(o);
    if (!parte.isEmpty()) caja.union(parte);
  }
  return caja.isEmpty() ? null : caja;
}

/**
 * Dónde se pone la cámara para ver la máquina entera en la parte libre de la pantalla: del lado
 * desde el que la mira el jugador, un poco desde arriba, y nunca más lejos de lo que ya estaba.
 */
export function poseDeEncuadre(
  ojo: Vector3,
  caja: Box3,
  fovVerticalGrados: number,
  aspecto: number,
  libre: number,
): { posicion: Vector3; mira: Vector3 } {
  const mira = caja.getCenter(new Vector3());
  const radio = caja.getSize(new Vector3()).length() / 2;
  const medioV = (fovVerticalGrados * Math.PI) / 360;
  const medioH = Math.atan(Math.tan(medioV) * aspecto * libre);
  const ideal = (radio * MARGEN) / Math.sin(Math.min(medioV, medioH));
  const actual = ojo.distanceTo(mira);
  // Se acerca hasta la distancia ideal (no menos de 70 cm), pero nunca se aleja.
  const distancia = Math.min(actual, Math.max(DISTANCIA_MIN, ideal));
  let dx = ojo.x - mira.x;
  let dz = ojo.z - mira.z;
  const largo = Math.hypot(dx, dz);
  if (largo < 1e-6) {
    dx = 0;
    dz = 1;
  } else {
    dx /= largo;
    dz /= largo;
  }
  const horizontal = distancia * Math.cos(ELEVACION);
  const posicion = new Vector3(
    mira.x + dx * horizontal,
    mira.y + distancia * Math.sin(ELEVACION),
    mira.z + dz * horizontal,
  );
  return { posicion, mira };
}

/** Sube rápido y llega despacio. */
const suave = (t: number): number => 1 - (1 - t) ** 3;

export interface Encuadre {
  /**
   * Empieza a acercarse a esa pose; `libre` es la parte del ancho que el panel no tapa y
   * `limites`, la caja de la que la cámara no se sale al girar (las paredes, el piso y el
   * techo de la sala). Deja la órbita en el encuadre inicial.
   */
  acercar(objetivo: { posicion: Vector3; mira: Vector3 }, libre: number, limites?: Box3): void;
  /**
   * Gira la cámara alrededor de la máquina: `dx` y `dy` en píxeles arrastrados (ya con la
   * sensibilidad). Solo con la máquina encuadrada o acercándose.
   */
  girar(dx: number, dy: number): void;
  /** Vuelve al encuadre inicial: suave, o en un corte con movimiento reducido. */
  volverAlInicio(): void;
  /** La cámara está girada respecto al encuadre inicial (o va a estarlo). */
  readonly girada: boolean;
  /** La órbita se está moviendo: hay que dibujar a velocidad normal. */
  readonly moviendo: boolean;
  /** Cambia la parte libre sin moverse (el panel se recogió o se abrió). */
  liberar(libre: number): void;
  /** Vuelve a la cámara del jugador. */
  volver(): void;
  /**
   * Avanza la transición y devuelve la cámara con la que se dibuja: la del encuadre o, sin
   * encuadre, la del jugador.
   */
  actualizar(dt: number, jugador: PerspectiveCamera): PerspectiveCamera;
  readonly estado: EstadoEncuadre;
}

/**
 * La pose de la cámara girada alrededor de `mira`: la del encuadre inicial (`base`) más `giro`
 * (horizontal) y `inclinacion` (vertical), en radianes. La distancia es la del encuadre inicial,
 * salvo que una pared, el piso o el techo (`limites`) obliguen a acercarse.
 */
export function poseDeOrbita(
  base: Vector3,
  mira: Vector3,
  giro: number,
  inclinacion: number,
  limites: Box3 | null,
  destino = new Vector3(),
): Vector3 {
  const dx = base.x - mira.x;
  const dy = base.y - mira.y;
  const dz = base.z - mira.z;
  const distancia = Math.hypot(dx, dy, dz);
  if (distancia < 1e-6) return destino.copy(base);
  const az = Math.atan2(dx, dz) + giro;
  const el = Math.min(
    ORBITA_ELEVACION_MAX,
    Math.max(ORBITA_ELEVACION_MIN, Math.asin(dy / distancia) + inclinacion),
  );
  const ux = Math.cos(el) * Math.sin(az);
  const uy = Math.sin(el);
  const uz = Math.cos(el) * Math.cos(az);
  let t = distancia;
  if (limites && limites.containsPoint(mira)) {
    // Hasta dónde llega el rayo desde la máquina antes de tocar la caja de la sala.
    const ejes: [number, number, number, number][] = [
      [ux, mira.x, limites.min.x, limites.max.x],
      [uy, mira.y, limites.min.y, limites.max.y],
      [uz, mira.z, limites.min.z, limites.max.z],
    ];
    for (const [u, m, min, max] of ejes) {
      if (u > 1e-9) t = Math.min(t, (max - m) / u);
      else if (u < -1e-9) t = Math.min(t, (min - m) / u);
    }
  }
  destino.set(mira.x + ux * t, mira.y + uy * t, mira.z + uz * t);
  if (limites && !limites.containsPoint(mira)) limites.clampPoint(destino, destino);
  return destino;
}

/** Los límites de la órbita en una sala con ese tamaño (centrada en x = 0, z = 0). */
export function limitesDeSala(ancho: number, fondo: number, alto: number): Box3 {
  const m = MARGEN_PAREDES;
  return new Box3(
    new Vector3(-ancho / 2 + m, m, -fondo / 2 + m),
    new Vector3(ancho / 2 - m, alto - m, fondo / 2 - m),
  );
}

export function crearEncuadre(movimientoReducido: () => boolean): Encuadre {
  const vista = new PerspectiveCamera();
  let estado: EstadoEncuadre = 'libre';
  /** 0: la cámara del jugador; 1: encuadrada. */
  let progreso = 0;
  let libre = FRACCION_LIBRE;
  /** Lo que se ve corrido a la izquierda, de 0 a 1, para que no salte al cambiar la franja. */
  let corrimiento = 0;
  const destino = new Vector3();
  const mira = new Vector3();
  let limites: Box3 | null = null;
  /** La órbita: lo que pidió el dedo (`meta*`) y por dónde va la cámara. */
  let metaGiro = 0;
  let metaInclinacion = 0;
  let giro = 0;
  let inclinacion = 0;
  /** El dedo movió la órbita desde el último cuadro. */
  let girado = false;
  const orbitado = new Vector3();
  const giroDestino = new Quaternion();
  const giroJugador = new Quaternion();
  const posJugador = new Vector3();
  const matriz = new Matrix4();
  const arriba = new Vector3(0, 1, 0);

  /** La inclinación que se puede pedir sin pasar de los topes de elevación. */
  const limitarInclinacion = (pedida: number): number => {
    const d = destino.distanceTo(mira);
    const base = d < 1e-6 ? 0 : Math.asin((destino.y - mira.y) / d);
    return Math.min(ORBITA_ELEVACION_MAX - base, Math.max(ORBITA_ELEVACION_MIN - base, pedida));
  };

  return {
    acercar(objetivo, nuevaLibre, nuevosLimites) {
      destino.copy(objetivo.posicion);
      mira.copy(objetivo.mira);
      limites = nuevosLimites ?? null;
      metaGiro = metaInclinacion = giro = inclinacion = 0;
      libre = nuevaLibre;
      estado = 'acercando';
      if (movimientoReducido()) {
        progreso = 1;
        estado = 'encuadrada';
      }
    },
    liberar(nuevaLibre) {
      libre = nuevaLibre;
    },
    volver() {
      if (estado === 'libre') return;
      estado = 'volviendo';
      if (movimientoReducido()) {
        progreso = 0;
        estado = 'libre';
      }
    },
    girar(dx, dy) {
      if (estado !== 'encuadrada' && estado !== 'acercando') return;
      // Arrastrar a la derecha gira la máquina hacia la derecha (la cámara va a la izquierda);
      // arrastrar hacia abajo la inclina hacia el jugador (la cámara sube).
      metaGiro = Math.min(
        ORBITA_GIRO_MAX,
        Math.max(-ORBITA_GIRO_MAX, metaGiro - dx * RADIANES_POR_PIXEL),
      );
      metaInclinacion = limitarInclinacion(metaInclinacion + dy * RADIANES_POR_PIXEL);
      // El dedo manda sin retraso.
      giro = metaGiro;
      inclinacion = metaInclinacion;
      girado = true;
    },
    volverAlInicio() {
      metaGiro = 0;
      metaInclinacion = 0;
      if (movimientoReducido()) {
        giro = 0;
        inclinacion = 0;
        girado = true;
      }
    },
    actualizar(dt, jugador) {
      if (estado === 'acercando') {
        progreso = Math.min(1, progreso + dt / DURACION_ENCUADRE_S);
        if (progreso >= 1) estado = 'encuadrada';
      } else if (estado === 'volviendo') {
        progreso = Math.max(0, progreso - dt / DURACION_ENCUADRE_S);
        if (progreso <= 0) estado = 'libre';
      }
      // La vuelta al encuadre inicial: llega en unos DURACION_VUELTA_S, sin saltos.
      girado = false;
      const paso = Math.min(1, dt / (DURACION_VUELTA_S / 4));
      giro += (metaGiro - giro) * paso;
      inclinacion += (metaInclinacion - inclinacion) * paso;
      if (Math.abs(metaGiro - giro) < 1e-4) giro = metaGiro;
      if (Math.abs(metaInclinacion - inclinacion) < 1e-4) inclinacion = metaInclinacion;
      // El corrimiento sigue a la franja sin saltos, también ya encuadrada.
      const meta = (1 - libre) / 2;
      corrimiento += (meta - corrimiento) * Math.min(1, dt / (DURACION_ENCUADRE_S / 3));
      if (estado === 'libre') return jugador;

      poseDeOrbita(destino, mira, giro, inclinacion, limites, orbitado);
      matriz.lookAt(orbitado, mira, arriba);
      giroDestino.setFromRotationMatrix(matriz);
      const e = suave(progreso);
      jugador.getWorldPosition(posJugador);
      jugador.getWorldQuaternion(giroJugador);
      vista.position.lerpVectors(posJugador, orbitado, e);
      vista.quaternion.slerpQuaternions(giroJugador, giroDestino, e);
      vista.fov = jugador.fov;
      vista.near = jugador.near;
      vista.far = jugador.far;
      vista.aspect = jugador.aspect;
      // La máquina queda en el centro de la parte libre: el cuadro se corre a la izquierda.
      vista.setViewOffset(1, 1, corrimiento * e, 0, 1, 1);
      vista.updateProjectionMatrix();
      vista.updateMatrixWorld();
      return vista;
    },
    get estado() {
      return estado;
    },
    get girada() {
      return metaGiro !== 0 || metaInclinacion !== 0;
    },
    get moviendo() {
      return girado || giro !== metaGiro || inclinacion !== metaInclinacion;
    },
  };
}
