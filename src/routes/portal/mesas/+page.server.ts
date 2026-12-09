import { listarProductos } from '$lib/server/productos';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { productos: listarProductos(true) };
};
