import { and, desc, eq, gte, lte, like } from 'drizzle-orm';
import { getDb, schema } from '$lib/server/db';
import { env } from '$lib/server/env';
import { resumenTurno } from '$lib/server/cierre-turno';
import type { PageServerLoad } from './$types';

const { pedidos, pedidoItems, usuarios, turnosCaja, asistencia, checklist, movimientosCaja } = schema;

export interface PedidoCupon {
	id: number;
	fecha: string;
	dueno: string;
	items: { nombre: string; cantidad: number }[];
}

export interface ResumenVentas {
	fecha: string;
	totalVentas: number;
	numPedidos: number;
	ticketPromedio: number;
	efectivo: number;
	tarjeta: number;
	transferencia: number;
	otrosMetodo: number;
}

export interface DesempenoEmpleado {
	usuarioId: number;
	nombre: string;
	numPedidos: number;
	totalVentas: number;
	checklistCompletadas: number;
	checklistTotal: number;
	porcentajeChecklist: number;
}

export interface HorasPico {
	hora: number;
	numPedidos: number;
}

export interface HorasEmpleado {
	usuarioId: number;
	nombre: string;
	horasSemana: number;
	horasMes: number;
	turnosSemana: number;
	turnosMes: number;
}

function fechaActual(tz: string) {
	return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now());
}

function semanaActual(tz: string) {
	const hoy = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(Date.now()));
	const dia = hoy.getDay(); // 0=dom,1=lun,...6=sab
	const lunes = new Date(hoy);
	lunes.setDate(hoy.getDate() - ((dia + 6) % 7)); // retroceder al lunes
	const domingo = new Date(lunes);
	domingo.setDate(lunes.getDate() + 6);
	const fmt = (d: Date) => d.toISOString().slice(0, 10);
	return { inicio: fmt(lunes), fin: fmt(domingo) };
}

function mesActualRango(tz: string) {
	const mes = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' }).format(Date.now()).slice(0, 7);
	return { inicio: `${mes}-01`, fin: `${mes}-31` };
}

export const load: PageServerLoad = ({ url }) => {
	const db = getDb();
	const tz = env.tz;

	// Rango de fechas para el resumen de ventas (parámetros URL o hoy)
	const hoy = fechaActual(tz);
	const fechaInicio = url.searchParams.get('desde') ?? hoy;
	const fechaFin = url.searchParams.get('hasta') ?? hoy;

	// ── Resumen de ventas por día en el rango ──────────────────────────────
	const pedidosRango = db
		.select({
			fecha: pedidos.fecha,
			pagoMetodo: pedidos.pagoMetodo,
			pagoEstado: pedidos.pagoEstado,
			estado: pedidos.estado,
			total: pedidos.total,
			creadoEn: pedidos.creadoEn
		})
		.from(pedidos)
		.where(and(gte(pedidos.fecha, fechaInicio), lte(pedidos.fecha, fechaFin)))
		.all();

	// Agrupar por fecha
	const porFecha = new Map<string, ResumenVentas>();
	for (const p of pedidosRango) {
		if (p.pagoEstado !== 'pagado' || p.estado === 'cancelado') continue;
		const r = porFecha.get(p.fecha) ?? {
			fecha: p.fecha,
			totalVentas: 0,
			numPedidos: 0,
			ticketPromedio: 0,
			efectivo: 0,
			tarjeta: 0,
			transferencia: 0,
			otrosMetodo: 0
		};
		r.totalVentas += p.total;
		r.numPedidos += 1;
		if (p.pagoMetodo === 'efectivo') r.efectivo += p.total;
		else if (p.pagoMetodo === 'tarjeta') r.tarjeta += p.total;
		else if (p.pagoMetodo === 'transferencia') r.transferencia += p.total;
		else r.otrosMetodo += p.total;
		porFecha.set(p.fecha, r);
	}
	const resumenVentas: ResumenVentas[] = [...porFecha.values()].map((r) => ({
		...r,
		ticketPromedio: r.numPedidos > 0 ? Math.round(r.totalVentas / r.numPedidos) : 0
	}));
	resumenVentas.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));

	// Totales del rango
	const totalesRango = {
		totalVentas: resumenVentas.reduce((s, r) => s + r.totalVentas, 0),
		numPedidos: resumenVentas.reduce((s, r) => s + r.numPedidos, 0),
		efectivo: resumenVentas.reduce((s, r) => s + r.efectivo, 0),
		tarjeta: resumenVentas.reduce((s, r) => s + r.tarjeta, 0),
		transferencia: resumenVentas.reduce((s, r) => s + r.transferencia, 0)
	};

	// ── Desempeño de empleados (rango seleccionado) ────────────────────────
	const todosUsuarios = db.select({ id: usuarios.id, nombre: usuarios.nombre }).from(usuarios).all();

	// Turnos de caja en el rango (cada turno tiene usuario_id)
	const turnosRango = db
		.select({ usuarioId: turnosCaja.usuarioId, fecha: turnosCaja.fecha })
		.from(turnosCaja)
		.where(and(gte(turnosCaja.fecha, fechaInicio), lte(turnosCaja.fecha, fechaFin)))
		.all();

	// Pedidos en el rango (cada pedido tiene un turno = número, no usuario_id directamente)
	// Vinculamos por fecha del turno
	const fechasConTurnos = new Set(turnosRango.map((t) => `${t.fecha}:${t.usuarioId}`));

	// Para simplificar: contar pedidos pagados por fecha (asociada a turnos de usuarios)
	const pedidosPorFecha = new Map<string, { total: number; count: number }>();
	for (const p of pedidosRango) {
		if (p.pagoEstado !== 'pagado' || p.estado === 'cancelado') continue;
		const a = pedidosPorFecha.get(p.fecha) ?? { total: 0, count: 0 };
		a.total += p.total;
		a.count += 1;
		pedidosPorFecha.set(p.fecha, a);
	}

	// Checklist en el rango
	const checklistRango = db
		.select({ usuarioId: checklist.usuarioId, fecha: checklist.fecha })
		.from(checklist)
		.where(and(gte(checklist.fecha, fechaInicio), lte(checklist.fecha, fechaFin)))
		.all();

	// Días con actividad de checklist (global) — total de tareas únicas por día
	// Se asume ~8 tareas/día (apertura + cierre): usamos el max encontrado como denominador
	const checklistPorUsuario = new Map<number, number>();
	for (const c of checklistRango) {
		if (!c.usuarioId) continue;
		checklistPorUsuario.set(c.usuarioId, (checklistPorUsuario.get(c.usuarioId) ?? 0) + 1);
	}
	// Total de entradas en el rango (para calcular porcentaje)
	const checklistTotalPorFecha = new Map<string, number>();
	for (const c of checklistRango) {
		checklistTotalPorFecha.set(c.fecha, (checklistTotalPorFecha.get(c.fecha) ?? 0) + 1);
	}
	const totalChecklistRango = [...checklistTotalPorFecha.values()].reduce((s, v) => s + v, 0);

	// Pedidos pagados por usuario (via turno del mismo día)
	const pedidosPorUsuario = new Map<number, { count: number; total: number }>();
	for (const t of turnosRango) {
		const diaInfo = pedidosPorFecha.get(t.fecha);
		if (!diaInfo) continue;
		// Si hay varios turnos en el mismo día, prorrateamos
		const turnosMismoDia = turnosRango.filter((x) => x.fecha === t.fecha).length;
		const info = pedidosPorUsuario.get(t.usuarioId) ?? { count: 0, total: 0 };
		info.count += Math.round(diaInfo.count / turnosMismoDia);
		info.total += Math.round(diaInfo.total / turnosMismoDia);
		pedidosPorUsuario.set(t.usuarioId, info);
	}

	const desempenoEmpleados: DesempenoEmpleado[] = todosUsuarios
		.filter((u) => turnosRango.some((t) => t.usuarioId === u.id))
		.map((u) => {
			const ventas = pedidosPorUsuario.get(u.id) ?? { count: 0, total: 0 };
			const completadas = checklistPorUsuario.get(u.id) ?? 0;
			const totalChecklist = totalChecklistRango;
			const pct = totalChecklist > 0 ? Math.round((completadas / totalChecklist) * 100) : 0;
			return {
				usuarioId: u.id,
				nombre: u.nombre,
				numPedidos: ventas.count,
				totalVentas: ventas.total,
				checklistCompletadas: completadas,
				checklistTotal: totalChecklist,
				porcentajeChecklist: pct
			};
		});

	// ── Horas pico (pedidos pagados por hora, en el rango) ────────────────
	const horaPico = new Map<number, number>();
	for (const p of pedidosRango) {
		if (p.pagoEstado !== 'pagado' || p.estado === 'cancelado') continue;
		const h = new Date(p.creadoEn).toLocaleString('es-MX', { timeZone: tz, hour: 'numeric', hour12: false });
		const hora = parseInt(h, 10);
		if (!isNaN(hora)) horaPico.set(hora, (horaPico.get(hora) ?? 0) + 1);
	}
	const horasPico: HorasPico[] = Array.from({ length: 24 }, (_, i) => ({
		hora: i,
		numPedidos: horaPico.get(i) ?? 0
	})).filter((h) => h.numPedidos > 0 || (h.hora >= 7 && h.hora <= 20));

	// ── Horas trabajadas: semana y mes ────────────────────────────────────
	const semana = semanaActual(tz);
	const mes = mesActualRango(tz);

	const asistenciaSemana = db
		.select()
		.from(asistencia)
		.where(and(gte(asistencia.fecha, semana.inicio), lte(asistencia.fecha, semana.fin)))
		.all();

	const asistenciaMes = db
		.select()
		.from(asistencia)
		.where(and(gte(asistencia.fecha, mes.inicio), lte(asistencia.fecha, mes.fin)))
		.all();

	function calcHoras(registros: typeof asistenciaSemana) {
		const porUsuario = new Map<number, number>();
		for (const r of registros) {
			if (!r.entrada || !r.salida) continue;
			const horas = (r.salida - r.entrada) / 3_600_000;
			porUsuario.set(r.usuarioId, (porUsuario.get(r.usuarioId) ?? 0) + horas);
		}
		return porUsuario;
	}

	function calcTurnos(registros: typeof asistenciaSemana) {
		const porUsuario = new Map<number, number>();
		for (const r of registros) {
			porUsuario.set(r.usuarioId, (porUsuario.get(r.usuarioId) ?? 0) + 1);
		}
		return porUsuario;
	}

	const horasSemanaMap = calcHoras(asistenciaSemana);
	const horasMesMap = calcHoras(asistenciaMes);
	const turnosSemanaMap = calcTurnos(asistenciaSemana);
	const turnosMesMap = calcTurnos(asistenciaMes);

	// También incluir turnos de caja para la semana/mes
	const turnosCajaSemana = db
		.select({ usuarioId: turnosCaja.usuarioId, abiertoEn: turnosCaja.abiertoEn, cerradoEn: turnosCaja.cerradoEn })
		.from(turnosCaja)
		.where(and(gte(turnosCaja.fecha, semana.inicio), lte(turnosCaja.fecha, semana.fin)))
		.all();
	const turnosCajaMes = db
		.select({ usuarioId: turnosCaja.usuarioId, abiertoEn: turnosCaja.abiertoEn, cerradoEn: turnosCaja.cerradoEn })
		.from(turnosCaja)
		.where(and(gte(turnosCaja.fecha, mes.inicio), lte(turnosCaja.fecha, mes.fin)))
		.all();

	// Si no hay asistencia registrada, usar turnos de caja como fallback
	const usarTurnosCaja = asistenciaSemana.length === 0;

	const horasEmpleados: HorasEmpleado[] = todosUsuarios.map((u) => {
		let horasSemanaVal = horasSemanaMap.get(u.id) ?? 0;
		let horasMesVal = horasMesMap.get(u.id) ?? 0;
		let turnosSemanaVal = turnosSemanaMap.get(u.id) ?? 0;
		let turnosMesVal = turnosMesMap.get(u.id) ?? 0;

		if (usarTurnosCaja) {
			// Fallback: calcular duración de turnos de caja
			for (const t of turnosCajaSemana.filter((x) => x.usuarioId === u.id)) {
				if (t.cerradoEn) horasSemanaVal += (t.cerradoEn - t.abiertoEn) / 3_600_000;
				turnosSemanaVal += 1;
			}
			for (const t of turnosCajaMes.filter((x) => x.usuarioId === u.id)) {
				if (t.cerradoEn) horasMesVal += (t.cerradoEn - t.abiertoEn) / 3_600_000;
				turnosMesVal += 1;
			}
		}

		return {
			usuarioId: u.id,
			nombre: u.nombre,
			horasSemana: Math.round(horasSemanaVal * 10) / 10,
			horasMes: Math.round(horasMesVal * 10) / 10,
			turnosSemana: turnosSemanaVal,
			turnosMes: turnosMesVal
		};
	}).filter((e) => e.turnosSemana > 0 || e.turnosMes > 0 || e.horasSemana > 0 || e.horasMes > 0);

	// ── Consumo dueños (mes actual, igual que antes) ───────────────────────
	const mesInicio = mes.inicio;
	const mesFin = mes.fin;

	const filasCupon = db
		.select()
		.from(pedidos)
		.where(and(gte(pedidos.fecha, mesInicio), lte(pedidos.fecha, mesFin), like(pedidos.notas, '%Cupón dueño:%')))
		.all();

	let pedidosCupon: PedidoCupon[] = [];
	if (filasCupon.length) {
		const ids = filasCupon.map((f) => f.id);
		const lineas = db.select({ pedidoId: pedidoItems.pedidoId, nombre: pedidoItems.nombre, cantidad: pedidoItems.cantidad }).from(pedidoItems).all().filter((i) => ids.includes(i.pedidoId));
		pedidosCupon = filasCupon.map((p) => {
			const match = (p.notas ?? '').match(/Cupón dueño:\s*(\w+)/i);
			const dueno = match ? match[1].toLowerCase() : 'desconocido';
			const items = lineas.filter((i) => i.pedidoId === p.id).map((i) => ({ nombre: i.nombre, cantidad: i.cantidad }));
			return { id: p.id, fecha: p.fecha, dueno, items };
		});
		pedidosCupon.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.id - a.id));
	}

	// ── Resumen de caja por persona (rango seleccionado) ──────────────────
	const movsCajaRango = db
		.select({
			tipo: movimientosCaja.tipo,
			monto: movimientosCaja.monto,
			concepto: movimientosCaja.concepto,
			usuarioId: movimientosCaja.usuarioId,
			usuario: usuarios.nombre
		})
		.from(movimientosCaja)
		.leftJoin(usuarios, eq(movimientosCaja.usuarioId, usuarios.id))
		.where(and(gte(movimientosCaja.fecha, fechaInicio), lte(movimientosCaja.fecha, fechaFin)))
		.all();

	const esEntradaCaja = (t: string) => t === 'fondo_inicial' || t === 'venta_efectivo' || t === 'venta_tarjeta' || t === 'ajuste' || t === 'ingreso';
	type DetalleMov = { concepto: string; monto: number };
	let totalGastosMP = 0;
	let totalRetirosMP = 0;
	const cajaPersonas = new Map<string, { ventasEfectivo: number; ventasTarjeta: number; numPedidos: number; retiros: number; gastos: number; gastosMP: number; retirosMP: number; gastosPersonales: number; propinas: number; detalleRetiros: DetalleMov[]; detalleGastos: DetalleMov[]; detalleRetirosMP: DetalleMov[]; detallePropinas: DetalleMov[] }>();
	for (const m of movsCajaRango) {
		const nombre = m.usuario || 'Sin asignar';
		const p = cajaPersonas.get(nombre) ?? { ventasEfectivo: 0, ventasTarjeta: 0, numPedidos: 0, retiros: 0, gastos: 0, gastosMP: 0, retirosMP: 0, gastosPersonales: 0, propinas: 0, detalleRetiros: [] as DetalleMov[], detalleGastos: [] as DetalleMov[], detalleRetirosMP: [] as DetalleMov[], detallePropinas: [] as DetalleMov[] };
		if (m.tipo === 'venta_efectivo') { p.ventasEfectivo += m.monto; p.numPedidos += 1; }
		else if (m.tipo === 'venta_tarjeta') { p.ventasTarjeta += m.monto; p.numPedidos += 1; }
		else if (m.tipo === 'retiro') {
			if (m.concepto?.toLowerCase().includes('propina')) {
				p.propinas += m.monto;
				p.detallePropinas.push({ concepto: m.concepto || 'Propinas', monto: m.monto });
			} else {
				p.retiros += m.monto;
				p.detalleRetiros.push({ concepto: m.concepto || 'Retiro', monto: m.monto });
			}
		}
		else if (m.tipo === 'gasto') {
			p.gastos += m.monto;
			p.detalleGastos.push({ concepto: m.concepto || 'Gasto', monto: m.monto });
		}
		else if (m.tipo === 'gasto_mp') {
			p.gastosMP += m.monto;
			totalGastosMP += m.monto;
			p.detalleGastos.push({ concepto: `[MP] ${m.concepto || 'Gasto MP'}`, monto: m.monto });
		}
		else if (m.tipo === 'retiro_mp') {
			p.retirosMP += m.monto;
			totalRetirosMP += m.monto;
			p.detalleRetirosMP.push({ concepto: m.concepto || 'Retiro MP', monto: m.monto });
		}
		else if (m.tipo === 'gasto_personal') {
			p.gastosPersonales += m.monto;
			p.detalleGastos.push({ concepto: `[Ahorros] ${m.concepto || 'Gasto personal'}`, monto: m.monto });
		}
		cajaPersonas.set(nombre, p);
	}
	// Asegurar que todos los usuarios aparezcan aunque no tengan movimientos
	const vacio = { ventasEfectivo: 0, ventasTarjeta: 0, numPedidos: 0, retiros: 0, gastos: 0, gastosMP: 0, retirosMP: 0, gastosPersonales: 0, propinas: 0, detalleRetiros: [] as DetalleMov[], detalleGastos: [] as DetalleMov[], detalleRetirosMP: [] as DetalleMov[], detallePropinas: [] as DetalleMov[] };
	for (const u of todosUsuarios) {
		if (!cajaPersonas.has(u.nombre)) cajaPersonas.set(u.nombre, { ...vacio });
	}
	const resumenCajaPersonas = [...cajaPersonas.entries()].map(([nombre, d]) => {
		const totalVentas = d.ventasEfectivo + d.ventasTarjeta;
		return {
			nombre,
			...d,
			totalVentas,
			ticketPromedio: d.numPedidos > 0 ? Math.round(totalVentas / d.numPedidos) : 0,
			totalSalidas: d.retiros + d.gastos + d.gastosMP + d.gastosPersonales + d.propinas
		};
	}).sort((a, b) => b.totalVentas - a.totalVentas);

	// Cada turno de caja por separado, con su cierre.
	const turnosCaja_ = db
		.select({ id: turnosCaja.id, fecha: turnosCaja.fecha, nombre: usuarios.nombre, cerradoEn: turnosCaja.cerradoEn, tipoCierre: turnosCaja.tipoCierre,
			efectivoContado: turnosCaja.efectivoContado, sobrante: turnosCaja.sobrante, entregaA: turnosCaja.entregaA, montoEntrega: turnosCaja.montoEntrega, cajaCierre: turnosCaja.cajaCierre })
		.from(turnosCaja)
		.innerJoin(usuarios, eq(usuarios.id, turnosCaja.usuarioId))
		.where(and(gte(turnosCaja.fecha, fechaInicio), lte(turnosCaja.fecha, fechaFin)))
		.orderBy(desc(turnosCaja.id))
		.all();
	const turnosDetalle = turnosCaja_.map((t) => {
		try {
			const r = resumenTurno(t.id);
			return { ...t, abiertoEn: r.abiertoEn, efectivo: r.efectivo, tarjeta: r.tarjeta, propinas: r.propinasNetas, esperado: r.esperado };
		} catch { return null; }
	}).filter((t): t is NonNullable<typeof t> => !!t);

	return {
		turnosDetalle,
		pedidosCupon,
		resumenVentas,
		totalesRango,
		fechaInicio,
		fechaFin,
		desempenoEmpleados,
		horasPico,
		horasEmpleados,
		resumenCajaPersonas,
		fondoMP: resumenCajaPersonas.reduce((s, p) => s + p.ventasTarjeta, 0) - totalGastosMP - totalRetirosMP,
		totalRetirosMP
	};
};
