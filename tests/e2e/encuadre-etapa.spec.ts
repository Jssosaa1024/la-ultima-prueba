import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { caminarHasta, continuarEn, mirarHacia, tocarObjeto, type Punto3 } from './escena';

// Correcciones del 5 dic, tarde (sesión A): al pasar de etapa sin cerrar el panel, la cámara va
// de una vez a lo que pide mirar la etapa nueva. En el gimnasio, de los postes (etapa 2) a la
// polea y el marcador (etapa 3); en el laboratorio, de la estación 1 a la 2. Con CAPTURAS_DIR
// guarda las capturas del antes y el después para el reporte.

test.slow();

/** 740×360 en el celular; en escritorio, el tamaño del proyecto. */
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

/** Desde dónde mira la cámara del encuadre (`data-vista`, solo con la máquina encuadrada). */
async function vista(page: Page): Promise<[number, number, number]> {
  const canvas = page.getByLabel('Escena del juego');
  await expect(canvas).toHaveAttribute('data-encuadre', 'encuadrada');
  const texto = (await canvas.getAttribute('data-vista')) ?? '';
  const [x = NaN, y = NaN, z = NaN] = texto.split(',').map(Number);
  return [x, y, z];
}

test('gimnasio: al resolver la etapa 2 la cámara va a la polea sin cerrar el panel', async ({
  page,
}, info) => {
  const t = await tamano(page, info);
  const conDedo = info.project.use.hasTouch === true;
  // La etapa 2 a un paso de resolverse: el poste de 3 m a 5 m de su sensor (va a 6 m).
  const caja = await continuarEn(page, {
    sala: 's3-gimnasio',
    etapas: 1,
    ajustes: {
      muesca: 27,
      postes: [
        { id: 'poste-1', altura: 1, distancia: 2 },
        { id: 'poste-3', altura: 3, distancia: 5 },
      ],
      polea: null,
    },
  });
  await caminarHasta(page, caja, conDedo, (_x, z) => z <= -0.55);
  const punto: Punto3 = [2, 1.3, -1];
  const usar = page.getByRole('button', { name: /Usar.*Postes de voleibol/ });
  const panel = page.getByRole('dialog', { name: 'El reflector y las sombras' });
  for (let intento = 0; intento < 3 && !(await panel.isVisible()); intento++) {
    await tocarObjeto(page, caja, punto, conDedo, /Usar.*Postes de voleibol/);
    await usar.click({ timeout: 5000 }).catch(() => undefined);
    await panel.waitFor({ timeout: 10_000 }).catch(() => undefined);
  }
  await expect(panel).toBeVisible();
  const postes = await vista(page);
  await capturar(page, info, `s3-etapa2-${t}`);

  // El poste a 6 m: la máquina en vivo resuelve la etapa al quedarse quieta unos segundos.
  await panel.getByRole('button', { name: 'Más: Poste de 3 m: distancia a su sensor' }).click();
  await expect(panel.getByRole('group', { name: 'Cuerda de la polea' })).toBeVisible({
    timeout: 30_000,
  });
  // La captura va antes de revisar: en main (sin el arreglo) sirve de «antes».
  await page.waitForTimeout(1500);
  await capturar(page, info, `s3-etapa3-${t}`);
  // El panel sigue abierto y la cámara ya mira la polea: desde el oeste, otra pose.
  await expect(panel).toBeVisible();
  const canvas = page.getByLabel('Escena del juego');
  await expect(canvas).not.toHaveAttribute('data-vista', postes.map((n) => n.toFixed(2)).join(','));
  const polea = await vista(page);
  // Rumbo −80°: la cámara queda al oeste de lo que mira (la polea está en la pared este).
  expect(polea[0]).toBeLessThan(postes[0]);
});

test('laboratorio: al resolver la estación 1 la cámara va a la estación 2', async ({
  page,
}, info) => {
  const t = await tamano(page, info);
  const conDedo = info.project.use.hasTouch === true;
  // La estación 1 con la respuesta puesta: solo falta bajar la palanca.
  const caja = await continuarEn(page, {
    sala: 's2-laboratorio',
    etapas: 0,
    ajustes: { a: { nivel: 0, caudal: 3, visible: true }, b: null },
  });
  const tablero: Punto3 = [-2, 0.55, -0.85];
  await mirarHacia(page, caja, tablero, conDedo);
  await caminarHasta(page, caja, conDedo, (_x, z) => z < 0.9);
  const usar = page.getByRole('button', { name: /Usar.*Tablero de la estación 1/ });
  const panel = page.getByRole('dialog', { name: 'Los tanques y el graficador' });
  for (let intento = 0; intento < 3 && !(await panel.isVisible()); intento++) {
    await tocarObjeto(page, caja, tablero, conDedo, /Usar.*Tablero de la estación 1/);
    await usar.click({ timeout: 5000 }).catch(() => undefined);
    await panel.waitFor({ timeout: 10_000 }).catch(() => undefined);
  }
  await expect(panel).toBeVisible();
  const estacion1 = await vista(page);
  await capturar(page, info, `s2-estacion1-${t}`);

  const situacion = panel.locator('.mecanismo-situacion').first();
  const enunciado = (await situacion.textContent()) ?? '';
  await panel.getByRole('button', { name: 'Bajar la palanca' }).click();
  // La etapa 2 en el panel (otra estación); la captura antes de revisar la cámara.
  await expect(situacion).not.toHaveText(enunciado, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  await capturar(page, info, `s2-estacion2-${t}`);
  // La estación 2 está en el centro (x = −0,4): la cámara se corre a la derecha.
  await expect
    .poll(async () => (await vista(page))[0], { timeout: 30_000 })
    .toBeGreaterThan(estacion1[0] + 0.8);
  await expect(panel).toBeVisible();
});
