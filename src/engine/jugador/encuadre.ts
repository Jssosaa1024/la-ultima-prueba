/**
 * Encuadre de la máquina (corrección del 25 de noviembre, con la sesión C).
 *
 * Al abrir el panel de una máquina, la cámara se acerca suave y deja la máquina en la parte de
 * la pantalla que el panel no tapa (los dos tercios izquierdos, o lo que diga `franja`); al
 * cerrarlo, vuelve a donde estaba. Con `prefers-reduced-motion`, corte directo. Desde las
 * correcciones del 5 dic, cada etapa tiene su punto de vista (`VISTAS`), el mismo venga de
 * donde venga el jugador. Desde las correcciones del 5 dic (tarde), al pasar de etapa con el panel
 * abierto la cámara va de una vez al encuadre de la etapa nueva: `acercar` con la máquina ya
 * encuadrada parte de donde está la cámara, sin pasar por la del jugador.
 *
 * Se dibuja con una cámara aparte: la del jugador no se mueve. Así su posición, sus choques, lo
 * que toca, su pose en el cooperativo y los atributos de las e2e siguen siendo los del jugador.
 */
import { Box3, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { ESTACIONES, piezasDeEstacion } from '../../content/estaciones';
import type { Lugar } from '../../content/esquema-salas';
import type { EtapaActual, ResultadoMecanismo } from '../../signals/mecanismo';
import type { EstadoEncuadre } from '../../signals/motor';

/** Lo que tarda en acercarse o en volver. */
export const DURACION_ENCUADRE_S = 0.6;
/** Parte del ancho que queda libre si el panel no dice otra cosa: los dos tercios izquierdos. */
export const FRACCION_LIBRE = 2 / 3;
/** Aire alrededor de lo que se encuadra en cada etapa (`poseDeVista`). */
const MARGEN_VISTA = 1.12;
/** Nunca más cerca que esto del centro de la máquina. */
const DISTANCIA_MIN = 0.7;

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
 * Lo que se encuadra en cada etapa y desde dónde (correcciones del 5 dic): que se vea lo que el
 * ejercicio pide mirar. `piezas` son ids de `salas.json`; `puntos`, lo que no es una pieza pero
 * tiene que verse (las sombras en el piso). `rumbo` es desde dónde se mira, en grados: 0 desde
 * el sur (+Z, la puerta de cada sala), 90 desde el este (+X) y −90 desde el oeste. `elevacion`,
 * cuánto se mira desde arriba, también en grados.
 */
export interface VistaDeMaquina {
  piezas: readonly string[];
  puntos?: readonly (readonly [number, number, number])[];
  rumbo: number;
  elevacion: number;
}

/** La sala 2 tiene una estación por etapa: tanques, tablero y palanca, mirados de frente. */
const vistaDeEstacion = (piezas: readonly string[]): VistaDeMaquina => ({
  piezas,
  rumbo: 0,
  elevacion: 24,
});

/** Una vista por etapa; si hay menos vistas que etapas, la última sirve para las que faltan. */
export const VISTAS: Partial<Record<Lugar, readonly VistaDeMaquina[]>> = {
  's1-cooperativa': [{ piezas: ['s1-etiquetadora', 's1-palanca'], rumbo: 15, elevacion: 24 }],
  's2-laboratorio': ESTACIONES.map((e) => vistaDeEstacion(piezasDeEstacion(e))),
  's3-gimnasio': [
    // El reflector, los postes y sus sombras hasta los sensores: desde el sureste y
    // desde arriba, para que la sombra se vea entera en el piso y el reflector no quede detrás
    // de los postes.
    ...[0, 1].map(() => ({
      piezas: ['s3-postes', 's3-sensores', 's3-reflector'],
      puntos: [
        [2, 0, 2.2],
        [4.5, 0, 2.2],
      ] as const,
      rumbo: 40,
      elevacion: 32,
    })),
    // El marcador con su sello, el riel del gancho entero debajo y la cinta del piso con su
    // sombra, mirados de frente desde el oeste: el riel y la cinta son los dos catetos del
    // triángulo de la sombra (correcciones del 5 dic, tarde).
    {
      piezas: ['s3-polea', 's3-marcador', 's3-cinta-metrica'],
      puntos: [
        [9.9, 0, -3.5],
        [9.9, 0, 5.5],
        // Aire sobre el marcador, que no quede debajo de los botones de arriba.
        [9.9, 10.6, -3.5],
      ],
      rumbo: -90,
      elevacion: 8,
    },
  ],
  's4-biblioteca': [{ piezas: ['s4-carritos'], rumbo: 0, elevacion: 30 }],
  // La urna y sus fichas, los dispensadores y la mano que baja del techo.
  's5-rectoria': [
    {
      piezas: ['s5-urna', 's5-dispensadores', 's5-simulador', 's5-ver-parejas'],
      rumbo: 0,
      elevacion: 32,
    },
  ],
};

/** La vista de la etapa en curso; con la sala ya resuelta, la última. */
export function vistaDeMaquina(lugar: Lugar, etapa: number | null): VistaDeMaquina | null {
  const vistas = VISTAS[lugar];
  if (!vistas || vistas.length === 0) return null;
  const i = etapa === null ? vistas.length - 1 : Math.min(Math.max(0, etapa), vistas.length - 1);
  return vistas[i] ?? null;
}

/**
 * La etapa que muestra el panel de la máquina de `lugar` y que, por eso, se encuadra
 * (correcciones del 5 dic, tarde). Al resolverse una etapa la partida avanza de una vez, pero el
 * panel sigue mostrando la resuelta, con lo que hizo la máquina, hasta que el jugador toca
 * «Seguir» (T37, `ui/mecanismos/marco/vista.ts`): mientras tanto la cámara se queda mirando eso.
 * Con «Seguir» (`visto` alcanza al resultado), la etapa nueva. `null`: la sala ya está resuelta.
 */
export function etapaEncuadrada(
  lugar: Lugar,
  etapa: EtapaActual | null,
  resultado: ResultadoMecanismo | null,
  visto: number,
): number | null {
  if (resultado?.sala === lugar && resultado.resuelta && resultado.n > visto) {
    return resultado.etapa;
  }
  return etapa?.sala === lugar ? etapa.etapa : null;
}

/**
 * Las cajas de esas piezas en la sala, una por pieza, más un punto por cada uno de `puntos`; o
 * `null` si no hay ninguna pieza. Van por separado y no en una sola caja: los postes, los
 * sensores y el reflector de la sala 3 en una caja dejaban esquinas vacías de varios metros, y
 * la cámara se alejaba para meterlas en el cuadro (correcciones del 5 dic).
 */
export function cajasDe(
  raiz: Object3D,
  ids: readonly string[],
  puntos: readonly (readonly [number, number, number])[] = [],
): Box3[] | null {
  const cajas: Box3[] = [];
  for (const id of ids) {
    const o = raiz.getObjectByName(id);
    if (!o) continue;
    const parte = new Box3().setFromObject(o);
    if (!parte.isEmpty()) cajas.push(parte);
  }
  if (cajas.length === 0) return null;
  for (const [x, y, z] of puntos) {
    const punto = new Vector3(x, y, z);
    cajas.push(new Box3(punto, punto.clone()));
  }
  return cajas;
}

/** Las ocho esquinas de cada caja. */
function esquinasDe(cajas: readonly Box3[]): Vector3[] {
  const esquinas: Vector3[] = [];
  for (const c of cajas) {
    for (let i = 0; i < 8; i++) {
      esquinas.push(
        new Vector3(
          i & 1 ? c.max.x : c.min.x,
          i & 2 ? c.max.y : c.min.y,
          i & 4 ? c.max.z : c.min.z,
        ),
      );
    }
  }
  return esquinas;
}

/**
 * Dónde se pone la cámara para ver todas las cajas en la parte libre de la pantalla, mirando
 * desde `rumbo` y `elevacion` (en grados). Se calcula con las esquinas de cada caja, no con una
 * esfera: así una máquina larga (los postes y sus sombras) no deja la cámara lejísimos. La
 * cámara mira al centro de lo que se ve (no al de la caja que lo envuelve), para que sobre lo
 * mismo a los dos lados. Si una pared, el piso o el techo (`limites`) quedan en medio, la
 * cámara se acerca.
 */
export function poseDeVista(
  cajas: Box3 | readonly Box3[],
  rumbo: number,
  elevacion: number,
  fovVerticalGrados: number,
  aspecto: number,
  libre: number,
  limites: Box3 | null = null,
): { posicion: Vector3; mira: Vector3 } {
  const esquinas = esquinasDe(cajas instanceof Box3 ? [cajas] : cajas);
  const r = (rumbo * Math.PI) / 180;
  const e = (elevacion * Math.PI) / 180;
  // De la máquina hacia la cámara.
  const atras = new Vector3(Math.cos(e) * Math.sin(r), Math.sin(e), Math.cos(e) * Math.cos(r));
  const adelante = atras.clone().negate();
  const derecha = new Vector3().crossVectors(adelante, new Vector3(0, 1, 0)).normalize();
  const arriba = new Vector3().crossVectors(derecha, adelante);
  // El centro de lo que se ve, de frente: a medio camino entre los extremos a lo ancho, a lo
  // alto y a lo hondo.
  const centro = new Box3().setFromPoints(esquinas).getCenter(new Vector3());
  const rango = (eje: Vector3): number => {
    let min = Infinity;
    let max = -Infinity;
    for (const q of esquinas) {
      const d = q.dot(eje);
      min = Math.min(min, d);
      max = Math.max(max, d);
    }
    return (min + max) / 2 - centro.dot(eje);
  };
  const mira = centro
    .clone()
    .addScaledVector(derecha, rango(derecha))
    .addScaledVector(arriba, rango(arriba))
    .addScaledVector(adelante, rango(adelante));
  const medioV = (fovVerticalGrados * Math.PI) / 360;
  const tanV = Math.tan(medioV) / MARGEN_VISTA;
  const tanH = (Math.tan(medioV) * aspecto * libre) / MARGEN_VISTA;
  let distancia = DISTANCIA_MIN;
  const esquina = new Vector3();
  for (const q of esquinas) {
    esquina.subVectors(q, mira);
    const fondo = esquina.dot(adelante);
    distancia = Math.max(
      distancia,
      Math.abs(esquina.dot(derecha)) / tanH - fondo,
      Math.abs(esquina.dot(arriba)) / tanV - fondo,
    );
  }
  const lejos = mira.clone().addScaledVector(atras, distancia);
  return { posicion: poseDeOrbita(lejos, mira, 0, 0, limites), mira };
}

/** Sube rápido y llega despacio. */
const suave = (t: number): number => 1 - (1 - t) ** 3;

export interface Encuadre {
  /**
   * Empieza a acercarse a esa pose; `libre` es la parte del ancho que el panel no tapa y
   * `limites`, la caja de la que la cámara no se sale al girar (las paredes, el piso y el
   * techo de la sala). Deja la órbita en el encuadre inicial. Si ya había un encuadre (otra
   * etapa), la cámara va desde donde está hasta el nuevo, en el mismo tiempo.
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
  /** De un encuadre a otro (cambio de etapa): de dónde parte la cámara y cuánto lleva (0 a 1). */
  let cambio = 1;
  const posOrigen = new Vector3();
  const giroOrigen = new Quaternion();
  const giroMezcla = new Quaternion();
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
      // Ya se veía otro encuadre: se parte de él y no de la cámara del jugador.
      if (estado !== 'libre' && progreso > 0) {
        posOrigen.copy(vista.position);
        giroOrigen.copy(vista.quaternion);
        cambio = 0;
      }
      destino.copy(objetivo.posicion);
      mira.copy(objetivo.mira);
      limites = nuevosLimites ?? null;
      metaGiro = metaInclinacion = giro = inclinacion = 0;
      libre = nuevaLibre;
      estado = 'acercando';
      if (movimientoReducido()) {
        progreso = 1;
        cambio = 1;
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
      if (cambio < 1) cambio = Math.min(1, cambio + dt / DURACION_ENCUADRE_S);
      if (estado === 'acercando') {
        progreso = Math.min(1, progreso + dt / DURACION_ENCUADRE_S);
        if (progreso >= 1 && cambio >= 1) estado = 'encuadrada';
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
      if (cambio < 1) {
        // Del encuadre anterior a este, sin saltos.
        const c = suave(cambio);
        vista.position.lerpVectors(posOrigen, vista.position, c);
        giroMezcla.slerpQuaternions(giroOrigen, vista.quaternion, c);
        vista.quaternion.copy(giroMezcla);
      }
      vista.fov = jugador.fov;
      vista.near = jugador.near;
      vista.far = jugador.far;
      vista.aspect = jugador.aspect;
      // La máquina queda en el centro de la parte libre: el cuadro se corre a la izquierda.
      // `setViewOffset` también fija `aspect = anchoTotal / altoTotal`: el ancho total tiene que
      // ser el aspecto de la pantalla. Con (1, 1, …) la escena se veía estirada a lo ancho y
      // de cada máquina cabía la mitad (correcciones del 5 dic).
      const a = jugador.aspect;
      vista.setViewOffset(a, 1, corrimiento * e * a, 0, a, 1);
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
