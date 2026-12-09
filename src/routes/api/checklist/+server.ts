import { json } from '@sveltejs/kit';
import { eq, and } from 'drizzle-orm';
import { mkdirSync, writeFileSync } from 'node:fs';
import { manejar, ErrorNegocio } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { fechaNegocio } from '$lib/server/turnos';
import type { RequestHandler } from './$types';

// ── Task definitions by block ────────────────────────────────────────────────

type Bloque = 'apertura' | 'rutina' | 'cierre' | 'semanal';

interface TareaInfo {
	bloque: Bloque;
	label: string;
	requiereFoto?: boolean;
}

const TAREAS: Record<string, TareaInfo> = {
	// APERTURA — 1 vez, disponible 7:00–7:40
	apertura_candado_control:  { bloque: 'apertura', label: 'Guardar candados y control de TV' },
	apertura_caja_400:         { bloque: 'apertura', label: 'Revisar que tengamos $400 de inicio' },
	apertura_pico_gallo:       { bloque: 'apertura', label: 'Hacer pico de gallo' },
	apertura_jitomate:         { bloque: 'apertura', label: 'Cortar jitomate' },
	apertura_cebolla_rodaja:   { bloque: 'apertura', label: 'Cortar cebolla en rodajas' },
	apertura_limon_cubitos:    { bloque: 'apertura', label: 'Cortar limón en cubitos' },
	apertura_queso_rayado:     { bloque: 'apertura', label: 'Rayar queso' },
	apertura_limones:          { bloque: 'apertura', label: 'Cortar limones' },
	apertura_pollo:            { bloque: 'apertura', label: 'Hacer pollo' },
	apertura_tocino:           { bloque: 'apertura', label: 'Hacer tocino' },
	apertura_bisteck:          { bloque: 'apertura', label: 'Hacer bisteck' },
	apertura_calentar_salsa:   { bloque: 'apertura', label: 'Calentar salsa' },
	apertura_calentar_plancha: { bloque: 'apertura', label: 'Calentar plancha panini' },
	apertura_sacar_calle:      { bloque: 'apertura', label: 'Sacar cosas a la calle' },
	apertura_musica:           { bloque: 'apertura', label: 'Poner música' },
	apertura_tv_tablet:        { bloque: 'apertura', label: 'Poner TV y tablet (revisar pila)' },
	apertura_mesas:            { bloque: 'apertura', label: 'Limpiar mesas de adentro y de afuera' },
	apertura_barrer:           { bloque: 'apertura', label: 'Barrer en general' },
	apertura_bano:             { bloque: 'apertura', label: 'Revisar baño limpio y poner papel' },
	apertura_insumos:          { bloque: 'apertura', label: 'Enviar listado de insumos faltantes' },
	apertura_apps_delivery:    { bloque: 'apertura', label: 'Activar Rappi, Uber Eats y DiDi' },

	// RUTINA — 3 rondas, disponible después de 10:00, mínimo 2h entre rondas
	rutina_revisar_bano:       { bloque: 'rutina', label: 'Revisar baño' },
	rutina_revisar_mesas:      { bloque: 'rutina', label: 'Revisar mesas' },
	rutina_foto_refrigerador:  { bloque: 'rutina', label: 'Foto de refrigerador ordenado', requiereFoto: true },
	rutina_foto_parrilla:      { bloque: 'rutina', label: 'Foto de parrilla limpia',       requiereFoto: true },
	rutina_foto_fregadero:     { bloque: 'rutina', label: 'Foto de fregadero y mesa de trabajo', requiereFoto: true },

	// CIERRE — 1 vez, disponible 17:00–19:00
	cierre_salsa_ponche:       { bloque: 'cierre', label: 'Salsa y ponche listos para mañana', requiereFoto: true },
	cierre_parrilla_limpia:    { bloque: 'cierre', label: 'Parrilla limpia y alrededores sin grasa', requiereFoto: true },
	cierre_parrilla_panini:    { bloque: 'cierre', label: 'Parrilla panini limpia', requiereFoto: true },
	cierre_cafetera:           { bloque: 'cierre', label: 'Cafetera limpia y con agua para mañana', requiereFoto: true },
	cierre_sin_basura:         { bloque: 'cierre', label: 'Sin basura (bote vacío)', requiereFoto: true },
	cierre_contenedores:       { bloque: 'cierre', label: 'Sección de contenedores refilada', requiereFoto: true },
	cierre_trapos:             { bloque: 'cierre', label: 'Trapos limpios', requiereFoto: true },
	cierre_tarja:              { bloque: 'cierre', label: 'Tarja sin trastes mojados', requiereFoto: true },
	cierre_utensilios:         { bloque: 'cierre', label: 'Utensilios acomodados al lado derecho', requiereFoto: true },
	cierre_platos:             { bloque: 'cierre', label: 'Platos ordenados y secos', requiereFoto: true },
	cierre_lista_insumos:      { bloque: 'cierre', label: 'Hacer lista de insumos faltantes' },
	cierre_aguas_refri:        { bloque: 'cierre', label: '3 aguas horchata y 3 jamaica listas en refri', requiereFoto: true },
	cierre_refri_ordenado:     { bloque: 'cierre', label: 'Refrigerador acomodado', requiereFoto: true },
	cierre_cocina_piso:        { bloque: 'cierre', label: 'Cocina: barrido y trapeado, tapetes sacudidos', requiereFoto: true },
	cierre_mesas_piso:         { bloque: 'cierre', label: 'Mesas interior: barrido y trapeado', requiereFoto: true },
	cierre_terraza:            { bloque: 'cierre', label: 'Terraza: barrido', requiereFoto: true },
	cierre_bano:               { bloque: 'cierre', label: 'Baño: lavabo, taza, barrido y trapeado', requiereFoto: true },
	cierre_tv_tablet:          { bloque: 'cierre', label: 'TV y tablet apagadas' },
	cierre_horno:              { bloque: 'cierre', label: 'Horno lavado', requiereFoto: true },
	cierre_enchufes:           { bloque: 'cierre', label: 'Desconectar enchufes (solo dejar refri e internet)' },
	cierre_meter_calle:        { bloque: 'cierre', label: 'Meter cosas de la calle (plantas, tapete, platos perro, foco)' },
	cierre_entregar_control:   { bloque: 'cierre', label: 'Entregar control de TV' },
	cierre_cortina_candado:    { bloque: 'cierre', label: 'Cortina cerrada con candado' },
	cierre_puerta_candado:     { bloque: 'cierre', label: 'Puerta trasera cerrada con candado' },
	cierre_corte_caja:         { bloque: 'cierre', label: 'Hacer corte de cobrado' },

	// SEMANAL — 1 vez por semana ISO, disponible a cualquier hora
	semanal_regar_plantas:     { bloque: 'semanal', label: 'Regar plantas' },
	semanal_limpiar_logo:      { bloque: 'semanal', label: 'Limpiar logo de la pared' }
};

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Current hour (0-23) in Mexico City time */
function horaActualMX(): number {
	const str = new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' });
	// str is like "12/4/2026, 9:30:00 AM"
	const [, timePart, meridiem] = str.match(/,\s+(\d+:\d+:\d+)\s+(AM|PM)/) ?? [];
	if (!timePart) return 0;
	let [h] = timePart.split(':').map(Number);
	if (meridiem === 'PM' && h !== 12) h += 12;
	if (meridiem === 'AM' && h === 12) h = 0;
	return h;
}

/** Returns the ISO week number (1-53) for a given Date */
function isoWeek(date: Date): number {
	const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
	d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
	const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
	return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

/** Returns "YYYY-Www" key for the ISO week containing today */
function semanaActual(): string {
	const now = new Date();
	const year = now.getFullYear();
	const week = isoWeek(now);
	return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Returns the date string (YYYY-MM-DD) of the Monday of the current ISO week */
function lunesTomanaActual(): string {
	const now = new Date();
	const day = now.getDay() || 7; // Sunday=0 → 7
	const monday = new Date(now);
	monday.setDate(now.getDate() - (day - 1));
	return monday.toISOString().slice(0, 10);
}

// ── Handlers ─────────────────────────────────────────────────────────────────

const MAX_SIZE = 5 * 1024 * 1024;

/** GET /api/checklist — items del día */
export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja', 'cocina');
		const fecha = fechaNegocio();
		return getDb()
			.select()
			.from(schema.checklist)
			.where(eq(schema.checklist.fecha, fecha))
			.all();
	});

/** POST /api/checklist — marcar tarea como hecha (multipart) */
export const POST: RequestHandler = async ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja', 'cocina');

		const form = await request.formData();
		const tarea = form.get('tarea') as string;
		const rondaStr = form.get('ronda') as string;
		const nota = (form.get('nota') as string) || null;
		const archivo = form.get('foto') as File | null;

		// ── Validate task ID ────────────────────────────────────────────────
		if (!tarea || !(tarea in TAREAS)) {
			throw new ErrorNegocio('Tarea inválida');
		}
		const info = TAREAS[tarea];

		// ── Validate ronda ──────────────────────────────────────────────────
		const ronda = parseInt(rondaStr, 10);
		if (isNaN(ronda) || ronda < 1 || ronda > 2) {
			throw new ErrorNegocio('Ronda inválida (1-2)');
		}

		const hora = horaActualMX();
		const minutos = parseInt(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City', minute: 'numeric' }));

		// ── Determine if task is late ────────────────────────────────────────
		// Apertura normal window: 7:00–8:00 (after 8:00 = late)
		// Cierre normal window: 18:00–19:30 (before 18:00 or after 19:30 = late)
		let retardo = false;
		if (info.bloque === 'apertura') {
			retardo = hora > 8 || (hora === 8 && minutos > 0);
		} else if (info.bloque === 'cierre') {
			const totalMin = hora * 60 + minutos;
			retardo = totalMin < 18 * 60 || totalMin > 19 * 60 + 30;
		}

		// ── Block-specific round validation (no time blocking) ───────────────
		if (info.bloque === 'apertura') {
			if (ronda !== 1) throw new ErrorNegocio('Las tareas de apertura solo tienen 1 ronda');
		}

		if (info.bloque === 'rutina') {
			if (ronda < 1 || ronda > 2) {
				throw new ErrorNegocio('Las tareas de rutina tienen 2 rondas (1-2)');
			}
		}

		if (info.bloque === 'cierre') {
			if (ronda !== 1) throw new ErrorNegocio('Las tareas de cierre solo tienen 1 ronda');
		}

		if (info.bloque === 'semanal') {
			if (ronda !== 1) throw new ErrorNegocio('Las tareas semanales solo tienen 1 ronda');
		}

		// ── Photo upload ────────────────────────────────────────────────────
		let fotoNombre: string | null = null;
		if (archivo && archivo.size > 0) {
			if (archivo.size > MAX_SIZE) throw new ErrorNegocio('La foto no puede pesar más de 5 MB');
			const fechaFoto = fechaNegocio();
			const ext = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
			fotoNombre = `checklist_${fechaFoto}_${tarea}_${ronda}_${Date.now()}.${ext}`;
			const dir = './data/fotos';
			mkdirSync(dir, { recursive: true });
			writeFileSync(`${dir}/${fotoNombre}`, Buffer.from(await archivo.arrayBuffer()));
		}

		// ── Determine fecha for this entry ──────────────────────────────────
		// Semanal tasks use the Monday of the current ISO week so duplicates
		// are detected across the whole week regardless of which day it's saved.
		const fecha = info.bloque === 'semanal' ? lunesTomanaActual() : fechaNegocio();

		const db = getDb();

		// ── Duplicate check ─────────────────────────────────────────────────
		const existente = db
			.select()
			.from(schema.checklist)
			.where(
				and(
					eq(schema.checklist.fecha, fecha),
					eq(schema.checklist.tarea, tarea),
					eq(schema.checklist.ronda, ronda)
				)
			)
			.get();

		if (existente) throw new ErrorNegocio('Esta tarea ya fue completada');

		// ── For rutina: enforce 2-hour gap between rounds ───────────────────
		if (info.bloque === 'rutina' && ronda > 1) {
			const rondaAnterior = db
				.select()
				.from(schema.checklist)
				.where(
					and(
						eq(schema.checklist.fecha, fecha),
						eq(schema.checklist.tarea, tarea),
						eq(schema.checklist.ronda, ronda - 1)
					)
				)
				.get();

			if (!rondaAnterior) {
				throw new ErrorNegocio(`Debes completar la ronda ${ronda - 1} antes`);
			}

			const creadoEn = new Date((rondaAnterior as { creadoEn?: string | number }).creadoEn ?? 0).getTime();
			const dosHoras = 2 * 60 * 60 * 1000;
			if (Date.now() - creadoEn < dosHoras) {
				throw new ErrorNegocio('Debes esperar al menos 2 horas entre rondas de rutina');
			}
		}

		// ── Insert ──────────────────────────────────────────────────────────
		const [row] = db
			.insert(schema.checklist)
			.values({
				fecha,
				tarea,
				ronda,
				foto: fotoNombre,
				nota,
				usuarioId: locals.usuario!.id
			})
			.returning()
			.all();

		return json({ ...row, retardo }, { status: 201 });
	});
