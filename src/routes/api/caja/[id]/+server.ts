import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { login } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import type { RequestHandler } from './$types';

const deleteSchema = z.object({ pin: z.string().min(4).max(6) });

/** DELETE: eliminar movimiento de caja con PIN de admin */
export const DELETE: RequestHandler = ({ request, params }) =>
	manejar(async () => {
		const { pin } = deleteSchema.parse(await cuerpo(request));
		const usuario = login(pin, 'caja-delete');
		if (!usuario || usuario.rol !== 'admin') {
			throw new ErrorNegocio('PIN de administrador incorrecto', 403);
		}
		const id = parseInt(params.id);
		if (isNaN(id)) throw new ErrorNegocio('ID inválido', 400);
		const db = getDb();
		const mov = db.select().from(schema.movimientosCaja).where(eq(schema.movimientosCaja.id, id)).get();
		if (!mov) throw new ErrorNegocio('Movimiento no encontrado', 404);
		db.delete(schema.movimientosCaja).where(eq(schema.movimientosCaja.id, id)).run();
		return { ok: true };
	});
