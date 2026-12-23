import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { PuzzleDe } from '../../src/content/esquema';
import {
  caminarHasta,
  continuarEn,
  mirarHacia,
  tocarObjeto,
  type Caja,
  type Punto3,
} from './escena';

// Correcciones del 5 dic (tarde, sesión C): en la sala 2, «Ver la gráfica» quedaba debajo del pie
// del panel cuando la respuesta de la corrida salía arriba, y ya no se podía abrir.
//
// Correcciones del 23 dic (sesión C): el error seguía. El intento que resuelve la estación también
// se corre, pero el marco escondía todo el panel de la máquina en cuanto la estación quedaba
// resuelta: la columna se quedaba solo con el enunciado, sin perilla, sin «Ver la gráfica» y sin
// lo que pasó. Y al salir y volver a entrar, la columna abría arriba y el botón pegado tapaba la
// perilla. Aquí, en las tres estaciones, en la franja del celular (740×360) o la ventana normal
// del PC (1280×720), y en una ventana alta y angosta (1200×960), tres intentos seguidos como un
// estudiante: uno que falla con la gráfica cerrada, otro que falla con la gráfica abierta, salir y
// volver a entrar, y el que resuelve.

// El WebGL de las pruebas se dibuja con la CPU, y cada estación son tres corridas en tiempo real.
test.slow();

const TITULO = 'Los tanques y el graficador';
/** Lo que se espera a que suene la campana más larga (12 s), con el equipo ocupado. */
const HASTA_LA_CAMPANA = { timeout: 40_000 };

/** El caudal de la perilla A que resuelve cada estación: el campo `solucion` del puzzle. */
const puzzle = JSON.parse(
  readFileSync(new URL('../../src/content/puzzles/s2-tanques.json', import.meta.url), 'utf8'),
) as PuzzleDe<'tanques'>;
const caudalQueResuelve = (n: number): number => {
  const solucion = puzzle.etapas[n - 1]?.solucion;
  if (!solucion) throw new Error(`sin solución para la estación ${n}`);
  return solucion.a.caudal;
};

/** Camina hasta el tablero de la estación y lo usa, como un estudiante. */
async function abrirEstacion(
  page: Page,
  caja: Caja,
  conDedo: boolean,
  n: number,
): Promise<Locator> {
  const tablero: Punto3 = [[-2, -0.4, 2][n - 1] ?? 2, 0.55, -0.85];
  await mirarHacia(page, caja, tablero, conDedo);
  await caminarHasta(page, caja, conDedo, (_x, z) => z < 0.9);
  const nombre = new RegExp(`Usar.*Tablero de la estación ${n}`);
  const usar = page.getByRole('button', { name: nombre });
  const panel = page.getByRole('dialog', { name: TITULO });
  for (let intento = 0; intento < 3 && !(await panel.isVisible()); intento++) {
    await tocarObjeto(page, caja, tablero, conDedo, nombre);
    await usar.click({ timeout: 5000 }).catch(() => undefined);
    await panel.waitFor({ timeout: 10_000 }).catch(() => undefined);
  }
  await expect(panel).toBeVisible();
  return panel;
}

/**
 * El botón se ve entero dentro de la columna y es lo que recibe un toque en su centro: no lo
 * tapa el pie ni el botón pegado abajo, ni queda fuera de lo que se desplaza.
 */
async function aLaVista(boton: Locator, que: string): Promise<void> {
  await expect(boton, `${que}: el botón existe`).toBeVisible();
  await expect
    .poll(
      () =>
        boton.evaluate((b) => {
          const r = b.getBoundingClientRect();
          const cuerpo = b.closest('.dialogo-cuerpo')?.getBoundingClientRect();
          if (!cuerpo) return 'sin columna';
          if (r.top < cuerpo.top - 1 || r.bottom > cuerpo.bottom + 1) {
            return `fuera de la columna: ${Math.round(r.top)}–${Math.round(r.bottom)} de ${Math.round(cuerpo.top)}–${Math.round(cuerpo.bottom)}`;
          }
          const tocado = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return tocado && b.contains(tocado) ? 'ok' : 'tapado';
        }),
      { message: `${que}: «${await boton.textContent()}» a la vista` },
    )
    .toBe('ok');
}

/** El principio de lo que pasó no se sale por arriba de la columna. */
async function respuestaArriba(respuesta: Locator, que: string): Promise<void> {
  await expect
    .poll(
      () =>
        respuesta.evaluate((r) => {
          const cuerpo = r.closest('.dialogo-cuerpo')?.getBoundingClientRect();
          return cuerpo ? r.getBoundingClientRect().top >= cuerpo.top - 1 : false;
        }),
      { message: `${que}: lo que pasó se lee desde el principio` },
    )
    .toBe(true);
}

const VENTANAS = [
  // La del proyecto: en el celular, el más bajo que se prueba (como en las capturas de la franja);
  // en el PC, la ventana normal de Desktop Chrome (1280×720).
  { nombre: 'franja', tamano: null },
  // La ventana alta y angosta de las capturas de Alex (app de Windows).
  { nombre: 'ventana alta', tamano: { width: 1200, height: 960 } },
] as const;

for (const ventana of VENTANAS) {
  for (const n of [1, 2, 3]) {
    test(`${ventana.nombre}, estación ${n}: perilla, gráfica y palanca en tres intentos seguidos`, async ({
      page,
    }, info) => {
      const conDedo = info.project.use.hasTouch === true;
      const tamano =
        ventana.tamano ?? (info.project.name === 'celular' ? { width: 740, height: 360 } : null);
      // El tamaño va antes de entrar: la caja del canvas se mide al continuar la partida.
      if (tamano) await page.setViewportSize(tamano);
      const caja = await continuarEn(page, { sala: 's2-laboratorio', etapas: n - 1 });
      let panel = await abrirEstacion(page, caja, conDedo, n);
      await expect(panel).toContainText(`Sala 2 · Etapa ${n} de 3`);
      const palanca = () => panel.getByRole('button', { name: 'Bajar la palanca' });
      const verGrafica = () => panel.getByRole('button', { name: 'Ver la gráfica' });
      const volver = () => panel.getByRole('button', { name: 'Volver a la perilla' });
      const alaSala = () => panel.getByRole('button', { name: 'Volver a la sala' });
      const grafica = () => panel.locator('.graficador');
      const reloj = () => panel.locator('.corrida-reloj');
      const respuesta = () => panel.locator('.respuesta');
      const mas = () =>
        panel.getByRole('button', { name: 'Más: Perilla verde: caudal del tanque A' });
      const perilla = () => panel.locator('.tanques-perilla .pasos-valor');

      // Al abrir, la gráfica está cerrada; la perilla y su botón, a la vista.
      await expect(grafica()).toBeHidden();
      await aLaVista(verGrafica(), 'al abrir');
      await aLaVista(mas(), 'al abrir');
      await expect(perilla()).toHaveText('0 cm/s');

      // Intento 1 (falla: la perilla en 0), con la gráfica cerrada al arrancar: la perilla y el
      // botón siguen ahí mientras corre, y la gráfica se abre y se cierra sin parar la corrida.
      await palanca().click();
      await expect(reloj()).toContainText('Corriendo');
      await aLaVista(verGrafica(), 'intento 1, corriendo');
      await aLaVista(mas(), 'intento 1, corriendo');
      await verGrafica().click();
      await expect(grafica()).toBeVisible();
      await aLaVista(volver(), 'intento 1, con la gráfica abierta');
      await volver().click();
      await expect(grafica()).toBeHidden();
      await aLaVista(verGrafica(), 'intento 1, otra vez cerrada');

      // Al sonar la campana, lo que pasó sale arriba, y debajo la perilla y el botón.
      await expect(respuesta()).toBeVisible(HASTA_LA_CAMPANA);
      await expect(palanca()).toBeVisible(HASTA_LA_CAMPANA);
      await aLaVista(verGrafica(), 'intento 1, terminado');
      await aLaVista(mas(), 'intento 1, terminado');
      await respuestaArriba(respuesta(), 'intento 1, terminado');

      // Intento 2 (falla: 1 cm/s no alcanza en ninguna estación), con la gráfica abierta al
      // arrancar: se ve dibujar y sigue abierta al terminar.
      await mas().click();
      await expect(perilla()).toHaveText('1 cm/s');
      await verGrafica().click();
      await expect(grafica()).toBeVisible();
      await palanca().click();
      await expect(reloj()).toContainText('Corriendo');
      await expect(grafica()).toBeVisible();
      await aLaVista(volver(), 'intento 2, corriendo');
      await expect(palanca()).toBeVisible(HASTA_LA_CAMPANA);
      await expect(grafica()).toBeVisible();
      await aLaVista(volver(), 'intento 2, terminado');
      // «Volver a la perilla»: lo que pasó, la perilla y el botón para abrirla otra vez.
      await volver().click();
      await expect(grafica()).toBeHidden();
      await expect(respuesta()).toBeVisible();
      await aLaVista(verGrafica(), 'intento 2, cerrada otra vez');
      await aLaVista(mas(), 'intento 2, cerrada otra vez');

      // Salir del panel y volver a entrar: lo que pasó sigue, y la perilla no queda detrás del
      // botón pegado abajo (en 740×360 la tapaba).
      await panel.getByRole('button', { name: 'Cerrar' }).click();
      await expect(panel).toBeHidden();
      panel = await abrirEstacion(page, caja, conDedo, n);
      await expect(respuesta()).toBeVisible();
      await expect(perilla()).toHaveText('1 cm/s');
      await aLaVista(mas(), 'al volver a entrar');
      await aLaVista(verGrafica(), 'al volver a entrar');
      // La palanca va en el pie del panel, fuera de la columna.
      await expect(palanca()).toBeInViewport();
      await respuestaArriba(respuesta(), 'al volver a entrar');

      // Intento 3, el que resuelve, con la gráfica cerrada al arrancar. Era el error: la columna se
      // quedaba solo con el enunciado, sin perilla y sin «Ver la gráfica».
      const bien = caudalQueResuelve(n);
      for (let c = 1; c < bien; c++) await mas().click();
      await expect(perilla()).toHaveText(`${bien} cm/s`);
      await palanca().click();
      await expect(reloj()).toContainText('Corriendo');
      await aLaVista(mas(), 'intento 3, corriendo');
      await aLaVista(verGrafica(), 'intento 3, corriendo');
      // La gráfica se abre mientras corre y sigue abierta cuando la estación queda resuelta.
      await verGrafica().click();
      await expect(grafica()).toBeVisible();
      await aLaVista(volver(), 'intento 3, con la gráfica abierta');
      await expect(alaSala()).toBeVisible(HASTA_LA_CAMPANA);
      // La 3 es la última: ahí no se enciende otra estación, se gana el sello.
      await expect(panel).toContainText(
        n < 3 ? `La estación ${n} quedó resuelta` : 'Las tres estaciones quedaron resueltas',
      );
      await expect(grafica()).toBeVisible();
      await aLaVista(volver(), 'intento 3, resuelta');
      // Al cerrarla: lo que pasó, la perilla (ya quieta) y el botón para abrirla otra vez.
      await volver().click();
      await expect(grafica()).toBeHidden();
      await expect(respuesta()).toBeVisible();
      await expect(perilla()).toHaveText(`${bien} cm/s`);
      await expect(mas()).toBeDisabled();
      await aLaVista(mas(), 'intento 3, resuelta');
      await aLaVista(verGrafica(), 'intento 3, resuelta');
      await respuestaArriba(respuesta(), 'intento 3, resuelta');
      await verGrafica().click();
      await expect(grafica()).toBeVisible();
      await expect(alaSala()).toBeInViewport();
    });
  }
}
