import { z } from 'zod';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { agregarItemsPedido } from '$lib/server/pedidos';
import type { RequestHandler } from './$types';

const schema = z.object({
	items: z.array(z.object({
		productoId: z.number().int().positive(),
		cantidad: z.number().int().min(1),
		opcionIds: z.array(z.number().int()).default([])
	})).min(1)
});

/** PUT: agregar ítems a un pedido existente. Solo admin/caja. */
export const PUT: RequestHandler = ({ params, request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const id = Number(params.id);
		if (!id) throw new ErrorNegocio('Id inválido');
		const { items } = schema.parse(await cuerpo(request));
		return agregarItemsPedido(id, items);
	});
