import { exigirRol } from '$lib/server/auth';
import { cuerpo, manejar } from '$lib/server/http';
import { configSchema, guardarConfig } from '$lib/server/proyeccion';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin');
		const c = configSchema.parse(await cuerpo(request));
		guardarConfig(c);
		return c;
	});
