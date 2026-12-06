import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  caminarHasta as caminarHacia,
  continuarEn,
  mirarHacia,
  tocarObjeto,
  type Caja,
  type PartidaDePrueba,
  type Punto3,
} from './escena';
import { caminarHasta } from './maquinas';

// Correcciones del 25 nov (sesión C): el panel de cada máquina en el celular más bajo que
// tenemos en cuenta, 740×360 en horizontal. Deja una captura por sala y mide cuánto se
// desplaza el panel y cuánto del ancho tapa.
// Correcciones del 5 dic (sesión C): el texto ya no se recorta. Si no cabe, la columna se
// desplaza con una barra fina a la vista, y los botones de arriba y de abajo siempre se ven.

test.slow();
test.use({
  viewport: { width: 740, height: 360 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
});

interface Maquina {
  sala: PartidaDePrueba['sala'];
  /** Nombre de las capturas, si no es el de la sala. */
  nombre?: string;
  titulo: string;
  usar: RegExp;
  punto: Punto3;
  partida?: Omit<PartidaDePrueba, 'sala'>;
  acercarse?: (page: Page, caja: Caja) => Promise<void>;
  /** El botón que acciona la máquina, si tiene uno. */
  accionar?: string;
  /** Con una pista ofrecida: se mide también con la pista abierta. */
  pistas?: boolean;
}

const MAQUINAS: readonly Maquina[] = [
  {
    sala: 's1-cooperativa',
    titulo: 'La etiquetadora',
    usar: /Usar.*Etiquetadora/,
    punto: [0.55, 1.15, -0.6],
    partida: { etapas: 2 },
    accionar: 'Bajar la palanca',
  },
  {
    sala: 's2-laboratorio',
    titulo: 'Los tanques y el graficador',
    // Desde el 25 nov cada etapa tiene su estación: la 3 está a la derecha (sesión A).
    usar: /Usar.*Tablero de la estación 3/,
    punto: [2, 0.55, -0.85],
    partida: { etapas: 2, inventario: ['s2-hoja-ayer'] },
    accionar: 'Bajar la palanca',
    acercarse: async (page, caja) => {
      await mirarHacia(page, caja, [2, 0.55, -0.85], true);
      await caminarHacia(page, caja, true, (_x, z) => z < 0.9);
    },
  },
  {
    sala: 's3-gimnasio',
    titulo: 'El reflector y las sombras',
    usar: /Usar.*Postes de voleibol/,
    punto: [2, 1.3, -1],
    partida: { etapas: 2 },
    accionar: 'Subir el gancho',
    acercarse: (page, caja) => caminarHasta(page, caja, true, (_x, z) => z <= -0.55),
  },
  {
    sala: 's4-biblioteca',
    titulo: 'Los carritos de préstamo',
    usar: /Usar.*Carritos de préstamo/,
    punto: [-2.1, 0.5, -1.2],
    partida: { etapas: 2, ajustes: { carritos: [2, 2, 3, 4, 8] } },
    acercarse: (page, caja) => caminarHasta(page, caja, true, (_x, z) => z <= -0.55),
  },
  {
    // La etapa 2: dos lámparas tapadas y una pista ya ofrecida (el botón «Pista» arriba).
    sala: 's4-biblioteca',
    nombre: 's4-biblioteca-etapa-2',
    titulo: 'Los carritos de préstamo',
    usar: /Usar.*Carritos de préstamo/,
    punto: [-2.1, 0.5, -1.2],
    partida: { etapas: 1, ajustes: { carritos: [1, 4, 4, 4, 7] } },
    acercarse: (page, caja) => caminarHasta(page, caja, true, (_x, z) => z <= -0.55),
    pistas: true,
  },
  {
    sala: 's5-rectoria',
    titulo: 'El juego justo de La Voz',
    usar: /Usar.*Urna/,
    punto: [-0.6, 0.98, -0.5],
    partida: { etapas: 2, ajustes: { azules: 6, amarillas: 3 } },
    accionar: 'Tirar de la manija',
  },
];

/**
 * Lo que se le pide a la columna: el enunciado completo, los botones de la cabecera y del pie a
 * la vista y, si el cuerpo se desplaza, la barra fina.
 */
async function columnaSana(panel: Locator, que: string): Promise<void> {
  const medida = await medir(panel);
  console.log(`${que}: ${JSON.stringify(medida)}`);
  const situacion = panel.locator('.mecanismo-situacion').filter({ visible: true });
  if ((await situacion.count()) > 0) {
    const recortada = await situacion.evaluate((p) => p.scrollHeight > p.clientHeight + 1);
    expect(recortada, `${que}: el enunciado se recorta`).toBe(false);
  }
  await expect(panel.getByText(/más ▾/)).toHaveCount(0);
  for (const boton of await panel.locator('.dialogo-cabecera button, .dialogo-pie button').all()) {
    await expect(boton, `${que}: botón fuera de la pantalla`).toBeInViewport({ ratio: 1 });
  }
  // La barra aparece si y solo si el cuerpo se desplaza (se mide todo en el mismo instante).
  await expect
    .poll(
      () =>
        panel.evaluate((d) => {
          const cuerpo = d.querySelector('.dialogo-cuerpo');
          const desborde = cuerpo ? cuerpo.scrollHeight - cuerpo.clientHeight : 0;
          return desborde > 1 === (d.querySelector('.dialogo-barra-pulgar') !== null);
        }),
      { message: `${que}: la barra fina no corresponde a lo que se desplaza` },
    )
    .toBe(true);
}

/** Cuánto del ancho tapa el panel y cuánto se desplaza su cuerpo. */
async function medir(panel: Locator): Promise<{ ancho: number; alto: number; desborde: number }> {
  return panel.evaluate((d) => {
    const cuerpo = d.querySelector('.dialogo-cuerpo') ?? d;
    const caja = d.getBoundingClientRect();
    return {
      ancho: Math.round((caja.width / window.innerWidth) * 100),
      alto: Math.round(caja.height),
      desborde: cuerpo.scrollHeight - cuerpo.clientHeight,
    };
  });
}

async function abrir(page: Page, m: Maquina): Promise<Locator> {
  const caja = await continuarEn(page, {
    sala: m.sala,
    ...m.partida,
    ...(m.pistas ? { pistas: { ofrecidas: 1, vistas: 0 } } : {}),
  });
  await m.acercarse?.(page, caja);
  const panel = page.getByRole('dialog', { name: m.titulo });
  const usar = page.getByRole('button', { name: m.usar });
  for (let intento = 0; intento < 3 && !(await panel.isVisible()); intento++) {
    await tocarObjeto(page, caja, m.punto, true, m.usar);
    await usar.click({ timeout: 5000 }).catch(() => undefined);
    await panel.waitFor({ timeout: 10_000 }).catch(() => undefined);
  }
  await expect(panel).toBeVisible();
  return panel;
}

for (const m of MAQUINAS) {
  test(`captura del panel: ${m.nombre ?? m.titulo}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'celular', 'Solo en el celular');
    const panel = await abrir(page, m);
    // Que termine de entrar deslizándose.
    await page.waitForTimeout(600);
    const medida = await medir(panel);
    await page.screenshot({ path: info.outputPath(`${m.nombre ?? m.sala}.png`) });
    // Una columna a la derecha de no más del 35 % del ancho.
    expect(medida.ancho, 'ancho del panel (%)').toBeLessThanOrEqual(35);
    await columnaSana(panel, m.nombre ?? m.sala);

    // «Ver» recoge los controles a una pestaña y la pestaña los devuelve.
    await panel.getByRole('button', { name: 'Ver la máquina' }).click();
    const pestana = page.getByRole('button', { name: 'Mostrar los controles' });
    await expect(panel).toBeHidden();
    await expect(pestana).toBeFocused();
    await page.screenshot({ path: info.outputPath(`${m.nombre ?? m.sala}-ver.png`) });
    await pestana.click();
    await expect(panel).toBeVisible();

    // Una pista ofrecida: al abrirla, la pista queda a la vista.
    if (m.pistas) {
      await panel.getByRole('button', { name: 'Pista nueva' }).click();
      await expect(panel.locator('.pistas-pista').first()).toBeInViewport();
      await page.screenshot({ path: info.outputPath(`${m.nombre ?? m.sala}-pista.png`) });
      await columnaSana(panel, `${m.nombre ?? m.sala} con la pista`);
      await panel.getByRole('button', { name: 'Volver a la máquina' }).click();
    }

    // Los tanques: la gráfica se abre en la misma columna.
    const grafica = panel.getByRole('button', { name: 'Ver la gráfica' });
    if (await grafica.isVisible()) {
      await grafica.click();
      await expect(panel.locator('.graficador')).toBeInViewport();
      await page.screenshot({ path: info.outputPath(`${m.nombre ?? m.sala}-grafica.png`) });
      await columnaSana(panel, `${m.nombre ?? m.sala} con la gráfica`);
      await panel.getByRole('button', { name: 'Volver a la perilla' }).click();
    }

    // Al accionar, el panel sigue a la vista mientras la máquina 3D se mueve a su izquierda, y
    // lo que pasó aparece debajo del enunciado, que no se va (correcciones del 5 dic).
    if (!m.accionar) return;
    await panel.getByRole('button', { name: m.accionar }).click();
    await expect(panel).toBeVisible();
    await expect(pestana).toHaveCount(0);
    // Mientras la máquina se mueve, el panel lo dice; luego aparece lo que pasó.
    await expect(panel.getByText('La máquina está trabajando')).toHaveCount(0, {
      timeout: 40_000,
    });
    const respuesta = panel
      .locator('.respuesta, .mecanismo-resuelta')
      .filter({ visible: true })
      .first();
    await expect(respuesta).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: info.outputPath(`${m.nombre ?? m.sala}-respuesta.png`) });
    const situacion = panel.locator('.mecanismo-situacion');
    await expect(situacion).toBeVisible();
    const [arribaSituacion, arribaRespuesta] = await Promise.all([
      situacion.evaluate((e) => e.getBoundingClientRect().top),
      respuesta.evaluate((e) => e.getBoundingClientRect().top),
    ]);
    expect(arribaSituacion, 'el enunciado va encima de la respuesta').toBeLessThan(arribaRespuesta);
    await columnaSana(panel, `${m.nombre ?? m.sala} con respuesta`);
  });
}
