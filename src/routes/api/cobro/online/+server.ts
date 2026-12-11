import { cobroSchema } from '$lib/kiosco/esquemas';
import { crearPreferencia, estadoPagoOnline } from '$lib/server/cobro-mp';
import { soltarPedido } from '$lib/server/cobro';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { confirmarPago, obtenerPedido } from '$lib/server/pedidos';
import type { RequestHandler } from './$types';

/** Público: crea preferencia de Checkout Pro para un pedido online o de kiosco con tarjeta. */
export const POST: RequestHandler = ({ request, url }) =>
	manejar(async () => {
		const { pedidoId } = cobroSchema.parse(await cuerpo(request));
		const p = obtenerPedido(pedidoId);
		if (!p) throw new ErrorNegocio('Pedido no encontrado', 404);
		const kiosco = p.canal === 'kiosco' && p.pagoMetodo === 'tarjeta';
		if ((p.canal !== 'online' && !kiosco) || p.pagoEstado !== 'pendiente' || p.estado === 'cancelado')
			throw new ErrorNegocio('Este pedido no se puede pagar online', 409);
		const backUrl = `${url.protocol}//${url.host}`;
		if (kiosco) {
			// Un solo concepto: el total ya trae el cupón aplicado y la propina va aparte.
			const items = [{ titulo: `Pedido #${p.id} Atoyac Café`, cantidad: 1, precioUnit: p.total + (p.propina ?? 0) }];
			try {
				return await crearPreferencia(p.id, items, backUrl, '/kiosco');
			} catch (e) {
				soltarPedido(p.id); // no dejar el pedido colgado en caja
				throw e;
			}
		}
		const items = p.items.map(i => ({
			titulo: i.nombre,
			cantidad: i.cantidad,
			precioUnit: i.precioUnit
		}));
		return crearPreferencia(p.id, items, backUrl);
	});

/** Público: el kiosco, al volver del checkout, confirma el pago contra Mercado Pago (no confía en la URL). */
export const PATCH: RequestHandler = ({ request }) =>
	manejar(async () => {
		const { pedidoId, paymentId } = (await cuerpo(request)) as { pedidoId: number; paymentId?: string };
		const p = obtenerPedido(cobroSchema.parse({ pedidoId }).pedidoId);
		if (!p) throw new ErrorNegocio('Pedido no encontrado', 404);
		if (p.pagoEstado === 'pagado') return { estado: 'aprobado', pedido: p };
		const estado = await estadoPagoOnline(p.id, typeof paymentId === 'string' && paymentId ? paymentId : null);
		if (estado === 'aprobado') return { estado, pedido: confirmarPago(p.id, 'tarjeta') };
		if (estado === 'rechazado') soltarPedido(p.id);
		return { estado, pedido: obtenerPedido(p.id) };
	});
