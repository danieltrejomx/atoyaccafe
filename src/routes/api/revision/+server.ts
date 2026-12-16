import { json } from '@sveltejs/kit';
import { eq, desc } from 'drizzle-orm';
import { z } from 'zod';
import { cuerpo, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { fechaNegocio } from '$lib/server/turnos';
import type { RequestHandler } from './$types';

const { revisiones, revisionItems, insumos, usuarios } = schema;

const crearSchema = z.object({
	items: z.array(z.object({
		insumoId: z.number().int().positive(),
		stockSistema: z.number().finite(),
		stockFisico: z.number().finite().min(0)
	})).min(1)
});

/** GET /api/revision — lista revisiones recientes */
export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		const db = getDb();
		const rows = db
			.select({
				id: revisiones.id,
				fecha: revisiones.fecha,
				usuarioId: revisiones.usuarioId,
				usuario: usuarios.nombre,
				fotoRefrigerador: revisiones.fotoRefrigerador,
				fotoCharola: revisiones.fotoCharola,
				fotoCafetera: revisiones.fotoCafetera,
				creadoEn: revisiones.creadoEn
			})
			.from(revisiones)
			.leftJoin(usuarios, eq(revisiones.usuarioId, usuarios.id))
			.orderBy(desc(revisiones.creadoEn))
			.limit(20)
			.all();

		// Cargar items de cada revisión
		return rows.map(r => {
			const items = db
				.select({
					insumoId: revisionItems.insumoId,
					insumo: insumos.nombre,
					unidad: insumos.unidad,
					stockSistema: revisionItems.stockSistema,
					stockFisico: revisionItems.stockFisico
				})
				.from(revisionItems)
				.leftJoin(insumos, eq(revisionItems.insumoId, insumos.id))
				.where(eq(revisionItems.revisionId, r.id))
				.all();
			return { ...r, items };
		});
	});

/** POST /api/revision — crear nueva revisión con items */
export const POST: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const input = crearSchema.parse(await cuerpo(request));
		const db = getDb();
		const fecha = fechaNegocio();

		const [rev] = db
			.insert(revisiones)
			.values({ fecha, usuarioId: locals.usuario!.id })
			.returning()
			.all();

		for (const item of input.items) {
			db.insert(revisionItems)
				.values({
					revisionId: rev.id,
					insumoId: item.insumoId,
					stockSistema: item.stockSistema,
					stockFisico: item.stockFisico
				})
				.run();
		}

		return json({ id: rev.id }, { status: 201 });
	});
