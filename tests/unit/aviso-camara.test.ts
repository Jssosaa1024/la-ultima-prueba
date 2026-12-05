import { describe, expect, it } from 'vitest';
import { avisoCamaraVisto, marcarAvisoCamara } from '../../src/ui/mecanismos/marco/aviso-camara';

// Correcciones del 5 dic (sesión C): «Arrastra para girar la cámara» sale una sola vez.

function almacen(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  };
}

describe('aviso de la cámara', () => {
  it('sale la primera vez y, ya marcado, no vuelve', () => {
    const a = almacen();
    expect(avisoCamaraVisto(a)).toBe(false);
    marcarAvisoCamara(a);
    expect(a.datos.get('lup:aviso-camara')).toBe('1');
    expect(avisoCamaraVisto(a)).toBe(true);
  });

  it('lo guardado es texto no confiable: solo vale «1»', () => {
    expect(avisoCamaraVisto(almacen({ 'lup:aviso-camara': 'true' }))).toBe(false);
    expect(avisoCamaraVisto(almacen({ 'lup:aviso-camara': '<b>1</b>' }))).toBe(false);
  });

  it('sin almacenamiento, o si falla, no rompe nada', () => {
    expect(avisoCamaraVisto(null)).toBe(false);
    expect(() => marcarAvisoCamara(null)).not.toThrow();
    const roto = {
      getItem: (): string | null => {
        throw new Error('privado');
      },
      setItem: (): void => {
        throw new Error('lleno');
      },
    };
    expect(avisoCamaraVisto(roto)).toBe(false);
    expect(() => marcarAvisoCamara(roto)).not.toThrow();
  });
});
