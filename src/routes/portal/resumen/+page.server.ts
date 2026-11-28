import { like, and, gte, lte } from 'drizzle-orm';
import { getDb, schema } from '$lib/server/db';
import { env } from '$lib/server/env';
import type { PageServerLoad } from './$types';

const { pedidos, pedidoItems } = schema;

export interface PedidoCupon {
	id: number;
	fecha: string;
	dueno: string;
	items: { nombre: string; cantidad: number }[];
}

export const load: PageServerLoad = () => {
	const db = getDb();

	// Mes actual en la zona horaria del negocio, formato YYYY-MM
	const mesActual = new Intl.DateTimeFormat('en-CA', {
		timeZone: env.tz,
		year: 'numeric',
		month: '2-digit'
	})
		.format(Date.now())
		.slice(0, 7); // "YYYY-MM"

	const inicio = `${mesActual}-01`;
	const fin = `${mesActual}-31`; // SQLite compara texto; hasta el 31 cubre todos los meses

	const filas = db
		.select()
		.from(pedidos)
		.where(
			and(
				gte(pedidos.fecha, inicio),
				lte(pedidos.fecha, fin),
				like(pedidos.notas, '%Cupón dueño:%')
			)
		)
		.all();

	if (!filas.length) return { pedidosCupon: [] as PedidoCupon[] };

	const ids = filas.map((f) => f.id);
	const todasLineas = db
		.select({
			pedidoId: pedidoItems.pedidoId,
			nombre: pedidoItems.nombre,
			cantidad: pedidoItems.cantidad
		})
		.from(pedidoItems)
		.all()
		.filter((i) => ids.includes(i.pedidoId));

	const pedidosCupon: PedidoCupon[] = filas.map((p) => {
		// Extraer el nombre del dueño de las notas, ej: "Cupón dueño: aldo"
		const match = (p.notas ?? '').match(/Cupón dueño:\s*(\w+)/i);
		const dueno = match ? match[1].toLowerCase() : 'desconocido';
		const items = todasLineas
			.filter((i) => i.pedidoId === p.id)
			.map((i) => ({ nombre: i.nombre, cantidad: i.cantidad }));
		return { id: p.id, fecha: p.fecha, dueno, items };
	});

	// Ordenar del más reciente al más antiguo
	pedidosCupon.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.id - a.id));

	return { pedidosCupon };
};
