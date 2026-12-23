import { isNull } from 'drizzle-orm';
import { ErrorNegocio, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { resumenTurno } from '$lib/server/cierre-turno';
import type { RequestHandler } from './$types';

/** Cuentas del turno abierto, para la pantalla de cierre. */
export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		const t = getDb().select({ id: schema.turnosCaja.id }).from(schema.turnosCaja).where(isNull(schema.turnosCaja.cerradoEn)).limit(1).get();
		if (!t) throw new ErrorNegocio('No hay turno abierto', 404);
		return resumenTurno(t.id);
	});
