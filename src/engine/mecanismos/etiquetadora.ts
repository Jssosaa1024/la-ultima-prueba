/**
 * Sala 1 · La etiquetadora en 3D (T45).
 *
 * Cada vez que la máquina responde (signal `resultado`), la palanca baja y vuelve a subir y
 * una etiqueta nueva sale por el frente. Cuando la sala gana su sello, el cajón de la
 * registradora se abre con la moneda del sello, y se queda abierto: suena la campanita de la
 * caja (T42c).
 *
 * Son tres mallas más en la sala (etiqueta, cajón y moneda), y solo se dibujan cuando se ven.
 *
 * Correcciones del 5 dic (tarde, sesión C): no se sabía cuál rodillo era el primero. Encima de
 * la máquina hay una placa con dos ranuras, cada una con su número de pie (1 y 2, con trazos en
 * relieve: sin textura)
 * que se une a la malla fija de la sala, sin draw calls nuevas. Cada rodillo puesto en el panel
 * aparece en su ranura, en el mismo orden («1.er rodillo», «2.º rodillo»): dos mallas pequeñas
 * que solo se dibujan cuando hay rodillo.
 */
import { effect } from '@preact/signals';
import { BoxGeometry, CylinderGeometry, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { Object3D } from 'three';
import { etapa, mecanismo, resultado } from '../../signals/mecanismo';
import { sellos } from '../../signals/partida';
import { sonar } from '../audio/eventos';
import { idaYVuelta, mezclar, suave } from './curvas';
import { Piezas, sumarAFija, type V3 } from './piezas-por-codigo';
import type { AnimacionSala } from './tipos';

const SALA = 's1-cooperativa';
const PUZZLE = 's1-etiquetadora';

/** Lo que dura una impresión: la palanca baja y sube, y la etiqueta sale. En segundos. */
export const DURACION_IMPRESION_S = 0.9;
/** Lo que tarda en abrirse el cajón de la registradora. */
export const DURACION_CAJON_S = 0.6;
/** Hasta dónde baja la palanca, en radianes (hacia el jugador). */
const ANGULO_PALANCA = 1.1;

// Posición en z de la etiqueta y del cajón, relativa a su máquina (el frente mira a +Z).
const ETIQUETA_DENTRO = 0.12;
const ETIQUETA_FUERA = 0.24;
const CAJON_CERRADO = 0.04;
const CAJON_ABIERTO = 0.26;

// ---------- Las ranuras numeradas (correcciones del 5 dic, tarde) ----------

/** Cuántas ranuras tiene la máquina (`max_rodillos` de las tres etapas). */
export const RANURAS = 2;
/** Alto de la máquina (el `tam` de `s1-etiquetadora`): la placa va encima. */
const ALTO_MAQUINA = 0.3;
const GROSOR_PLACA = 0.012;
/** Separación en x entre los centros de las ranuras; la 1 a la izquierda, mirando de frente. */
const PASO_RANURA = 0.15;
/** Centro en z de las ranuras, un poco atrás; los números van de pie en el borde de adelante. */
const Z_RANURA = -0.03;
const FONDO_PLACA = 0.18;
/** La plaquita de pie con el número de cada ranura, mirando al jugador (+z). */
const ANCHO_NUMERO = 0.06;
const ALTO_NUMERO = 0.06;
const GROSOR_NUMERO = 0.01;
const RADIO_RODILLO = 0.022;
const LARGO_RODILLO = 0.11;
const COLOR_PLACA = '#2b2f36';
const COLOR_RANURA = '#121517';
const COLOR_NUMERO = '#f4e4b8';
const COLOR_RODILLO = 0xc9a227;

/** Centro en x de la ranura `i` (desde 0). */
export function xDeRanura(i: number): number {
  return (i - (RANURAS - 1) / 2) * PASO_RANURA;
}

/**
 * Los trazos de un número de una cifra (1 o 2), de pie y leído desde el frente. Cada trazo:
 * centro (x, y) y tamaño (ancho, alto), con y hacia arriba y el centro del número en 0.
 */
export function trazosDeNumero(n: number): readonly (readonly [number, number, number, number])[] {
  const ancho = 0.024;
  const alto = 0.04;
  const g = 0.006;
  const horizontal = (y: number) => [0, y, ancho + g, g] as const;
  const vertical = (x: number, y: number) => [x, y, g, alto / 2 + g] as const;
  if (n === 1) {
    // La vara y su pico arriba a la izquierda.
    return [
      [0, 0, g, alto + g],
      [-g, alto / 2 - g / 2, g * 1.6, g],
    ];
  }
  // El 2: arriba, derecha de arriba, medio, izquierda de abajo y abajo.
  return [
    horizontal(alto / 2),
    vertical(ancho / 2, alto / 4),
    horizontal(0),
    vertical(-ancho / 2, -alto / 4),
    horizontal(-alto / 2),
  ];
}

/** Agrega la placa con sus ranuras y los números, en las medidas de la máquina (base en y = 0). */
export function agregarRanuras(piezas: Piezas): Piezas {
  const arriba = ALTO_MAQUINA + GROSOR_PLACA;
  const zFrente = FONDO_PLACA / 2 - GROSOR_NUMERO / 2;
  piezas.caja([PASO_RANURA * RANURAS + 0.02, GROSOR_PLACA, FONDO_PLACA], COLOR_PLACA, {
    pos: [0, ALTO_MAQUINA + GROSOR_PLACA / 2, 0],
    bisel: 0.003,
  });
  for (let i = 0; i < RANURAS; i++) {
    const x = xDeRanura(i);
    piezas.caja([LARGO_RODILLO + 0.012, 0.003, RADIO_RODILLO * 2 + 0.012], COLOR_RANURA, {
      pos: [x, arriba + 0.0015, Z_RANURA],
    });
    const centro = arriba + ALTO_NUMERO / 2;
    piezas.caja([ANCHO_NUMERO, ALTO_NUMERO, GROSOR_NUMERO], COLOR_PLACA, {
      pos: [x, centro, zFrente],
      bisel: 0.002,
    });
    for (const [dx, dy, ax, ay] of trazosDeNumero(i + 1)) {
      piezas.caja([ax, ay, 0.003], COLOR_NUMERO, {
        pos: [x + dx, centro + dy, zFrente + GROSOR_NUMERO / 2 + 0.0015],
      });
    }
  }
  return piezas;
}

/** Lee los rodillos puestos de los ajustes de la etiquetadora; otra cosa, ninguno. */
function rodillosDe(estado: unknown): readonly number[] {
  if (typeof estado !== 'object' || estado === null) return [];
  const r = (estado as { rodillos?: unknown }).rodillos;
  return Array.isArray(r) ? r.filter((x): x is number => typeof x === 'number') : [];
}

/** Cuánto ha bajado la palanca (0 arriba, 1 abajo) a los `t` segundos de la impresión. */
export function palancaEn(t: number): number {
  // Baja rápido en el primer 40 % y sube despacio en el resto.
  return idaYVuelta(t, DURACION_IMPRESION_S);
}

/** Cuánto ha salido la etiqueta (0 adentro, 1 afuera): empieza cuando la palanca llega abajo. */
export function etiquetaEn(t: number): number {
  const inicio = DURACION_IMPRESION_S * 0.4;
  return suave((t - inicio) / (DURACION_IMPRESION_S - inicio));
}

/**
 * @param raiz  la sala ya construida: se buscan la palanca, la etiquetadora y la registradora
 *              por su id. Si falta alguna, esa parte no se anima.
 */
export function animarEtiquetadora(raiz: Object3D): AnimacionSala {
  const palanca = raiz.getObjectByName('s1-palanca');
  const maquina = raiz.getObjectByName('s1-etiquetadora');
  const registradora = raiz.getObjectByName('s1-registradora');

  const etiqueta = new Mesh(
    new BoxGeometry(0.14, 0.004, 0.1),
    new MeshLambertMaterial({ color: 0xfdfefe }),
  );
  etiqueta.name = 'etiqueta-impresa';
  etiqueta.position.set(0, 0.08, ETIQUETA_DENTRO);
  etiqueta.visible = false;
  maquina?.add(etiqueta);

  const cajon = new Mesh(
    new BoxGeometry(0.38, 0.08, 0.3),
    new MeshLambertMaterial({ color: 0x3d4852 }),
  );
  cajon.name = 'cajon-registradora';
  cajon.position.set(0, 0.05, CAJON_CERRADO);
  // La moneda es la silueta del sello de la sala 1 en el mural de la portería.
  const moneda = new Mesh(
    new CylinderGeometry(0.045, 0.045, 0.012, 16),
    new MeshLambertMaterial({ color: 0xd4ac0d }),
  );
  moneda.position.set(0, 0.046, 0.07);
  cajon.add(moneda);
  registradora?.add(cajon);

  // La placa de las ranuras, unida a lo fijo de la sala en el sitio de la máquina.
  if (maquina) {
    raiz.updateMatrixWorld(true);
    const donde = raiz.worldToLocal(maquina.getWorldPosition(new Vector3()));
    const giro = (maquina.rotation.y * 180) / Math.PI;
    const placa = new Piezas();
    const pos: V3 = [donde.x, donde.y, donde.z];
    placa.en({ pos, giro: [0, giro, 0] }, () => agregarRanuras(placa));
    sumarAFija(raiz, 'ranuras-etiquetadora', placa);
  }

  // Un rodillo por ranura: aparece cuando el panel lo pone, en el mismo orden.
  const materialRodillo = new MeshLambertMaterial({ color: COLOR_RODILLO });
  const rodillos = Array.from({ length: RANURAS }, (_, i) => {
    const malla = new Mesh(
      new CylinderGeometry(RADIO_RODILLO, RADIO_RODILLO, LARGO_RODILLO, 12).rotateZ(Math.PI / 2),
      materialRodillo,
    );
    malla.name = `rodillo-${i + 1}`;
    malla.position.set(xDeRanura(i), ALTO_MAQUINA + GROSOR_PLACA + RADIO_RODILLO * 0.6, Z_RANURA);
    malla.visible = false;
    maquina?.add(malla);
    return malla;
  });
  const dejarRodillos = effect(() => {
    const deEsta = etapa.value?.puzzle === PUZZLE;
    const puestos = deEsta ? rodillosDe(mecanismo.value) : [];
    rodillos.forEach((malla, i) => (malla.visible = puestos[i] !== undefined));
  });

  /** Segundos desde que empezó la impresión en curso, o `null` si la máquina está quieta. */
  let impresion: number | null = null;
  let hayEtiqueta = false;
  let conSello = sellos.peek().includes(SALA);
  // Si la sala ya tenía su sello al entrar, el cajón está abierto desde el principio.
  let apertura = conSello ? 1 : 0;

  const colocarCajon = (): void => {
    cajon.visible = apertura > 0;
    cajon.position.z = mezclar(CAJON_CERRADO, CAJON_ABIERTO, suave(apertura));
  };
  colocarCajon();

  // El resultado que ya estaba al entrar no se anima: pasó antes de llegar.
  let ultimo = resultado.peek()?.n ?? 0;
  const dejarResultado = effect(() => {
    const r = resultado.value;
    if (!r || r.n === ultimo) return;
    ultimo = r.n;
    if (r.puzzle === PUZZLE) impresion = 0;
  });
  const dejarSellos = effect(() => {
    conSello = sellos.value.includes(SALA);
    if (!conSello) {
      // Partida nueva sin salir de la sala (solo pasa con `?sala=`): todo vuelve a su sitio.
      apertura = 0;
      colocarCajon();
    }
  });

  return {
    actualizar(dt) {
      if (impresion !== null) {
        impresion += dt;
        const t = impresion;
        if (palanca) palanca.rotation.x = ANGULO_PALANCA * palancaEn(t);
        const fuera = etiquetaEn(t);
        // La etiqueta anterior desaparece al bajar la palanca y sale una nueva.
        hayEtiqueta = fuera > 0;
        etiqueta.visible = hayEtiqueta;
        etiqueta.position.z = mezclar(ETIQUETA_DENTRO, ETIQUETA_FUERA, fuera);
        if (t >= DURACION_IMPRESION_S) impresion = null;
      }
      // El cajón espera a que termine la impresión que ganó el sello.
      if (conSello && impresion === null && apertura < 1) {
        if (apertura === 0) sonar('registradora');
        apertura = Math.min(1, apertura + dt / DURACION_CAJON_S);
        colocarCajon();
      }
    },
    get animando() {
      // La impresión y, con el sello, el cajón de la registradora que se abre.
      return impresion !== null || (conSello && apertura < 1);
    },
    get estado() {
      if (impresion !== null) return 'imprimiendo';
      if (apertura >= 1) return 'registradora-abierta';
      return hayEtiqueta ? 'etiqueta-impresa' : 'reposo';
    },
    liberar() {
      dejarResultado();
      dejarSellos();
      dejarRodillos();
    },
  };
}
