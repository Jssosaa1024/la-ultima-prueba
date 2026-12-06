import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { caminarHasta, continuarEn, mirarHacia, tocarObjeto, type Punto3 } from './escena';

// Correcciones del 5 dic (tarde, sesión C): en la sala 2, «Ver la gráfica» quedaba debajo del pie
// del panel cuando la respuesta de la corrida salía arriba, y ya no se podía abrir. Aquí, en las
// tres etapas, dos intentos seguidos: el primero arranca con la gráfica cerrada (se abre y se
// cierra mientras corre) y el segundo con la gráfica abierta, que sigue abierta al terminar.

// El WebGL de las pruebas se dibuja con la CPU, y cada etapa son dos corridas en tiempo real.
test.slow();

const TITULO = 'Los tanques y el graficador';
/** Lo que se espera a que suene la campana más larga (12 s), con el equipo ocupado. */
const HASTA_LA_CAMPANA = { timeout: 40_000 };

async function abrirEstacion(page: Page, conDedo: boolean, n: number): Promise<Locator> {
  const caja = await continuarEn(page, { sala: 's2-laboratorio', etapas: n - 1 });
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
 * tapa el pie ni queda fuera de lo que se desplaza.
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

for (const n of [1, 2, 3]) {
  test(`estación ${n}: la gráfica se abre en cada intento y sigue abierta en el siguiente`, async ({
    page,
  }, info) => {
    const conDedo = info.project.use.hasTouch === true;
    // El celular más bajo que se prueba, como en las capturas de la franja.
    if (info.project.name === 'celular') await page.setViewportSize({ width: 740, height: 360 });
    const panel = await abrirEstacion(page, conDedo, n);
    await expect(panel).toContainText(`Sala 2 · Etapa ${n} de 3`);
    const palanca = panel.getByRole('button', { name: 'Bajar la palanca' });
    const verGrafica = panel.getByRole('button', { name: 'Ver la gráfica' });
    const volver = panel.getByRole('button', { name: 'Volver a la perilla' });
    const grafica = panel.locator('.graficador');
    const reloj = panel.locator('.corrida-reloj');
    const respuesta = panel.locator('.respuesta');
    const perilla = panel.getByRole('button', { name: 'Más: Perilla verde: caudal del tanque A' });

    // Al abrir, la gráfica está cerrada y su botón a la vista.
    await expect(grafica).toBeHidden();
    await aLaVista(verGrafica, 'al abrir');

    // Intento 1, con la gráfica cerrada al arrancar: el botón sigue ahí mientras corre, y la
    // gráfica se abre y se cierra sin parar la corrida.
    await palanca.click();
    await expect(reloj).toContainText('Corriendo');
    await aLaVista(verGrafica, 'intento 1, corriendo');
    await verGrafica.click();
    await expect(grafica).toBeVisible();
    await aLaVista(volver, 'intento 1, con la gráfica abierta');
    await volver.click();
    await expect(grafica).toBeHidden();
    await aLaVista(verGrafica, 'intento 1, otra vez cerrada');

    // Al sonar la campana, lo que pasó sale arriba y el botón no se va (era el error).
    await expect(respuesta).toBeVisible(HASTA_LA_CAMPANA);
    await expect(palanca).toBeVisible(HASTA_LA_CAMPANA);
    await expect(panel).toContainText(`Sala 2 · Etapa ${n} de 3`);
    await aLaVista(verGrafica, 'intento 1, terminado');
    // El botón no tapa la perilla: la columna se desplaza para dejar a la vista el principio de
    // lo que pasó, la perilla y el botón.
    await aLaVista(perilla, 'intento 1, terminado');
    await expect
      .poll(() =>
        respuesta.evaluate((r) => {
          const cuerpo = r.closest('.dialogo-cuerpo')?.getBoundingClientRect();
          return cuerpo ? r.getBoundingClientRect().top >= cuerpo.top - 1 : false;
        }),
      )
      .toBe(true);
    await verGrafica.click();
    await expect(grafica).toBeVisible();

    // Intento 2, con la gráfica abierta al arrancar: se ve dibujar y sigue abierta al terminar.
    await palanca.click();
    await expect(reloj).toContainText('Corriendo');
    await expect(grafica).toBeVisible();
    await aLaVista(volver, 'intento 2, corriendo');
    await expect(palanca).toBeVisible(HASTA_LA_CAMPANA);
    await expect(grafica).toBeVisible();
    await aLaVista(volver, 'intento 2, terminado');

    // Al cerrarla, la respuesta está y el botón para abrirla otra vez también.
    await volver.click();
    await expect(grafica).toBeHidden();
    await expect(respuesta).toBeVisible();
    await aLaVista(verGrafica, 'intento 2, cerrada otra vez');
    // «Volver a la perilla» deja la perilla a la vista, no detrás del botón.
    await aLaVista(perilla, 'intento 2, cerrada otra vez');
  });
}
