import { getDb, schema } from '$lib/server/db';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const nombres = getDb()
		.select({ nombre: schema.usuarios.nombre })
		.from(schema.usuarios)
		.all()
		.map(u => u.nombre);
	return { nombres };
};
