import { z } from 'zod';
import { cuerpo, manejar } from '$lib/server/http';
import { marcarAgotado } from '$lib/server/productos';
import type { RequestHandler } from './$types';

const esquema = z.object({ agotado: z.boolean() });

/** Personal (cualquier rol): marca un producto como agotado por hoy o lo vuelve a habilitar. */
export const PUT: RequestHandler = ({ params, request }) =>
	manejar(async () => marcarAgotado(z.coerce.number().int().positive().parse(params.id), esquema.parse(await cuerpo(request)).agotado));
