import { expect, test } from '@playwright/test';
import { arrastrar, continuarEn, tocarObjeto, type Punto3 } from './escena';
import { tocar } from './toque';

// Correcciones del 5 dic (sesión A): con la máquina encuadrada, arrastrar sobre la escena gira la
// cámara alrededor de ella, también mientras la máquina se anima. Un doble toque vuelve al
// encuadre inicial. El jugador no se mueve.

const ETIQUETADORA: Punto3 = [0.55, 1.15, -0.6];

test('con la máquina encuadrada se puede girar la cámara alrededor de ella y volver', async ({
  page,
}, info) => {
  test.slow();
  const conDedo = info.project.use.hasTouch === true;
  const caja = await continuarEn(page, {
    sala: 's1-cooperativa',
    ajustes: { producto: 'jugo', precio: 2000, rodillos: [20] },
  });
  const canvas = page.getByLabel('Escena del juego');
  await expect(canvas).toHaveAttribute('data-motor', 'activo');
  const posicion = await canvas.getAttribute('data-posicion');
  await tocarObjeto(page, caja, ETIQUETADORA, conDedo, /Usar.*Etiquetadora/);
  await page.getByRole('button', { name: /Usar.*Etiquetadora/ }).click();
  const panel = page.getByRole('dialog', { name: 'La etiquetadora' });
  await expect(panel).toBeVisible();
  await expect(canvas).toHaveAttribute('data-encuadre', 'encuadrada');
  await expect(canvas).not.toHaveAttribute('data-girada', 'true');

  // Arrastrar sobre la escena, a la izquierda del panel.
  const y = caja.y + caja.height * 0.5;
  const desde = { x: caja.x + caja.width * 0.15, y };
  const hasta = { x: caja.x + caja.width * 0.4, y: y - caja.height * 0.1 };
  await arrastrar(page, desde, hasta, conDedo);
  await expect(canvas).toHaveAttribute('data-girada', 'true');
  // Se gira la cámara del dibujo, no el jugador; el panel sigue abierto y con el foco.
  expect(await canvas.getAttribute('data-posicion')).toBe(posicion);
  await expect(panel).toBeVisible();

  // Doble toque sobre la escena: vuelve al encuadre inicial.
  const punto = { x: caja.x + caja.width * 0.3, y };
  await tocar(page, punto, conDedo);
  await tocar(page, punto, conDedo);
  await expect(canvas).toHaveAttribute('data-girada', 'false');

  // Mientras la máquina imprime, también se puede girar: se arrastra apenas se baja la palanca.
  // (No se espera a leer «imprimiendo»: en un equipo rápido la impresión termina antes.)
  await panel.getByRole('button', { name: 'Bajar la palanca' }).click();
  await arrastrar(page, hasta, desde, conDedo);
  await expect(canvas).toHaveAttribute('data-girada', 'true');

  // Al cerrar el panel la cámara vuelve a la del jugador; al abrirlo otra vez, sin giro.
  await expect(panel).toBeVisible({ timeout: 40_000 });
  await panel.getByRole('button', { name: 'Cerrar' }).click();
  await expect(panel).toHaveCount(0);
  await expect(canvas).toHaveAttribute('data-encuadre', 'libre');
  await expect(canvas).toHaveAttribute('data-girada', 'false');
  expect(await canvas.getAttribute('data-posicion')).toBe(posicion);
});
