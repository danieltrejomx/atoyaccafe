import { json } from '@sveltejs/kit';
import { and, eq, gte, lte } from 'drizzle-orm';
import { getDb, schema } from '$lib/server/db';
import { env } from '$lib/server/env';
import type { RequestHandler } from './$types';

const { pedidos, movimientosCaja, usuarios } = schema;

/**
 * GET /api/resumen-maw?anio=2026&token=...
 *
 * Returns monthly summary for MAW integration:
 * - ventas per month
 * - balance (what café owes Aldo) per month
 * - gastos per month
 */
export const GET: RequestHandler = ({ url }) => {
	const token = url.searchParams.get('token');
	const expected = process.env.MAW_API_TOKEN || 'maw-atoyac-sync-2026';
	if (token !== expected) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	const anio = parseInt(url.searchParams.get('anio') || String(new Date().getFullYear()));
	const db = getDb();

	const result: Record<number, {
		ventas: number;
		pedidos: number;
		efectivo: number;
		tarjeta: number;
		gastos: number;
		retiros: number;
		propinas: number;
		balanceAldo: number;
		balanceOscar: number;
	}> = {};

	for (let mes = 1; mes <= 12; mes++) {
		const desde = `${anio}-${String(mes).padStart(2, '0')}-01`;
		const hasta = `${anio}-${String(mes).padStart(2, '0')}-31`;

		// Ventas pagadas del mes
		const pedidosMes = db
			.select({ total: pedidos.total, pagoMetodo: pedidos.pagoMetodo })
			.from(pedidos)
			.where(and(
				gte(pedidos.fecha, desde),
				lte(pedidos.fecha, hasta),
				eq(pedidos.pagoEstado, 'pagado')
			))
			.all()
			.filter(p => p.total > 0);

		const ventas = pedidosMes.reduce((s, p) => s + p.total, 0);
		const efectivo = pedidosMes.filter(p => p.pagoMetodo === 'efectivo').reduce((s, p) => s + p.total, 0);
		const tarjeta = pedidosMes.filter(p => p.pagoMetodo === 'tarjeta').reduce((s, p) => s + p.total, 0);

		// Movimientos de caja del mes
		const movsMes = db
			.select({
				tipo: movimientosCaja.tipo,
				monto: movimientosCaja.monto,
				concepto: movimientosCaja.concepto,
				usuarioId: movimientosCaja.usuarioId,
				usuario: usuarios.nombre
			})
			.from(movimientosCaja)
			.leftJoin(usuarios, eq(movimientosCaja.usuarioId, usuarios.id))
			.where(and(gte(movimientosCaja.fecha, desde), lte(movimientosCaja.fecha, hasta)))
			.all();

		let gastos = 0;
		let retiros = 0;
		let propinas = 0;

		// Per-person tracking for balance
		const porPersona: Record<string, { ventas: number; salidas: number }> = {};

		for (const m of movsMes) {
			const nombre = m.usuario || 'Sin asignar';
			if (!porPersona[nombre]) porPersona[nombre] = { ventas: 0, salidas: 0 };

			if (m.tipo === 'venta_efectivo') {
				porPersona[nombre].ventas += m.monto;
			} else if (m.tipo === 'venta_tarjeta') {
				porPersona[nombre].ventas += m.monto;
			} else if (m.tipo === 'retiro') {
				if (m.concepto?.toLowerCase().includes('propina')) {
					propinas += m.monto;
					porPersona[nombre].salidas += m.monto;
				} else {
					retiros += m.monto;
					porPersona[nombre].salidas += m.monto;
				}
			} else if (m.tipo === 'gasto' || m.tipo === 'gasto_mp' || m.tipo === 'gasto_personal' || m.tipo === 'retiro_mp') {
				gastos += m.monto;
				porPersona[nombre].salidas += m.monto;
			}
		}

		// Balance: what café owes each partner (salidas - ventas, clamped to 0)
		const aldoData = porPersona['Aldo'] || { ventas: 0, salidas: 0 };
		const oscarData = porPersona['Oscar'] || { ventas: 0, salidas: 0 };

		result[mes] = {
			ventas,
			pedidos: pedidosMes.length,
			efectivo,
			tarjeta,
			gastos,
			retiros,
			propinas,
			balanceAldo: Math.max(0, aldoData.salidas - aldoData.ventas),
			balanceOscar: Math.max(0, oscarData.salidas - oscarData.ventas)
		};
	}

	return json(result);
};
