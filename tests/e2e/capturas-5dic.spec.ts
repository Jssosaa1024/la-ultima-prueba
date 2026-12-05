import { expect, test } from '@playwright/test';
import type { Locator, Page, TestInfo } from '@playwright/test';
import {
  arrastrar,
  caminarHasta,
  continuarEn,
  mirarHacia,
  tocarObjeto,
  type Caja,
  type PartidaDePrueba,
  type Punto3,
} from './escena';

// Correcciones del 5 dic (sesión C): capturas del panel de las máquinas en el celular más bajo
// (740×360), en uno más ancho (915×412) y en escritorio (1280×720). Con CAPTURAS_DIR, las
// guarda ahí en JPEG (para el reporte); si no, en la carpeta de resultados de la prueba.

test.slow();

interface Abrir {
  partida: PartidaDePrueba;
  titulo: string;
  usar: RegExp;
  punto: Punto3;
  acercarse?: (page: Page, caja: Caja, conDedo: boolean) => Promise<void>;
}

const URNA: Abrir = {
  partida: { sala: 's5-rectoria', etapas: 2, ajustes: { azules: 5, amarillas: 3 } },
  titulo: 'El juego justo de La Voz',
  usar: /Usar.*Urna/,
  punto: [-0.6, 0.98, -0.5],
};

const ETIQUETADORA: Abrir = {
  partida: { sala: 's1-cooperativa', etapas: 0 },
  titulo: 'La etiquetadora',
  usar: /Usar.*Etiquetadora/,
  punto: [0.55, 1.15, -0.6],
};

/** La estación `n` (1 a 3) de los tanques. */
function estacion(n: number, partida: Omit<PartidaDePrueba, 'sala'>): Abrir {
  const tablero: Punto3 = [[-2, -0.4, 2][n - 1] ?? 2, 0.55, -0.85];
  return {
    partida: { sala: 's2-laboratorio', ...partida },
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

/** El cuerpo del panel: cuánto se desplaza y dónde va. */
async function desplazamiento(panel: Locator): Promise<{ arriba: number; maximo: number }> {
  return panel
    .locator('.dialogo-cuerpo')
    .evaluate((c) => ({ arriba: c.scrollTop, maximo: c.scrollHeight - c.clientHeight }));
}

test('etiquetadora: el texto del ejercicio sale completo y la columna se desplaza', async ({
  page,
}, info) => {
  const t = await tamano(page, info);
  const panel = await abrir(page, info, ETIQUETADORA);
  await capturar(page, info, `s1-texto-${t}`);
  // Punto 1: el enunciado completo desde el inicio, sin «… más ▾».
  const situacion = panel.locator('.mecanismo-situacion');
  await expect(situacion).toHaveText(
    /Pon una etiqueta en blanco, elige los rodillos y baja la palanca\./,
  );
  expect(await situacion.evaluate((p) => p.scrollHeight <= p.clientHeight + 1)).toBe(true);
  await expect(panel.getByText(/más ▾/)).toHaveCount(0);
  // Los botones de arriba y el de abajo se alcanzan sin desplazar.
  await expect(panel.getByRole('button', { name: 'Ver la máquina' })).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole('button', { name: 'Bajar la palanca' })).toBeInViewport({
    ratio: 1,
  });

  // Si no cabe, se desplaza con el teclado (Fin e Inicio) y con la rueda, con la barra a la vista.
  const { maximo } = await desplazamiento(panel);
  if (maximo <= 1) {
    await expect(panel.locator('.dialogo-barra')).toHaveCount(0);
    return;
  }
  const pulgar = panel.locator('.dialogo-barra-pulgar');
  await expect(pulgar).toBeVisible();
  const antes = await pulgar.boundingBox();
  await panel.focus();
  await page.keyboard.press('End');
  await expect.poll(async () => (await desplazamiento(panel)).arriba).toBeGreaterThan(maximo - 2);
  await expect
    .poll(async () => (await pulgar.boundingBox())?.y ?? 0)
    .toBeGreaterThan((antes?.y ?? 0) + 1);
  await capturar(page, info, `s1-texto-abajo-${t}`);
  await page.keyboard.press('Home');
  await expect.poll(async () => (await desplazamiento(panel)).arriba).toBe(0);
  if (info.project.name === 'escritorio') {
    const caja = await panel.locator('.dialogo-cuerpo').boundingBox();
    if (!caja) throw new Error('sin cuerpo');
    await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
    await page.mouse.wheel(0, 400);
    await expect.poll(async () => (await desplazamiento(panel)).arriba).toBeGreaterThan(0);
  }
});

test('urna: mientras la máquina se mueve y al fallar', async ({ page }, info) => {
  const t = await tamano(page, info);
  const panel = await abrir(page, info, URNA);
  await capturar(page, info, `s5-abierto-${t}`);
  await panel.getByRole('button', { name: 'Tirar de la manija' }).click();
  await page.waitForTimeout(900);
  await capturar(page, info, `s5-accionando-${t}`);
  // Punto 3: el panel sigue a la vista mientras la mano saca las fichas; «Ver» lo esconde.
  await expect(panel).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mostrar los controles' })).toHaveCount(0);
  await expect(
    panel.getByRole('status').filter({ hasText: 'La máquina está trabajando' }),
  ).toBeVisible();
  await expect(panel.locator('.respuesta')).toBeHidden();
  await expect(panel.getByRole('button', { name: 'Ver la máquina' })).toBeVisible();

  // Punto 4: al fallar, el enunciado sigue completo y lo que pasó va debajo.
  const respuesta = panel.locator('.respuesta').first();
  await expect(respuesta).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(400);
  await capturar(page, info, `s5-fallo-${t}`);
  const situacion = panel.locator('.mecanismo-situacion');
  await expect(situacion).toBeVisible();
  await expect(situacion).toHaveText('Última placa: «Con 9 fichas, un juego justo».');
  const arriba = async (l: Locator): Promise<number> => (await l.boundingBox())?.y ?? 0;
  expect(await arriba(situacion)).toBeLessThan(await arriba(respuesta));
  await expect(situacion).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole('button', { name: 'Tirar de la manija' })).toBeInViewport({
    ratio: 1,
  });
});

/**
 * Las cajas reales de los textos del graficador, en unidades del viewBox: ninguno se cruza con
 * otro ni se sale del dibujo, y la letra se ve a 14 px o más.
 */
async function revisarGraficador(panel: Locator, que: string): Promise<void> {
  const r = await panel.locator('.graficador').evaluate((svg) => {
    const vb = (svg as SVGSVGElement).viewBox.baseVal;
    const textos = [...svg.querySelectorAll('text')].map((t) => {
      const b = t.getBBox();
      return { texto: t.textContent ?? '', x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const escala = svg.getBoundingClientRect().width / vb.width;
    const letra = parseFloat(getComputedStyle(svg.querySelector('text') as Element).fontSize);
    return { ancho: vb.width, alto: vb.height, textos, px: letra * escala };
  });
  expect(r.px, `${que}: tamaño de la letra (px)`).toBeGreaterThanOrEqual(14);
  for (const t of r.textos) {
    const dentro = t.x >= 0 && t.y >= 0 && t.x + t.w <= r.ancho && t.y + t.h <= r.alto;
    expect(dentro, `${que}: «${t.texto}» se sale del dibujo`).toBe(true);
  }
  for (const [i, a] of r.textos.entries()) {
    for (const b of r.textos.slice(i + 1)) {
      const cruzan = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      expect(cruzan, `${que}: «${a.texto}» y «${b.texto}» se cruzan`).toBe(false);
    }
  }
}

for (const [n, partida] of [
  [1, { etapas: 0 }],
  [3, { etapas: 2, inventario: ['s2-hoja-ayer'] }],
] as const) {
  test(`tanques: la gráfica de la estación ${n}`, async ({ page }, info) => {
    const t = await tamano(page, info);
    const panel = await abrir(page, info, estacion(n, partida));
    await panel.getByRole('button', { name: 'Ver la gráfica' }).click();
    await expect(panel.locator('.graficador')).toBeVisible();
    await capturar(page, info, `s2-grafica-${n}-${t}`);
    await revisarGraficador(panel, t);
    if (info.project.name === 'celular') {
      await page.setViewportSize({ width: 915, height: 412 });
      await page.waitForTimeout(400);
      await capturar(page, info, `s2-grafica-${n}-915x412`);
      await revisarGraficador(panel, '915x412');
    }
  });
}

test('cámara libre: el aviso sale la primera vez y el botón vuelve al encuadre', async ({
  page,
}, info) => {
  const t = await tamano(page, info);
  const conDedo = info.project.use.hasTouch === true;
  const panel = await abrir(page, info, ETIQUETADORA);
  const canvas = page.getByLabel('Escena del juego');
  await expect(canvas).toHaveAttribute('data-encuadre', 'encuadrada');
  const aviso = page.getByRole('status').filter({ hasText: 'Arrastra para girar la cámara' });
  await expect(aviso).toBeVisible();
  await capturar(page, info, `camara-aviso-${t}`);
  // El aviso va sobre la escena, a la izquierda del panel, y no tapa el arrastre.
  const [cajaAviso, cajaPanel] = await Promise.all([aviso.boundingBox(), panel.boundingBox()]);
  expect((cajaAviso?.x ?? 0) + (cajaAviso?.width ?? 0)).toBeLessThanOrEqual(cajaPanel?.x ?? 0);

  const caja = await canvas.boundingBox();
  if (!caja) throw new Error('sin canvas');
  const y = caja.y + caja.height * 0.5;
  await arrastrar(
    page,
    { x: caja.x + caja.width * 0.15, y },
    { x: caja.x + caja.width * 0.4, y: y - caja.height * 0.1 },
    conDedo,
  );
  await expect(canvas).toHaveAttribute('data-girada', 'true');
  await expect(aviso).toHaveCount(0);
  const volver = page.getByRole('button', { name: 'Volver al encuadre' });
  await expect(volver).toBeInViewport({ ratio: 1 });
  await capturar(page, info, `camara-girada-${t}`);
  await volver.click();
  await expect(canvas).toHaveAttribute('data-girada', 'false');
  await expect(volver).toHaveCount(0);

  // Al abrir otra vez el panel, el aviso ya no sale.
  await panel.getByRole('button', { name: 'Cerrar' }).click();
  await expect(panel).toHaveCount(0);
  await tocarObjeto(page, caja, ETIQUETADORA.punto, conDedo, ETIQUETADORA.usar);
  await page.getByRole('button', { name: ETIQUETADORA.usar }).click();
  await expect(panel).toBeVisible();
  await expect(canvas).toHaveAttribute('data-encuadre', 'encuadrada');
  await page.waitForTimeout(500);
  await expect(aviso).toHaveCount(0);
});
