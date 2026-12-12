import { and, desc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import type { CrearPedidoInput } from '../schemas';
import type { Canal, Estado, Pedido, PagoMetodo } from '../types';
import { getDb, schema, type Db, type Tx } from './db';
import { env } from './env';
import { ErrorNegocio } from './http';
import { moverStock, obtenerInsumo } from './insumos';
import { emitir } from './sse';
import { fechaNegocio, siguienteTurno } from './turnos';

const { pedidos, pedidoItems, productos, opciones, recetas, movimientosInsumo, movimientosCaja, turnosCaja, mesas } = schema;

function armar(conn: Db | Tx, filas: (typeof pedidos.$inferSelect)[]): Pedido[] {
	if (!filas.length) return [];
	const items = conn
		.select()
		.from(pedidoItems)
		.where(
			inArray(
				pedidoItems.pedidoId,
				filas.map((f) => f.id)
			)
		)
		.all();
	return filas.map((p) => ({
		...p,
		items: items
			.filter((i) => i.pedidoId === p.id)
			.map(({ pedidoId: _, ...i }) => i)
	}));
}

export function obtenerPedido(id: number, conn: Db | Tx = getDb()): Pedido | undefined {
	return armar(conn, conn.select().from(pedidos).where(eq(pedidos.id, id)).all())[0];
}

/** Pedidos del día del negocio (los más nuevos primero), filtrables. Soporta rango con desde/hasta. */
export function listarPedidos(f: { canal?: Canal; estado?: Estado; fecha?: string; desde?: string; hasta?: string } = {}): Pedido[] {
	const db = getDb();
	const filtroFecha = f.desde && f.hasta
		? and(gte(pedidos.fecha, f.desde), lte(pedidos.fecha, f.hasta))
		: eq(pedidos.fecha, f.fecha ?? fechaNegocio());
	return armar(
		db,
		db
			.select()
			.from(pedidos)
			.where(
				and(
					filtroFecha,
					f.canal ? eq(pedidos.canal, f.canal) : undefined,
					f.estado ? eq(pedidos.estado, f.estado) : undefined
				)
			)
			.orderBy(desc(pedidos.turno))
			.all()
	);
}

/** Insumos que consume una línea: receta del producto + de cada opción, por cantidad. */
function consumo(tx: Tx, items: { productoId: number; cantidad: number; opcionIds: number[] }[]) {
	const total = new Map<number, number>();
	const sumar = (insumoId: number, n: number) => total.set(insumoId, (total.get(insumoId) ?? 0) + n);
	for (const it of items) {
		const rs = tx
			.select()
			.from(recetas)
			.where(
				it.opcionIds.length
					? sql`${recetas.productoId} = ${it.productoId} OR ${inArray(recetas.opcionId, it.opcionIds)}`
					: eq(recetas.productoId, it.productoId)
			)
			.all();
		for (const r of rs) sumar(r.insumoId, r.cantidad * it.cantidad);
	}
	return total;
}

/**
 * Crea el pedido en una sola transacción: turno, líneas, descuento de insumos y bitácora.
 * Idempotente por externoId: si ya existe devuelve el mismo pedido con creado=false.
 * El precio sale siempre de la DB, nunca del cliente.
 */
export function crearPedido(input: CrearPedidoInput): { pedido: Pedido; creado: boolean } {
	const db = getDb();
	const tocados = new Set<number>();

	const r = db.transaction(
		(tx) => {
			if (input.externoId) {
				const [previo] = tx.select().from(pedidos).where(eq(pedidos.externoId, input.externoId)).all();
				if (previo) return { pedido: obtenerPedido(previo.id, tx)!, creado: false };
			}

			if (input.mesaId !== undefined) {
				const mesa = tx.select().from(mesas).where(eq(mesas.id, input.mesaId)).get();
				if (!mesa) throw new ErrorNegocio('Mesa no encontrada', 404);
				if (mesa.estado !== 'abierta') throw new ErrorNegocio('La mesa ya está cerrada', 409);
			}

			const prodIds = input.items.map((i) => i.productoId).filter((id): id is number => id !== undefined);
			const prods = prodIds.length
				? tx.select().from(productos).where(inArray(productos.id, prodIds)).all()
				: [];
			const ids = input.items.flatMap((i) => i.opcionIds);
			const ops = ids.length ? tx.select().from(opciones).where(inArray(opciones.id, ids)).all() : [];

			let total = 0;
			const lineas = input.items.map((it) => {
				// Cobro libre: sin productoId, usar nombre y precioManual directamente
				if (it.productoId === undefined) {
					const precioUnit = it.precioManual!;
					total += precioUnit * it.cantidad;
					return { it, p: null, elegidas: [], precioUnit, nombre: it.nombre! };
				}
				const p = prods.find((x) => x.id === it.productoId);
				if (!p)
					throw new ErrorNegocio('Un producto del ticket ya no existe en el menú (el catálogo se actualizó). Quítalo y vuelve a agregarlo.');
				if (!p.activo) throw new ErrorNegocio(`${p.nombre} está pausado en el menú. Quítalo del ticket o actívalo en el portal.`);
				// Las apps ya cobraron: se aceptan aunque esté agotado; el resto no puede pedirlo.
				if (p.agotado && !['didi', 'rappi', 'uber'].includes(input.canal))
					throw new ErrorNegocio(`Se nos acabó ${p.nombre} por hoy. Quítalo del pedido para continuar.`);
				const elegidas = it.opcionIds.map((oid) => {
					const o = ops.find((x) => x.id === oid && x.productoId === p.id);
					if (!o) throw new ErrorNegocio(`Una opción de ${p.nombre} ya no existe en el menú. Quita ${p.nombre} y vuelve a agregarlo.`);
					return o;
				});
				const unicas = elegidas.filter((o) => o.tipo === 'unica').map((o) => o.grupo);
				if (new Set(unicas).size !== unicas.length)
					throw new ErrorNegocio(`Solo puedes elegir una opción por grupo en ${p.nombre}`);
				const precioUnit = p.precio + elegidas.reduce((s, o) => s + o.precioExtra, 0);
				total += precioUnit * it.cantidad;
				return { it, p, elegidas, precioUnit, nombre: p.nombre };
			});

			const cuponValido = !!input.cupon && env.cuponesDueno.includes(input.cupon.toLowerCase());
			// Código de descuento (porcentaje): separado del cupón de dueño
			const pctDescuento = !cuponValido && input.cupon
				? (env.codigosDescuento[input.cupon.toUpperCase()] ?? 0)
				: 0;
			const descuento = pctDescuento > 0 ? Math.round(total * pctDescuento / 100) : 0;

			const fecha = fechaNegocio();
			const turno = siguienteTurno(tx, fecha);
			const externoPagado = (input.canal !== 'kiosco' && input.canal !== 'mesa' && input.canal !== 'online') || cuponValido;
			const totalFinal = cuponValido ? 0 : total - descuento;
			const notasExtra = cuponValido
				? `Cupón dueño: ${input.cupon}`
				: descuento > 0
					? `Descuento ${pctDescuento}% (${input.cupon!.toUpperCase()}): -$${descuento}`
					: '';
			const [fila] = tx
				.insert(pedidos)
				.values({
					fecha,
					turno,
					canal: input.canal,
					externoId: input.externoId,
					cliente: input.cliente,
					telefono: input.telefono,
					pagoMetodo: cuponValido ? 'efectivo' : input.pagoMetodo,
					pagoEstado: externoPagado ? 'pagado' : 'pendiente',
					// Pagado = la cocina lo prepara de inmediato; no hay paso "Empezar a preparar".
					estado: externoPagado ? 'preparando' : 'nuevo',
					total: totalFinal,
					propina: cuponValido ? 0 : (input.propina ?? 0),
					notas: [input.notas, notasExtra].filter(Boolean).join(' · '),
					mesaId: input.mesaId ?? null,
					origen: input.origen ?? null
				})
				.returning()
				.all();

			tx.insert(pedidoItems)
				.values(
					lineas.map(({ it, p, elegidas, precioUnit, nombre }) => ({
						pedidoId: fila.id,
						productoId: p?.id ?? null,
						nombre,
						cantidad: it.cantidad,
						precioUnit,
						opciones: elegidas.map((o) => ({ id: o.id, nombre: o.nombre, precioExtra: o.precioExtra })),
						notas: it.notas
					}))
				)
				.run();

			for (const [insumoId, cantidad] of consumo(
				tx,
				input.items
					.filter((i): i is typeof i & { productoId: number } => i.productoId !== undefined)
					.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad, opcionIds: i.opcionIds }))
			)) {
				if (cantidad === 0) continue;
				moverStock(tx, insumoId, -cantidad, 'consumo', { pedidoId: fila.id });
				tocados.add(insumoId);
			}
			return { pedido: obtenerPedido(fila.id, tx)!, creado: true };
		},
		{ behavior: 'immediate' }
	);

	if (r.creado) {
		if (r.pedido.pagoEstado === 'pagado' && r.pedido.total > 0) {
			registrarVentaCaja(r.pedido.id, r.pedido.total, r.pedido.pagoMetodo ?? undefined);
		}
		emitir('pedido.creado', r.pedido);
		for (const id of tocados) emitir('insumo.actualizado', obtenerInsumo(id)!);
	}
	return r;
}

/** Agrega ítems a un pedido existente (para sumar productos desde el portal). */
export function agregarItemsPedido(pedidoId: number, items: { productoId: number; cantidad: number; opcionIds: number[] }[]): Pedido {
	const db = getDb();
	const p = requerir(pedidoId);
	if (p.estado === 'cancelado' || p.estado === 'entregado')
		throw new ErrorNegocio('No se puede agregar a un pedido ' + p.estado, 409);

	const r = db.transaction((tx) => {
		const prodIds = items.map(i => i.productoId);
		const prods = tx.select().from(productos).where(inArray(productos.id, prodIds)).all();
		const allOpIds = items.flatMap(i => i.opcionIds);
		const ops = allOpIds.length ? tx.select().from(opciones).where(inArray(opciones.id, allOpIds)).all() : [];

		let extraTotal = 0;
		const lineas = items.map(it => {
			const prod = prods.find(x => x.id === it.productoId);
			if (!prod) throw new ErrorNegocio('Producto no encontrado');
			const elegidas = it.opcionIds.map(oid => {
				const o = ops.find(x => x.id === oid && x.productoId === prod.id);
				if (!o) throw new ErrorNegocio(`Opción no encontrada para ${prod.nombre}`);
				return o;
			});
			const precioUnit = prod.precio + elegidas.reduce((s, o) => s + o.precioExtra, 0);
			extraTotal += precioUnit * it.cantidad;
			return { productoId: prod.id, nombre: prod.nombre, cantidad: it.cantidad, precioUnit, opciones: elegidas.map(o => ({ id: o.id, nombre: o.nombre, precioExtra: o.precioExtra })) };
		});

		tx.insert(pedidoItems).values(lineas.map(l => ({ pedidoId, ...l, notas: null }))).run();
		tx.update(pedidos).set({ total: p.total + extraTotal, actualizadoEn: Date.now() }).where(eq(pedidos.id, pedidoId)).run();

		return obtenerPedido(pedidoId, tx)!;
	}, { behavior: 'immediate' });

	publicar(r);
	return r;
}

function publicar(p: Pedido) {
	emitir('pedido.actualizado', p);
}

function requerir(id: number): Pedido {
	const p = obtenerPedido(id);
	if (!p) throw new ErrorNegocio('Pedido no encontrado', 404);
	return p;
}

function tocar(id: number, set: Partial<typeof pedidos.$inferInsert>) {
	getDb()
		.update(pedidos)
		.set({ ...set, actualizadoEn: Date.now() })
		.where(eq(pedidos.id, id))
		.run();
}

/** Registra automáticamente la venta en movimientos de caja, ligada al turno activo. */
function registrarVentaCaja(pedidoId: number, total: number, metodo?: PagoMetodo) {
	if (total <= 0) return;
	const db = getDb();
	const turno = db.select().from(turnosCaja).where(isNull(turnosCaja.cerradoEn)).limit(1).get();
	db.insert(movimientosCaja).values({
		fecha: fechaNegocio(),
		tipo: metodo === 'tarjeta' ? 'venta_tarjeta' : 'venta_efectivo',
		monto: total,
		concepto: `Venta #${pedidoId}${metodo ? ` (${metodo})` : ''}`,
		pedidoId,
		usuarioId: turno?.usuarioId ?? null,
		turnoId: turno?.id ?? null
	}).run();
}

/** Confirma el cobro (efectivo o transferencia en caja, o tarjeta ya aprobada). Idempotente. */
export function confirmarPago(id: number, metodo?: PagoMetodo): Pedido {
	const p = requerir(id);
	if (p.estado === 'cancelado') throw new ErrorNegocio('El pedido está cancelado', 409);
	if (p.pagoEstado === 'pagado' && !metodo) return p;
	tocar(id, { pagoEstado: 'pagado', ...(p.estado === 'nuevo' && { estado: 'preparando' as const }), ...(metodo && { pagoMetodo: metodo }) });
	registrarVentaCaja(id, p.total, metodo ?? p.pagoMetodo ?? undefined);
	const nuevo = obtenerPedido(id)!;
	publicar(nuevo);
	return nuevo;
}

export function cambiarEstado(id: number, estado: Estado): Pedido {
	if (estado === 'cancelado') return cancelar(id);
	const p = requerir(id);
	if (p.estado === estado) return p;
	if (p.estado === 'cancelado' || p.estado === 'entregado')
		throw new ErrorNegocio(`El pedido ya está ${p.estado}`, 409);
	if (p.pagoEstado === 'pendiente') throw new ErrorNegocio('El pedido aún no está pagado', 409);
	tocar(id, { estado });
	const nuevo = obtenerPedido(id)!;
	publicar(nuevo);
	if (estado === 'listo') emitir('turno.listo', { turno: nuevo.turno, pedidoId: id, cliente: nuevo.cliente });
	return nuevo;
}

/** Cancela y devuelve al inventario lo que se había descontado (lo no revertido aún). */
export function cancelar(id: number): Pedido {
	const db = getDb();
	const p = requerir(id);
	if (p.estado === 'cancelado') return p;
	if (p.estado === 'entregado') throw new ErrorNegocio('Un pedido entregado no se puede cancelar', 409);
	// Revertir venta en caja si ya se había registrado (solo efectivo; tarjeta va al banco)
	if (p.pagoEstado === 'pagado' && p.total > 0 && p.pagoMetodo !== 'tarjeta') {
		const turno = db.select().from(turnosCaja).where(isNull(turnosCaja.cerradoEn)).limit(1).get();
		db.insert(movimientosCaja).values({
			fecha: fechaNegocio(),
			tipo: 'ajuste',
			monto: p.total,
			concepto: `Cancelación pedido #${id}`,
			pedidoId: id,
			usuarioId: turno?.usuarioId ?? null,
			turnoId: turno?.id ?? null
		}).run();
	}
	const tocados: number[] = [];
	db.transaction(
		(tx) => {
			const netos = tx
				.select({ insumoId: movimientosInsumo.insumoId, neto: sql<number>`sum(${movimientosInsumo.cantidad})` })
				.from(movimientosInsumo)
				.where(
					and(eq(movimientosInsumo.pedidoId, id), inArray(movimientosInsumo.tipo, ['consumo', 'reversa']))
				)
				.groupBy(movimientosInsumo.insumoId)
				.all();
			for (const n of netos)
				if (n.neto !== 0) {
					moverStock(tx, n.insumoId, -n.neto, 'reversa', { pedidoId: id, nota: 'Pedido cancelado' });
					tocados.push(n.insumoId);
				}
			tx.update(pedidos).set({ estado: 'cancelado', actualizadoEn: Date.now() }).where(eq(pedidos.id, id)).run();
		},
		{ behavior: 'immediate' }
	);
	const nuevo = obtenerPedido(id)!;
	publicar(nuevo);
	for (const i of tocados) emitir('insumo.actualizado', obtenerInsumo(i)!);
	return nuevo;
}
