import '$lib/server/env';
import { listarProductos } from '$lib/server/productos';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ productos: listarProductos() });
