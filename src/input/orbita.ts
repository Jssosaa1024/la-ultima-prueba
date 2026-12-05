/**
 * Cámara libre durante el ejercicio (correcciones del 5 dic): con la máquina encuadrada, un
 * dedo (o el ratón con el botón izquierdo) que arrastra sobre la escena gira la cámara alrededor
 * de la máquina. Un doble toque vuelve al encuadre inicial.
 *
 * Solo escucha mientras `activa()` es verdad; el resto del tiempo el canvas lo usan los
 * controles de siempre (input/tactil.ts e input/escritorio.ts), que con un panel abierto no
 * hacen nada.
 */
import { esToque } from './toque';

/** Tiempo máximo entre dos toques para que cuenten como doble toque, en ms. */
export const DOBLE_TOQUE_MS = 400;
/** Distancia máxima entre los dos toques de un doble toque, en píxeles CSS. */
export const DOBLE_TOQUE_PX = 40;

export interface OpcionesOrbita {
  activa: () => boolean;
  /** El dedo se movió (dx, dy) píxeles CSS. */
  alGirar: (dx: number, dy: number) => void;
  /** Dos toques cortos seguidos en el mismo lugar. */
  alDobleToque: () => void;
}

interface Dedo {
  id: number;
  inicioX: number;
  inicioY: number;
  ultimoX: number;
  ultimoY: number;
  tiempo: number;
  recorrido: number;
}

/** Decide si un toque corto completa un doble toque con el anterior. Sin DOM, para los tests. */
export function esDobleToque(
  anterior: { x: number; y: number; tiempo: number } | null,
  actual: { x: number; y: number; tiempo: number },
): boolean {
  return (
    anterior !== null &&
    actual.tiempo - anterior.tiempo <= DOBLE_TOQUE_MS &&
    Math.hypot(actual.x - anterior.x, actual.y - anterior.y) <= DOBLE_TOQUE_PX
  );
}

export function conectarOrbita(
  canvas: HTMLCanvasElement,
  { activa, alGirar, alDobleToque }: OpcionesOrbita,
): () => void {
  let dedo: Dedo | null = null;
  let ultimoToque: { x: number; y: number; tiempo: number } | null = null;

  const local = (e: PointerEvent): { x: number; y: number } => {
    const caja = canvas.getBoundingClientRect();
    return { x: e.clientX - caja.left, y: e.clientY - caja.top };
  };

  const alBajar = (e: PointerEvent): void => {
    if (!activa() || dedo !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const { x, y } = local(e);
    dedo = {
      id: e.pointerId,
      inicioX: x,
      inicioY: y,
      ultimoX: x,
      ultimoY: y,
      tiempo: e.timeStamp,
      recorrido: 0,
    };
    canvas.setPointerCapture(e.pointerId);
    // Sin los eventos de ratón de compatibilidad: el foco se queda en el panel (Escape lo cierra).
    e.preventDefault();
  };

  const alMover = (e: PointerEvent): void => {
    if (!dedo || e.pointerId !== dedo.id) return;
    const { x, y } = local(e);
    const dx = x - dedo.ultimoX;
    const dy = y - dedo.ultimoY;
    dedo.recorrido += Math.hypot(dx, dy);
    dedo.ultimoX = x;
    dedo.ultimoY = y;
    if (activa() && (dx !== 0 || dy !== 0)) alGirar(dx, dy);
  };

  const alSoltar = (e: PointerEvent): void => {
    if (!dedo || e.pointerId !== dedo.id) return;
    const d = dedo;
    dedo = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (e.type !== 'pointerup' || !activa()) return;
    const { x, y } = local(e);
    const fin = { x, y, tiempo: e.timeStamp };
    if (!esToque({ x: d.inicioX, y: d.inicioY, tiempo: d.tiempo }, fin, d.recorrido)) return;
    if (esDobleToque(ultimoToque, fin)) {
      ultimoToque = null;
      alDobleToque();
    } else {
      ultimoToque = fin;
    }
  };

  canvas.addEventListener('pointerdown', alBajar);
  canvas.addEventListener('pointermove', alMover);
  canvas.addEventListener('pointerup', alSoltar);
  canvas.addEventListener('pointercancel', alSoltar);
  return () => {
    canvas.removeEventListener('pointerdown', alBajar);
    canvas.removeEventListener('pointermove', alMover);
    canvas.removeEventListener('pointerup', alSoltar);
    canvas.removeEventListener('pointercancel', alSoltar);
  };
}
