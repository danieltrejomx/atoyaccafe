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
	let verTodasSalidas = $state(false);

	import { page } from '$app/state';
	let { data: pageData } = $props() as { data: { nombres: string[] } };
	const esAdmin = $derived((page.data as any)?.usuario?.rol === 'admin');
	let nombresUsuarios = $state<string[]>(pageData?.nombres ?? []);
	const personas = $derived(() => {
		const deMov = movimientos.map(m => m.usuario).filter(Boolean) as string[];
		const todos = [...new Set([...nombresUsuarios, ...deMov])];
		return todos.sort();
	});
	const movsFiltrados = $derived(() => {
		let res = filtroUsuario === 'todos' ? movimientos : movimientos.filter(m => m.usuario === filtroUsuario);
		if (filtroTipoMov === 'efectivo') res = res.filter(m => m.tipo !== 'venta_tarjeta');
		else if (filtroTipoMov === 'tarjeta') res = res.filter(m => m.tipo === 'venta_tarjeta');
		return res;
	});

	const TIPOS = $derived(() => {
		const base: { id: string; nombre: string; signo: '+' | '-' }[] = [
			{ id: 'venta_efectivo', nombre: 'Venta efectivo', signo: '+' },
			{ id: 'retiro', nombre: 'Retiro', signo: '-' },
			{ id: 'gasto', nombre: 'Gasto (efectivo)', signo: '-' },
			{ id: 'ingreso', nombre: 'Ingreso', signo: '+' },
			{ id: 'ajuste', nombre: 'Ajuste', signo: '+' }
		];
		if (esAdmin) base.splice(3, 0, { id: 'gasto_mp', nombre: 'Gasto (MercadoPago)', signo: '-' });
		return base;
	});

	const esEntrada = (t: string) => t === 'fondo_inicial' || t === 'venta_efectivo' || t === 'venta_tarjeta' || t === 'ajuste' || t === 'ingreso';
	const noAfectaCaja = (t: string) => t === 'venta_tarjeta' || t === 'gasto_mp';
	/** Saldo en caja = solo efectivo físico desde el fondo inicial de esa persona. */
	const esEfectivoCaja = (t: string) => t === 'fondo_inicial' || t === 'venta_efectivo' || t === 'ajuste' || t === 'ingreso';
	// Saldo siempre se calcula sobre movimientos filtrados por usuario (sin filtro de tipo)
	const movsPorUsuario = $derived(filtroUsuario === 'todos' ? movimientos : movimientos.filter(m => m.usuario === filtroUsuario));
	const saldo = $derived.by(() => {
		const src = movsPorUsuario;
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

	// Propinas desglosadas por persona
	const propinasPorPersona = $derived(() => {
		const pagados = pedidosFiltrados().filter(p => p.propina > 0);
		const porPersona = new Map<string, { bruto: number; pedidos: { cliente: string; propina: number }[] }>();
		for (const p of pagados) {
			const turnoActual = movimientos.find(m => m.tipo === 'fondo_inicial')?.usuario;
		const nombre = cajeroMap().get(p.id) ?? turnoActual ?? 'Turno';
			const actual = porPersona.get(nombre) ?? { bruto: 0, pedidos: [] };
			actual.bruto += p.propina;
			actual.pedidos.push({ cliente: p.cliente || `Pedido #${p.turno}`, propina: p.propina });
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

	// ── Encabezado ──
	const fmtDia = (f: string, opts: Intl.DateTimeFormatOptions) =>
		new Date(f + 'T12:00:00').toLocaleDateString('es-MX', opts).replace('.', '');
	const fechaCorta = (f: string) => fmtDia(f, { day: 'numeric', month: 'short' });
	const fechaLarga = (f: string) => fmtDia(f, { weekday: 'long', day: 'numeric', month: 'short' });
	const tituloFecha = $derived(esRango ? `${fechaCorta(fechaDesde)} – ${fechaCorta(fechaHasta)}` : fechaLarga(fechaDesde));

	function sumarDias(f: string, n: number) {
		const d = new Date(f + 'T12:00:00');
		d.setDate(d.getDate() + n);
		return d.toLocaleDateString('sv-SE');
	}
	function moverDia(n: number) {
		const base = n < 0 ? fechaDesde : fechaHasta;
		const nueva = sumarDias(base, n);
		if (nueva > hoyStr()) return;
		cambiarFechas(nueva, nueva);
	}

	// ── Historial 30 días ──
	type Dia = { fecha: string; ingresos: number; salidas: number; pedidos: number; finde: boolean };
	let historial = $state<Dia[]>([]);
	let graficaAbierta = $state(true);

	async function cargarHistorial() {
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
	const mejorDia = $derived(historial.reduce<Dia | null>((m, d) => (d.ingresos > (m?.ingresos ?? 0) ? d : m), null));
	const pesosCorto = (v: number) => (v >= 1000 ? `$${+(v / 1000).toFixed(1)}k` : `$${v}`);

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

	const nombreTipo = (t: string) => TIPOS().find(x => x.id === t)?.nombre ?? (t === 'fondo_inicial' ? 'Fondo inicial' : t === 'venta_tarjeta' ? 'Venta tarjeta' : t === 'gasto_mp' ? 'Gasto MP' : t);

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

	onMount(() => {
		graficaAbierta = localStorage.getItem('caja-grafica-abierta') !== '0';
		cargar();
		cargarHistorial();
		let vueltas = 0;
		intervalo = setInterval(() => {
			if (esHoy) cargar();
			if (++vueltas % 6 === 0) cargarHistorial(); // cada minuto
		}, 10_000);
		return () => clearInterval(intervalo);
	});
</script>

<div class="pagina">
	<div class="titulo-fecha">
		<h1>
			{tituloFecha}
			{#if esHoy}<span class="chip-hoy">hoy</span>{/if}
		</h1>
		<div class="fecha-controles">
			<button class="btn-fecha" aria-label="Día anterior" onclick={() => moverDia(-1)}>&#8249;</button>
			<label class="fecha-rango-label">Desde <input type="date" value={fechaDesde} max={hoyStr()} onchange={(e) => cambiarFechas((e.target as HTMLInputElement).value, fechaHasta)} /></label>
			<label class="fecha-rango-label">Hasta <input type="date" value={fechaHasta} max={hoyStr()} onchange={(e) => cambiarFechas(fechaDesde, (e.target as HTMLInputElement).value)} /></label>
			<button class="btn-fecha" aria-label="Día siguiente" disabled={fechaHasta >= hoyStr()} onclick={() => moverDia(1)}>&#8250;</button>
			<button class="btn sec chico" disabled={esHoy} onclick={() => cambiarFechas(hoyStr(), hoyStr())}>Hoy</button>
		</div>
	</div>

	<!-- ── Gráfica últimos 30 días (desplegable) ── -->
	<details class="panel grafica-panel" bind:open={graficaAbierta} ontoggle={() => localStorage.setItem('caja-grafica-abierta', graficaAbierta ? '1' : '0')}>
		<summary>
			<span class="gp-titulo">Últimos 30 días</span>
			{#if historial.length > 0}
				<span class="gp-resumen">
					<span>Total <strong>{pesos(total30)}</strong></span>
					<span>Promedio por día <strong>{pesos(promedio30)}</strong></span>
					{#if mejorDia}<span>Mejor día <strong>{fechaCorta(mejorDia.fecha)} · {pesos(mejorDia.ingresos)}</strong></span>{/if}
				</span>
			{/if}
			<span class="gp-flecha" aria-hidden="true">&#8250;</span>
		</summary>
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
			<p class="g-nota">Toca una barra para ver la caja de ese día.</p>
		{/if}
	</details>

	<!-- ── Pestañas por persona ── -->
	{#if personas().length > 0}
		<div class="tabs-persona">
			<button class="tab-persona" class:tab-on={filtroUsuario === 'todos'} onclick={() => (filtroUsuario = 'todos')}>Todos</button>
			{#each personas() as p}
				<button class="tab-persona" class:tab-on={filtroUsuario === p} onclick={() => (filtroUsuario = p)}>{p}</button>
			{/each}
		</div>
	{/if}

	<!-- ── Fila principal: resumen + top productos ── -->
	<div class="fila-principal">

		<!-- Izquierda: tarjetas resumen -->
		<div class="col-resumen">
			<div class="kpis">
				<div class="kpi">
					<span class="kpi-etq"><span class="kpi-punto verde-bg"></span>Ingresos</span>
					<span class="kpi-valor">{pesos(ventas)}</span>
					<span class="kpi-sub">{numEfectivo + numTarjeta} pedidos</span>
					<div class="kpi-split" aria-hidden="true">
						<span class="split-ef" style="flex:{ventasEfectivo || 0.0001}"></span>
						<span class="split-tj" style="flex:{ventasTarjeta || 0.0001}"></span>
					</div>
					<div class="kpi-leyenda">
						<span><i class="split-ef"></i>Efectivo <b>{pesos(ventasEfectivo)}</b></span>
						<span><i class="split-tj"></i>Tarjeta <b>{pesos(ventasTarjeta)}</b></span>
					</div>
				</div>

				<div class="kpi">
					<span class="kpi-etq"><span class="kpi-punto rojo-bg"></span>Salidas</span>
					<span class="kpi-valor">{salidas > 0 ? '-' : ''}{pesos(salidas)}</span>
					<span class="kpi-sub">{detalleSalidas.length} {detalleSalidas.length === 1 ? 'movimiento' : 'movimientos'}</span>
					{#if detalleSalidas.length > 0}
						<div class="kpi-lista">
							{#each detalleSalidas.slice(0, verTodasSalidas ? undefined : 3) as s}
								<div class="kpi-fila">
									<span>{s.concepto}{#if s.usuario}<small> · {s.usuario}</small>{/if}</span>
									<b>-{pesos(s.monto)}</b>
								</div>
							{/each}
							{#if detalleSalidas.length > 3}
								<button class="kpi-mas" onclick={() => (verTodasSalidas = !verTodasSalidas)}>
									{verTodasSalidas ? 'Ver menos' : `Ver ${detalleSalidas.length - 3} más`}
								</button>
							{/if}
						</div>
					{/if}
				</div>

				<div class="kpi kpi-saldo" class:kpi-negativo={saldo < 0}>
					<span class="kpi-etq">Saldo en caja</span>
					<span class="kpi-valor">{saldo < 0 ? '-' : ''}{pesos(Math.abs(saldo))}</span>
					<span class="kpi-sub">{saldo < 0 ? 'Falta efectivo en caja' : 'Efectivo físico en caja'}</span>
				</div>
			</div>

			{#if propinasPorPersona().length > 0}
				<div class="propinas-desglose">
					<h3>Propinas del d&iacute;a</h3>
					<div class="propinas-personas">
						{#each propinasPorPersona() as pp}
							<div class="propina-persona panel">
								<div class="pp-cabecera">
									<span class="pp-nombre">{pp.nombre}</span>
									<span class="pp-neto verde">{pesos(pp.neto)}</span>
								</div>
								<div class="pp-detalle">
									<span>Bruto: {pesos(pp.bruto)}</span>
									<span>- 2.5% terminal: -{pesos(pp.bruto - pp.neto)}</span>
								</div>
								<div class="pp-pedidos">
									{#each pp.pedidos as ped}
										<div class="pp-pedido">
											<span>{ped.cliente}</span>
											<span class="verde">{pesos(ped.propina)}</span>
										</div>
									{/each}
								</div>
							</div>
						{/each}
					</div>
					<div class="propina-total">
						<span>Total propinas netas</span>
						<strong class="verde">{pesos(propinaNeta)}</strong>
					</div>
				</div>
			{/if}
		</div>

		<!-- Derecha: top productos -->
		{#if topProductos().length > 0}
			<div class="col-top panel">
				<h2>Top productos</h2>
				<div class="top-lista">
					{#each topProductos() as [nombre, cantidad], i}
						<div class="top-fila" class:es-top={i < 3}>
							<span class="top-num">{i + 1}</span>
							<span class="top-nombre">{nombre}</span>
							<span class="top-cant">{cantidad}</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</div>

	<!-- ── Registrar movimiento (solo hoy) ── -->
	{#if esHoy}
	<div class="panel">
		<h2>Registrar movimiento</h2>
		<div class="form-mov">
			<select bind:value={tipo}>
				{#each TIPOS() as t}<option value={t.id}>{t.signo} {t.nombre}</option>{/each}
			</select>
			<input type="number" bind:value={monto} placeholder="Monto $" min="1" />
			<input type="text" bind:value={concepto} placeholder="Concepto (opcional)" maxlength="200" />
			<button class="btn" disabled={enviando} onclick={registrar}>Registrar</button>
		</div>
		{#if error}<p class="error">{error}</p>{/if}
	</div>
	{/if}

	<!-- ── Movimientos del día ── -->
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
						<tr class:nueva={m.tipo === 'venta_efectivo'}>
							<td>{hora(m.creadoEn)}</td>
							<td class="col-quien">{m.usuario || '—'}</td>
							<td><span class="chip-tipo" class:entrada={esEntrada(m.tipo)} class:salida={!esEntrada(m.tipo)}>{nombreTipo(m.tipo)}</span></td>
							<td>{m.concepto || '—'}</td>
							<td class="num" class:verde={esEntrada(m.tipo)} class:rojo={!esEntrada(m.tipo)}>
								{esEntrada(m.tipo) ? '+' : '-'}{pesos(m.monto)}
							</td>
							<td><button class="btn-del" onclick={() => { eliminandoId = m.id; pinAdmin = ''; errorEliminar = ''; }}>✕</button></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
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
	/* ── Título + fecha ── */
	.titulo-fecha { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-4); flex-wrap: wrap; margin-bottom: var(--sp-3); }
	.titulo-fecha h1 { margin: 0; display: flex; align-items: center; gap: var(--sp-2); }
	.titulo-fecha h1::first-letter { text-transform: uppercase; }
	.chip-hoy { font: 700 var(--fs-12) var(--f-titulo); text-transform: uppercase; letter-spacing: 0.06em; background: var(--c-listo-bg); color: var(--c-listo); padding: 3px 10px; border-radius: var(--r-pill); }
	.fecha-controles { display: flex; align-items: center; gap: var(--sp-2); margin-left: auto; }
	.btn-fecha:disabled, .fecha-controles .btn:disabled { opacity: 0.35; cursor: default; }

	/* ── Gráfica 30 días ── */
	.grafica-panel { margin-bottom: var(--sp-4); }
	.grafica-panel summary { display: flex; align-items: center; gap: var(--sp-4); flex-wrap: wrap; cursor: pointer; list-style: none; }
	.grafica-panel summary::-webkit-details-marker { display: none; }
	.gp-titulo { font: 700 var(--fs-18, 18px) var(--f-titulo); }
	.gp-resumen { display: flex; gap: var(--sp-4); flex-wrap: wrap; font-size: var(--fs-13, 13px); color: var(--c-texto-suave); }
	.gp-resumen strong { color: var(--c-texto); }
	.gp-flecha { margin-left: auto; font-size: 22px; line-height: 1; color: var(--c-hoja); transition: transform 0.2s; }
	.grafica-panel[open] .gp-flecha { transform: rotate(90deg); }
	.grafica { position: relative; margin-top: var(--sp-4); padding-left: 44px; }
	.g-ejes { position: absolute; inset: 0 0 22px 44px; pointer-events: none; }
	.g-linea { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--c-linea); }
	.g-linea span { position: absolute; right: calc(100% + 8px); top: -8px; font-size: 11px; color: var(--c-hoja); white-space: nowrap; }
	.g-barras { display: flex; align-items: flex-end; gap: 2px; height: 180px; border-bottom: 1px solid var(--c-linea-fuerte); }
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
	.g-nota { margin: var(--sp-2) 0 0; font-size: var(--fs-12); color: var(--c-hoja); }
	.fecha-controles input[type="date"] {
		padding: 4px 10px; border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte);
		font-size: var(--fs-14); font-family: inherit; background: var(--c-papel); color: inherit;
	}
	.btn-fecha {
		border: 1.5px solid var(--c-linea-fuerte); background: var(--c-papel); border-radius: var(--r-md);
		width: 32px; height: 32px; font-size: 18px; cursor: pointer; display: grid; place-items: center;
		color: inherit; font-weight: 700;
	}
	.btn-fecha:hover { background: var(--c-arena); }

	/* ── Pestañas por persona ── */
	.tabs-persona { display: flex; gap: var(--sp-2); margin-bottom: var(--sp-3); }
	.tab-persona {
		border: 1.5px solid var(--c-linea-fuerte);
		background: var(--c-papel);
		color: var(--c-texto);
		font: 600 var(--fs-14) var(--f-titulo);
		padding: var(--sp-2) var(--sp-4);
		border-radius: var(--r-pill);
		cursor: pointer;
		transition: background 0.15s, color 0.15s;
	}
	.tab-persona:hover { background: var(--c-arena); }
	.tab-on { background: var(--c-bosque); color: #fff; border-color: var(--c-bosque); }
	.tab-on:hover { background: var(--c-hoja-fuerte); }
	.filtro-activo { color: var(--c-bosque); font-weight: 700; }
	/* Rango de fechas */
	.fecha-rango-label { display: flex; align-items: center; gap: 4px; font-size: var(--fs-12); font-weight: 600; color: var(--c-hoja); }
	.fecha-rango-label input[type="date"] { padding: 4px 8px; border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte); font-size: var(--fs-14); font-family: inherit; background: var(--c-papel); color: inherit; }
	/* Filtros movimientos */
	.filtros-mov { display: flex; gap: var(--sp-1); }
	.filtro-btn { border: 1px solid var(--c-linea-fuerte); background: var(--c-papel); color: var(--c-texto); font: 600 var(--fs-12) var(--f-titulo); padding: 4px 12px; border-radius: var(--r-pill); cursor: pointer; }
	.filtro-btn:hover { background: var(--c-arena); }
	.filtro-on { background: var(--c-bosque); color: #fff; border-color: var(--c-bosque); }

	/* ── Fila principal: resumen + top ── */
	.fila-principal { display: grid; grid-template-columns: 1fr 320px; gap: var(--sp-4); align-items: start; }

	/* Tarjetas resumen (KPIs) */
	.kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); align-items: start; }
	.kpi {
		display: flex; flex-direction: column; gap: 4px;
		padding: var(--sp-4);
		background: #fff; border: 1px solid var(--c-linea); border-radius: var(--r-lg);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
	}
	.kpi-etq { display: flex; align-items: center; gap: 6px; font-size: var(--fs-12); font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--c-hoja); }
	.kpi-punto { width: 8px; height: 8px; border-radius: 50%; }
	.verde-bg { background: var(--c-listo); }
	.rojo-bg { background: var(--c-cancelado); }
	.kpi-valor { font: 700 clamp(26px, 2.6vw, 34px) / 1.1 var(--f-titulo); color: var(--c-texto); letter-spacing: -0.01em; }
	.kpi-sub { font-size: var(--fs-13, 13px); color: var(--c-texto-suave); }
	.kpi-split { display: flex; gap: 2px; height: 8px; margin-top: var(--sp-2); border-radius: 4px; overflow: hidden; }
	.kpi-split span { min-width: 2px; }
	.split-ef { background: var(--c-listo); }
	.split-tj { background: var(--c-hoja); }
	.kpi-leyenda { display: flex; flex-wrap: wrap; gap: 4px var(--sp-3); font-size: var(--fs-12); color: var(--c-texto-suave); }
	.kpi-leyenda span { display: inline-flex; align-items: center; gap: 5px; }
	.kpi-leyenda i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
	.kpi-leyenda b { color: var(--c-texto); }
	.kpi-lista { margin-top: var(--sp-2); border-top: 1px solid var(--c-linea); padding-top: var(--sp-2); display: grid; gap: 3px; }
	.kpi-fila { display: flex; justify-content: space-between; gap: var(--sp-2); font-size: var(--fs-12); }
	.kpi-fila span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.kpi-fila small { color: var(--c-hoja); }
	.kpi-fila b { color: var(--c-cancelado); white-space: nowrap; }
	.kpi-mas { justify-self: start; border: 0; background: none; padding: 2px 0; font: 600 var(--fs-12) var(--f-titulo); color: var(--c-bosque); cursor: pointer; }
	.kpi-saldo { background: var(--c-bosque); border-color: var(--c-bosque); }
	.kpi-saldo .kpi-etq, .kpi-saldo .kpi-sub { color: rgb(255 255 255 / 0.75); }
	.kpi-saldo .kpi-valor { color: #fff; }
	.kpi-saldo.kpi-negativo { background: var(--c-cancelado); border-color: var(--c-cancelado); }
	.verde { color: var(--c-listo); }
	.rojo { color: var(--c-cancelado); }

	/* Propinas desglose */
	.propinas-desglose { margin-top: var(--sp-3); }
	.propinas-desglose h3 { font-size: var(--fs-16); margin-bottom: var(--sp-2); }
	.propinas-personas { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: var(--sp-3); }
	.propina-persona { padding: var(--sp-3) !important; }
	.pp-cabecera { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--sp-2); }
	.pp-nombre { font-weight: 700; font-size: var(--fs-16); }
	.pp-neto { font: 700 var(--fs-24) var(--f-titulo); }
	.pp-detalle { font-size: var(--fs-12); color: var(--c-hoja); display: flex; gap: var(--sp-3); margin-bottom: var(--sp-2); }
	.pp-pedidos { font-size: var(--fs-13, 13px); border-top: 1px solid var(--c-linea); padding-top: var(--sp-2); }
	.pp-pedido { display: flex; justify-content: space-between; padding: 2px 0; }
	.propina-total { display: flex; justify-content: space-between; align-items: center; margin-top: var(--sp-3); padding: var(--sp-2) var(--sp-3); background: var(--c-arena); border-radius: var(--r-md); font-size: var(--fs-16); }

	/* Top productos */
	.col-top { max-height: 340px; overflow-y: auto; }
	.col-top h2 { margin-bottom: var(--sp-2); }
	.top-lista { display: grid; gap: 2px; }
	.top-fila {
		display: flex; align-items: center; gap: var(--sp-2);
		padding: var(--sp-1) var(--sp-2); border-radius: var(--r-sm);
		font-size: var(--fs-14);
	}
	.es-top { background: var(--c-arena); font-weight: 600; }
	.top-num { width: 20px; text-align: center; font-weight: 700; color: var(--c-hoja); font-size: var(--fs-12); }
	.es-top .top-num { color: var(--c-bosque); }
	.top-nombre { flex: 1; }
	.top-cant { font-weight: 700; color: var(--c-bosque); min-width: 28px; text-align: right; }

	/* Gastos e ingresos */
	.gi-resumen-cards { display: flex; gap: var(--sp-3); margin-bottom: var(--sp-3); flex-wrap: wrap; }
	.gi-card { display: flex; flex-direction: column; gap: 2px; padding: var(--sp-2) var(--sp-4); background: var(--c-arena); border-radius: var(--r-md); min-width: 140px; }
	.gi-label { font-size: var(--fs-12); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--c-hoja); }
	.gi-card strong { font: 700 var(--fs-20) var(--f-titulo); }
	.gi-tabla { width: 100%; }

	/* Form movimiento */
	.form-mov { display: flex; gap: var(--sp-3); flex-wrap: wrap; align-items: center; margin-top: var(--sp-3); }
	.form-mov select, .form-mov input { flex: 1; min-width: 140px; }
	.form-mov .btn { flex: none; }

	/* Movimientos */
	h2 { margin-bottom: var(--sp-2); }
	.auto-txt { font-size: var(--fs-14); color: var(--c-hoja); font-weight: 400; }
	.mov-header { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
	.filtro-persona { padding: 4px 10px; border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte); font-size: var(--fs-14); }
	.col-quien { font-weight: 600; font-size: var(--fs-13, 13px); color: var(--c-hoja-fuerte); }
	.btn-del { border: 0; background: none; color: var(--c-cancelado); font-size: var(--fs-14); cursor: pointer; opacity: 0.5; padding: 2px 6px; }
	.btn-del:hover { opacity: 1; }
	.chip-tipo { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 600; }
	.chip-tipo.entrada { background: var(--c-listo-bg); color: var(--c-listo); }
	.chip-tipo.salida { background: var(--c-cancelado-bg); color: var(--c-cancelado); }
	.nueva { background: var(--c-listo-bg); }

	/* Responsive */
	@media (max-width: 900px) {
		.kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.kpi-saldo { grid-column: 1 / -1; }
		.fila-principal { grid-template-columns: 1fr; }
		.col-top { max-height: none; }
	}
	@media (max-width: 600px) {
		.kpis { grid-template-columns: 1fr; }
		.form-mov { flex-direction: column; gap: var(--sp-2); }
		.form-mov select, .form-mov input { min-width: 0; width: 100%; }
		.form-mov .btn { width: 100%; }
		.panel { overflow-x: auto; }
		table { min-width: 520px; font-size: var(--fs-13, 13px); }
	}
</style>
