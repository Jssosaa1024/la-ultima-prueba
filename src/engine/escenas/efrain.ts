/**
 * Don Efraín en las escenas de los finales (correcciones del 5 dic, tarde). Antes era una
 * silueta hecha por código y los estudiantes creían que el juego estaba roto. Ahora es un
 * personaje del mismo paquete CC0 que los estudiantes del cooperativo (`coop/personajes.ts`):
 * Kenney Mini Characters, `character-male-c`, un adulto de gorra y uniforme azul oscuro, a
 * 1,7 m (los estudiantes miden 1,4 m). Lo publica `optimize-models` con solo el clip `idle`.
 *
 * - **Gesto:** la gorra viene pegada a la malla de la cabeza, así que no se la quita: en «El
 *   legado» gira despacio la cabeza hacia la cámara (`giroDeCabeza`).
 * - **Luz suave de frente:** está a contraluz (la puerta abierta a la calle). Para que se le vean
 *   la ropa y la cara, su material brilla un poco con su propia textura (emisivo), como si una
 *   luz suave le diera de frente. Sin otra luz dinámica: el presupuesto es de dos.
 * - **Costo:** 837 triángulos, una draw call, unos 95 KB. Se descarga solo para un final, no
 *   para la intro, y se libera con la escena.
 */
import { AnimationMixer, Quaternion, Vector3 } from 'three';
import type { Bone, Material, MeshLambertMaterial, Object3D, SkinnedMesh } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { liberarObjeto } from '../carga/liberar';
import { urlDeAsset } from '../carga/manifiesto';
import type { IndiceAssets } from '../carga/manifiesto';
import { aLambert } from '../salas/modelos';

/** Id del GLB en el manifiesto. */
export const ARCHIVO_EFRAIN = 'compartido/efrain';
const CLIP_QUIETO = 'idle';
const HUESO_CABEZA = 'head';
/** Cuánto brilla con su textura (0 a 1): la luz suave de frente. */
export const LUZ_DE_FRENTE = 0.42;
/** La cabeza no gira más que esto respecto al cuerpo. */
export const GIRO_CABEZA_MAX = (65 * Math.PI) / 180;
/** El gesto: espera un momento mirando la pantalla y gira la cabeza en este tiempo. */
export const ESPERA_GIRO_S = 1.2;
export const DURACION_GIRO_S = 1.6;

/** Sube despacio y llega despacio. */
const suave = (t: number): number => t * t * (3 - 2 * t);

/** El ángulo de `a` llevado a (−π, π]. */
function envolver(a: number): number {
  let r = a % (2 * Math.PI);
  if (r > Math.PI) r -= 2 * Math.PI;
  if (r <= -Math.PI) r += 2 * Math.PI;
  return r;
}

/**
 * Cuánto gira la cabeza (radianes, positivo hacia su izquierda) para mirar a la cámara: Don
 * Efraín está en (`x`, `z`) con el cuerpo girado `rumbo` (mira hacia +Z con rumbo 0), lleva
 * `segundos` en el plano y la cámara está en (`camX`, `camZ`). Con movimiento reducido, la
 * cabeza ya está girada desde el primer cuadro.
 */
export function giroDeCabeza(
  x: number,
  z: number,
  rumbo: number,
  camX: number,
  camZ: number,
  segundos: number,
  reducido: boolean,
): number {
  const hacia = Math.atan2(camX - x, camZ - z);
  const meta = Math.min(GIRO_CABEZA_MAX, Math.max(-GIRO_CABEZA_MAX, envolver(hacia - rumbo)));
  if (reducido) return meta;
  const t = Math.min(1, Math.max(0, (segundos - ESPERA_GIRO_S) / DURACION_GIRO_S));
  return meta * suave(t);
}

export interface Efrain {
  /** Pies en y = 0, mirando hacia +Z. Lo mueve el director. */
  readonly raiz: Object3D;
  /** Avanza el clip de quieto y pone la cabeza girada `giro` radianes. */
  actualizar(dt: number, giro: number): void;
  liberar(): void;
}

/** Prepara el GLB cargado. `null` si no trae el clip de quieto o la cabeza. */
export function crearEfrain(gltf: GLTF): Efrain | null {
  const quieto = gltf.animations.find((c) => c.name === CLIP_QUIETO);
  const cabeza = gltf.scene.getObjectByName(HUESO_CABEZA) as Bone | undefined;
  const raiz = gltf.scene;
  if (!quieto || !cabeza) {
    console.warn('El modelo de Don Efraín no trae el clip de quieto o la cabeza');
    liberarObjeto(raiz);
    return null;
  }
  raiz.name = 'escena-efrain';
  aLambert(raiz);
  const esqueletos: SkinnedMesh[] = [];
  raiz.traverse((o) => {
    const malla = o as SkinnedMesh;
    if (!malla.isMesh) return;
    // Con la puerta detrás, la cámara del final no lo debe dejar por fuera del cuadro.
    malla.frustumCulled = false;
    if (malla.isSkinnedMesh) esqueletos.push(malla);
    for (const m of Array.isArray(malla.material) ? malla.material : [malla.material]) {
      const l = m as Material & Partial<MeshLambertMaterial>;
      if (!l.isMeshLambertMaterial || !l.map || !l.emissive) continue;
      l.emissiveMap = l.map;
      l.emissive.setScalar(LUZ_DE_FRENTE);
    }
  });
  const mezclador = new AnimationMixer(raiz);
  mezclador.clipAction(quieto).play();
  const arriba = new Vector3(0, 1, 0);
  const girada = new Quaternion();
  return {
    raiz,
    actualizar(dt, giro) {
      mezclador.update(dt);
      // Encima de lo que hace el clip con la cabeza: el giro alrededor de la vertical.
      if (giro !== 0) cabeza.quaternion.premultiply(girada.setFromAxisAngle(arriba, giro));
    },
    liberar() {
      mezclador.stopAllAction();
      mezclador.uncacheRoot(raiz);
      for (const s of esqueletos) s.skeleton.dispose();
      raiz.removeFromParent();
      liberarObjeto(raiz);
    },
  };
}

/** Descarga a Don Efraín. `null` si no está en el manifiesto o falla la descarga. */
export async function cargarEfrain(
  indice: IndiceAssets,
  cargar: (url: string) => Promise<GLTF>,
): Promise<Efrain | null> {
  const url = urlDeAsset(indice, ARCHIVO_EFRAIN, 'glb');
  if (!url) return null;
  try {
    return crearEfrain(await cargar(url));
  } catch (error: unknown) {
    console.warn('No se pudo cargar a Don Efraín', error);
    return null;
  }
}
