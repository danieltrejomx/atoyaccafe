import { eq, sql } from 'drizzle-orm';
import type { Mesa, Pedido } from '../types';
import { getDb, schema } from './db';
import { ErrorNegocio } from './http';
import { obtenerPedido } from './pedidos';

const { mesas, pedidos } = schema;

export function abrirMesa(numero: number, empleadoId: number): Mesa {
	const db = getDb();
	const [fila] = db
		.insert(mesas)
		.values({ numero, empleadoId, estado: 'abierta', abiertaEn: Date.now() })
		.returning()
		.all();
	return fila;
}

export function obtenerMesa(id: number): (Mesa & { pedidos: Pedido[] }) | undefined {
	const db = getDb();
	const mesa = db.select().from(mesas).where(eq(mesas.id, id)).get();
	if (!mesa) return undefined;
	const filasPedidos = db.select().from(pedidos).where(eq(pedidos.mesaId, id)).all();
	const pedidosCompletos = filasPedidos
		.map((p) => obtenerPedido(p.id))
		.filter((p): p is Pedido => p !== undefined);
	return { ...mesa, pedidos: pedidosCompletos };
}

export interface MesaAbierta extends Mesa {
	total: number;
}

export function listarMesasAbiertas(): MesaAbierta[] {
	const db = getDb();
	const filas = db.select().from(mesas).where(eq(mesas.estado, 'abierta')).all();
	return filas.map((mesa) => {
		const result = db
			.select({ total: sql<number>`coalesce(sum(${pedidos.total}), 0)` })
			.from(pedidos)
			.where(eq(pedidos.mesaId, mesa.id))
			.get();
		return { ...mesa, total: result?.total ?? 0 };
	});
}

export function cerrarMesa(id: number): Mesa {
	const db = getDb();
	const mesa = db.select().from(mesas).where(eq(mesas.id, id)).get();
	if (!mesa) throw new ErrorNegocio('Mesa no encontrada', 404);
	if (mesa.estado === 'cerrada') throw new ErrorNegocio('La mesa ya está cerrada', 409);
	const [actualizada] = db
		.update(mesas)
		.set({ estado: 'cerrada', cerradaEn: Date.now() })
		.where(eq(mesas.id, id))
		.returning()
		.all();
	return actualizada;
}
