import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { caminarHasta, continuarEn, type Caja } from './escena';
import { tocar } from './toque';

// Correcciones del 5 dic, tarde (sesión A): en los finales, Don Efraín es un personaje del
// paquete CC0 de los estudiantes (no una silueta por código), con una luz suave de frente; en
// «El legado» gira la cabeza hacia el jugador. La intro no lo muestra. Con CAPTURAS_DIR guarda
// las capturas para el reporte. Estas pruebas empiezan con las escenas encendidas.
test.use({ storageState: { cookies: [], origins: [] } });
test.slow();

async function tamano(page: Page, info: TestInfo): Promise<string> {
  if (info.project.name === 'celular') {
    await page.setViewportSize({ width: 740, height: 360 });
    return '740x360';
  }
  const v = page.viewportSize();
  return `${v?.width ?? 0}x${v?.height ?? 0}`;
}

async function capturar(page: Page, info: TestInfo, nombre: string): Promise<void> {
  const carpeta = process.env['CAPTURAS_DIR'];
  if (carpeta) {
    await page.screenshot({ path: `${carpeta}/${nombre}.jpg`, type: 'jpeg', quality: 70 });
  } else {
    await page.screenshot({ path: info.outputPath(`${nombre}.png`) });
  }
}

/** Camina hasta el fondo de la portería y usa la puerta de salida (como en `finales.spec.ts`). */
async function abrirLaPuertaDeSalida(page: Page, caja: Caja, conDedo: boolean): Promise<void> {
  await caminarHasta(page, caja, conDedo, (_x, z) => z <= -4.5);
  const usar = page.getByRole('button', { name: /Usar.*Puerta de salida/ });
  const centro = { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 };
  for (let intento = 0; intento < 4; intento++) {
    await tocar(page, centro, conDedo);
    const aparecio = await usar
      .waitFor({ timeout: 4000 })
      .then(() => true)
      .catch(() => false);
    if (aparecio || !conDedo) break;
  }
  await usar.click();
}

const canvasDe = (page: Page) => page.getByLabel('Escena del juego');

test('«El legado»: Don Efraín es el personaje del paquete y gira la cabeza al decir «Ese era yo»', async ({
  page,
}, info) => {
  const conDedo = info.project.use.hasTouch === true;
  const caja = await continuarEn(page, {
    sala: 's5-rectoria',
    etapas: 3,
    lugar: 'porteria',
    grabaciones: ['grab-1', 'grab-2', 'grab-3'],
  });
  const t = await tamano(page, info);
  await abrirLaPuertaDeSalida(page, caja, conDedo);
  await page
    .getByRole('dialog', { name: 'Puerta de salida' })
    .getByRole('button', { name: 'Restaurar archivo' })
    .click();
  const escena = page.getByRole('region', { name: 'Final: El legado' });
  await expect(escena).toBeVisible();
  const canvas = canvasDe(page);
  await expect(canvas).toHaveAttribute('data-escena', 'el_legado');

  // A los 5 s abre la puerta y se ve a contraluz. Las capturas van antes de revisar: en main
  // (sin la corrección) sirven de «antes».
  await page.waitForTimeout(7000);
  await capturar(page, info, `efrain-legado-puerta-${t}`);
  const enLaPuerta = await canvas.getAttribute('data-efrain');

  // «Ese era yo.»: el plano medio, con la cabeza ya girada hacia el jugador.
  await expect(escena.locator('.subtitulo')).toContainText('Ese era yo.', { timeout: 20_000 });
  await page.waitForTimeout(3200);
  await capturar(page, info, `efrain-legado-ese-era-yo-${t}`);
  expect(enLaPuerta).toBe('visible');
  await expect(canvas).toHaveAttribute('data-efrain', 'visible');
});

test('«Tiempo cumplido»: Don Efraín mira la pantalla apagada', async ({ page }, info) => {
  await continuarEn(page, { sala: 's1-cooperativa', lugar: 'porteria', restanteMs: 2_000 });
  const t = await tamano(page, info);
  const escena = page.getByRole('region', { name: 'Final: Tiempo cumplido' });
  await expect(escena).toBeVisible({ timeout: 15_000 });
  const canvas = canvasDe(page);
  // Los tres primeros planos (15,5 s) no lo muestran.
  await expect(canvas).not.toHaveAttribute('data-efrain', /.+/);
  // El cuarto plano empieza 3,5 s después de la tarjeta de la migración (el segundo plano).
  const migracion = escena.locator('[data-tarjeta="migracion"]');
  await expect(migracion).toBeVisible({ timeout: 20_000 });
  await expect(migracion).toHaveCount(0, { timeout: 20_000 });
  await page.waitForTimeout(5000);
  await capturar(page, info, `efrain-tiempo-${t}`);
  await expect(canvas).toHaveAttribute('data-efrain', 'visible');
});

test('la intro no muestra a Don Efraín', async ({ page }) => {
  await page.goto('/jugar');
  await page.getByRole('button', { name: 'Jugar solo' }).click();
  const intro = page.getByRole('region', { name: 'Intro: el caso de 1991' });
  await expect(intro).toBeVisible();
  const canvas = canvasDe(page);
  await expect(canvas).toHaveAttribute('data-escena', 'intro');
  // Ni en la foto de 1991 (a los 10 s) ni después: ningún plano lo pide y no se descarga.
  const pedidos: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/efrain.')) pedidos.push(r.url());
  });
  await expect(intro.locator('[data-tarjeta="foto-1991"]')).toBeVisible({ timeout: 20_000 });
  await expect(canvas).not.toHaveAttribute('data-efrain', /.+/);
  expect(pedidos).toEqual([]);
});
