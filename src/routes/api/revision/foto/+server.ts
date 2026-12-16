import { json } from '@sveltejs/kit';
import { mkdirSync, writeFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { manejar, ErrorNegocio } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import type { RequestHandler } from './$types';

const ZONAS = ['refrigerador', 'charola', 'cafetera'] as const;
const CAMPO: Record<string, 'fotoRefrigerador' | 'fotoCharola' | 'fotoCafetera'> = {
	refrigerador: 'fotoRefrigerador',
	charola: 'fotoCharola',
	cafetera: 'fotoCafetera'
};
const MAX_SIZE = 5 * 1024 * 1024;

export const POST: RequestHandler = async ({ request, locals }) => {
	exigirRol(locals, 'admin', 'caja');
	const form = await request.formData();
	const revisionId = Number(form.get('revisionId'));
	const zona = form.get('zona') as string;
	const archivo = form.get('foto') as File | null;

	if (!revisionId || isNaN(revisionId)) throw new ErrorNegocio('Falta revisionId');
	if (!zona || !ZONAS.includes(zona as typeof ZONAS[number])) throw new ErrorNegocio('Zona inválida');
	if (!archivo || archivo.size === 0) throw new ErrorNegocio('Falta la foto');
	if (archivo.size > MAX_SIZE) throw new ErrorNegocio('La foto no puede pesar más de 5 MB');

	const db = getDb();
	const rev = db.select().from(schema.revisiones).where(eq(schema.revisiones.id, revisionId)).get();
	if (!rev) throw new ErrorNegocio('Revisión no encontrada', 404);

	const ext = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
	const nombre = `revision_${revisionId}_${zona}_${Date.now()}.${ext}`;
	const dir = './data/fotos';
	mkdirSync(dir, { recursive: true });
	writeFileSync(`${dir}/${nombre}`, Buffer.from(await archivo.arrayBuffer()));

	db.update(schema.revisiones)
		.set({ [CAMPO[zona]]: nombre })
		.where(eq(schema.revisiones.id, revisionId))
		.run();

	return json({ zona, ruta: nombre }, { status: 201 });
};
