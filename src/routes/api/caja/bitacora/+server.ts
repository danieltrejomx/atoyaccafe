import { desc, eq } from 'drizzle-orm';
import { manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import type { RequestHandler } from './$types';

/** GET /api/caja/bitacora — historial de movimientos eliminados/editados */
export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin');
		const db = getDb();
		return db
			.select({
				id: schema.bitacoraCaja.id,
				accion: schema.bitacoraCaja.accion,
				movimientoId: schema.bitacoraCaja.movimientoId,
				fecha: schema.bitacoraCaja.fecha,
				tipo: schema.bitacoraCaja.tipo,
				monto: schema.bitacoraCaja.monto,
				concepto: schema.bitacoraCaja.concepto,
				usuarioOriginal: schema.bitacoraCaja.usuarioOriginal,
				eliminadoPor: schema.usuarios.nombre,
				creadoEn: schema.bitacoraCaja.creadoEn
			})
			.from(schema.bitacoraCaja)
			.leftJoin(schema.usuarios, eq(schema.bitacoraCaja.eliminadoPor, schema.usuarios.id))
			.orderBy(desc(schema.bitacoraCaja.creadoEn))
			.limit(50)
			.all();
	});
