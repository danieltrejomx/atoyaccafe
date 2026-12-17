import { and, gte, inArray, sql } from 'drizzle-orm';
import { redirect } from '@sveltejs/kit';
import { getDb, schema } from '$lib/server/db';
import { leerConfig } from '$lib/server/proyeccion';
import { fechaNegocio } from '$lib/server/turnos';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	// Trae sueldos: se valida aquí además del layout.
	if (locals.usuario?.rol !== 'admin') redirect(303, '/portal');
	const hoy = fechaNegocio();
	const d = new Date(hoy + 'T12:00:00Z');
	d.setUTCDate(d.getUTCDate() - 45);
	const m = schema.movimientosCaja;
	const ventas = getDb()
		.select({ fecha: m.fecha, total: sql<number>`sum(${m.monto})`, pedidos: sql<number>`count(*)` })
		.from(m)
		.where(and(gte(m.fecha, d.toISOString().slice(0, 10)), inArray(m.tipo, ['venta_efectivo', 'venta_tarjeta'])))
		.groupBy(m.fecha)
		.orderBy(m.fecha)
		.all();
	return { hoy, ventas, config: leerConfig() };
};
