import { expect, test, type Page } from '@playwright/test';
import { empezarCoop } from './coop';

// Correcciones del 5 de diciembre de 2026 (sesión B): en grupo el reloj depende de cuántos
// empiezan (25 minutos con 2, 20 con 3, 15 con 4) y queda fijo al iniciar. El archivo se borra
// siempre a las 00:40. Pestañas del mismo navegador con `?red=pestanas`.

const tiempo = (p: Page) => p.locator('.coop-tiempo');

async function unirse(p: Page, codigo: string, alias: string, color: string): Promise<void> {
  await p.goto(`/jugar?red=pestanas&codigo=${codigo}`);
  await p.getByText(alias, { exact: true }).click();
  await p.getByText(color, { exact: true }).click();
  await p.getByRole('button', { name: 'Unirse', exact: true }).click();
  await expect(p.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
}

test('la sala de espera anuncia el tiempo según cuántos hay y con 3 se juega con 20 minutos', async ({
  page,
  context,
}) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto('/jugar?red=pestanas');
  await page.getByRole('button', { name: 'Crear partida' }).click();
  await page.getByText('Jaguar', { exact: true }).click();
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
  await expect(tiempo(page)).toHaveText(
    'En grupo hay menos tiempo: 25 minutos con 2 jugadores, 20 con 3 y 15 con 4.',
  );
  const codigo = (await page.locator('.coop-codigo-grande strong').textContent()) ?? '';

  const b = await context.newPage();
  b.on('pageerror', (e) => errores.push(e.message));
  await unirse(b, codigo, 'Búho', 'Coral');
  for (const p of [page, b]) {
    await expect(tiempo(p)).toHaveText(
      'Si empiezan 2, tendrán 25 minutos: entran a las 00:15 y el archivo se borra a las 00:40.',
    );
  }

  const c = await context.newPage();
  c.on('pageerror', (e) => errores.push(e.message));
  await unirse(c, codigo, 'Rana', 'Violeta');
  for (const p of [page, b, c]) {
    await expect(tiempo(p)).toHaveText(
      'Si empiezan 3, tendrán 20 minutos: entran a las 00:20 y el archivo se borra a las 00:40.',
    );
  }

  await b.getByRole('button', { name: 'Estoy listo' }).click();
  await c.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Iniciar' }).click();
  for (const p of [page, b, c]) {
    await expect(p.getByLabel('Escena del juego')).toHaveAttribute('data-sala', 'porteria', {
      timeout: 30_000,
    });
    await expect(p.getByRole('timer')).toHaveAttribute(
      'aria-label',
      /^Tiempo restante: (20 minutos|19 minutos)/,
    );
  }

  // Si alguien se va, el reloj no se alarga: siguen siendo los 20 minutos del principio.
  await c.close();
  await page.waitForTimeout(3000);
  for (const p of [page, b]) {
    await expect(p.getByRole('timer')).toHaveAttribute(
      'aria-label',
      /^Tiempo restante: (20 minutos|19 minutos)/,
    );
  }
  expect(errores).toEqual([]);
});

test('con 2 jugadores el reloj se acaba a los 25 minutos y el acta dice las 00:40', async ({
  page,
  context,
}) => {
  // El reloj del navegador es de mentiras para las dos pestañas: los minutos pasan de un salto.
  await context.clock.install();
  const { a, b } = await empezarCoop(context, page);
  for (const p of [a, b]) {
    await expect(p.getByRole('timer')).toHaveAttribute(
      'aria-label',
      /^Tiempo restante: (25 minutos|24 minutos)/,
    );
  }

  // El anfitrión al frente, para que el navegador no frene sus temporizadores.
  await a.bringToFront();
  await context.clock.fastForward('24:00');
  // Un salto así hace caducar la presencia de las pestañas (3,5 s); se espera a que vuelva.
  await a.waitForTimeout(5000);
  for (const p of [a, b]) {
    await expect(p.getByRole('timer')).toHaveAttribute(
      'aria-label',
      /^Tiempo restante: (1 minuto|\d+ segundos?)/,
    );
  }
  // El último minuto, en pasos más cortos que la caducidad de la presencia.
  for (let i = 0; i < 40; i++) {
    await context.clock.fastForward('00:02');
    await a.waitForTimeout(50);
  }

  for (const p of [a, b]) {
    await expect(p.getByRole('heading', { level: 1, name: 'Tiempo cumplido' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(p.locator('.final-acta-hora')).toHaveText('Cerrada a las 00:40');
    // Se usaron los 25 minutos del grupo, no 40.
    await expect(p.locator('.final-resumen')).toContainText('25:00');
  }
});
