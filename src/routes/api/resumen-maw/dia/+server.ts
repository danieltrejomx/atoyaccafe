import { json } from '@sveltejs/kit';
import { and, eq, gte, lte } from 'drizzle-orm';
import { getDb, schema } from '$lib/server/db';
import { env } from '$lib/server/env';
import type { RequestHandler } from './$types';

const { pedidos, movimientosCaja, usuarios } = schema;

/**
 * GET /api/resumen-maw/dia?fecha=2026-12-14&token=...
 *
 * Returns per-person daily breakdown: ventas, propinas, retiros, gastos
 * plus estimated cash tips (10% of cash sales).
 */
export const GET: RequestHandler = ({ url }) => {
	const token = url.searchParams.get('token');
	const expected = process.env.MAW_API_TOKEN || 'maw-atoyac-sync-2026';
	if (token !== expected) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	const tz = env.tz;
	const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now());
	const fecha = url.searchParams.get('fecha') ?? hoy;

	const db = getDb();

	// Ventas del día
	const pedidosDia = db
		.select({ total: pedidos.total, pagoMetodo: pedidos.pagoMetodo })
		.from(pedidos)
		.where(and(eq(pedidos.fecha, fecha), eq(pedidos.pagoEstado, 'pagado')))
		.all()
		.filter(p => p.total > 0);

	const ventasTotal = pedidosDia.reduce((s, p) => s + p.total, 0);
	const ventasEfectivo = pedidosDia.filter(p => p.pagoMetodo === 'efectivo').reduce((s, p) => s + p.total, 0);
	const ventasTarjeta = pedidosDia.filter(p => p.pagoMetodo === 'tarjeta').reduce((s, p) => s + p.total, 0);
	const numPedidos = pedidosDia.length;

	// Movimientos de caja del día por persona
	const movsDia = db
		.select({
			tipo: movimientosCaja.tipo,
			monto: movimientosCaja.monto,
			concepto: movimientosCaja.concepto,
			usuarioId: movimientosCaja.usuarioId,
			usuario: usuarios.nombre
		})
		.from(movimientosCaja)
		.leftJoin(usuarios, eq(movimientosCaja.usuarioId, usuarios.id))
		.where(eq(movimientosCaja.fecha, fecha))
		.all();

	const porPersona: Record<string, {
		ventasEfectivo: number;
		ventasTarjeta: number;
		propinas: number;
		retiros: number;
		gastos: number;
		detallePropinas: { concepto: string; monto: number }[];
	}> = {};

	for (const m of movsDia) {
		const nombre = m.usuario || 'Sin asignar';
		if (!porPersona[nombre]) {
			porPersona[nombre] = { ventasEfectivo: 0, ventasTarjeta: 0, propinas: 0, retiros: 0, gastos: 0, detallePropinas: [] };
		}
		const p = porPersona[nombre];

		if (m.tipo === 'venta_efectivo') p.ventasEfectivo += m.monto;
		else if (m.tipo === 'venta_tarjeta') p.ventasTarjeta += m.monto;
		else if (m.tipo === 'retiro') {
			if (m.concepto?.toLowerCase().includes('propina')) {
				p.propinas += m.monto;
				p.detallePropinas.push({ concepto: m.concepto || 'Propinas', monto: m.monto });
			} else {
				p.retiros += m.monto;
			}
		} else if (m.tipo === 'gasto' || m.tipo === 'gasto_mp' || m.tipo === 'gasto_personal' || m.tipo === 'retiro_mp') {
			p.gastos += m.monto;
		}
	}

	// Estimado de propinas en efectivo (10% de ventas en efectivo)
	const estimadoPropinaEfectivo = Math.round(ventasEfectivo * 0.10);

	return json({
		fecha,
		numPedidos,
		ventasTotal,
		ventasEfectivo,
		ventasTarjeta,
		estimadoPropinaEfectivo,
		porPersona
	});
};
