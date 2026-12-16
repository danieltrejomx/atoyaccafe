import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import type { RequestHandler } from './$types';

const restaurarSchema = z.object({ bitacoraId: z.number().int().positive() });

/** POST /api/caja/bitacora/restaurar — restaurar un movimiento eliminado */
export const POST: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin');
		const { bitacoraId } = restaurarSchema.parse(await cuerpo(request));
		const db = getDb();
		const entry = db.select().from(schema.bitacoraCaja).where(eq(schema.bitacoraCaja.id, bitacoraId)).get();
		if (!entry) throw new ErrorNegocio('Registro no encontrado', 404);

		db.insert(schema.movimientosCaja).values({
			fecha: entry.fecha,
			tipo: entry.tipo as any,
			monto: entry.monto,
			concepto: `${entry.concepto || ''} (restaurado)`.trim()
		}).run();

		db.delete(schema.bitacoraCaja).where(eq(schema.bitacoraCaja.id, bitacoraId)).run();
		return { ok: true };
	});
