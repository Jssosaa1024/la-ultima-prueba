import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { continuarEn, tocarObjeto, type Punto3 } from './escena';
import { caminarHasta } from './maquinas';

// Correcciones del 5 dic, tarde (sesión A): al pasar de etapa con «Seguir», sin cerrar el panel,
// la cámara va de una vez a lo que pide mirar la etapa nueva. En el gimnasio, de los postes
// (etapas 1 y 2) a la polea y el marcador (etapa 3). Mientras el panel muestra la etapa
// resuelta, la cámara se queda mirándola. Con CAPTURAS_DIR guarda las capturas del reporte.

test.slow();

/** El poste de 2 m, a la altura de los ojos: está en la cancha en las etapas 1 y 3. */
const POSTE_2M: Punto3 = [2, 1.3, -1];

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

/** Desde dónde mira la cámara del encuadre (`data-vista`), ya encuadrada. */
async function vista(page: Page): Promise<string> {
  const canvas = page.getByLabel('Escena del juego');
  await expect(canvas).toHaveAttribute('data-encuadre', 'encuadrada');
  return (await canvas.getAttribute('data-vista')) ?? '';
}

test('gimnasio: con «Seguir» la cámara pasa de los postes a la polea sin cerrar el panel', async ({
  page,
}, info) => {
  const t = await tamano(page, info);
  const conDedo = info.project.use.hasTouch === true;
  const caja = await continuarEn(page, { sala: 's3-gimnasio' });
  const canvas = page.getByLabel('Escena del juego');
  await caminarHasta(page, caja, conDedo, (_x, z) => z <= -0.55);
  const panel = page.getByRole('dialog', { name: 'El reflector y las sombras' });
  const usar = page.getByRole('button', { name: /Usar.*Postes de voleibol/ });
  for (let intento = 0; intento < 3 && !(await panel.isVisible()); intento++) {
    await tocarObjeto(page, caja, POSTE_2M, conDedo, /Usar.*Postes de voleibol/);
    await usar.click({ timeout: 5000 }).catch(() => undefined);
    await panel.waitFor({ timeout: 10_000 }).catch(() => undefined);
  }
  await expect(panel).toBeVisible();
  const postes = await vista(page);

  // Etapa 1 resuelta y «Seguir»: la etapa 2 mira lo mismo, la cámara no se mueve.
  await panel.getByRole('button', { name: '45°' }).click();
  await expect(panel).toContainText('La máquina aceptó los ajustes', { timeout: 30_000 });
  await panel.getByRole('button', { name: 'Seguir' }).click();
  await expect(panel).toContainText('Sala 3 · Etapa 2 de 3');
  await page.waitForTimeout(1000);
  await expect(canvas).toHaveAttribute('data-encuadre', 'encuadrada');
  expect(await vista(page)).toBe(postes);

  // Etapa 2: a 27° y el poste de 3 m a 6 m de su sensor.
  await panel.getByRole('button', { name: '27°' }).click();
  const mas = panel.getByRole('button', { name: 'Más: Poste de 3 m: distancia a su sensor' });
  await mas.click();
  await expect(panel).toContainText('que está a 5 m');
  await mas.click();
  await expect(panel).toContainText('La máquina aceptó los ajustes', { timeout: 30_000 });
  // Resuelta, antes de «Seguir»: la cámara sigue en los postes, viendo lo que pasó.
  await page.waitForTimeout(1000);
  expect(await vista(page)).toBe(postes);
  await capturar(page, info, `s3-etapa2-resuelta-${t}`);

  await panel.getByRole('button', { name: 'Seguir' }).click();
  await expect(panel).toContainText('Sala 3 · Etapa 3 de 3');
  await expect(panel.getByRole('group', { name: 'Cuerda de la polea' })).toBeVisible();
  // La captura va antes de revisar: en main (sin el arreglo) sirve de «antes».
  await page.waitForTimeout(1500);
  await capturar(page, info, `s3-etapa3-${t}`);
  await expect(panel).toBeVisible();
  // La cámara ya mira la polea y el marcador, desde el oeste: otra pose.
  await expect(canvas).not.toHaveAttribute('data-vista', postes);
  const polea = (await vista(page)).split(',').map(Number);
  expect(polea[0] ?? NaN).toBeLessThan(Number(postes.split(',')[0]));
});
