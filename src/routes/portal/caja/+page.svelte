<script lang="ts">
	import { onMount } from 'svelte';
	import { api, type CajaMov } from '$lib/api';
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
	let eliminandoId = $state<number | null>(null);
	let pinAdmin = $state('');
	let errorEliminar = $state('');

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

	async function cargar() {
		try {
			movimientos = await api.movimientosCaja();
			const pedidos = await api.pedidos({});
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
		<h2>Movimientos de hoy <span class="auto-txt">(se actualiza solo)</span></h2>
		{#if movimientos.length === 0}
			<p class="vacio">Sin movimientos todavía.</p>
		{:else}
			<table>
				<thead><tr><th>Hora</th><th>Tipo</th><th>Concepto</th><th class="num">Monto</th><th></th></tr></thead>
				<tbody>
					{#each movimientos as m (m.id)}
						<tr class:nueva={m.tipo === 'venta_efectivo'}>
							<td>{hora(m.creadoEn)}</td>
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
