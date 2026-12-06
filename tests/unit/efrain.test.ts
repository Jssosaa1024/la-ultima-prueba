import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { escenaPorId, ESCENAS, type Plano } from '../../src/content/escenas';
import {
  ARCHIVO_EFRAIN,
  DURACION_GIRO_S,
  ESPERA_GIRO_S,
  GIRO_CABEZA_MAX,
  giroDeCabeza,
} from '../../src/engine/escenas/efrain';

// Correcciones del 5 dic, tarde (sesión A): Don Efraín es un personaje del paquete CC0 de los
// estudiantes, no una silueta por código.

describe('Don Efraín en las escenas', () => {
  it('es el personaje del paquete CC0 de los estudiantes, publicado y con su crédito', () => {
    const modelos = JSON.parse(readFileSync('art/modelos.json', 'utf8')) as {
      archivo: string;
      piezas: { original: string }[];
      animado?: { clips: string[]; alto: number; uniforme?: string[] };
    }[];
    const entrada = modelos.find((m) => m.archivo.endsWith(`${ARCHIVO_EFRAIN}.glb`));
    expect(entrada?.piezas[0]?.original).toMatch(
      /kenney-mini-characters\/kenney_mini-characters\.zip#.*character-male-c\.glb$/,
    );
    // Quieto, más alto que los estudiantes (1,4 m) y sin pintar el uniforme de otro color.
    expect(entrada?.animado).toEqual({ clips: ['idle'], alto: 1.7 });
    const creditos = JSON.parse(readFileSync('art/credits.json', 'utf8')) as {
      archivo: string;
      licencia: string;
    }[];
    expect(creditos.find((c) => c.archivo === entrada?.archivo)?.licencia).toBe('CC0-1.0');
    const manifiesto = readFileSync('public/assets/manifest.json', 'utf8');
    expect(manifiesto).toMatch(/salas\/compartido\/efrain\.[0-9a-f]{8}\.glb/);
  });

  it('la intro no lo muestra; los tres finales sí', () => {
    for (const id of ESCENAS) {
      const conEfrain = escenaPorId(id).planos.some((p) => p.efrain);
      expect(conEfrain, id).toBe(id !== 'intro');
    }
  });

  it('en «El legado» gira la cabeza hacia la cámara cuando dice «Ese era yo»', () => {
    const planos = escenaPorId('el_legado').planos;
    const gesto = planos.filter((p) => p.efrain?.giraCabeza);
    expect(gesto).toHaveLength(1);
    expect((gesto[0] as Plano).efrainDice).toBe('Ese era yo.');
    // Le da tiempo de terminar el giro dentro del plano.
    expect((gesto[0] as Plano).dura).toBeGreaterThan(ESPERA_GIRO_S + DURACION_GIRO_S);
  });
});

describe('giroDeCabeza', () => {
  // Mira hacia +X (rumbo 90°); la cámara está al sur (+Z): la cabeza gira a su derecha.
  const rumbo = Math.PI / 2;

  it('espera mirando al frente, gira despacio y se queda mirando a la cámara', () => {
    expect(giroDeCabeza(0, 0, rumbo, 0, 3, 0, false)).toBeCloseTo(0, 9);
    expect(giroDeCabeza(0, 0, rumbo, 0, 3, ESPERA_GIRO_S, false)).toBeCloseTo(0, 9);
    const medio = giroDeCabeza(0, 0, rumbo, 0, 3, ESPERA_GIRO_S + DURACION_GIRO_S / 2, false);
    const final = giroDeCabeza(0, 0, rumbo, 0, 3, ESPERA_GIRO_S + DURACION_GIRO_S, false);
    // Le faltan 90°, más que el tope.
    expect(final).toBeCloseTo(-GIRO_CABEZA_MAX, 6);
    expect(medio).toBeCloseTo(final / 2, 6);
    expect(giroDeCabeza(0, 0, rumbo, 0, 3, 99, false)).toBeCloseTo(final, 6);
  });

  it('no gira más que el tope ni da la vuelta por el lado largo', () => {
    // La cámara casi detrás, a su derecha (−X): el tope hacia la derecha.
    const g = giroDeCabeza(0, 0, 0, -0.1, -3, 99, false);
    expect(g).toBeCloseTo(-GIRO_CABEZA_MAX, 6);
    // La cámara un poco a su izquierda (+X): un giro pequeño, positivo.
    expect(giroDeCabeza(0, 0, 0, 1, 3, 99, false)).toBeCloseTo(Math.atan2(1, 3), 6);
  });

  it('con movimiento reducido ya está girada desde el primer cuadro', () => {
    expect(giroDeCabeza(0, 0, 0, 1, 3, 0, true)).toBeCloseTo(Math.atan2(1, 3), 6);
  });
});
