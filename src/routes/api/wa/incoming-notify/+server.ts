import { json } from '@sveltejs/kit';
import { procesarMensaje } from '$lib/server/wabot';
import type { RequestHandler } from './$types';

const SECRET = 'atoyac_bot_webhook_secret_2026_cafe_healthy';

export const POST: RequestHandler = async ({ request }) => {
	const headerSecret = request.headers.get('x-maw-notify-secret');
	if (headerSecret !== SECRET) return json({ error: 'unauthorized' }, { status: 401 });

	try {
		const { account, jid, preview } = await request.json();
		if (jid && preview) {
			// No es from_me porque maw-notify solo avisa de mensajes entrantes
			procesarMensaje(String(account), jid, preview, false);
		}
		return json({ ok: true });
	} catch {
		return json({ ok: true });
	}
};
