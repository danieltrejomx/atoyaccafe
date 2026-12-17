<script lang="ts">
	import { onMount } from 'svelte';
	import { api, type CajaMov } from '$lib/api';
	import type { Pedido } from '$lib/types';
	import Icono from '$lib/portal/Icono.svelte';
	import { pesos } from '$lib/portal/acceso';

	function hoyStr() {
		return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' });
	}

	let fechaDesde = $state(hoyStr());
	let fechaHasta = $state(hoyStr());
	const esHoy = $derived(fechaDesde === hoyStr() && fechaHasta === hoyStr());
	const esRango = $derived(fechaDesde !== fechaHasta);

	let movimientos = $state<CajaMov[]>([]);
	let error = $state('');
	let tipo = $state<string>('retiro');
	let monto = $state('');
	let concepto = $state('');
	let enviando = $state(false);
	let intervalo: ReturnType<typeof setInterval>;
	let propinasDia = $state(0);
	let pedidosDia = $state<Pedido[]>([]);
	let eliminandoId = $state<number | null>(null);
	let pinAdmin = $state('');
	let errorEliminar = $state('');
	let filtroUsuario = $state<string>('todos');
	let filtroTipoMov = $state<string>('todos');
	let verDetalle = $state<number | null>(null);
	let mostrarCierre = $state(false);

	import { page } from '$app/state';
	let { data: pageData } = $props() as { data: { nombres: string[] } };
	const esAdmin = $derived((page.data as any)?.usuario?.rol === 'admin');
	const miNombre = $derived((page.data as any)?.usuario?.nombre as string);
	let nombresUsuarios = $state<string[]>(pageData?.nombres ?? []);
	const personas = $derived(() => {
		if (!esAdmin) return []; // caja no ve pestañas de otros
		const deMov = movimientos.map(m => m.usuario).filter(Boolean) as string[];
		const todos = [...new Set([...nombresUsuarios, ...deMov])];
		return todos.sort();
	});
	const movsFiltrados = $derived(() => {
		// Caja solo ve sus propios movimientos
		const filtro = esAdmin ? filtroUsuario : miNombre;
		let res = filtro === 'todos' ? movimientos : movimientos.filter(m => m.usuario === filtro);
		if (filtroTipoMov === 'efectivo') res = res.filter(m => m.tipo !== 'venta_tarjeta');
		else if (filtroTipoMov === 'tarjeta') res = res.filter(m => m.tipo === 'venta_tarjeta');
		return res;
	});

	const TIPOS = $derived(() => {
		const base: { id: string; nombre: string; signo: '+' | '-' }[] = [
			{ id: 'venta_efectivo', nombre: 'Venta efectivo', signo: '+' },
			{ id: 'retiro', nombre: 'Retiro', signo: '-' },
			{ id: 'gasto', nombre: 'Gasto (de caja)', signo: '-' },
			{ id: 'ingreso', nombre: 'Ingreso', signo: '+' },
			{ id: 'ajuste', nombre: 'Ajuste', signo: '+' }
		];
		if (esAdmin) {
			base.splice(3, 0, { id: 'gasto_mp', nombre: 'Gasto (MercadoPago)', signo: '-' });
			base.splice(4, 0, { id: 'gasto_personal', nombre: 'Gasto (de mis ahorros)', signo: '-' });
		}
		return base;
	});

	const esEntrada = (t: string) => t === 'fondo_inicial' || t === 'venta_efectivo' || t === 'venta_tarjeta' || t === 'ajuste' || t === 'ingreso';
	const noAfectaCaja = (t: string) => t === 'venta_tarjeta' || t === 'gasto_mp' || t === 'gasto_personal';
	/** Saldo en caja = solo efectivo físico desde el fondo inicial de esa persona. */
	const esEfectivoCaja = (t: string) => t === 'fondo_inicial' || t === 'venta_efectivo' || t === 'ajuste' || t === 'ingreso';
	// Saldo siempre se calcula sobre movimientos filtrados por usuario (sin filtro de tipo)
	const movsPorUsuario = $derived(() => {
		const filtro = esAdmin ? filtroUsuario : miNombre;
		return filtro === 'todos' ? movimientos : movimientos.filter(m => m.usuario === filtro);
	});
	const saldo = $derived.by(() => {
		const src = movsPorUsuario();
		const fondoIdx = src.findIndex(m => m.tipo === 'fondo_inicial');
		const hasta = fondoIdx >= 0 ? fondoIdx + 1 : src.length;
		return src.slice(0, hasta).reduce((acc, m) => {
			if (noAfectaCaja(m.tipo)) return acc; // tarjeta y gasto_mp no tocan caja física
			if (esEfectivoCaja(m.tipo)) return acc + m.monto;
			if (!esEntrada(m.tipo)) return acc - m.monto;
			return acc;
		}, 0);
	});
	const ventasEfectivo = $derived(movsFiltrados().filter(m => m.tipo === 'venta_efectivo').reduce((a, m) => a + m.monto, 0));
	const ventasTarjeta = $derived(movsFiltrados().filter(m => m.tipo === 'venta_tarjeta').reduce((a, m) => a + m.monto, 0));
	const ventas = $derived(ventasEfectivo + ventasTarjeta);
	const numEfectivo = $derived(movsFiltrados().filter(m => m.tipo === 'venta_efectivo').length);
	const numTarjeta = $derived(movsFiltrados().filter(m => m.tipo === 'venta_tarjeta').length);
	const salidas = $derived(movsFiltrados().filter(m => !esEntrada(m.tipo)).reduce((a, m) => a + m.monto, 0));
	const detalleSalidas = $derived(movsFiltrados().filter(m => !esEntrada(m.tipo)).map(m => ({ concepto: m.concepto || m.tipo, monto: m.monto, usuario: m.usuario })));

	/** Tabla de gastos e ingresos manuales (no ventas automáticas) del día completo, siempre todos los usuarios. */
	const tiposManuales = ['retiro', 'gasto', 'ingreso', 'ajuste'];
	const movsManuales = $derived(movimientos.filter(m => tiposManuales.includes(m.tipo)));
	const resumenGastosIngresos = $derived.by(() => {
		const filas = movsManuales.map(m => ({
			hora: new Date(m.creadoEn).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' }),
			usuario: m.usuario || '—',
			tipo: m.tipo,
			concepto: m.concepto || '—',
			monto: m.monto,
			esIngreso: m.tipo === 'ingreso' || m.tipo === 'ajuste'
		}));
		const totalGastos = filas.filter(f => !f.esIngreso).reduce((s, f) => s + f.monto, 0);
		const totalIngresos = filas.filter(f => f.esIngreso).reduce((s, f) => s + f.monto, 0);
		return { filas, totalGastos, totalIngresos, balance: totalIngresos - totalGastos };
	});

	const comisionTerminal = 0.025;
	const porcentajeAdmin = 0.20;

	// Mapear pedidoId → resumen de items para tooltip
	const pedidoResumen = $derived(() => {
		const m = new Map<number, string>();
		for (const p of pedidosDia) {
			const items = p.items.map(i => {
				let txt = `${i.cantidad}× ${i.nombre}`;
				const ops = i.opciones?.map(o => o.nombre).filter(Boolean);
				if (ops?.length) txt += ` (${ops.join(', ')})`;
				if (i.notas) txt += ` — ${i.notas}`;
				return txt;
			}).join('\n');
			const cliente = p.cliente ? `👤 ${p.cliente}` : '';
			const llevar = p.notas?.toLowerCase().includes('llevar') ? '🛍 Para llevar' : '';
			m.set(p.id, [cliente, llevar, items].filter(Boolean).join('\n'));
		}
		return m;
	});

	// Mapear pedidoId → nombre del cajero usando movimientos
	const cajeroMap = $derived(() => {
		const m = new Map<number, string>();
		for (const mov of movimientos) {
			if (mov.pedidoId && mov.usuario) m.set(mov.pedidoId, mov.usuario);
		}
		return m;
	});

	// Pedidos filtrados por persona (si hay filtro activo)
	const pedidosFiltrados = $derived(() => {
		const pagados = pedidosDia.filter(p => p.pagoEstado === 'pagado' && p.estado !== 'cancelado');
		if (filtroUsuario === 'todos') return pagados;
		return pagados.filter(p => cajeroMap().get(p.id) === filtroUsuario);
	});
	const propinasFiltradas = $derived(pedidosFiltrados().reduce((s, p) => s + (p.propina ?? 0), 0));
	const propinaNeta = $derived(Math.round(propinasFiltradas * (1 - comisionTerminal)));
	const factorEmpleado = $derived(esAdmin ? 1 : (1 - porcentajeAdmin));

	// Propinas desglosadas por persona
	const propinasPorPersona = $derived(() => {
		const pagados = pedidosFiltrados().filter(p => p.propina > 0);
		const porPersona = new Map<string, { bruto: number; pedidos: { etiqueta: string; propina: number; metodo: string }[] }>();
		for (const p of pagados) {
			const turnoActual = movimientos.find(m => m.tipo === 'fondo_inicial')?.usuario;
			const nombre = cajeroMap().get(p.id) ?? turnoActual ?? 'Turno';
			const actual = porPersona.get(nombre) ?? { bruto: 0, pedidos: [] };
			actual.bruto += p.propina;
			const cliente = p.cliente ? ` — ${p.cliente}` : '';
			actual.pedidos.push({ etiqueta: `Venta #${p.turno}${cliente}`, propina: p.propina, metodo: p.pagoMetodo ?? '' });
			porPersona.set(nombre, actual);
		}
		return [...porPersona.entries()].map(([nombre, data]) => ({
			nombre,
			bruto: data.bruto,
			neto: Math.round(data.bruto * (1 - comisionTerminal)),
			pedidos: data.pedidos
		})).sort((a, b) => b.bruto - a.bruto);
	});

	const topProductos = $derived(() => {
		const pagados = pedidosFiltrados();
		const conteo = new Map<string, number>();
		for (const p of pagados) {
			for (const item of p.items) {
				conteo.set(item.nombre, (conteo.get(item.nombre) ?? 0) + item.cantidad);
			}
		}
		return [...conteo.entries()].sort((a, b) => b[1] - a[1]);
	});

	async function cargar() {
		try {
			const rango = esRango ? { desde: fechaDesde, hasta: fechaHasta } : undefined;
			const fechaUnica = esHoy ? undefined : fechaDesde;
			movimientos = await api.movimientosCaja(fechaUnica, rango);
			const pedidos = rango
				? await api.pedidos({ desde: rango.desde, hasta: rango.hasta } as any)
				: await api.pedidos(fechaUnica ? { fecha: fechaUnica } : {});
			pedidosDia = pedidos;
			propinasDia = pedidos.filter(p => p.pagoEstado === 'pagado' && p.estado !== 'cancelado').reduce((s, p) => s + (p.propina ?? 0), 0);
		} catch (e) { error = (e as Error).message; }
	}

	// ── Gráfica por día ──
	const fmtDia = (f: string, opts: Intl.DateTimeFormatOptions) =>
		new Date(f + 'T12:00:00').toLocaleDateString('es-MX', opts).replace('.', '');
	const fechaCorta = (f: string) => fmtDia(f, { day: 'numeric', month: 'short' });
	const fechaLarga = (f: string) => `${fmtDia(f, { weekday: 'long' })}, ${fmtDia(f, { day: 'numeric' })} de ${fmtDia(f, { month: 'short' })}`;

	function sumarDias(f: string, n: number) {
		const d = new Date(f + 'T12:00:00');
		d.setDate(d.getDate() + n);
		return d.toLocaleDateString('sv-SE');
	}

	// ── Historial 30 días ──
	type Dia = { fecha: string; ingresos: number; salidas: number; pedidos: number; finde: boolean };
	let historial = $state<Dia[]>([]);
	let verTodosProductos = $state(false);

	async function cargarHistorial() {
		if (!esAdmin) return;
		try {
			const hasta = hoyStr();
			const desde = sumarDias(hasta, -29);
			const movs = await api.movimientosCaja(undefined, { desde, hasta });
			const dias = new Map<string, Dia>();
			for (let i = 0; i < 30; i++) {
				const f = sumarDias(desde, i);
				const dow = new Date(f + 'T12:00:00').getDay();
				dias.set(f, { fecha: f, ingresos: 0, salidas: 0, pedidos: 0, finde: dow === 0 || dow === 6 });
			}
			for (const m of movs) {
				const d = dias.get(m.fecha);
				if (!d) continue;
				if (m.tipo === 'venta_efectivo' || m.tipo === 'venta_tarjeta') { d.ingresos += m.monto; d.pedidos++; }
				else if (!esEntrada(m.tipo)) d.salidas += m.monto;
			}
			historial = [...dias.values()];
		} catch { /* la gráfica es secundaria: si falla, no bloquea la caja */ }
	}

	const maxIngreso = $derived(Math.max(1000, ...historial.map(d => d.ingresos)) * 1.08);
	const ejeY = $derived.by(() => {
		const crudo = maxIngreso / 3;
		const mag = 10 ** Math.floor(Math.log10(crudo));
		const paso = Math.ceil(crudo / mag) * mag;
		return [paso, paso * 2, paso * 3].filter(v => v < maxIngreso);
	});
	const total30 = $derived(historial.reduce((s, d) => s + d.ingresos, 0));
	const diasConVenta = $derived(historial.filter(d => d.ingresos > 0).length);
	const promedio30 = $derived(diasConVenta ? Math.round(total30 / diasConVenta) : 0);
	const pesosCorto = (v: number) => (v >= 1000 ? `$${+(v / 1000).toFixed(1)}k` : `$${v}`);

	function moverDia(n: number) {
		const nueva = sumarDias(n < 0 ? fechaDesde : fechaHasta, n);
		if (nueva <= hoyStr()) cambiarFechas(nueva, nueva);
	}

	function cambiarFechas(desde: string, hasta: string) {
		fechaDesde = desde;
		fechaHasta = hasta;
		filtroUsuario = 'todos';
		cargar();
	}

	async function registrar() {
		const val = parseInt(monto);
		if (!val || val <= 0) { error = 'Ingresa un monto válido'; return; }
		enviando = true;
		error = '';
		try {
			await api.crearMovCaja({ tipo, monto: val, concepto: concepto.trim() || undefined });
			monto = '';
			concepto = '';
			await cargar();
			cargarHistorial();
		} catch (e) { error = (e as Error).message; }
		enviando = false;
	}

	function hora(ts: number) {
		return new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' });
	}

	const nombreTipo = (t: string) => TIPOS().find(x => x.id === t)?.nombre ?? (t === 'fondo_inicial' ? 'Fondo inicial' : t === 'venta_tarjeta' ? 'Venta tarjeta' : t === 'gasto_mp' ? 'Gasto MP' : t === 'gasto_personal' ? 'Gasto (ahorros)' : t);

	async function eliminarMov() {
		if (!eliminandoId || pinAdmin.length < 4) return;
		errorEliminar = '';
		try {
			const r = await fetch(`/api/caja/${eliminandoId}`, {
				method: 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ pin: pinAdmin })
			});
			const data = await r.json().catch(() => ({}));
			if (!r.ok) throw new Error(data.error || 'No se pudo eliminar');
			eliminandoId = null;
			pinAdmin = '';
			await cargar();
		} catch (e) {
			errorEliminar = (e as Error).message;
		}
	}

	// Quién está en turno ahora (consulta turno activo real)
	let turnoActivo = $state<{ nombre: string } | null>(null);
	async function cargarTurno() {
		try {
			const r = await api.turnoActivo();
			turnoActivo = r.turno;
		} catch {}
	}
	const enTurno = $derived(() => turnoActivo?.nombre || null);

	// Corte del día por persona (solo quienes manejaron la caja)
	const corteDia = $derived(() => {
		const personas: { nombre: string; fondo: number; ventasEf: number; ventasTj: number; gastos: number; propinas: number; propinaTarjeta: number; jenRetirado: number; detalleGastos: { concepto: string; monto: number }[]; saldoInicial: number; saldoFinal: number }[] = [];
		const ordenPersonas: string[] = [];
		const porPersona = new Map<string, typeof personas[0]>();

		// Solo movimientos que tocan la caja, ordenados del más viejo al más nuevo
		const movsCaja = [...movimientos].filter(m =>
			m.tipo === 'fondo_inicial' || m.tipo === 'venta_efectivo' || m.tipo === 'venta_tarjeta' ||
			m.tipo === 'retiro' || m.tipo === 'gasto' || m.tipo === 'ingreso' || m.tipo === 'ajuste'
		).reverse();

		for (const m of movsCaja) {
			const nombre = m.usuario || 'Sin asignar';
			if (!porPersona.has(nombre)) {
				const p = { nombre, fondo: 0, ventasEf: 0, ventasTj: 0, gastos: 0, propinas: 0, propinaTarjeta: 0, jenRetirado: 0, detalleGastos: [] as { concepto: string; monto: number }[], saldoInicial: 0, saldoFinal: 0 };
				porPersona.set(nombre, p);
				ordenPersonas.push(nombre);
			}
			const p = porPersona.get(nombre)!;
			if (m.tipo === 'fondo_inicial') p.fondo += m.monto;
			else if (m.tipo === 'venta_efectivo') p.ventasEf += m.monto;
			else if (m.tipo === 'venta_tarjeta') p.ventasTj += m.monto;
			else if (m.tipo === 'retiro') {
				if (m.concepto?.toLowerCase().includes('propina')) p.propinas += m.monto;
				else { p.gastos += m.monto; p.detalleGastos.push({ concepto: m.concepto || 'Retiro', monto: m.monto }); }
			}
			else if (m.tipo === 'gasto') { p.gastos += m.monto; p.detalleGastos.push({ concepto: m.concepto || 'Gasto', monto: m.monto }); }
		}

		// Solo incluir personas que tuvieron fondo_inicial o ventas en efectivo
		const personasCaja = ordenPersonas.filter(n => {
			const p = porPersona.get(n)!;
			return p.fondo > 0 || p.ventasEf > 0;
		});

		let saldoAcumulado = 0;
		for (const nombre of personasCaja) {
			const p = porPersona.get(nombre)!;
			if (personas.length === 0) {
				p.saldoInicial = p.fondo;
			} else {
				p.saldoInicial = saldoAcumulado;
			}
			p.saldoFinal = p.saldoInicial + p.ventasEf - p.gastos - p.propinas;
			saldoAcumulado = p.saldoFinal;
			personas.push(p);
		}

		// Calcular propinas de tarjeta por persona
		const pedidosConPropina = pedidosDia.filter(p => p.propina > 0 && p.pagoEstado === 'pagado' && p.estado !== 'cancelado');
		for (const ped of pedidosConPropina) {
			const cajero = cajeroMap().get(ped.id);
			if (cajero) {
				const p = porPersona.get(cajero);
				if (p) p.propinaTarjeta += ped.propina;
			}
		}
		// Detectar retiros de Jen (concepto contiene "jen" o "admin" + "propina")
		const retirosJen = [...movimientos].filter(m =>
			m.tipo === 'retiro' && m.concepto?.toLowerCase().includes('propina') &&
			(m.concepto?.toLowerCase().includes('jen') || m.concepto?.toLowerCase().includes('admin'))
		);
		const totalJenRetirado = retirosJen.reduce((s, m) => s + m.monto, 0);

		const totalEntroEf = personas.reduce((s, p) => s + p.ventasEf, 0);
		const totalGastosDia = personas.reduce((s, p) => s + p.gastos, 0);
		const totalPropinasDia = personas.reduce((s, p) => s + p.propinas, 0);
		const netoEfectivo = totalEntroEf - totalGastosDia - totalPropinasDia;

		const totalPropinaTarjeta = personas.reduce((s, p) => s + p.propinaTarjeta, 0);
		const jenDebeSacar = Math.round(totalPropinaTarjeta * (1 - comisionTerminal) * porcentajeAdmin);
		const jenFalta = Math.max(0, jenDebeSacar - totalJenRetirado);

		const estPropEfectivo = Math.round(totalEntroEf * 0.05);
		const jenEstEfectivo = Math.round(estPropEfectivo * porcentajeAdmin);
		const jenTotalEstimado = jenDebeSacar + jenEstEfectivo;

		return { personas, totalCaja: saldoAcumulado, totalEntroEf, totalGastosDia, totalPropinasDia, netoEfectivo, jenDebeSacar, totalJenRetirado, jenFalta, estPropEfectivo, jenEstEfectivo, jenTotalEstimado };
	});

	onMount(() => {
		cargar();
		cargarTurno();
		cargarHistorial();
		let vueltas = 0;
		intervalo = setInterval(() => {
			if (esHoy) { cargar(); cargarTurno(); }
			if (++vueltas % 6 === 0) cargarHistorial(); // cada minuto
		}, 10_000);
		return () => clearInterval(intervalo);
	});
</script>

<div class="pagina caja">
	<header class="cab">
		<h1>Caja</h1>
		{#if esHoy && enTurno()}
			<span class="turno"><span class="bt-dot"></span>{enTurno()} en turno</span>
			{#if esAdmin}
				<button class="btn-texto" onclick={() => (mostrarCierre = !mostrarCierre)}>{mostrarCierre ? 'Ocultar cierre' : 'Simular cierre'}</button>
			{/if}
		{/if}
		<div class="fecha-controles">
			{#if personas().length > 0}
				<select aria-label="Ver movimientos de" bind:value={filtroUsuario}>
					<option value="todos">Todos</option>
					{#each personas() as p}<option value={p}>{p}</option>{/each}
				</select>
			{/if}
			<button class="btn-fecha" aria-label="Día anterior" onclick={() => moverDia(-1)}>&#8249;</button>
			<input type="date" aria-label="Desde" value={fechaDesde} max={hoyStr()} onchange={(e) => cambiarFechas(e.currentTarget.value, fechaHasta)} />
			<span class="a">a</span>
			<input type="date" aria-label="Hasta" value={fechaHasta} max={hoyStr()} onchange={(e) => cambiarFechas(fechaDesde, e.currentTarget.value)} />
			<button class="btn-fecha" aria-label="Día siguiente" disabled={fechaHasta >= hoyStr()} onclick={() => moverDia(1)}>&#8250;</button>
			<button class="btn-texto" disabled={esHoy} onclick={() => cambiarFechas(hoyStr(), hoyStr())}>Hoy</button>
		</div>
	</header>

	{#if mostrarCierre && esAdmin}
		<div class="panel panel-cierre">
			<h2>Simulaci&oacute;n de cierre</h2>
			<p class="sub">As&iacute; quedar&iacute;a el corte si se cierra ahorita.</p>
			<div class="corte-flujo">
				{#each corteDia().personas as p, idx}
					<div class="corte-persona">
						<div class="cp-header">
							<strong>{p.nombre}</strong>
							{#if idx === 0}<span class="cp-badge">Abri&oacute; turno</span>{/if}
							{#if idx === corteDia().personas.length - 1}<span class="cp-badge cp-badge-activo">En turno</span>{/if}
						</div>
						<div class="cp-caja-row">
							<div class="cp-lineas">
								<div class="cp-linea"><span>{idx === 0 ? 'Fondo inicial' : 'Recibi&oacute; en caja'}</span><span class="cp-monto">{pesos(p.saldoInicial)}</span></div>
								<div class="cp-linea verde-t"><span>+ Ventas efectivo</span><span class="cp-monto">+{pesos(p.ventasEf)}</span></div>
								{#if p.gastos > 0}
									<div class="cp-linea rojo-t"><span>- Gastos/retiros</span><span class="cp-monto">-{pesos(p.gastos)}</span></div>
									{#each p.detalleGastos as g}
										<div class="cp-linea cp-sub"><span>{g.concepto}</span><span class="cp-monto">-{pesos(g.monto)}</span></div>
									{/each}
								{/if}
								{#if p.propinas > 0}
									<div class="cp-linea rojo-t"><span>- Propinas</span><span class="cp-monto">-{pesos(p.propinas)}</span></div>
								{/if}
								<div class="cp-linea cp-total"><span>= Deja en caja</span><span class="cp-monto">{pesos(p.saldoFinal)}</span></div>
							</div>
							{#if p.ventasTj > 0}
								<div class="cp-tarjeta-aside">
									<span class="cp-tj-label">Tarjeta</span>
									<span class="cp-tj-monto">{pesos(p.ventasTj)}</span>
								</div>
							{/if}
						</div>
					</div>
					{#if idx < corteDia().personas.length - 1}
						<div class="cp-flecha">&#8595;</div>
					{/if}
				{/each}
				<div class="corte-final">
					<span>Debe haber en caja</span>
					<strong>{pesos(corteDia().totalCaja)}</strong>
				</div>
			</div>
		</div>
	{/if}

	<!-- ── Números del día ── -->
	<section class="panel kpis">
		{#if esAdmin}
			<div>
				<span class="k-etq">Ingresos</span>
				<strong class="verde">{pesos(ventas)}</strong>
				<span class="k-sub">{numEfectivo + numTarjeta} pedidos. Efectivo {pesos(ventasEfectivo)}, tarjeta {pesos(ventasTarjeta)}</span>
			</div>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="tarjeta-salidas" tabindex={detalleSalidas.length ? 0 : -1} role="group" aria-label="Salidas">
				<span class="k-etq">Salidas</span>
				<strong class="rojo">{salidas > 0 ? '-' : ''}{pesos(salidas)}</strong>
				<span class="k-sub">{detalleSalidas.length} {detalleSalidas.length === 1 ? 'movimiento' : 'movimientos'}</span>
				{#if detalleSalidas.length > 0}
							<div class="tooltip-salidas">
								{#each detalleSalidas as s}
									<div class="ts-fila">
										<span>{s.concepto}{s.usuario ? ` (${s.usuario})` : ''}</span>
										<strong>-{pesos(s.monto)}</strong>
									</div>
								{/each}
							</div>
				{/if}
			</div>
		{:else}
			<div>
				<span class="k-etq">Pedidos</span>
				<strong>{numEfectivo + numTarjeta}</strong>
			</div>
		{/if}
		<div>
			<span class="k-etq">Saldo en caja</span>
			<strong class:rojo={saldo < 0}>{saldo < 0 ? '-' : ''}{pesos(Math.abs(saldo))}</strong>
			<span class="k-sub">Efectivo físico</span>
		</div>
		<div>
			<span class="k-etq">{esAdmin ? 'Propinas netas' : 'Propinas (tu parte)'}</span>
			<strong>{pesos(Math.round(propinaNeta * factorEmpleado))}</strong>
			{#if esAdmin}<span class="k-sub">Empleados {pesos(Math.round(propinaNeta * (1 - porcentajeAdmin)))}, administración {pesos(Math.round(propinaNeta * porcentajeAdmin))}</span>{/if}
		</div>
	</section>

	<section class="tres" class:dos={!esAdmin}>
		{#if esAdmin}
			<div class="panel">
				<div class="t-cab"><h2>Últimos 30 días</h2><span>Promedio {pesos(promedio30)}</span></div>
				{#if historial.length === 0}
					<p class="vacio">Cargando…</p>
				{:else}
			<div class="grafica" role="img" aria-label="Ingresos por día de los últimos 30 días">
				<div class="g-ejes">
					{#each ejeY as v}
						<div class="g-linea" style="bottom:{(v / maxIngreso) * 100}%"><span>{pesosCorto(v)}</span></div>
					{/each}
				</div>
				<div class="g-barras">
					{#each historial as d (d.fecha)}
						<button
							class="g-col"
							class:g-sel={d.fecha >= fechaDesde && d.fecha <= fechaHasta}
							class:g-finde={d.finde}
							onclick={() => cambiarFechas(d.fecha, d.fecha)}
							aria-label="{fechaCorta(d.fecha)}: ingresos {pesos(d.ingresos)}"
						>
							<span class="g-barra" style="height:{d.ingresos > 0 ? Math.max((d.ingresos / maxIngreso) * 100, 1.5) : 0}%"></span>
							<span class="g-tip">
								<strong>{fechaLarga(d.fecha)}</strong>
								<span class="g-tip-fila"><span>Ingresos</span><b>{pesos(d.ingresos)}</b></span>
								<span class="g-tip-fila"><span>Salidas</span><b>-{pesos(d.salidas)}</b></span>
								<span class="g-tip-fila"><span>Pedidos</span><b>{d.pedidos}</b></span>
							</span>
						</button>
					{/each}
				</div>
				<div class="g-fechas">
					{#each historial as d, i (d.fecha)}
						<span>{i % 5 === 0 || i === historial.length - 1 ? fechaCorta(d.fecha) : ''}</span>
					{/each}
				</div>
			</div>
				{/if}
			</div>
		{/if}

		<div class="panel">
			<div class="t-cab"><h2>Propinas</h2></div>
			{#each propinasPorPersona() as pp}
				<details class="prop">
					<summary><span>{pp.nombre}</span><strong class="verde">{pesos(Math.round(pp.neto * factorEmpleado))}</strong></summary>
					{#each pp.pedidos as ped}
						<div class="prop-fila"><span>{ped.etiqueta}{#if ped.metodo} ({ped.metodo}){/if}</span><span>{pesos(Math.round(ped.propina * (1 - comisionTerminal) * factorEmpleado))}</span></div>
					{/each}
					<div class="prop-fila"><span>Sin descontar {esAdmin ? 'terminal' : 'terminal ni administración'}</span><span>{pesos(pp.bruto)}</span></div>
				</details>
			{:else}
				<p class="k-sub">Sin propinas con tarjeta.</p>
			{/each}
			{#if esAdmin && ventasEfectivo > 0}
				<details class="prop">
					<summary><span>En efectivo (estimado)</span><strong>~{pesos(Math.round(ventasEfectivo * 0.05))}</strong></summary>
					<div class="prop-fila"><span>Si la mitad deja 10%</span><span>{pesos(Math.round(ventasEfectivo * 0.05))}</span></div>
					<div class="prop-fila"><span>Empleados (80%)</span><span>{pesos(Math.round(ventasEfectivo * 0.05 * 0.8))}</span></div>
					<div class="prop-fila"><span>Supervisor (20%)</span><span>{pesos(Math.round(ventasEfectivo * 0.05 * 0.2))}</span></div>
				</details>
			{/if}
		</div>

		<div class="panel">
			<div class="t-cab">
				<h2>Más vendidos</h2>
				{#if topProductos().length > 5}
					<button class="btn-texto" onclick={() => (verTodosProductos = !verTodosProductos)}>{verTodosProductos ? 'Ver menos' : `Ver los ${topProductos().length}`}</button>
				{/if}
			</div>
			{#each topProductos().slice(0, verTodosProductos ? undefined : 5) as [nombre, cantidad]}
				<div class="top-fila"><span>{nombre}</span><strong>{cantidad}</strong></div>
			{:else}
				<p class="k-sub">Sin ventas todavía.</p>
			{/each}
		</div>
	</section>

	<!-- ── Registrar movimiento (solo hoy) ── -->
	{#if esHoy}
	<div class="panel registrar">
		<div class="form-mov">
			<h2>Registrar</h2>
			<select aria-label="Tipo de movimiento" bind:value={tipo}>
				{#each TIPOS() as t}<option value={t.id}>{t.signo} {t.nombre}</option>{/each}
			</select>
			<input type="number" bind:value={monto} placeholder="Monto $" min="1" />
			<input type="text" bind:value={concepto} placeholder="Concepto (opcional)" maxlength="200" />
			<button class="btn" disabled={enviando} onclick={registrar}>Registrar</button>
		</div>
		{#if error}<p class="error">{error}</p>{/if}
	</div>
	{/if}

	<div class="caja-grid">
	<!-- ── Corte del día ── -->
	<div class="caja-col-corte">
	{#if corteDia().personas.length > 0 && filtroUsuario === 'todos'}
		{@const personasCorte = corteDia().personas}
		{@const totalTarjeta = personasCorte.reduce((s, p) => s + p.ventasTj, 0)}
		<div class="panel">
			<h2>Corte del día</h2>

			<p class="cp-seccion-titulo">EFECTIVO (lo que hay en la caja)</p>
			<div class="corte-flujo">
				{#each personasCorte as p, idx}
					<div class="corte-persona">
						<div class="cp-header">
							<strong>{p.nombre}</strong>
							{#if idx === 0}<span class="cp-badge">Abrió turno</span>{/if}
							{#if idx === personasCorte.length - 1}<span class="cp-badge cp-badge-activo">En turno</span>{/if}
						</div>
						
							<div class="cp-caja-row">
								<div class="cp-lineas">
									<div class="cp-linea"><span>{idx === 0 ? 'Fondo inicial' : 'Recibió en caja'}</span><span class="cp-monto">{pesos(p.saldoInicial)}</span></div>
									<div class="cp-linea verde-t"><span>+ Ventas efectivo</span><span class="cp-monto">+{pesos(p.ventasEf)}</span></div>
									{#if p.gastos > 0}
										<div class="cp-linea rojo-t"><span>- Gastos/retiros</span><span class="cp-monto">-{pesos(p.gastos)}</span></div>
										{#each p.detalleGastos as g}
											<div class="cp-linea cp-sub"><span>{g.concepto}</span><span class="cp-monto">-{pesos(g.monto)}</span></div>
										{/each}
									{/if}
									{#if p.propinas > 0}
										<div class="cp-linea rojo-t"><span>- Propinas</span><span class="cp-monto">-{pesos(p.propinas)}</span></div>
									{/if}
									<div class="cp-linea cp-total"><span>= Dejó en caja</span><span class="cp-monto">{pesos(p.saldoFinal)}</span></div>
								</div>
								{#if p.ventasTj > 0}
									<div class="cp-tarjeta-aside">
										<span class="cp-tj-label">Tarjeta</span>
										<span class="cp-tj-monto">{pesos(p.ventasTj)}</span>
									</div>
								{/if}
							</div>
					</div>
					{#if idx < personasCorte.length - 1}
						<div class="cp-flecha">&#8595;</div>
					{/if}
				{/each}
				<div class="corte-final">
					<span>Debe haber en caja (efectivo)</span>
					<strong>{pesos(corteDia().totalCaja)}</strong>
				</div>

				<div class="jen-bloque">
					<div class="jen-header">
						<strong>Jen · 20% propinas</strong>
						{#if corteDia().jenDebeSacar > 0}
							{#if corteDia().jenFalta === 0}
								<span class="jen-ok">Tarjeta retirado</span>
							{:else}
								<span class="jen-pendiente">Pendiente</span>
							{/if}
						{/if}
					</div>
					{#if corteDia().jenDebeSacar > 0}
						<div class="jen-detalle">
							<span>Tarjeta (20% neto)</span>
							<strong>{pesos(corteDia().jenDebeSacar)}</strong>
						</div>
						{#if corteDia().totalJenRetirado > 0}
							<div class="jen-detalle">
								<span>Ya retiró</span>
								<span>-{pesos(corteDia().totalJenRetirado)}</span>
							</div>
						{/if}
						{#if corteDia().jenFalta > 0}
							<div class="jen-detalle jen-falta">
								<span>Falta que retire</span>
								<strong>{pesos(corteDia().jenFalta)}</strong>
							</div>
						{/if}
					{:else}
						<div class="jen-detalle" style="color:var(--c-texto-suave)">
							<span>Tarjeta</span>
							<span>$0</span>
						</div>
					{/if}
					<div class="jen-detalle" style="color:var(--c-texto-suave);font-style:italic">
						<span>Efectivo aprox (~50% dejan ~10%)</span>
						<span>~{pesos(corteDia().estPropEfectivo)}</span>
					</div>
					<div class="jen-detalle" style="font-style:italic">
						<span>20% Jen (efectivo aprox)</span>
						<span>~{pesos(corteDia().jenEstEfectivo)}</span>
					</div>
					<div class="jen-detalle" style="border-top:1px solid #ffe082;padding-top:var(--sp-1);margin-top:var(--sp-1);font-weight:700">
						<span>Total estimado Jen</span>
						<strong>~{pesos(corteDia().jenTotalEstimado)}</strong>
					</div>
				</div>
			</div>

			<p class="cp-seccion-titulo" style="margin-top:var(--sp-4)">RESUMEN DEL DIA (sin fondo de $400)</p>
			<div class="corte-flujo">
				<div class="corte-persona">
					<div class="cp-lineas">
						<div class="cp-linea verde-t"><span>Total entro en efectivo</span><span class="cp-monto">+{pesos(corteDia().totalEntroEf)}</span></div>
						{#if corteDia().totalGastosDia > 0}
							<div class="cp-linea rojo-t"><span>Total gastos/retiros</span><span class="cp-monto">-{pesos(corteDia().totalGastosDia)}</span></div>
						{/if}
						{#if corteDia().totalPropinasDia > 0}
							<div class="cp-linea rojo-t"><span>Total propinas retiradas</span><span class="cp-monto">-{pesos(corteDia().totalPropinasDia)}</span></div>
						{/if}
						<div class="cp-linea cp-total"><span>Neto efectivo del dia</span><span class="cp-monto">{pesos(corteDia().netoEfectivo)}</span></div>
					</div>
				</div>
				<div class="corte-final">
					<span>En caja: $400 fondo + {pesos(corteDia().netoEfectivo)} neto</span>
					<strong>{pesos(corteDia().totalCaja)}</strong>
				</div>
			</div>

			{#if totalTarjeta > 0}
				<p class="cp-seccion-titulo" style="margin-top:var(--sp-4)">TARJETA (cotejar con terminal)</p>
				<div class="corte-flujo">
					{#each personasCorte.filter(p => p.ventasTj > 0) as p}
						<div class="corte-persona cp-tarjeta-card">
							<div class="cp-header"><strong>{p.nombre}</strong></div>
							<div class="cp-lineas">
								<div class="cp-linea"><span>Ventas tarjeta</span><span class="cp-monto cp-tj">{pesos(p.ventasTj)}</span></div>
							</div>
						</div>
					{/each}
					<div class="corte-final corte-final-tj">
						<span>Total tarjeta (debe coincidir con terminal)</span>
						<strong>{pesos(totalTarjeta)}</strong>
					</div>
				</div>
			{/if}

			<p class="cp-seccion-titulo" style="margin-top:var(--sp-4)">LO QUE GENERO EL DIA</p>
			<div class="corte-flujo">
				<div class="corte-persona">
					<div class="cp-lineas">
						<div class="cp-linea verde-t"><span>Efectivo neto</span><span class="cp-monto">+{pesos(corteDia().netoEfectivo)}</span></div>
						<div class="cp-linea" style="color:var(--c-nuevo,#42a5f5)"><span>Tarjeta</span><span class="cp-monto">+{pesos(totalTarjeta)}</span></div>
					</div>
				</div>
				<div class="corte-final" style="background:var(--c-bosque);border-color:var(--c-bosque)">
					<span style="color:#fff">Total neto del dia</span>
					<strong style="color:#fff">{pesos(corteDia().netoEfectivo + totalTarjeta)}</strong>
				</div>
			</div>
		</div>
	{/if}

	</div>
	<!-- ── Movimientos del día ── -->
	<div class="caja-col-movs">
	<div class="panel">
		<div class="mov-header">
			<h2>Movimientos{#if esHoy} <span class="auto-txt">(se actualiza solo)</span>{/if}{#if filtroUsuario !== 'todos'} <span class="filtro-activo">· {filtroUsuario}</span>{/if}</h2>
			<div class="filtros-mov">
				<button class="filtro-btn" class:filtro-on={filtroTipoMov === 'todos'} onclick={() => (filtroTipoMov = 'todos')}>Todos</button>
				<button class="filtro-btn" class:filtro-on={filtroTipoMov === 'efectivo'} onclick={() => (filtroTipoMov = 'efectivo')}>Efectivo</button>
				<button class="filtro-btn" class:filtro-on={filtroTipoMov === 'tarjeta'} onclick={() => (filtroTipoMov = 'tarjeta')}>Tarjeta</button>
			</div>
		</div>
		{#if movimientos.length === 0}
			<p class="vacio">Sin movimientos todav&iacute;a.</p>
		{:else}
			<table>
				<thead><tr><th>Hora</th><th>Qui&eacute;n</th><th>Tipo</th><th>Concepto</th><th class="num">Monto</th><th></th></tr></thead>
				<tbody>
					{#each movsFiltrados() as m (m.id)}
						{@const detalle = m.pedidoId ? pedidoResumen().get(m.pedidoId) : ''}
						<tr class:nueva={m.tipo === 'venta_efectivo'} class:fila-con-detalle={!!detalle}
							onclick={() => detalle && (verDetalle = verDetalle === m.id ? null : m.id)}>
							<td>{hora(m.creadoEn)}</td>
							<td class="col-quien">{m.usuario || '—'}</td>
							<td><span class="chip-tipo" class:entrada={esEntrada(m.tipo)} class:salida={!esEntrada(m.tipo)}>{nombreTipo(m.tipo)}</span></td>
							<td>{m.concepto || '—'} {detalle ? '👁' : ''}</td>
							<td class="num" class:verde={esEntrada(m.tipo)} class:rojo={!esEntrada(m.tipo)}>
								{esEntrada(m.tipo) ? '+' : '-'}{pesos(m.monto)}
							</td>
							<td><button class="btn-del" onclick={(e) => { e.stopPropagation(); eliminandoId = m.id; pinAdmin = ''; errorEliminar = ''; }}>✕</button></td>
						</tr>
						{#if verDetalle === m.id && detalle}
							<tr class="fila-detalle">
								<td colspan="6">
									<div class="detalle-pedido">
										{#each detalle.split('\n') as linea}
											<div>{linea}</div>
										{/each}
									</div>
								</td>
							</tr>
						{/if}
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
	</div>
	</div>
</div>

{#if eliminandoId}
	<div class="modal-fondo" role="presentation" onclick={(e) => e.target === e.currentTarget && (eliminandoId = null)}>
		<div class="modal" role="dialog" aria-modal="true" style="max-width:340px;padding:var(--sp-5);display:grid;gap:var(--sp-3);text-align:center">
			<h2>Eliminar movimiento</h2>
			<p class="suave">Ingresa el PIN de administrador para confirmar</p>
			<input type="password" bind:value={pinAdmin} placeholder="PIN admin" maxlength="4" inputmode="numeric" style="text-align:center;font-size:var(--fs-24);letter-spacing:0.3em"
				onkeydown={(e) => e.key === 'Enter' && eliminarMov()} />
			{#if errorEliminar}<p class="error">{errorEliminar}</p>{/if}
			<button class="btn" onclick={eliminarMov} disabled={pinAdmin.length < 4} style="background:var(--c-cancelado);color:#fff">Eliminar</button>
			<button class="btn sec" onclick={() => (eliminandoId = null)}>Cancelar</button>
		</div>
	</div>
{/if}

<style>
	.caja { gap: var(--sp-3); padding-block: var(--sp-4); }
	.caja > * { min-width: 0; }
	.caja .panel { padding: var(--sp-3) var(--sp-4); }
	h2 { font-size: var(--fs-16); }

	/* Encabezado */
	.cab { display: flex; align-items: center; gap: var(--sp-2) var(--sp-3); flex-wrap: wrap; }
	.cab h1 { font-size: var(--fs-24); }
	.turno { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-14); color: var(--c-texto-suave); }
	.bt-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--c-listo); }
	.fecha-controles { margin-left: auto; display: flex; align-items: center; gap: 6px; }
	.cab select, .cab input { min-height: 36px; padding: 0 var(--sp-2); font-size: var(--fs-14); }
	.a { font-size: var(--fs-14); color: var(--c-texto-suave); }
	.btn-fecha { width: 36px; height: 36px; display: grid; place-items: center; font-size: 18px; font-weight: 700; color: inherit; background: none; border: 0; border-radius: var(--r-sm); cursor: pointer; }
	.btn-fecha:hover:enabled { background: var(--c-arena); }
	.btn-fecha:disabled, .btn-texto:disabled { opacity: .35; cursor: default; }
	.btn-texto { min-height: 32px; padding: 0 4px; border: 0; background: none; color: var(--c-hoja); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.btn-texto:hover:enabled { text-decoration: underline; }

	/* Números del día */
	.kpis { display: flex; gap: var(--sp-5); }
	.kpis > div { flex: 1; display: flex; flex-direction: column; min-width: 0; }
	.kpis > div + div { border-left: 1px solid var(--c-linea); padding-left: var(--sp-5); }
	.kpis strong { font: 700 1.75rem / 1.2 var(--f-titulo); }
	.kpis .ts-fila strong { font: 600 var(--fs-12) var(--f-texto); }
	.k-etq { font-size: var(--fs-14); font-weight: 600; color: var(--c-texto-suave); }
	.k-sub { margin: 0; font-size: var(--fs-12); color: var(--c-texto-suave); }
	.verde { color: var(--c-listo); }
	.rojo { color: var(--c-cancelado); }
	.tarjeta-salidas { position: relative; }
	.tooltip-salidas {
		display: none;
		position: absolute;
		top: 100%;
		left: 0;
		background: var(--c-papel);
		border: 1.5px solid var(--c-linea-fuerte);
		border-radius: var(--r-md);
		padding: var(--sp-2) var(--sp-3);
		box-shadow: var(--sh-3);
		z-index: 10;
		min-width: 220px;
		margin-top: 6px;
	}
	.tarjeta-salidas:hover .tooltip-salidas, .tarjeta-salidas:focus .tooltip-salidas { display: block; }
	.ts-fila { display: flex; justify-content: space-between; gap: var(--sp-3); padding: 3px 0; font-size: var(--fs-12); border-bottom: 1px solid var(--c-linea); white-space: nowrap; }
	.ts-fila:last-child { border-bottom: none; }
	.ts-fila strong { color: var(--c-cancelado); }

	/* Gráfica, propinas y más vendidos */
	.tres { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr) minmax(0, 1fr); gap: var(--sp-3); }
	.tres.dos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.t-cab { display: flex; justify-content: space-between; align-items: center; min-height: 32px; margin-bottom: var(--sp-1); font-size: var(--fs-14); color: var(--c-texto-suave); }
	.t-cab h2 { margin: 0; color: var(--c-texto); }
	.grafica { position: relative; padding-left: 44px; }
	.g-ejes { position: absolute; inset: 0 0 22px 44px; pointer-events: none; }
	.g-linea { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--c-linea); }
	.g-linea span { position: absolute; right: calc(100% + 8px); top: -8px; font-size: 11px; color: var(--c-hoja); white-space: nowrap; }
	.g-barras { display: flex; align-items: flex-end; gap: 2px; height: 130px; border-bottom: 1px solid var(--c-linea-fuerte); }
	.g-col { flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; position: relative; background: none; border: 0; padding: 0; cursor: pointer; border-radius: 4px 4px 0 0; }
	.g-col:hover { background: var(--c-arena); }
	.g-barra { width: 70%; max-width: 22px; background: var(--c-hoja); border-radius: 4px 4px 0 0; transition: background 0.15s; }
	.g-finde .g-barra { background: color-mix(in srgb, var(--c-hoja) 70%, var(--c-bosque)); }
	.g-col:hover .g-barra, .g-sel .g-barra { background: var(--c-bosque); }
	.g-tip { display: none; position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%); z-index: 5; min-width: 170px; text-align: left; background: var(--c-papel); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); box-shadow: var(--sh-3); padding: var(--sp-2) var(--sp-3); font-size: var(--fs-12); color: var(--c-texto); }
	.g-tip strong { display: block; margin-bottom: 4px; font-size: var(--fs-13, 13px); }
	.g-tip strong::first-letter { text-transform: uppercase; }
	.g-tip-fila { display: flex; justify-content: space-between; gap: var(--sp-3); padding: 1px 0; }
	.g-col:hover .g-tip, .g-col:focus-visible .g-tip { display: block; }
	.g-col:nth-child(-n+4) .g-tip { left: 0; transform: none; }
	.g-col:nth-last-child(-n+4) .g-tip { left: auto; right: 0; transform: none; }
	.g-fechas { display: flex; gap: 2px; height: 22px; padding-top: 4px; }
	.g-fechas span { flex: 1; font-size: 11px; color: var(--c-hoja); white-space: nowrap; overflow: visible; }
	.prop, .top-fila { border-bottom: 1px solid var(--c-linea); }
	.prop:last-child, .top-fila:last-child { border-bottom: 0; }
	.prop summary, .top-fila { display: flex; justify-content: space-between; gap: var(--sp-2); padding: 4px 0; font-size: var(--fs-14); }
	.prop summary { cursor: pointer; }
	.prop summary span::before { content: '›'; display: inline-block; width: 14px; color: var(--c-hoja); }
	.prop[open] summary span::before { transform: rotate(90deg) translateX(-2px); }
	.prop-fila { display: flex; justify-content: space-between; gap: var(--sp-2); padding: 2px 0 2px 14px; font-size: var(--fs-12); color: var(--c-texto-suave); }

	.filtro-activo { color: var(--c-bosque); font-weight: 700; }
	.panel-cierre { border: 2px solid var(--c-hoja); background: var(--c-arena); }
	.cp-badge-activo { background: var(--c-listo); }
	.cp-sub { padding-left: var(--sp-4); font-size: var(--fs-12); color: var(--c-texto-suave); }
	.caja-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-4); align-items: start; }
	.caja-col-corte, .caja-col-movs { min-width: 0; }
	@media (max-width: 1100px) { .caja-grid { grid-template-columns: 1fr; } }
	.jen-bloque { margin-top: var(--sp-3); padding: var(--sp-3); background: #fff8e1; border: 1.5px solid #ffe082; border-radius: var(--r-lg); }
	.jen-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--sp-2); }
	.jen-ok { font: 600 var(--fs-12) var(--f-titulo); color: var(--c-listo); background: var(--c-listo-bg); padding: 2px 10px; border-radius: var(--r-pill); }
	.jen-pendiente { font: 600 var(--fs-12) var(--f-titulo); color: #e65100; background: #fff3e0; padding: 2px 10px; border-radius: var(--r-pill); }
	.jen-detalle { display: flex; justify-content: space-between; font-size: var(--fs-14); padding: 2px 0; }
	.jen-falta { font-weight: 700; color: #e65100; }
	.cp-tj { color: var(--c-nuevo, #42a5f5); }
	.cp-caja-row { display: flex; gap: var(--sp-3); align-items: flex-start; }
	.cp-caja-row .cp-lineas { flex: 1; }
	.cp-tarjeta-aside { display: flex; flex-direction: column; align-items: center; gap: var(--sp-1); background: rgba(66,165,245,0.08); border: 1.5px solid rgba(66,165,245,0.25); border-radius: var(--r-md); padding: var(--sp-2) var(--sp-3); min-width: 80px; }
	.cp-tj-label { font: 600 var(--fs-12) var(--f-titulo); color: var(--c-nuevo, #42a5f5); text-transform: uppercase; letter-spacing: 0.5px; }
	.cp-tj-monto { font: 700 var(--fs-18) var(--f-titulo); color: var(--c-nuevo, #42a5f5); }
	/* Filtros movimientos */
	.filtros-mov { display: flex; gap: var(--sp-1); }
	.filtro-btn { border: 1px solid var(--c-linea-fuerte); background: var(--c-papel); color: var(--c-texto); font: 600 var(--fs-12) var(--f-titulo); padding: 4px 12px; border-radius: var(--r-pill); cursor: pointer; }
	.filtro-btn:hover { background: var(--c-arena); }
	.filtro-on { background: var(--c-bosque); color: #fff; border-color: var(--c-bosque); }

	/* Corte del día */
	.corte-flujo { display: flex; flex-direction: column; gap: var(--sp-2); }
	.corte-persona { background: var(--c-arena); border-radius: var(--r-lg); padding: var(--sp-3); }
	.cp-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--sp-2); }
	.cp-header strong { font-size: var(--fs-16); }
	.cp-badge { font-size: var(--fs-12); background: var(--c-bosque); color: #fff; padding: 2px 10px; border-radius: var(--r-pill); }
	.cp-lineas { display: flex; flex-direction: column; gap: 2px; }
	.cp-linea { display: flex; justify-content: space-between; padding: 2px 0; font-size: var(--fs-14); }
	.cp-monto { font-weight: 700; }
	.verde-t .cp-monto { color: var(--c-listo); }
	.rojo-t .cp-monto { color: var(--c-cancelado); }
	.cp-total { border-top: 2px solid var(--c-bosque); padding-top: var(--sp-1); margin-top: var(--sp-1); font-weight: 700; font-size: var(--fs-16); }
	.cp-flecha { text-align: center; font-size: 20px; color: var(--c-hoja); line-height: 1; }
	.corte-final { display: flex; justify-content: space-between; padding: var(--sp-3); background: var(--c-salvia-claro); border-radius: var(--r-lg); border: 2px solid var(--c-hoja); font-size: var(--fs-18); }
	.corte-final strong { font: 700 var(--fs-24) var(--f-titulo); color: var(--c-bosque); }
	.cp-seccion-titulo { font: 700 var(--fs-12) var(--f-titulo); text-transform: uppercase; letter-spacing: 0.08em; color: var(--c-hoja); margin: 0 0 var(--sp-2); }
	.cp-tarjeta-card { border-left: 3px solid var(--c-nuevo, #42a5f5); }
	.corte-final-tj { background: #e3f2fd; border-color: var(--c-nuevo, #42a5f5); }
	.corte-final-tj strong { color: var(--c-nuevo, #42a5f5); }

	/* Form movimiento */
	.form-mov { display: flex; gap: var(--sp-3); flex-wrap: wrap; align-items: center; }
	.form-mov h2 { margin: 0; }
	.form-mov select, .form-mov input { flex: 1; min-width: 140px; }
	.form-mov .btn { flex: none; }

	/* Movimientos */
	h2 { margin-bottom: var(--sp-2); }
	.auto-txt { margin-left: 6px; font-size: var(--fs-14); color: var(--c-hoja); font-weight: 400; }
	.mov-header { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
	.col-quien { font-weight: 600; font-size: var(--fs-13, 13px); color: var(--c-hoja-fuerte); }
	.btn-del { border: 0; background: none; color: var(--c-cancelado); font-size: var(--fs-14); cursor: pointer; opacity: 0.5; padding: 2px 6px; }
	.btn-del:hover { opacity: 1; }

	/* Detalle pedido expandible */
	.fila-con-detalle { cursor: pointer; }
	.fila-con-detalle:hover { background: color-mix(in srgb, var(--c-salvia-claro, #e8f5e9) 40%, transparent) !important; }
	.fila-detalle td { padding: 0 !important; border-bottom: 2px solid var(--c-hoja, #4caf50); }
	.detalle-pedido {
		padding: 8px 16px 8px 40px;
		background: #f9f7f2;
		font-size: var(--fs-13, 13px);
		line-height: 1.6;
		color: var(--c-texto);
		border-left: 3px solid var(--c-hoja, #4caf50);
	}
	.detalle-pedido div { white-space: pre-wrap; }
	.chip-tipo { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 600; }
	.chip-tipo.entrada { background: var(--c-listo-bg); color: var(--c-listo); }
	.chip-tipo.salida { background: var(--c-cancelado-bg); color: var(--c-cancelado); }
	.nueva { background: var(--c-listo-bg); }

	/* Responsive */
	@media (max-width: 1000px) {
		.tres { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.tres:not(.dos) > :first-child { grid-column: 1 / -1; }
	}
	@media (max-width: 700px) {
		.fecha-controles { margin-left: 0; flex-wrap: wrap; }
		.kpis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-3); }
		.kpis > div + div { border-left: 0; padding-left: 0; }
		.kpis strong { font-size: var(--fs-24); }
		.tres, .tres.dos { grid-template-columns: minmax(0, 1fr); }
		.form-mov { flex-direction: column; align-items: stretch; gap: var(--sp-2); }
		.form-mov select, .form-mov input { min-width: 0; width: 100%; }
		.caja-grid .panel { overflow-x: auto; }
		table { min-width: 520px; font-size: var(--fs-14); }
	}
</style>
