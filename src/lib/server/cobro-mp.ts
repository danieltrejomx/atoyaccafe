// Cobro con terminal Mercado Pago Point (API payment-intents) y Checkout Pro (pagos online).
// Sin credenciales y fuera de producción responde en modo simulado: nunca toca la API real.
import { randomUUID } from 'node:crypto';
import { env } from './env';
import { ErrorNegocio } from './http';

export interface CobroMP {
	ordenId: string;
	estado: 'pendiente' | 'aprobado' | 'rechazado' | 'cancelado';
	pedidoId: number;
}

const BASE = 'https://api.mercadopago.com/point/integration-api';
const simulado = () => !env.mpToken || !env.mpTerminal;
const mock = new Map<string, { pedidoId: number; t: number; cancelada?: boolean }>();

function estadoDe(status: string): CobroMP['estado'] {
	if (status === 'finished' || status === 'confirmed') return 'aprobado';
	if (status === 'canceled' || status === 'expired' || status === 'abandoned') return 'cancelado';
	if (status === 'error') return 'rechazado';
	return 'pendiente';
}

async function mp(url: string, init: RequestInit = {}) {
	const r = await fetch(url, {
		...init,
		headers: { Authorization: `Bearer ${env.mpToken}`, 'Content-Type': 'application/json', ...init.headers },
		signal: AbortSignal.timeout(15_000)
	});
	const data = await r.json().catch(() => ({})) as Record<string, unknown>;
	if (!r.ok) {
		console.error('Mercado Pago', r.status, JSON.stringify(data).slice(0, 300));
		const raw = typeof data.message === 'string' ? data.message : '';
		const TRADUCCIONES: Record<string, string> = {
			'There is already a queued intent for the device': 'Ya hay un cobro pendiente en la terminal. Espera unos segundos e intenta de nuevo.',
			'amount: Must be greater than or equal to 500': 'El monto mínimo para cobrar con tarjeta es $5.',
		};
		const msg = TRADUCCIONES[raw] || raw || 'No se pudo contactar la terminal. Intenta de nuevo.';
		throw new ErrorNegocio(msg, 502);
	}
	return data;
}

// ── Checkout Pro (pagos online: tarjeta, Apple Pay, etc.) ──

export interface PreferenciaMP {
	initPoint: string;
	sandboxInitPoint: string;
	preferenceId: string;
}

/** Crea una preferencia de pago Checkout Pro. Items es [{titulo, cantidad, precioUnit}]. */
export async function crearPreferencia(
	pedidoId: number,
	items: { titulo: string; cantidad: number; precioUnit: number }[],
	backUrl: string,
	retorno = '/pedir/gracias'
): Promise<PreferenciaMP> {
	const volver = `${backUrl}${retorno}?pedido=${pedidoId}`;
	if (simulado()) {
		if (env.prod) throw new ErrorNegocio('MercadoPago no está configurado', 503);
		return { initPoint: `${volver}&sim=1`, sandboxInitPoint: '', preferenceId: `sim-${pedidoId}` };
	}
	const data = await mp('https://api.mercadopago.com/checkout/preferences', {
		method: 'POST',
		body: JSON.stringify({
			items: items.map(i => ({
				title: i.titulo,
				quantity: i.cantidad,
				unit_price: i.precioUnit,
				currency_id: 'MXN'
			})),
			external_reference: String(pedidoId),
			back_urls: {
				success: volver,
				failure: `${volver}&error=1`,
				pending: `${volver}&pendiente=1`
			},
			auto_return: 'approved',
			notification_url: `${backUrl}/api/cobro/webhook`,
			statement_descriptor: 'ATOYAC CAFE'
		})
	});
	return {
		initPoint: String(data.init_point),
		sandboxInitPoint: String(data.sandbox_init_point),
		preferenceId: String(data.id)
	};
}

/** Consulta un pago por ID. */
export async function consultarPago(paymentId: string) {
	const data = await mp(`https://api.mercadopago.com/v1/payments/${paymentId}`);
	return {
		status: String(data.status),
		externalReference: String(data.external_reference ?? ''),
		total: Number(data.transaction_amount ?? 0)
	};
}

/** Estado de un pago Checkout Pro al volver del checkout. Sin credenciales (solo dev) se da por aprobado. */
export async function estadoPagoOnline(pedidoId: number, paymentId: string | null) {
	if (simulado() && !env.prod) return 'aprobado';
	if (!paymentId) return 'rechazado';
	const pago = await consultarPago(paymentId);
	if (pago.externalReference !== String(pedidoId)) throw new ErrorNegocio('El pago no corresponde al pedido', 409);
	if (pago.status === 'approved') return 'aprobado';
	return pago.status === 'rejected' || pago.status === 'cancelled' ? 'rechazado' : 'pendiente';
}

// ── Terminal Point (cobro presencial) ──

/** Envía el monto (pesos enteros) a la terminal Point. */
export async function iniciarCobro(pedidoId: number, monto: number): Promise<CobroMP> {
	if (simulado()) {
		if (env.prod) throw new ErrorNegocio('La terminal de tarjeta no está configurada', 503);
		const ordenId = `sim-${randomUUID()}`;
		mock.set(ordenId, { pedidoId, t: Date.now() });
		return { ordenId, estado: 'pendiente', pedidoId };
	}
	// Point API espera centavos (amount en centavos, ej: $100 = 10000)
	const data = await mp(`${BASE}/devices/${env.mpTerminal}/payment-intents`, {
		method: 'POST',
		headers: { 'X-Idempotency-Key': `atoyac_${randomUUID()}` },
		body: JSON.stringify({
			amount: monto * 100,
			additional_info: { external_reference: String(pedidoId) },
			payment: { type: 'credit_card' },
			payment_type: 'credit_card'
		})
	});
	return { ordenId: String(data.id), estado: 'pendiente', pedidoId };
}

/** Consulta el estado de un payment intent. */
export async function consultarCobro(ordenId: string): Promise<CobroMP> {
	if (simulado()) {
		const m = mock.get(ordenId);
		if (!m) throw new ErrorNegocio('Cobro no encontrado', 404);
		const estado = m.cancelada ? 'cancelado' : Date.now() - m.t > 4000 ? 'aprobado' : 'pendiente';
		return { ordenId, estado, pedidoId: m.pedidoId };
	}
	const data = await mp(`${BASE}/payment-intents/${encodeURIComponent(ordenId)}`);
	const rawState = String(data.state || data.status || '').toLowerCase();
	return {
		ordenId: String(data.id),
		estado: estadoDe(rawState),
		pedidoId: Number((data.additional_info as Record<string, unknown>)?.external_reference || 0)
	};
}

/** Cancela el payment intent en la terminal. */
export async function cancelarCobro(ordenId: string): Promise<void> {
	if (simulado()) {
		const m = mock.get(ordenId);
		if (m) m.cancelada = true;
		return;
	}
	const r = await fetch(`${BASE}/devices/${env.mpTerminal}/payment-intents/${encodeURIComponent(ordenId)}`, {
		method: 'DELETE',
		headers: { Authorization: `Bearer ${env.mpToken}` },
		signal: AbortSignal.timeout(15_000)
	});
	// 404 = ya no existe, 409 = ON_TERMINAL (se cancela solo) — ambos son OK
	if (!r.ok && r.status !== 404 && r.status !== 409) {
		const data = await r.json().catch(() => ({})) as Record<string, unknown>;
		const msg = typeof data.message === 'string' ? data.message : 'No se pudo cancelar el cobro.';
		throw new ErrorNegocio(msg, 502);
	}
}
