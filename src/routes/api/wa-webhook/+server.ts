import { json } from '@sveltejs/kit';
import { procesarMensaje } from '$lib/server/wabot';
import type { RequestHandler } from './$types';

/** Recibe notificaciones de whatsapp-multi cuando llega un mensaje */
export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		// whatsapp-multi manda: { account, jid, text, from_me, ... }
		const { account, chat_jid, text, from_me } = body;
		if (chat_jid && text) {
			procesarMensaje(String(account), chat_jid, text, !!from_me);
		}
		return json({ ok: true });
	} catch {
		return json({ ok: true });
	}
};
