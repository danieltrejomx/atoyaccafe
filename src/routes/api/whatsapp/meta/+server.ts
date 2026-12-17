import { env } from '$lib/server/env';
import { firmaValida, procesarWebhook } from '$lib/server/wa-cloud';
import type { RequestHandler } from './$types';

/** Verificación que hace Meta al guardar la dirección del webhook. */
export const GET: RequestHandler = ({ url }) => {
	const q = url.searchParams;
	const ok = env.waCloudVerify && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === env.waCloudVerify;
	return ok ? new Response(q.get('hub.challenge') ?? '') : new Response('No autorizado', { status: 403 });
};

export const POST: RequestHandler = async ({ request }) => {
	const crudo = await request.text();
	if (!firmaValida(crudo, request.headers.get('x-hub-signature-256'))) return new Response('Firma inválida', { status: 401 });
	// Se contesta de inmediato: si tarda, Meta reintenta.
	void Promise.resolve().then(() => procesarWebhook(JSON.parse(crudo))).catch((e) => console.error('Webhook WhatsApp', e));
	return new Response('ok');
};
