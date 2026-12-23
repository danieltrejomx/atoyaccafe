import { json } from '@sveltejs/kit';
import { eq, and, gte, lte } from 'drizzle-orm';
import { mkdirSync, writeFileSync } from 'node:fs';
import { manejar, ErrorNegocio } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { fechaNegocio } from '$lib/server/turnos';
import { TAREAS } from '$lib/portal/tareas';
import type { RequestHandler } from './$types';

/** Hora y minutos actuales en CDMX. */
function ahoraMX(): { hora: number; minutos: number } {
	const [h, m] = new Date()
		.toLocaleTimeString('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hour12: false })
		.split(':')
		.map(Number);
	return { hora: h % 24, minutos: m };
}

/** Lunes (YYYY-MM-DD) de la semana de una fecha de negocio. */
function lunesDe(fecha: string): string {
	const [y, m, d] = fecha.split('-').map(Number);
	const f = new Date(Date.UTC(y, m - 1, d));
	f.setUTCDate(f.getUTCDate() - ((f.getUTCDay() + 6) % 7));
	return f.toISOString().slice(0, 10);
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SIZE = 5 * 1024 * 1024;

/**
 * GET /api/checklist — tareas del día (y las semanales de esa semana), con el nombre de quien las marcó.
 * Admin puede pedir otro día con ?fecha=YYYY-MM-DD.
 */
export const GET: RequestHandler = ({ locals, url }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja', 'cocina');
		const pedida = url.searchParams.get('fecha');
		const fecha = pedida && FECHA.test(pedida) && locals.usuario?.rol === 'admin' ? pedida : fechaNegocio();
		const lunes = lunesDe(fecha);
		const c = schema.checklist;
		const filas = getDb()
			.select({
				id: c.id, fecha: c.fecha, tarea: c.tarea, ronda: c.ronda, foto: c.foto, nota: c.nota,
				usuarioId: c.usuarioId, completadoEn: c.completadoEn, usuario: schema.usuarios.nombre
			})
			.from(c)
			.leftJoin(schema.usuarios, eq(schema.usuarios.id, c.usuarioId))
			.where(and(gte(c.fecha, lunes), lte(c.fecha, fecha)))
			.all();
		// Del resto de la semana solo cuentan las semanales (se guardan con la fecha del lunes).
		return filas.filter((f) => f.fecha === fecha || TAREAS[f.tarea]?.bloque === 'semanal');
	});

/** POST /api/checklist — marcar tarea como hecha (multipart) */
export const POST: RequestHandler = async ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja', 'cocina');

		const form = await request.formData();
		const tarea = form.get('tarea') as string;
		const ronda = parseInt(form.get('ronda') as string, 10);
		const nota = (form.get('nota') as string) || null;
		const archivo = form.get('foto') as File | null;

		const info = TAREAS[tarea];
		if (!info) throw new ErrorNegocio('Tarea inválida');
		if (ronda !== 1) throw new ErrorNegocio('Ronda inválida');

		// Retardo: entrada después de las 8:00; salida fuera de 18:00–19:30.
		const { hora, minutos } = ahoraMX();
		const total = hora * 60 + minutos;
		const retardo =
			info.bloque === 'apertura' ? total > 8 * 60 :
			info.bloque === 'cierre' ? total < 18 * 60 || total > 19 * 60 + 30 : false;

		let fotoNombre: string | null = null;
		if (archivo && archivo.size > 0) {
			if (archivo.size > MAX_SIZE) throw new ErrorNegocio('La foto no puede pesar más de 5 MB');
			const ext = (archivo.name.split('.').pop()?.toLowerCase() || 'jpg').replace(/[^a-z0-9]/g, '') || 'jpg';
			fotoNombre = `checklist_${fechaNegocio()}_${tarea}_${ronda}_${Date.now()}.${ext}`;
			const dir = './data/fotos';
			mkdirSync(dir, { recursive: true });
			writeFileSync(`${dir}/${fotoNombre}`, Buffer.from(await archivo.arrayBuffer()));
		}

		// Las semanales se guardan con el lunes, así cuentan una vez en toda la semana.
		const hoy = fechaNegocio();
		const fecha = info.bloque === 'semanal' ? lunesDe(hoy) : hoy;
		const db = getDb();
		const c = schema.checklist;

		const existente = db.select().from(c).where(and(eq(c.fecha, fecha), eq(c.tarea, tarea), eq(c.ronda, ronda))).get();
		if (existente) {
			// Ya estaba hecha: si mandan foto, se la agregamos.
			if (fotoNombre) {
				db.update(c).set({ foto: fotoNombre }).where(eq(c.id, existente.id)).run();
				return json({ ...existente, foto: fotoNombre });
			}
			throw new ErrorNegocio('Esta tarea ya fue completada');
		}

		const [row] = db.insert(c).values({ fecha, tarea, ronda, foto: fotoNombre, nota, usuarioId: locals.usuario!.id }).returning().all();
		return json({ ...row, retardo }, { status: 201 });
	});
