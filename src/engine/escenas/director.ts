/**
 * Director de las escenas de la historia (Historia A): mueve una cámara propia por la portería
 * según los planos de `content/escenas.ts` y pone lo que la escena necesita y la sala no tiene:
 * Don Efraín, la pantalla encima del casillero y la luz de la calle cuando la puerta de salida
 * está abierta.
 *
 * Don Efraín es un personaje del paquete CC0 de los estudiantes (`efrain.ts`, correcciones del
 * 5 dic, tarde): llega con `opciones.efrain` mientras empieza la escena y, si no ha llegado o no
 * se pudo cargar, no está (la intro no lo pide). La pantalla y la luz son geometría por código
 * (cinco draw calls). Todo se libera con `liberar()` al terminar la escena. La cámara del
 * jugador no se toca.
 */
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
} from 'three';
import type { Object3D } from 'three';
import {
  escenaPorId,
  orientacionHacia,
  PANTALLA,
  planoEn,
  tomaEn,
  type EscenaId,
  type EstadoPantalla,
  type Plano,
} from '../../content/escenas';
import { liberarObjeto } from '../carga/liberar';
import { aplicarACamara } from '../jugador/camara';
import { sonar } from '../audio/eventos';
import { giroDeCabeza } from './efrain';
import type { Efrain as ModeloEfrain } from './efrain';

/** Más cerrado que la cámara del jugador (70°): se ve como un plano de cine. */
const FOV_ESCENA = 58;

const COLOR_PANTALLA: Readonly<Record<EstadoPantalla, number>> = {
  apagada: 0x07090c,
  encendida: 0x2c5fae,
  copiando: 0x2f8a58,
  borrada: 0x7c2a22,
};

/** La puerta de salida mide 1,6 × 2,4 m y está en la pared norte (`salas.json`). */
const PUERTA = { ancho: 1.5, alto: 2.3, z: -4.955 };

export interface Director {
  /** Cámara con la que se dibuja mientras dura la escena. */
  readonly camara: PerspectiveCamera;
  /** Pone la escena en el instante `ms` (`performance.now()`). Devuelve dónde está la cámara. */
  actualizar(ms: number, aspecto: number): { x: number; z: number };
  /**
   * Don Efraín en el plano actual: `''` si el plano no lo pide, `cargando` si lo pide y aún no
   * llega (o no se pudo cargar) y `visible`. Para las e2e (`data-efrain`).
   */
  readonly efrain: '' | 'cargando' | 'visible';
  liberar(): void;
}

export interface OpcionesDirector {
  id: EscenaId;
  /** `performance.now()` del inicio (`signals/escena.ts`). */
  desde: number;
  /** La portería ya construida: los props cuelgan de ella y se esconde la puerta al abrirla. */
  raiz: Object3D;
  /** `prefers-reduced-motion`: sin desplazamientos de cámara, un corte por plano. */
  reducido: () => boolean;
  /** Para las pruebas: sin sonidos. */
  sonar?: typeof sonar;
  /**
   * Descarga a Don Efraín. Se llama solo si algún plano de la escena lo pide; el director se
   * queda con él y lo libera al terminar.
   */
  efrain?: () => Promise<ModeloEfrain | null>;
}

/** La pantalla de la portería: un monitor sobre el casillero; el vidrio cambia de color. */
function crearPantalla(): { grupo: Group; vidrio: MeshBasicMaterial } {
  const grupo = new Group();
  grupo.name = 'escena-pantalla';
  const negro = new MeshLambertMaterial({ color: 0x1b1d22 });
  const marco = new Mesh(new BoxGeometry(0.8, 0.5, 0.06), negro);
  // El pie llega al techo del casillero (1,8 m).
  const pie = new Mesh(new BoxGeometry(0.14, 0.1, 0.14), negro);
  pie.position.y = 1.85 - PANTALLA[1];
  const vidrio = new MeshBasicMaterial({ color: COLOR_PANTALLA.apagada });
  const plano = new Mesh(new PlaneGeometry(0.72, 0.42), vidrio);
  plano.position.z = 0.031;
  grupo.add(marco, pie, plano);
  grupo.position.set(PANTALLA[0], PANTALLA[1], PANTALLA[2]);
  return { grupo, vidrio };
}

/** La puerta abierta: la luz de la calle, cálida, del tamaño del vano. */
function crearLuzPuerta(): Mesh {
  const luz = new Mesh(
    new PlaneGeometry(PUERTA.ancho, PUERTA.alto),
    new MeshBasicMaterial({ color: 0xf4d59a }),
  );
  luz.name = 'escena-luz-puerta';
  luz.position.set(0, PUERTA.alto / 2, PUERTA.z);
  return luz;
}

export function crearDirector(o: OpcionesDirector): Director {
  const escena = escenaPorId(o.id);
  const tocar = o.sonar ?? sonar;
  const camara = new PerspectiveCamera(FOV_ESCENA, 1, 0.05, 50);
  const props = new Group();
  props.name = 'escena-props';
  const pantalla = crearPantalla();
  const luz = crearLuzPuerta();
  props.add(pantalla.grupo, luz);
  o.raiz.add(props);

  let planoAnterior = -1;
  let planoSonado = -1;
  let enPlano: Plano | null = null;
  // Don Efraín llega aparte (un GLB): mientras tanto, no está.
  let efrain: ModeloEfrain | null = null;
  let liberado = false;
  if (o.efrain && escena.planos.some((p) => p.efrain)) {
    void o.efrain().then((cargado) => {
      if (!cargado) return;
      if (liberado) {
        cargado.liberar();
        return;
      }
      efrain = cargado;
      efrain.raiz.visible = false;
      props.add(efrain.raiz);
      // Se acomoda en el siguiente cuadro, en el plano en que vaya.
      planoAnterior = -1;
    });
  }
  let anteriorMs = NaN;

  // La puerta de salida (su modelo) se esconde cuando está abierta; al terminar, vuelve.
  const puerta = o.raiz.getObjectByName('porteria-salida') ?? null;
  const puertaVisible = puerta?.visible ?? true;

  const aplicarPlano = (p: Plano): void => {
    pantalla.vidrio.color.setHex(COLOR_PANTALLA[p.pantalla ?? 'apagada']);
    pantalla.grupo.visible = p.pantalla !== undefined;
    luz.visible = p.puerta === true;
    if (puerta) puerta.visible = p.puerta === true ? false : puertaVisible;
    const e = p.efrain ?? null;
    if (efrain) {
      efrain.raiz.visible = e !== null;
      if (e) {
        efrain.raiz.position.set(e.x, 0, e.z);
        efrain.raiz.rotation.y = Math.atan2(e.mira[0] - e.x, e.mira[1] - e.z);
      }
    }
  };

  return {
    camara,
    actualizar(ms, aspecto) {
      const t = (ms - o.desde) / 1000;
      // Después del último plano se queda en el último cuadro hasta que la interfaz la cierre.
      const ultimo = escena.planos.length - 1;
      const en = planoEn(escena, t) ?? {
        indice: ultimo,
        plano: escena.planos[ultimo] as Plano,
        avance: 1,
      };
      if (en.indice !== planoAnterior) {
        // El sonido, solo al empezar el plano (no cuando llega Don Efraín).
        if (en.indice !== planoSonado) {
          planoSonado = en.indice;
          if (en.plano.sonido) tocar(en.plano.sonido);
        }
        planoAnterior = en.indice;
        aplicarPlano(en.plano);
      }
      enPlano = en.plano;
      const reducido = o.reducido();
      const toma = tomaEn(en.plano, en.avance, reducido);
      camara.position.set(toma.pos[0], toma.pos[1], toma.pos[2]);
      const e = en.plano.efrain ?? null;
      if (efrain && e) {
        const dt = Number.isNaN(anteriorMs)
          ? 0
          : Math.min(0.1, Math.max(0, (ms - anteriorMs) / 1000));
        const giro = e.giraCabeza
          ? giroDeCabeza(
              e.x,
              e.z,
              efrain.raiz.rotation.y,
              toma.pos[0],
              toma.pos[2],
              en.avance * en.plano.dura,
              reducido,
            )
          : 0;
        efrain.actualizar(dt, giro);
      }
      anteriorMs = ms;
      aplicarACamara(camara, orientacionHacia(toma.pos, toma.mira));
      if (camara.aspect !== aspecto) {
        camara.aspect = aspecto;
        camara.updateProjectionMatrix();
      }
      return { x: toma.pos[0], z: toma.pos[2] };
    },
    get efrain() {
      if (!enPlano?.efrain) return '';
      return efrain?.raiz.visible ? 'visible' : 'cargando';
    },
    liberar() {
      liberado = true;
      efrain?.liberar();
      efrain = null;
      if (puerta) puerta.visible = puertaVisible;
      props.removeFromParent();
      liberarObjeto(props);
    },
  };
}
