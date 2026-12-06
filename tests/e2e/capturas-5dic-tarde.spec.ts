import { expect, test } from '@playwright/test';
import type { Locator, Page, TestInfo } from '@playwright/test';
import {
  caminarHasta,
  continuarEn,
  mirarHacia,
  tocarObjeto,
  type Caja,
  type PartidaDePrueba,
  type Punto3,
} from './escena';

// Correcciones del 5 dic, tarde (sesión C): capturas de la gráfica de la sala 2 en dos intentos
// seguidos, de la urna sin simulador y del orden de los rodillos de la etiquetadora, en el
// celular más bajo (740×360) y en escritorio (1280×720). Con CAPTURAS_DIR, las guarda ahí en
// JPEG (para el reporte); si no, en la carpeta de resultados de la prueba.

test.slow();

interface Abrir {
  partida: PartidaDePrueba;
  titulo: string;
  usar: RegExp;
  punto: Punto3;
  acercarse?: (page: Page, caja: Caja, conDedo: boolean) => Promise<void>;
}

const URNA: Abrir = {
  partida: { sala: 's5-rectoria', etapas: 1, ajustes: { azules: 2, amarillas: 2 } },
  titulo: 'El juego justo de La Voz',
  usar: /Usar.*Urna/,
  punto: [-0.6, 0.98, -0.5],
};

const ETIQUETADORA: Abrir = {
  partida: { sala: 's1-cooperativa', etapas: 2 },
  titulo: 'La etiquetadora',
  usar: /Usar.*Etiquetadora/,
  punto: [0.55, 1.15, -0.6],
};

/** La estación `n` (1 a 3) de los tanques. */
function estacion(n: number): Abrir {
  const tablero: Punto3 = [[-2, -0.4, 2][n - 1] ?? 2, 0.55, -0.85];
  return {
    partida: { sala: 's2-laboratorio', etapas: n - 1 },
    titulo: 'Los tanques y el graficador',
    usar: new RegExp(`Usar.*Tablero de la estación ${n}`),
    punto: tablero,
    acercarse: async (page, caja, conDedo) => {
      await mirarHacia(page, caja, tablero, conDedo);
      await caminarHasta(page, caja, conDedo, (_x, z) => z < 0.9);
    },
  };
}

/** 740×360 en el celular; en escritorio, el tamaño del proyecto (1280×720). */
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

async function abrir(page: Page, info: TestInfo, a: Abrir): Promise<Locator> {
  const conDedo = info.project.use.hasTouch === true;
  const caja = await continuarEn(page, a.partida);
  await a.acercarse?.(page, caja, conDedo);
  const panel = page.getByRole('dialog', { name: a.titulo });
  const usar = page.getByRole('button', { name: a.usar });
  for (let intento = 0; intento < 3 && !(await panel.isVisible()); intento++) {
    await tocarObjeto(page, caja, a.punto, conDedo, a.usar);
    await usar.click({ timeout: 5000 }).catch(() => undefined);
    await panel.waitFor({ timeout: 10_000 }).catch(() => undefined);
  }
  await expect(panel).toBeVisible();
  // Que termine de entrar deslizándose.
  await page.waitForTimeout(600);
  return panel;
}

for (const n of [1, 2, 3]) {
  test(`tanques: dos intentos en la estación ${n}`, async ({ page }, info) => {
    const t = await tamano(page, info);
    const panel = await abrir(page, info, estacion(n));
    const palanca = panel.getByRole('button', { name: 'Bajar la palanca' });
    await capturar(page, info, `s2-e${n}-abierto-${t}`);
    // Intento 1 con la gráfica cerrada; intento 2 con la gráfica abierta.
    for (const intento of [1, 2]) {
      await palanca.click();
      await page.waitForTimeout(1500);
      await capturar(page, info, `s2-e${n}-intento${intento}-corriendo-${t}`);
      await expect(palanca).toBeVisible({ timeout: 40_000 });
      await capturar(page, info, `s2-e${n}-intento${intento}-terminado-${t}`);
      if (intento === 1) await panel.getByRole('button', { name: 'Ver la gráfica' }).click();
    }
  });
}

test('urna: solo «Ver parejas»', async ({ page }, info) => {
  const t = await tamano(page, info);
  await abrir(page, info, URNA);
  await capturar(page, info, `s5-urna-${t}`);
});

test('etiquetadora: el orden de los rodillos', async ({ page }, info) => {
  const t = await tamano(page, info);
  const panel = await abrir(page, info, ETIQUETADORA);
  await expect(page.getByText('Cargando sala')).toHaveCount(0);
  await panel.getByRole('button', { name: '+50 %' }).click();
  await panel.getByRole('button', { name: '−50 %' }).click();
  await page.waitForTimeout(500);
  await capturar(page, info, `s1-rodillos-${t}`);
});
