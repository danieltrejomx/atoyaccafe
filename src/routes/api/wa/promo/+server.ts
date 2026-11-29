import { json } from '@sveltejs/kit';
import { exigirRol } from '$lib/server/auth';
import { enviarPromo } from '$lib/server/wabot';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	exigirRol(locals, 'admin');
	const { texto } = await request.json();
	if (!texto || typeof texto !== 'string' || texto.trim().length < 5) {
		return json({ error: 'El mensaje debe tener al menos 5 caracteres' }, { status: 400 });
	}
	const enviados = await enviarPromo(texto.trim());
	return json({ ok: true, enviados });
};
