import { json } from '@sveltejs/kit';
import { eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { fechaNegocio } from '$lib/server/turnos';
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

const cerrarSchema = z.object({
	cajaCierre: z.number().int().min(0),
	tipoCierre: z.enum(['parcial', 'total']).default('total'),
	propinas: z.number().int().min(0).default(0),
	entregaA: z.string().optional(),
	montoEntrega: z.number().int().min(0).default(0)
});

/** PATCH: cerrar turno */
export const PATCH: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const input = cerrarSchema.parse(await cuerpo(request));
		const db = getDb();
		const turno = turnoAbierto();
		if (!turno) throw new ErrorNegocio('No hay turno abierto', 404);
		const fecha = fechaNegocio();
		const miNombre = locals.usuario!.nombre;

		// Registrar retiro de propinas
		if (input.propinas > 0) {
			db.insert(movimientosCaja).values({
				fecha, tipo: 'retiro', monto: input.propinas,
				concepto: `Retiro propinas (${miNombre})`,
				usuarioId: locals.usuario!.id, turnoId: turno.id
			}).run();
		}

		// Registrar entrega a supervisor
		if (input.montoEntrega > 0 && input.entregaA) {
			db.insert(movimientosCaja).values({
				fecha, tipo: 'retiro', monto: input.montoEntrega,
				concepto: `Entrega a ${input.entregaA}`,
				usuarioId: locals.usuario!.id, turnoId: turno.id
			}).run();
		}

		db.update(turnosCaja)
			.set({ cajaCierre: input.cajaCierre, tipoCierre: input.tipoCierre, cerradoEn: Date.now() })
			.where(eq(turnosCaja.id, turno.id))
			.run();
		return { ok: true, turno: { ...turno, cajaCierre: input.cajaCierre, tipoCierre: input.tipoCierre, cerradoEn: Date.now() } };
	});
