<script lang="ts">
	import { onMount } from 'svelte';
	import { api, type CajaMov } from '$lib/api';
	import type { Pedido } from '$lib/types';
	import Icono from '$lib/portal/Icono.svelte';
	import { pesos } from '$lib/portal/acceso';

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

	const personas = $derived([...new Set(movimientos.map(m => m.usuario).filter(Boolean))] as string[]);
	const movsFiltrados = $derived(filtroUsuario === 'todos' ? movimientos : movimientos.filter(m => m.usuario === filtroUsuario));

	const TIPOS: { id: string; nombre: string; signo: '+' | '-' }[] = [
		{ id: 'venta_efectivo', nombre: 'Venta efectivo', signo: '+' },
		{ id: 'retiro', nombre: 'Retiro', signo: '-' },
		{ id: 'gasto', nombre: 'Gasto', signo: '-' },
		{ id: 'ajuste', nombre: 'Ajuste', signo: '+' }
	];

	const esEntrada = (t: string) => t === 'fondo_inicial' || t === 'venta_efectivo' || t === 'venta_tarjeta' || t === 'ajuste';
	const saldo = $derived(movimientos.reduce((acc, m) => acc + (esEntrada(m.tipo) ? m.monto : -m.monto), 0));
	const ventas = $derived(movimientos.filter(m => m.tipo === 'venta_efectivo' || m.tipo === 'venta_tarjeta').reduce((a, m) => a + m.monto, 0));
	const numVentas = $derived(movimientos.filter(m => m.tipo === 'venta_efectivo' || m.tipo === 'venta_tarjeta').length);
	const ventasTarjeta = $derived(movimientos.filter(m => m.tipo === 'venta_tarjeta').reduce((a, m) => a + m.monto, 0));
	const entradas = $derived(movimientos.filter(m => esEntrada(m.tipo)).reduce((a, m) => a + m.monto, 0));
	const salidas = $derived(movimientos.filter(m => !esEntrada(m.tipo)).reduce((a, m) => a + m.monto, 0));

	// Propina neta: propina - 2.5% comisión terminal
	const comisionTerminal = 0.025;
	const propinaNeta = $derived(Math.round(propinasDia * (1 - comisionTerminal)));

	const topProductos = $derived(() => {
		const pagados = pedidosDia.filter(p => p.pagoEstado === 'pagado' && p.estado !== 'cancelado');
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
			movimientos = await api.movimientosCaja();
			const pedidos = await api.pedidos({});
			pedidosDia = pedidos;
			propinasDia = pedidos.filter(p => p.pagoEstado === 'pagado' && p.estado !== 'cancelado').reduce((s, p) => s + (p.propina ?? 0), 0);
		} catch (e) { error = (e as Error).message; }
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
		} catch (e) { error = (e as Error).message; }
		enviando = false;
	}

	function hora(ts: number) {
		return new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' });
	}

	const nombreTipo = (t: string) => TIPOS.find(x => x.id === t)?.nombre ?? (t === 'fondo_inicial' ? 'Fondo inicial' : t === 'venta_tarjeta' ? 'Venta tarjeta' : t);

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
		cargar();
		// Auto-refresh cada 10 segundos para ver ventas nuevas
		intervalo = setInterval(cargar, 10_000);
		return () => clearInterval(intervalo);
	});
</script>

<div class="pagina">
	<h1>Caja del día</h1>

	<div class="resumen">
		<div class="panel tarjeta ventas-card">
			<p class="etiqueta">Ventas efectivo</p>
			<p class="gran verde">+{pesos(ventas - ventasTarjeta)}</p>
			<p class="sub">{movimientos.filter(m => m.tipo === 'venta_efectivo').length} pedidos</p>
		</div>
		<div class="panel tarjeta ventas-card">
			<p class="etiqueta">Ventas tarjeta</p>
			<p class="gran verde">+{pesos(ventasTarjeta)}</p>
			<p class="sub">{movimientos.filter(m => m.tipo === 'venta_tarjeta').length} pedidos</p>
		</div>
		<div class="panel tarjeta entrada">
			<p class="etiqueta">Total ventas</p>
			<p class="gran verde">+{pesos(ventas)}</p>
			<p class="sub">{numVentas} pedidos total</p>
		</div>
		<div class="panel tarjeta salida">
			<p class="etiqueta">Salidas</p>
			<p class="gran rojo">-{pesos(salidas)}</p>
		</div>
		{#if propinasDia > 0}
			<div class="panel tarjeta propina-card">
				<p class="etiqueta">💰 Tus propinas</p>
				<p class="gran verde">{pesos(propinaNeta)}</p>
				<p class="sub">Propina total: {pesos(propinasDia)}</p>
				<p class="sub">- Comisión terminal 2.5%: -{pesos(propinasDia - propinaNeta)}</p>
				<p class="sub" style="font-weight:600">Te llevas: {pesos(propinaNeta)}</p>
			</div>
		{/if}
		<div class="panel tarjeta saldo">
			<p class="etiqueta">Saldo en caja</p>
			<p class="gran">{pesos(saldo)}</p>
		</div>
	</div>

	{#if topProductos().length > 0}
		<div class="panel">
			<h2>Top productos del día</h2>
			<div class="top-grid">
				{#each topProductos() as [nombre, cantidad], i}
					<div class="top-item" class:top3={i < 3}>
						<span class="top-pos">{i + 1}</span>
						<span class="top-nombre">{nombre}</span>
						<span class="top-cant">{cantidad}</span>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="panel">
		<h2>Registrar movimiento</h2>
		<div class="form-mov">
			<select bind:value={tipo}>
				{#each TIPOS as t}<option value={t.id}>{t.signo} {t.nombre}</option>{/each}
			</select>
			<input type="number" bind:value={monto} placeholder="Monto $" min="1" />
			<input type="text" bind:value={concepto} placeholder="Concepto (opcional)" maxlength="200" />
			<button class="btn" disabled={enviando} onclick={registrar}>Registrar</button>
		</div>
		{#if error}<p class="error">{error}</p>{/if}
	</div>

	<div class="panel">
		<div class="mov-header">
			<h2>Movimientos de hoy <span class="auto-txt">(se actualiza solo)</span></h2>
			{#if personas.length > 1}
				<select class="filtro-persona" bind:value={filtroUsuario}>
					<option value="todos">Todos</option>
					{#each personas as p}<option value={p}>{p}</option>{/each}
				</select>
			{/if}
		</div>
		{#if movimientos.length === 0}
			<p class="vacio">Sin movimientos todavía.</p>
		{:else}
			<table>
				<thead><tr><th>Hora</th><th>Quién</th><th>Tipo</th><th>Concepto</th><th class="num">Monto</th><th></th></tr></thead>
				<tbody>
					{#each movsFiltrados as m (m.id)}
						<tr class:nueva={m.tipo === 'venta_efectivo'}>
							<td>{hora(m.creadoEn)}</td>
							<td>{m.usuario || '—'}</td>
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
	.resumen { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--sp-4); }
	.tarjeta { text-align: center; }
	.gran { font: 700 var(--fs-40) var(--f-titulo); margin: var(--sp-2) 0 0; }
	.sub { font-size: var(--fs-14); color: var(--c-hoja); margin-top: var(--sp-1); }
	.verde { color: var(--c-listo); }
	.rojo { color: var(--c-cancelado); }
	.form-mov { display: flex; gap: var(--sp-3); flex-wrap: wrap; align-items: center; margin-top: var(--sp-3); }
	.form-mov select, .form-mov input { flex: 1; min-width: 140px; }
	.form-mov .btn { flex: none; }
	h2 { margin-bottom: var(--sp-2); }
	.auto-txt { font-size: var(--fs-14); color: var(--c-hoja); font-weight: 400; }
	.btn-del { border: 0; background: none; color: var(--c-cancelado); font-size: var(--fs-14); cursor: pointer; opacity: 0.5; padding: 2px 6px; }
	.btn-del:hover { opacity: 1; }
	.chip-tipo { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 600; }
	.chip-tipo.entrada { background: var(--c-listo-bg); color: var(--c-listo); }
	.chip-tipo.salida { background: var(--c-cancelado-bg); color: var(--c-cancelado); }
	.nueva { background: var(--c-listo-bg); }
	@media (max-width: 900px) { .resumen { grid-template-columns: repeat(2, 1fr); } }
	.top-grid { display: grid; gap: var(--sp-1); margin-top: var(--sp-2); }
	.top-item { display: flex; align-items: center; gap: var(--sp-3); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); }
	.top3 { background: var(--c-arena); font-weight: 600; }
	.top-pos { width: 24px; text-align: center; font-weight: 700; color: var(--c-hoja); font-size: var(--fs-14); }
	.top3 .top-pos { color: var(--c-bosque); }
	.top-nombre { flex: 1; }
	.top-cant { font-weight: 700; font-size: var(--fs-18); color: var(--c-bosque); }
	.mov-header { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; }
	.filtro-persona { padding: 4px 10px; border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte); font-size: var(--fs-14); }
	@media (max-width: 600px) {
		.resumen { grid-template-columns: 1fr; }
		.gran { font-size: var(--fs-28, 28px); }
		.form-mov { flex-direction: column; gap: var(--sp-2); }
		.form-mov select, .form-mov input { min-width: 0; width: 100%; }
		.form-mov .btn { width: 100%; }
		/* Table scrolls horizontally */
		.panel { overflow-x: auto; }
		table { min-width: 480px; font-size: var(--fs-13, 13px); }
	}
</style>
