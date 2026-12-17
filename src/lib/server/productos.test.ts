import './testdb';
import { afterAll, expect, it } from 'vitest';
import { cerrarDb, getDb, schema } from './db';
import { crearPedido } from './pedidos';
import { listarProductos, marcarAgotado } from './productos';

afterAll(() => cerrarDb());

it('el inventario en cero no bloquea el platillo; marcarlo agotado a mano sí', () => {
	const db = getDb();
	// Estas columnas existen en producción pero faltan en las migraciones.
	for (const c of ['tienda', 'departamento']) db.run(`alter table insumos add column ${c} text`);
	const insumoId = db.insert(schema.insumos).values({ nombre: 'Totopos', unidad: 'kg', stock: -1, minimo: 2 }).returning().get().id;
	const { id } = db.insert(schema.productos).values({ nombre: 'Chilaquiles', categoria: 'Chilaquiles', precio: 65 }).returning().get();
	db.insert(schema.recetas).values({ productoId: id, insumoId, cantidad: 1 }).run();
	const pedir = () => crearPedido({ canal: 'kiosco', items: [{ productoId: id, cantidad: 1, opcionIds: [] }] });

	expect(listarProductos()[0].disponible).toBe(true);
	expect(pedir().pedido.total).toBe(65);
	expect(marcarAgotado(id, true).disponible).toBe(false);
	expect(pedir).toThrow('Se nos acabó');
});
