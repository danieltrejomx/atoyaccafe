import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { exigirRol } from '$lib/server/auth';
import { cuerpo, manejar } from '$lib/server/http';
import { abrirMesa, listarMesasAbiertas } from '$lib/server/mesas';
import type { RequestHandler } from './$types';

const abrirSchema = z.object({
	numero: z.number().int().positive()
});

export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		return listarMesasAbiertas();
	});

export const POST: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const { numero } = abrirSchema.parse(await cuerpo(request));
		const mesa = abrirMesa(numero, locals.usuario!.id);
		return json(mesa, { status: 201 });
	});
