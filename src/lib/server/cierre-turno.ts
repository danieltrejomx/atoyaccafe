import { and, eq, inArray, isNull } from 'drizzle-orm';
import { ErrorNegocio } from './http';
import { getDb, schema } from './db';
import type { CierreTurno, ResumenTurno } from '$lib/portal/cierre';

const { turnosCaja, movimientosCaja, pedidos, usuarios } = schema;

/** Siempre se deja esto en caja al cerrar; lo demás se entrega. */
export const CAJA_BASE = 400;
export const RECIBEN = ['Aldo', 'Oscar', 'Jen', 'Bolsa'] as const;
const COMISION_TERMINAL = 0.025;

/** Retiros que se hacen al cerrar (propinas y entrega), no son gastos del turno. */
const esDeCierre = (c: string | null) => !!c && /^(retiro propinas|entrega a |bolsa de cierre)/i.test(c);

/** Cuentas de un turno, solo con sus propios movimientos (no se mezcla con otros turnos). */
export function resumenTurno(turnoId: number): ResumenTurno {
	const db = getDb();
	const t = db
		.select({ id: turnosCaja.id, fecha: turnosCaja.fecha, cajaInicial: turnosCaja.cajaInicial, abiertoEn: turnosCaja.abiertoEn, nombre: usuarios.nombre })
		.from(turnosCaja)
		.innerJoin(usuarios, eq(usuarios.id, turnosCaja.usuarioId))
		.where(eq(turnosCaja.id, turnoId))
		.get();
	if (!t) throw new ErrorNegocio('Turno no encontrado', 404);

	const movs = db.select().from(movimientosCaja).where(eq(movimientosCaja.turnoId, turnoId)).all();
	const suma = (f: (m: (typeof movs)[number]) => boolean) => movs.filter(f).reduce((s, m) => s + m.monto, 0);
	const efectivo = suma((m) => m.tipo === 'venta_efectivo');
	const tarjeta = suma((m) => m.tipo === 'venta_tarjeta');
	const ingresos = suma((m) => m.tipo === 'ingreso');
	// Gastos y retiros hechos durante el turno (no cuentan los del cierre: propinas y entrega).
	const gastosMov = movs.filter((m) => (m.tipo === 'retiro' || m.tipo === 'gasto') && !esDeCierre(m.concepto));
	const gastos = gastosMov.reduce((s, m) => s + m.monto, 0);

	const ids = [...new Set(movs.filter((m) => m.pedidoId && m.tipo.startsWith('venta_')).map((m) => m.pedidoId!))];
	const propinas = ids.length
		? db.select({ propina: pedidos.propina }).from(pedidos).where(inArray(pedidos.id, ids)).all().reduce((s, p) => s + (p.propina ?? 0), 0)
		: 0;
	const propinasNetas = Math.round(propinas * (1 - COMISION_TERMINAL));

	return {
		turnoId: t.id, nombre: t.nombre, fecha: t.fecha, abiertoEn: t.abiertoEn,
		fondoInicial: t.cajaInicial, efectivo, tarjeta, ingresos, gastos,
		detalleGastos: gastosMov.map((m) => ({ concepto: m.concepto || 'Retiro', monto: m.monto })),
		propinas, propinasNetas,
		esperado: t.cajaInicial + efectivo + ingresos - gastos - propinasNetas
	};
}

/**
 * Cierra el turno abierto: la persona contó el efectivo (ya sin sus propinas),
 * se dejan $400 en caja y lo demás se entrega (o se deja en la bolsa).
 */
export function cerrarTurno(efectivoContado: number, entregaA: string, cerroPor: { id: number; nombre: string }): CierreTurno {
	const db = getDb();
	const abierto = db.select().from(turnosCaja).where(isNull(turnosCaja.cerradoEn)).limit(1).get();
	if (!abierto) throw new ErrorNegocio('No hay turno abierto', 404);
	const r = resumenTurno(abierto.id);
	const montoEntrega = Math.max(0, efectivoContado - CAJA_BASE);
	const cajaCierre = efectivoContado - montoEntrega;
	const sobrante = efectivoContado - r.esperado;
	const cerradoEn = Date.now();

	db.transaction((tx) => {
		const mov = (monto: number, concepto: string) =>
			monto > 0 &&
			tx.insert(movimientosCaja).values({ fecha: r.fecha, tipo: 'retiro', monto, concepto, usuarioId: cerroPor.id, turnoId: abierto.id }).run();
		mov(r.propinasNetas, `Retiro propinas (${r.nombre})`);
		mov(montoEntrega, entregaA === 'Bolsa' ? `Bolsa de cierre (${r.nombre})` : `Entrega a ${entregaA}`);
		tx.update(turnosCaja)
			.set({ cajaCierre, tipoCierre: 'total', cerradoEn, efectivoContado, esperado: r.esperado, sobrante, entregaA, montoEntrega, propinas: r.propinasNetas })
			.where(and(eq(turnosCaja.id, abierto.id), isNull(turnosCaja.cerradoEn)))
			.run();
	});
	return { ...r, cerradoEn, efectivoContado, sobrante, entregaA, montoEntrega, cajaCierre, cerroPor: cerroPor.nombre };
}
