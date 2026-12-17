import { describe, expect, it } from 'vitest';
import { permitido, tiempo } from './acceso';

describe('acceso del portal', () => {
	it('roles por página; lo no declarado es solo de admin', () => {
		expect(permitido('cocina', '/portal')).toBe(true);
		expect(permitido('cocina', '/portal/caja')).toBe(false);
		expect(permitido('caja', '/portal/caja')).toBe(true);
		expect(permitido('caja', '/portal/resumen')).toBe(false);
		expect(permitido('cocina', '/portal/insumos')).toBe(true);
		expect(permitido('caja', '/portal/whatsapp')).toBe(true);
		expect(permitido('cocina', '/portal/whatsapp')).toBe(false);
		expect(permitido('cocina', '/portal/algo-nuevo')).toBe(false);
		expect(permitido('admin', '/portal/algo-nuevo')).toBe(true);
	});
	it('tono por antigüedad', () => {
		const t = (m: number) => tiempo(0, m * 60000).tono;
		expect([t(1), t(8), t(12)]).toEqual(['', 'ambar', 'rojo']);
	});
});
