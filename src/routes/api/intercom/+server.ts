import { emitir } from '$lib/server/sse';
import { cuerpo, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import type { RequestHandler } from './$types';

/** Reenvía señales WebRTC a todos los clientes conectados vía SSE. */
export const POST: RequestHandler = ({ request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const { tipo, data } = (await cuerpo(request)) as { tipo: 'offer' | 'answer' | 'ice' | 'colgar'; data: any };
		const usuario = locals.usuario!;
		emitir('intercom.signal', { tipo, data, de: `${usuario.rol}:${usuario.nombre}` });
		return { ok: true };
	});
