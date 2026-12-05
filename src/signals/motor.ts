import { signal } from '@preact/signals';

/**
 * Estado del motor 3D (T12). Lo escribe engine/, lo lee ui/.
 * - `cargando`: todavía no hay escena.
 * - `activo`: dibuja en cada cuadro.
 * - `pausado`: la pestaña está oculta; no se dibuja ni avanza el juego.
 * - `detenido`: se liberó todo (al salir de /jugar).
 */
export type EstadoMotor = 'cargando' | 'activo' | 'pausado' | 'detenido';

export const estadoMotor = signal<EstadoMotor>('detenido');

/**
 * Encuadre de la máquina (corrección del 25 de noviembre): con el panel de una máquina abierto,
 * la cámara se acerca y la deja en la parte de la pantalla que el panel no tapa.
 * - `libre`: se dibuja con la cámara del jugador.
 * - `acercando` y `volviendo`: la cámara va hacia la máquina o de vuelta (unos 0,6 s).
 * - `encuadrada`: la máquina está en su sitio; el panel puede animarse sin que la cámara se mueva.
 * Lo escribe engine/ (motor.ts); lo lee ui/ (sesión C).
 */
export type EstadoEncuadre = 'libre' | 'acercando' | 'encuadrada' | 'volviendo';

export const encuadre = signal<EstadoEncuadre>('libre');

/**
 * Cámara libre durante el ejercicio (correcciones del 5 dic, sesión A): con la máquina
 * encuadrada, el jugador gira la cámara alrededor de ella arrastrando el dedo o el ratón.
 * - `camaraGirada`: la cámara ya no está en el encuadre inicial. La escribe engine/; la lee ui/
 *   (sesión C) para mostrar el botón que vuelve.
 * - `volverAlEncuadre()`: la acción de ese botón. Vuelve al encuadre inicial (un corte con
 *   `prefers-reduced-motion`). También vuelve con un doble toque sobre la escena y al abrir de
 *   nuevo el panel.
 */
export const camaraGirada = signal(false);

/** Cuántas veces se pidió volver al encuadre. Lo cambia `volverAlEncuadre()`; lo lee engine/. */
export const pedidoVolverEncuadre = signal(0);

export function volverAlEncuadre(): void {
  pedidoVolverEncuadre.value += 1;
}
