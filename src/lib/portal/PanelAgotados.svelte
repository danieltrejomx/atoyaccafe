<script lang="ts">
	// Lista del menú para marcar lo que se acabó: lo agotado sigue visible pero nadie puede pedirlo.
	import { onMount } from 'svelte';
	import { api } from '$lib/api';
	import type { Producto } from '$lib/types';

	let productos = $state<Producto[] | null>(null);
	let error = $state('');
	let guardando = $state<number | null>(null);

	onMount(() => {
		api.productos(true).then((r) => (productos = r.filter((p) => p.activo)), (e) => (error = e.message));
	});

	const porCategoria = $derived(Object.entries(Object.groupBy(productos ?? [], (p) => p.categoria)));

	async function cambiar(p: Producto) {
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

{#if error}<p class="error" role="alert">{error}</p>{/if}
{#if !productos}
	<p>Cargando…</p>
{:else}
	{#each porCategoria as [cat, lista] (cat)}
		<h3>{cat}</h3>
		<ul>
			{#each lista ?? [] as p (p.id)}
				<li class:agotado={!p.disponible}>
					<span>{p.nombre}</span>
					<button class="btn {p.disponible ? 'sec' : ''} chico" disabled={guardando === p.id} onclick={() => cambiar(p)}>
						{p.disponible ? 'Marcar agotado' : 'Ya hay · habilitar'}
					</button>
				</li>
			{/each}
		</ul>
	{/each}
{/if}

<style>
	h3 { margin: var(--sp-4) 0 var(--sp-2); font: 600 var(--fs-14) var(--f-titulo); letter-spacing: var(--ls-etiqueta); text-transform: uppercase; color: var(--c-hoja); }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sp-2); }
	li { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md, 8px); background: var(--c-blanco, #fff); }
	li.agotado { background: #fdecea; }
	li.agotado span { text-decoration: line-through; color: #b3261e; }
	.error { color: #b3261e; }
</style>
