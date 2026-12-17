/** Proyección del negocio: cuánto hay que vender para cubrir gastos. Cálculos puros, sin DB. */
export type Gasto = { nombre: string; monto: number; tipo: 'fijo' | 'sueldo' };
export type Escenario = { nombre: string; diaria: number };
export type ConfigProyeccion = {
	insumosPct: number; // % de la venta que se va en insumos
	diasMes: number; // días que se abre al mes
	gastos: Gasto[];
	escenarios: Escenario[];
};
export type VentaDia = { fecha: string; total: number; pedidos: number };

export const CONFIG_INICIAL: ConfigProyeccion = {
	insumosPct: 40,
	diasMes: 25,
	gastos: [
		{ nombre: 'Renta', monto: 0, tipo: 'fijo' },
		{ nombre: 'Luz, agua e internet', monto: 0, tipo: 'fijo' }
	],
	escenarios: [
		{ nombre: 'Bueno', diaria: 4800 },
		{ nombre: 'Medio', diaria: 3500 },
		{ nombre: 'Bajo', diaria: 2500 }
	]
};

export const sumaGastos = (gastos: Gasto[]) => gastos.reduce((s, g) => s + (Number(g.monto) || 0), 0);

/** Venta en la que no se gana ni se pierde. */
export function puntoEquilibrio(c: ConfigProyeccion) {
	const mensual = sumaGastos(c.gastos) / (1 - c.insumosPct / 100);
	return { mensual, diario: c.diasMes > 0 ? mensual / c.diasMes : 0 };
}

export function proyectar(diaria: number, c: ConfigProyeccion) {
	const ventas = diaria * c.diasMes;
	const insumos = ventas * (c.insumosPct / 100);
	const fijos = sumaGastos(c.gastos);
	return { ventas, insumos, fijos, queda: ventas - insumos - fijos };
}

/** Promedio de los últimos `n` días completos con venta (hoy no cuenta: va a medias). */
export function ritmoReciente(dias: VentaDia[], hoy: string, n = 7) {
	const ult = dias.filter((d) => d.fecha < hoy && d.total > 0).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-n);
	const total = ult.reduce((s, d) => s + d.total, 0);
	const pedidos = ult.reduce((s, d) => s + d.pedidos, 0);
	return { dias: ult.length, diaria: ult.length ? total / ult.length : 0, ticket: pedidos ? total / pedidos : 0 };
}
