/**
 * El aviso «Arrastra para girar la cámara» sale una sola vez en este equipo (correcciones del
 * 5 dic, sesión C). Se recuerda en `localStorage`, que puede no existir o fallar (Safari en
 * modo privado): entonces el aviso sale en cada partida, que no hace daño.
 */
const CLAVE = 'lup:aviso-camara';

/** El jugador ya vio el aviso. Lo guardado es texto no confiable: solo vale `'1'`. */
export function avisoCamaraVisto(almacen: Pick<Storage, 'getItem'> | null = guardado()): boolean {
  try {
    return almacen?.getItem(CLAVE) === '1';
  } catch {
    return false;
  }
}

export function marcarAvisoCamara(almacen: Pick<Storage, 'setItem'> | null = guardado()): void {
  try {
    almacen?.setItem(CLAVE, '1');
  } catch {
    // Sin almacenamiento, el aviso volverá a salir: no pasa nada.
  }
}

function guardado(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
