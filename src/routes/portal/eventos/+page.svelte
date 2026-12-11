<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '$lib/api';
	import { pesos } from '$lib/portal/acceso';
	import type { Pedido } from '$lib/types';

	let pedidos = $state<Pedido[]>([]);
	let cargando = $state(true);

	// Agrupar por evento
	const eventos = $derived(() => {
		const eventoPedidos = pedidos.filter(p => p.notas?.startsWith('Evento:') && p.estado !== 'cancelado');
		const grupos = new Map<string, Pedido[]>();
		for (const p of eventoPedidos) {
			const nombre = p.notas!.split('·')[0].replace('Evento:', '').trim();
			const lista = grupos.get(nombre) ?? [];
			lista.push(p);
			grupos.set(nombre, lista);
		}
		return [...grupos.entries()].map(([nombre, peds]) => {
			// Conteo de productos
			const conteo = new Map<string, { cantidad: number; notas: string[] }>();
			for (const p of peds) {
				for (const item of p.items) {
					const actual = conteo.get(item.nombre) ?? { cantidad: 0, notas: [] };
					actual.cantidad += item.cantidad;
					conteo.set(item.nombre, actual);
				}
				// Notas del pedido (sin el prefijo "Evento: X")
				const partes = (p.notas || '').split('·').slice(1).join('·').trim();
				if (partes) {
					const cliente = p.cliente || 'Sin nombre';
					conteo.get([...conteo.keys()].pop()!)?.notas.push(`${cliente}: ${partes}`);
				}
			}
			const productos = [...conteo.entries()].map(([nombre, d]) => ({ nombre, ...d })).sort((a, b) => b.cantidad - a.cantidad);
			const total = peds.reduce((s, p) => s + p.total, 0);
			return { nombre, pedidos: peds, productos, total, personas: peds.length };
		});
	});

	onMount(async () => {
		try {
			pedidos = await api.pedidos({});
		} catch {}
		cargando = false;
	});
</script>

<div class="pagina">
	<h1>Eventos del día</h1>
	{#if cargando}
		<p>Cargando...</p>
	{:else if eventos().length === 0}
		<p class="vacio">No hay preórdenes de eventos hoy.</p>
	{:else}
		{#each eventos() as ev}
			<div class="evento-card">
				<div class="ev-header">
					<h2>{ev.nombre}</h2>
					<span class="ev-meta">{ev.personas} personas · {pesos(ev.total)}</span>
				</div>

				<h3>Resumen de productos</h3>
				<table>
					<thead><tr><th>Producto</th><th class="num">Cantidad</th></tr></thead>
					<tbody>
						{#each ev.productos as prod}
							<tr>
								<td>
									<strong>{prod.nombre}</strong>
									{#each prod.notas as nota}
										<div class="nota-item">{nota}</div>
									{/each}
								</td>
								<td class="num"><strong>{prod.cantidad}</strong></td>
							</tr>
						{/each}
					</tbody>
				</table>

				<h3>Pedidos individuales</h3>
				{#each ev.pedidos as p}
					<div class="pedido-individual">
						<strong>{p.cliente || 'Sin nombre'}</strong>
						<span class="pedido-items">
							{p.items.map(i => `${i.cantidad}× ${i.nombre}`).join(', ')}
						</span>
						{#if p.notas}
							{@const nota = p.notas.split('·').slice(1).join('·').trim()}
							{#if nota}<span class="pedido-nota">{nota}</span>{/if}
						{/if}
					</div>
				{/each}
			</div>
		{/each}
	{/if}
</div>

<style>
	h1 { margin-bottom: 16px; }
	h3 { margin: 16px 0 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--c-hoja); }
	.vacio { color: var(--c-texto-suave); }
	.evento-card { background: var(--c-papel); border: 1.5px solid var(--c-linea); border-radius: var(--r-lg); padding: var(--sp-4); margin-bottom: var(--sp-4); }
	.ev-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--sp-2); }
	.ev-header h2 { margin: 0; font-size: var(--fs-20); }
	.ev-meta { font: 600 var(--fs-14) var(--f-titulo); color: var(--c-bosque); }
	table { width: 100%; border-collapse: collapse; }
	th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid var(--c-linea); }
	.num { text-align: right; }
	.nota-item { font-size: 12px; color: var(--c-texto-suave); margin-top: 2px; font-style: italic; }
	.pedido-individual { padding: 8px 0; border-bottom: 1px solid var(--c-linea); display: flex; flex-direction: column; gap: 2px; }
	.pedido-individual:last-child { border-bottom: none; }
	.pedido-items { font-size: 14px; color: var(--c-texto-suave); }
	.pedido-nota { font-size: 12px; color: var(--c-hoja-fuerte); font-style: italic; background: var(--c-arena); padding: 4px 8px; border-radius: var(--r-sm); margin-top: 2px; display: inline-block; }
</style>
