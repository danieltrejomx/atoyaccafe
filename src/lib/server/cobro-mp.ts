// Cobro con terminal Mercado Pago Point (API payment-intents). Credenciales solo de env (MP_TOKEN, MP_TERMINAL).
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
			additional_info: { external_reference: String(pedidoId) }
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
