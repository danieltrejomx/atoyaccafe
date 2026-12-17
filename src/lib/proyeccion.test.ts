import { describe, expect, it } from 'vitest';
import { proyectar, puntoEquilibrio, ritmoReciente, type ConfigProyeccion } from './proyeccion';

const c: ConfigProyeccion = {
	insumosPct: 40, diasMes: 25, escenarios: [],
	gastos: [{ nombre: 'Renta', monto: 10000, tipo: 'fijo' }, { nombre: 'A', monto: 20000, tipo: 'sueldo' }]
};

describe('proyección', () => {
	it('en el punto de equilibrio no queda nada', () => {
		expect(puntoEquilibrio(c)).toEqual({ mensual: 50000, diario: 2000 });
		expect(proyectar(2000, c).queda).toBe(0);
	});
	it('resta insumos y gastos', () => {
		expect(proyectar(4000, c)).toEqual({ ventas: 100000, insumos: 40000, fijos: 30000, queda: 30000 });
	});
	it('el ritmo ignora hoy y los días sin venta', () => {
		const r = ritmoReciente([
			{ fecha: '2026-01-01', total: 100, pedidos: 1 }, { fecha: '2026-01-02', total: 0, pedidos: 0 },
			{ fecha: '2026-01-03', total: 300, pedidos: 3 }, { fecha: '2026-01-04', total: 9, pedidos: 1 }
		], '2026-01-04');
		expect(r).toEqual({ dias: 2, diaria: 200, ticket: 100 });
	});
});
