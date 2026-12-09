import { exigirRol } from '$lib/server/auth';
import { cuerpo, ErrorNegocio, manejar } from '$lib/server/http';
import { cerrarMesa, obtenerMesa } from '$lib/server/mesas';
import type { RequestHandler } from './$types';

const idDe = (v: string) => {
	const n = Number(v);
	if (!Number.isInteger(n) || n < 1) throw new ErrorNegocio('Id inválido');
	return n;
};

export const GET: RequestHandler = ({ params, locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		const mesa = obtenerMesa(idDe(params.id));
		if (!mesa) throw new ErrorNegocio('Mesa no encontrada', 404);
		return mesa;
	});

/** PATCH — { accion: 'cerrar' } cierra la mesa */
export const PATCH: RequestHandler = ({ params, request, locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');
		const id = idDe(params.id);
		await cuerpo(request); // consume el body (aunque no lo usemos por ahora)
		return cerrarMesa(id);
	});
