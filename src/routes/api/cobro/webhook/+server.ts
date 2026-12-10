import { json } from '@sveltejs/kit';
import { consultarPago } from '$lib/server/cobro-mp';
import { confirmarPago, obtenerPedido } from '$lib/server/pedidos';
import type { RequestHandler } from './$types';

/** Webhook de MercadoPago Checkout Pro. Público (no requiere sesión). */
export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json() as { type?: string; data?: { id?: string } };
		// Solo procesamos notificaciones de pago
		if (body.type !== 'payment' || !body.data?.id) return json({ ok: true });

		const pago = await consultarPago(body.data.id);
		if (pago.status !== 'approved') return json({ ok: true });

		const pedidoId = parseInt(pago.externalReference, 10);
		if (!pedidoId) return json({ ok: true });

		const pedido = obtenerPedido(pedidoId);
		if (!pedido || pedido.pagoEstado === 'pagado') return json({ ok: true });

		confirmarPago(pedidoId, 'tarjeta');
		console.log(`[webhook] Pago online aprobado: pedido #${pedidoId}, $${pago.total}`);
	} catch (e) {
		console.error('[webhook] Error procesando notificación:', e);
	}
	// Siempre responder 200 para que MP no reintente
	return json({ ok: true });
};
