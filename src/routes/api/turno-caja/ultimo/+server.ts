import { desc, eq, isNotNull } from 'drizzle-orm';
import { manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import type { RequestHandler } from './$types';

/** Devuelve el último turno cerrado (para saber cuánto dejaron en caja). */
export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		const ultimo = getDb()
			.select({
				cajaCierre: schema.turnosCaja.cajaCierre,
				tipoCierre: schema.turnosCaja.tipoCierre,
				nombre: schema.usuarios.nombre,
				fecha: schema.turnosCaja.fecha
			})
			.from(schema.turnosCaja)
			.innerJoin(schema.usuarios, eq(schema.turnosCaja.usuarioId, schema.usuarios.id))
			.where(isNotNull(schema.turnosCaja.cerradoEn))
			.orderBy(desc(schema.turnosCaja.cerradoEn))
			.limit(1)
			.get();
		return ultimo ?? { cajaCierre: 400, tipoCierre: null, nombre: null, fecha: null };
	});
