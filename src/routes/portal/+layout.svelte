<script lang="ts">
	import '$lib/portal/portal.css';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { NAV, pesos } from '$lib/portal/acceso';
	import { api, type TurnoCaja } from '$lib/api';
	import Icono from '$lib/portal/Icono.svelte';

	let { data, children } = $props();
	const items = $derived(data.usuario ? NAV.filter((n) => n.roles.includes(data.usuario!.rol)) : []);

	let turno = $state<TurnoCaja | null>(null);
	let cargandoTurno = $state(true);
	let cajaInicial = $state('');
	let cajaCierre = $state('');
	let errorTurno = $state('');
	let cerrando = $state(false);
	let enviando = $state(false);

	const esCajaOAdmin = $derived(data.usuario?.rol === 'admin' || data.usuario?.rol === 'caja');
	const turnoAjeno = $derived(turno && data.usuario && turno.usuarioId !== data.usuario.id);

	onMount(async () => {
		if (!data.usuario) { cargandoTurno = false; return; }
		try {
			const r = await api.turnoActivo();
			turno = r.turno;
		} catch { /* sin turno */ }
		cargandoTurno = false;
	});

	async function abrirTurno() {
		const val = parseInt(cajaInicial);
		if (isNaN(val) || val < 0) { errorTurno = 'Ingresa un monto válido.'; return; }
		enviando = true;
		errorTurno = '';
		try {
			const r = await api.abrirTurno(val);
			turno = r.turno;
		} catch (e) {
			errorTurno = (e as Error).message;
		}
		enviando = false;
	}

	async function cerrarTurnoYSalir() {
		const val = parseInt(cajaCierre);
		if (isNaN(val) || val < 0) { errorTurno = 'Ingresa el monto de cierre.'; return; }
		enviando = true;
		errorTurno = '';
		try {
			await api.cerrarTurno(val);
		} catch (e) {
			errorTurno = (e as Error).message;
			enviando = false;
			return;
		}
		salirSinCerrar();
	}

	async function cerrarTurnoAjeno() {
		const val = parseInt(cajaCierre);
		if (isNaN(val) || val < 0) { errorTurno = 'Ingresa el monto de cierre.'; return; }
		enviando = true;
		errorTurno = '';
		try {
			await api.cerrarTurno(val);
			turno = null;
			cajaCierre = '';
		} catch (e) {
			errorTurno = (e as Error).message;
		}
		enviando = false;
	}

	function salirSinCerrar() {
		window.location.href = '/api/logout';
	}
</script>

<svelte:head><title>Portal | Atoyac Café</title></svelte:head>

<div class="portal">
	{#if data.usuario}
		<nav>
			<strong class="marca">Atoyac</strong>
			{#each items as n}
				<a href={n.href} aria-current={page.url.pathname.replace(/\/$/, '') === n.href ? 'page' : undefined}>{n.texto}</a>
			{/each}
			{#if turno}
				<span class="turno-info">Turno: {turno.nombre} · Caja inicial: {pesos(turno.cajaInicial)}</span>
			{/if}
			<span class="yo">{data.usuario.nombre}</span>
			{#if esCajaOAdmin && turno}
				<button class="btn quieto chico cerrar-btn" onclick={() => (cerrando = true)}>
					<Icono nombre="salir" /> Cerrar turno
				</button>
			{:else}
				<button class="btn quieto chico cerrar-btn" onclick={salirSinCerrar}>
					<Icono nombre="salir" /> Salir
				</button>
			{/if}
		</nav>

		{#if cargandoTurno}
			<main class="centro-turno"><p>Cargando...</p></main>
		{:else if turnoAjeno && esCajaOAdmin}
			<!-- Hay un turno abierto de otra persona -->
			<main class="centro-turno">
				<div class="tarjeta turno-card">
					<h1>Turno abierto</h1>
					<p class="suave">Hay un turno abierto de <strong>{turno?.nombre}</strong>. ¿Quieres cerrarlo para abrir el tuyo?</p>
					<label class="campo">Caja de cierre de {turno?.nombre} ($)
						<input type="number" bind:value={cajaCierre} placeholder="0" min="0" autofocus
							onkeydown={(e) => e.key === 'Enter' && cerrarTurnoAjeno()} />
					</label>
					{#if errorTurno}<p class="error">{errorTurno}</p>{/if}
					<button class="btn lg" onclick={cerrarTurnoAjeno} disabled={enviando}>{enviando ? 'Cerrando…' : `Cerrar turno de ${turno?.nombre}`}</button>
				</div>
			</main>
		{:else if !turno && esCajaOAdmin}
			<!-- Pedir caja inicial para abrir turno -->
			<main class="centro-turno">
				<div class="tarjeta turno-card">
					<h1>Abrir turno</h1>
					<p class="suave">Hola, {data.usuario.nombre}. Ingresa el monto de caja inicial para comenzar tu turno.</p>
					<label class="campo">Caja inicial ($)
						<input type="number" bind:value={cajaInicial} placeholder="0" min="0" autofocus
							onkeydown={(e) => e.key === 'Enter' && abrirTurno()} />
					</label>
					{#if errorTurno}<p class="error">{errorTurno}</p>{/if}
					<button class="btn lg" onclick={abrirTurno} disabled={enviando}>{enviando ? 'Abriendo…' : 'Abrir turno'}</button>
				</div>
			</main>
		{:else}
			{@render children()}
		{/if}
	{:else}
		{@render children()}
	{/if}
</div>

<!-- Modal cerrar turno -->
{#if cerrando}
	<div class="modal-fondo" role="presentation" onclick={(e) => e.target === e.currentTarget && (cerrando = false)}>
		<div class="modal turno-card" role="dialog" aria-modal="true" aria-label="Cerrar turno">
			<h2>Cerrar turno</h2>
			<p class="suave">Turno de {turno?.nombre}. Caja inicial: {pesos(turno?.cajaInicial ?? 0)}</p>
			<label class="campo">Caja de cierre ($)
				<input type="number" bind:value={cajaCierre} placeholder="0" min="0" autofocus
					onkeydown={(e) => e.key === 'Enter' && cerrarTurnoYSalir()} />
			</label>
			{#if errorTurno}<p class="error">{errorTurno}</p>{/if}
			<div class="turno-btns">
				<button class="btn lg" onclick={cerrarTurnoYSalir} disabled={enviando}>{enviando ? 'Cerrando…' : 'Cerrar turno y salir'}</button>
				<button class="btn sec" onclick={() => (cerrando = false)}>Cancelar</button>
			</div>
		</div>
	</div>
{/if}

<style>
	nav { display: flex; align-items: center; gap: var(--sp-4); padding: var(--sp-2) var(--sp-5); background: var(--c-bosque); color: var(--c-texto-inverso); position: sticky; top: 0; z-index: var(--z-barra); flex-wrap: wrap; }
	.marca { font: 700 var(--fs-20) var(--f-titulo); margin-right: var(--sp-3); }
	a { color: var(--c-menta-tv); text-decoration: none; font: 600 var(--fs-16) var(--f-titulo); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-pill); }
	a[aria-current] { color: var(--c-bosque); background: var(--c-papel); }
	a:focus-visible { outline: none; box-shadow: var(--foco); }
	.yo { margin-left: auto; color: var(--c-menta-tv); font-size: var(--fs-14); }
	.turno-info { color: var(--c-maiz); font-size: var(--fs-14); font-weight: 600; }
	.cerrar-btn { color: var(--c-menta-tv) !important; margin-left: var(--sp-2); }
	nav :global(.btn.quieto) { color: var(--c-menta-tv); }

	@media (max-width: 600px) {
		nav { gap: 0; padding: 0; flex-wrap: wrap; }
		.marca { padding: var(--sp-2) var(--sp-3); font-size: var(--fs-16); flex-shrink: 0; }
		.yo { margin-left: auto; padding-right: var(--sp-3); font-size: var(--fs-12); }
		.turno-info { display: none; }
		.cerrar-btn { padding: var(--sp-2) var(--sp-3) !important; font-size: var(--fs-12) !important; white-space: nowrap; }
		nav a { font-size: var(--fs-12); padding: var(--sp-2) var(--sp-2); white-space: nowrap; }
	}

	.centro-turno { display: grid; place-content: center; min-height: calc(100dvh - 52px); padding: var(--sp-5); }
	.turno-card { display: grid; gap: var(--sp-4); padding: var(--sp-6); max-width: 400px; text-align: center; }
	.turno-card h1, .turno-card h2 { font-size: var(--fs-24); }
	.campo { display: grid; gap: var(--sp-1); font-weight: 600; font-size: var(--fs-14); text-align: left; }
	.campo input { font: inherit; font-weight: 400; font-size: var(--fs-20); min-height: var(--toque); padding: 10px 14px; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); background: var(--c-papel); color: inherit; text-align: center; }
	.error { color: var(--c-cancelado); font-weight: 600; font-size: var(--fs-14); }
	.turno-btns { display: grid; gap: var(--sp-2); }
</style>
