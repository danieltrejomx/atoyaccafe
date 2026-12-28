import { json } from '@sveltejs/kit';
import { and, between, eq, desc, gte, lte } from 'drizzle-orm';
import { z } from 'zod';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { fechaNegocio } from '$lib/server/turnos';
import type { RequestHandler } from './$types';

const crearMovSchema = z.object({
	tipo: z.enum(['fondo_inicial', 'venta_efectivo', 'retiro', 'gasto', 'gasto_mp', 'retiro_mp', 'gasto_personal', 'ingreso', 'ajuste']),
	monto: z.number().int(),
	concepto: z.string().max(200).optional()
});

const esFechaValida = (s: string | null) => s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;

export const GET: RequestHandler = ({ locals, url }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		const desde = esFechaValida(url.searchParams.get('desde'));
		const hasta = esFechaValida(url.searchParams.get('hasta'));
		const fechaParam = esFechaValida(url.searchParams.get('fecha'));
		// Rango o fecha individual
		const filtro = desde && hasta
			? and(gte(schema.movimientosCaja.fecha, desde), lte(schema.movimientosCaja.fecha, hasta))
			: eq(schema.movimientosCaja.fecha, fechaParam ?? fechaNegocio());
		const rows = getDb()
			.select({
				id: schema.movimientosCaja.id,
				fecha: schema.movimientosCaja.fecha,
				tipo: schema.movimientosCaja.tipo,
				monto: schema.movimientosCaja.monto,
				concepto: schema.movimientosCaja.concepto,
				usuarioId: schema.movimientosCaja.usuarioId,
				pedidoId: schema.movimientosCaja.pedidoId,
				turnoId: schema.movimientosCaja.turnoId,
				creadoEn: schema.movimientosCaja.creadoEn,
				usuario: schema.usuarios.nombre
			})
			.from(schema.movimientosCaja)
			.leftJoin(schema.usuarios, eq(schema.movimientosCaja.usuarioId, schema.usuarios.id))
			.where(filtro)
			.orderBy(desc(schema.movimientosCaja.creadoEn))
			.all();
		return rows;
	});

export const POST: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const input = crearMovSchema.parse(await cuerpo(request));
		const fecha = fechaNegocio();
		const [mov] = getDb()
			.insert(schema.movimientosCaja)
			.values({
				fecha,
				tipo: input.tipo,
				monto: input.monto,
				concepto: input.concepto ?? null,
				usuarioId: locals.usuario!.id
			})
			.returning()
			.all();
		return json(mov, { status: 201 });
	});
