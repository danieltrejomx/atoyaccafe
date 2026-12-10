import { crearPreferencia } from '$lib/server/cobro-mp';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { obtenerPedido } from '$lib/server/pedidos';
import type { RequestHandler } from './$types';

/** Público: crea preferencia de Checkout Pro para un pedido online. */
export const POST: RequestHandler = ({ request, url }) =>
	manejar(async () => {
		const { pedidoId } = (await cuerpo(request)) as { pedidoId: number };
		const p = obtenerPedido(pedidoId);
		if (!p) throw new ErrorNegocio('Pedido no encontrado', 404);
		if (p.canal !== 'online' || p.pagoEstado !== 'pendiente' || p.estado === 'cancelado')
			throw new ErrorNegocio('Este pedido no se puede pagar online', 409);
		const items = p.items.map(i => ({
			titulo: i.nombre,
			cantidad: i.cantidad,
			precioUnit: i.precioUnit
		}));
		const backUrl = `${url.protocol}//${url.host}`;
		return crearPreferencia(p.id, items, backUrl);
	});
