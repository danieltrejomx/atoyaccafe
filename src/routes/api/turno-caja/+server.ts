import { json } from '@sveltejs/kit';
import { and, desc, eq, isNull, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { fechaNegocio } from '$lib/server/turnos';
import { cerrarTurno, RECIBEN } from '$lib/server/cierre-turno';
import type { RequestHandler } from './$types';

const { turnosCaja, movimientosCaja, usuarios } = schema;

function turnoAbierto() {
	return getDb()
		.select({
			id: turnosCaja.id,
			usuarioId: turnosCaja.usuarioId,
			fecha: turnosCaja.fecha,
			cajaInicial: turnosCaja.cajaInicial,
			cajaCierre: turnosCaja.cajaCierre,
			abiertoEn: turnosCaja.abiertoEn,
			cerradoEn: turnosCaja.cerradoEn,
			nombre: usuarios.nombre
		})
		.from(turnosCaja)
		.innerJoin(usuarios, eq(turnosCaja.usuarioId, usuarios.id))
		.where(isNull(turnosCaja.cerradoEn))
		.limit(1)
		.get() ?? null;
}

/** GET: obtener turno activo (o null) */
export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja', 'cocina');
		return { turno: turnoAbierto() };
	});

const abrirSchema = z.object({ cajaInicial: z.number().int().min(0) });

/** POST: abrir turno */
export const POST: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const input = abrirSchema.parse(await cuerpo(request));
		const db = getDb();
		const existente = turnoAbierto();
		if (existente) throw new ErrorNegocio(`Ya hay un turno abierto de ${existente.nombre}`, 409);
		const fecha = fechaNegocio();

		const turno = db.insert(turnosCaja).values({
			usuarioId: locals.usuario!.id,
			fecha,
			cajaInicial: input.cajaInicial
		}).returning().get();

		// Cada turno empieza con su propio fondo (ya no hay cierres parciales).
		db.insert(movimientosCaja).values({
			fecha,
			tipo: 'fondo_inicial',
			monto: input.cajaInicial,
			concepto: 'Fondo inicial del turno',
			usuarioId: locals.usuario!.id,
			turnoId: turno.id
		}).run();

		return json({ turno: { ...turno, nombre: locals.usuario!.nombre } }, { status: 201 });
	});

const cerrarSchema = z.union([
	// Cierre normal: cuenta el efectivo y dice a quién entrega lo que pasa de $400.
	z.object({ efectivoContado: z.number().int().min(0).max(1_000_000), entregaA: z.enum(RECIBEN) }),
	// Turno olvidado de otro día: se cierra sin conteo.
	z.object({ olvidado: z.literal(true) })
]);

/** PATCH: cerrar turno */
export const PATCH: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const input = cerrarSchema.parse(await cuerpo(request));
		if ('olvidado' in input) {
			const turno = turnoAbierto();
			if (!turno) throw new ErrorNegocio('No hay turno abierto', 404);
			getDb().update(turnosCaja).set({ tipoCierre: 'total', cerradoEn: Date.now() }).where(eq(turnosCaja.id, turno.id)).run();
			return { ok: true };
		}
		return { ok: true, cierre: cerrarTurno(input.efectivoContado, input.entregaA, locals.usuario!) };
	});
