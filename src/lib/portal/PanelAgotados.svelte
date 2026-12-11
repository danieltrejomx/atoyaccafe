<script lang="ts">
	// Mismo diseño que el kiosco: tocar un producto lo marca agotado; tocarlo otra vez lo habilita.
	import { onMount } from 'svelte';
	import { api } from '$lib/api';
	import { CATEGORIAS, type Producto } from '$lib/types';
	import RielCategorias from '$lib/ui/RielCategorias.svelte';
	import TarjetaProducto from '$lib/ui/TarjetaProducto.svelte';
	import Icono from './Icono.svelte';

	let { oncerrar }: { oncerrar: () => void } = $props();

	let productos = $state<Producto[] | null>(null);
	let categoria = $state<string>(CATEGORIAS[0]);
	let error = $state('');
	let guardando = $state<number | null>(null);

	onMount(() => {
		api.productos(true).then((r) => (productos = r.filter((p) => p.activo)), (e) => (error = e.message));
	});

	const visibles = $derived((productos ?? []).filter((p) => p.categoria === categoria));
	const nAgotados = $derived((productos ?? []).filter((p) => !p.disponible).length);

	async function cambiar(p: Producto) {
		if (guardando) return;
		guardando = p.id;
		error = '';
		try {
			const nuevo = await api.marcarAgotado(p.id, p.disponible);
			productos = productos!.map((x) => (x.id === p.id ? nuevo : x));
		} catch (e) {
			error = (e as Error).message;
		} finally {
			guardando = null;
		}
	}
</script>

<div class="menu" role="dialog" aria-modal="true" aria-label="Agotados">
	<nav>
		<img src="/img/logo.svg" alt="Atoyac Café" />
		<RielCategorias categorias={CATEGORIAS} activa={categoria} oncambiar={(c) => (categoria = c)} />
	</nav>
	<section>
		<header>
			<div>
				<h1>¿Qué se acabó hoy?</h1>
				<p>Toca un producto para marcarlo agotado. Tócalo otra vez cuando vuelva a haber.{#if nAgotados} <strong>{nAgotados} agotado{nAgotados === 1 ? '' : 's'}.</strong>{/if}</p>
			</div>
			<button class="cerrar" onclick={oncerrar} aria-label="Cerrar"><Icono nombre="x" /></button>
		</header>
		{#if error}<p class="error" role="alert">{error}</p>{/if}
		{#if !productos}
			<p>Cargando…</p>
		{:else}
			<h2>{categoria}</h2>
			<div class="rejilla">
				{#each visibles as p (p.id)}
					<div class="celda" class:ocupado={guardando === p.id}><TarjetaProducto producto={p} tocarAgotado onelegir={cambiar} /></div>
				{:else}
					<p>No hay productos en esta categoría.</p>
				{/each}
			</div>
		{/if}
	</section>
</div>

<style>
	/* Copia del layout del kiosco (src/routes/kiosco/+page.svelte) */
	.menu { position: fixed; inset: 0; z-index: 50; display: grid; grid-template-columns: 232px 1fr; background: var(--c-blanco); }
	nav { display: flex; flex-direction: column; align-items: center; gap: var(--sp-6); padding: var(--sp-6) var(--sp-3); background: var(--c-arena); overflow-y: auto; }
	nav img { width: 72px; }
	nav :global(.riel) { margin: auto 0; }
	section { padding: var(--sp-6); overflow-y: auto; }
	header { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--sp-4); margin-bottom: var(--sp-4); }
	h1 { margin: 0; font: 600 var(--fs-24) var(--f-titulo); color: var(--c-bosque); }
	header p { margin: var(--sp-1) 0 0; color: var(--c-texto-suave); }
	header strong { color: #b3261e; }
	h2 { margin: 0 0 var(--sp-5); font: 600 var(--fs-40) var(--f-titulo); }
	.cerrar { flex: none; width: 48px; height: 48px; border-radius: 50%; border: 1px solid var(--c-linea); background: var(--c-blanco); cursor: pointer; display: grid; place-items: center; }
	.rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--sp-5); padding-bottom: var(--sp-6); }
	.celda { display: contents; }
	.ocupado > :global(*) { opacity: 0.5; pointer-events: none; }
	.error { color: #b3261e; }
	@media (max-width: 760px) {
		.menu { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
		nav { flex-direction: row; padding: var(--sp-2); gap: var(--sp-2); overflow-x: auto; }
		nav img { display: none; }
		section { padding: var(--sp-4); }
		.rejilla { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--sp-3); }
	}
</style>
