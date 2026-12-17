import { z } from 'zod';
import { exigirRol } from '$lib/server/auth';
import { cuerpo, manejar } from '$lib/server/http';
import { abrirChat, contestar, correoEnviado } from '$lib/server/wa-cloud';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals, params }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		return abrirChat(params.telefono);
	});

export const POST: RequestHandler = ({ locals, params, request }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const { texto } = z.object({ texto: z.string().trim().min(1).max(4000) }).parse(await cuerpo(request));
		await contestar(params.telefono, texto, locals.usuario!.nombre);
		return abrirChat(params.telefono);
	});

/** Marca como enviado el ticket que pidió por correo. */
export const PATCH: RequestHandler = ({ locals, params }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		correoEnviado(params.telefono);
		return abrirChat(params.telefono);
	});
