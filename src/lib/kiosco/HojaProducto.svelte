<script lang="ts">
	import { esBebida, type Opcion, type Producto } from '$lib/types';
	import Boton from '$lib/ui/Boton.svelte';
	import Icono from '$lib/ui/Icono.svelte';

	let {
		producto,
		onagregar,
		oncerrar
	}: { producto: Producto | null; onagregar: (p: Producto, o: Opcion[], cantidad: number, notas: string) => void; oncerrar: () => void } = $props();

	let dlg: HTMLDialogElement;
	let elegidas = $state<number[]>([]);
	let cantidad = $state(1);
	let quitados = $state<string[]>([]);

	/** Ingredientes principales por categoría */
	const INGREDIENTES: Record<string, string[]> = {
		'Ensaladas': ['Lechuga', 'Espinaca', 'Zanahoria', 'Pepino', 'Jitomate cherry', 'Arándanos', 'Nuez', 'Crutones', 'Parmesano', 'Semillas de girasol'],
		'Chilaquiles': ['Totopos', 'Salsa verde', 'Crema', 'Queso', 'Cebolla', 'Aguacate'],
		'Molletes': ['Bolillo', 'Frijoles', 'Queso manchego', 'Pico de gallo'],
		'Sándwiches': ['Mayonesa', 'Lechuga', 'Pepino', 'Jitomate', 'Aros de cebolla', 'Queso manchego', 'Panela', 'Aguacate', 'Jalapeños aparte'],
		'Quesadillas': ['Tortilla de maíz', 'Queso Oaxaca', 'Ensalada al lado'],
		'Asados': ['Frijoles', 'Lechuga', 'Jitomate', 'Tortillas'],
		'Huevos': ['Frijoles', 'Pico de gallo'],
		'Fruta': ['Fruta de temporada', 'Yogur', 'Granola', 'Blueberries', 'Miel'],
	};
	const EMOJI: Record<string, string> = {
		'Lechuga': '🥬', 'Espinaca': '🌿', 'Zanahoria': '🥕', 'Pepino': '🥒', 'Jitomate cherry': '🍅', 'Jitomate': '🍅', 'Arándanos': '🫐', 'Nuez': '🌰',
		'Crutones': '🍞', 'Parmesano': '🧀', 'Semillas de girasol': '🌻', 'Totopos': '🌽', 'Salsa verde': '🌶️', 'Crema': '🥛', 'Queso': '🧀',
		'Cebolla': '🧅', 'Aros de cebolla': '🧅', 'Aguacate': '🥑', 'Bolillo': '🥖', 'Frijoles': '🫘', 'Queso manchego': '🧀', 'Pico de gallo': '🍅',
		'Mayonesa': '🥚', 'Panela': '🧀', 'Jalapeños aparte': '🌶️', 'Tortilla de maíz': '🫓', 'Queso Oaxaca': '🧀', 'Ensalada al lado': '🥗',
		'Tortillas': '🫓', 'Fruta de temporada': '🍎', 'Yogur': '🥣', 'Granola': '🥣', 'Blueberries': '🫐', 'Miel': '🍯'
	};

	const ingredientes = $derived(INGREDIENTES[producto?.categoria ?? ''] ?? []);
	const notasTexto = $derived(quitados.length ? 'Sin ' + quitados.join(', ') : '');

	const grupos = $derived.by(() => {
		const m = new Map<string, Opcion[]>();
		for (const o of producto?.opciones ?? []) m.set(o.grupo, [...(m.get(o.grupo) ?? []), o]);
		return [...m];
	});
	const extras = $derived((producto?.opciones ?? []).filter((o) => elegidas.includes(o.id)));
	const total = $derived(((producto?.precio ?? 0) + extras.reduce((s, o) => s + o.precioExtra, 0)) * cantidad);

	$effect(() => {
		cantidad = 1;
		quitados = [];
		elegidas = grupos.flatMap(([, ops]) => (ops[0].tipo === 'unica' ? [(ops.find((o) => o.porDefecto) ?? ops[0]).id] : ops.filter((o) => o.porDefecto).map((o) => o.id)));
		if (producto && !dlg.open) dlg.showModal();
		else if (!producto && dlg.open) dlg.close();
	});

	function toggleIngrediente(ing: string) {
		quitados = quitados.includes(ing) ? quitados.filter(i => i !== ing) : [...quitados, ing];
	}

	function elegir(o: Opcion, ops: Opcion[]) {
		if (o.tipo === 'unica') elegidas = [...elegidas.filter((id) => !ops.some((x) => x.id === id)), o.id];
		else elegidas = elegidas.includes(o.id) ? elegidas.filter((id) => id !== o.id) : [...elegidas, o.id];
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dlg} onclick={(e) => e.target === dlg && oncerrar()} onclose={oncerrar} aria-label={producto?.nombre}>
	{#if producto}
		<button class="cerrar" aria-label="Cerrar" onclick={oncerrar}><Icono nombre="cerrar" /></button>
		<div class="cuerpo">
			<div class="foto">
				{#if producto.foto}<img src={producto.foto} alt="" />{:else}<Icono nombre={esBebida(producto.categoria) ? 'taza' : 'cubiertos'} tam={48} />{/if}
			</div>
			<div class="datos">
				<h2>{producto.nombre}</h2>
				{#if !ingredientes.length || producto.categoria === 'Paquetes'}<p>{producto.descripcion}</p>{/if}
				{#each grupos as [grupo, ops] (grupo)}
					<fieldset>
						<legend>{grupo}</legend>
						{#if ops[0].tipo === 'unica'}
							<div class="pildoras">
								{#each ops as o (o.id)}
									<button role="radio" aria-checked={elegidas.includes(o.id)} class:on={elegidas.includes(o.id)} onclick={() => elegir(o, ops)}>
										{o.nombre}{o.precioExtra ? ` +$${o.precioExtra}` : ''}
									</button>
								{/each}
							</div>
						{:else}
							{#each ops as o (o.id)}
								<button role="checkbox" aria-checked={elegidas.includes(o.id)} class="fila" onclick={() => elegir(o, ops)}>
									<span class="caja" class:on={elegidas.includes(o.id)}>{#if elegidas.includes(o.id)}<Icono nombre="check" tam={20} />{/if}</span>
									<span>{o.nombre}</span>
									{#if o.precioExtra}<span class="px">+${o.precioExtra}</span>{/if}
								</button>
							{/each}
						{/if}
					</fieldset>
				{/each}
				{#if ingredientes.length}
					<fieldset>
						<legend>Lleva <small>(toca para quitar)</small></legend>
						<ul class="ingredientes">
							{#each ingredientes as ing (ing)}
								<li>
									<button role="checkbox" aria-checked={!quitados.includes(ing)} class="ing" class:quitado={quitados.includes(ing)} onclick={() => toggleIngrediente(ing)}>
										<span class="ing-e">{EMOJI[ing] ?? '•'}</span>
										<span class="ing-n">{ing}</span>
										<span class="ing-x">{quitados.includes(ing) ? 'Sin' : '✓'}</span>
									</button>
								</li>
							{/each}
						</ul>
					</fieldset>
				{/if}
			</div>
		</div>
		<footer>
			<div class="cont">
				<button aria-label="Menos" disabled={cantidad <= 1} onclick={() => cantidad--}><Icono nombre="menos" /></button>
				<output>{cantidad}</output>
				<button aria-label="Más" onclick={() => (cantidad = Math.min(50, cantidad + 1))}><Icono nombre="mas" /></button>
			</div>
			<Boton tamano="xl" onclick={() => (onagregar(producto, extras, cantidad, notasTexto), oncerrar())}><span class="ag-largo">Agregar al pedido</span><span class="ag-corto">Agregar</span> · ${total}</Boton>
		</footer>
	{/if}
</dialog>

<style>
	dialog {
		width: 720px;
		max-width: calc(100vw - 32px);
		max-height: calc(100dvh - 32px);
		margin: auto;
		padding: 0;
		border: 0;
		border-radius: var(--r-lg);
		background: var(--c-papel);
		color: var(--c-texto);
		box-shadow: var(--sh-3);
		overflow: hidden;
	}
	dialog[open] { display: flex; flex-direction: column; animation: sube var(--dur-3) var(--ease-salida); }
	dialog::backdrop { background: rgba(31, 45, 36, 0.4); }
	@keyframes sube { from { transform: translateY(24px); opacity: 0; } }
	button { border: 0; background: transparent; color: inherit; cursor: pointer; touch-action: manipulation; font-family: inherit; }
	button:focus-visible { outline: none; box-shadow: var(--foco); }
	.cerrar { position: absolute; top: var(--sp-3); right: var(--sp-3); width: var(--toque-kiosco); height: var(--toque-kiosco); border-radius: 50%; display: grid; place-items: center; z-index: 1; }
	.cuerpo { display: grid; grid-template-columns: 220px 1fr; gap: var(--sp-5); padding: var(--sp-6); overflow-y: auto; }
	.foto { width: 220px; height: 220px; border-radius: 50%; background: var(--c-arena); color: var(--c-salvia); display: grid; place-items: center; overflow: hidden; box-shadow: var(--sh-2); }
	.foto img { width: 100%; height: 100%; object-fit: cover; }
	h2 { margin: 0 var(--sp-7) var(--sp-2) 0; font: 600 var(--fs-32) var(--f-titulo); }
	p { margin: 0 0 var(--sp-4); color: var(--c-texto-suave); }
	fieldset { border: 0; padding: 0; margin: 0 0 var(--sp-4); }
	legend { padding: 0; margin-bottom: var(--sp-2); font: 600 var(--fs-14) var(--f-titulo); text-transform: uppercase; letter-spacing: var(--ls-etiqueta); color: var(--c-texto-suave); }
	.pildoras { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
	.pildoras button { min-height: var(--toque-kiosco); padding: 0 20px; border-radius: var(--r-pill); border: 1.5px solid var(--c-linea-fuerte); font: 600 var(--fs-16) var(--f-texto); }
	.pildoras button.on { background: var(--c-hoja-fuerte); border-color: var(--c-hoja-fuerte); color: #fff; }
	.fila { display: flex; align-items: center; gap: var(--sp-3); width: 100%; min-height: var(--toque-kiosco); text-align: left; font-size: var(--fs-16); }
	.caja { width: 32px; height: 32px; border-radius: var(--r-sm); border: 2px solid var(--c-linea-fuerte); display: grid; place-items: center; }
	.caja.on { background: var(--c-hoja-fuerte); border-color: var(--c-hoja-fuerte); color: #fff; }
	.px { margin-left: auto; font-weight: 600; font-variant-numeric: tabular-nums; }
	legend small { font-weight: 400; color: var(--c-texto-suave); text-transform: none; letter-spacing: 0; }
	.ingredientes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
	.ing { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 0 14px; border-radius: 14px; background: var(--c-arena); font: 500 var(--fs-16) var(--f-texto); text-align: left; transition: opacity 0.15s; }
	.ing-e { font-size: 22px; width: 28px; text-align: center; }
	.ing-n { flex: 1; }
	.ing-x { font: 700 var(--fs-14) var(--f-titulo); color: var(--c-hoja-fuerte); }
	.ing.quitado { opacity: 0.55; }
	.ing.quitado .ing-n { text-decoration: line-through; }
	.ing.quitado .ing-x { color: var(--c-cancelado); }
	footer { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-4); padding: var(--sp-4) var(--sp-6); border-top: 1px solid var(--c-linea); }
	.cont { display: flex; align-items: center; gap: var(--sp-2); }
	.cont button { width: var(--toque-kiosco); height: var(--toque-kiosco); border-radius: 50%; background: var(--c-arena); display: grid; place-items: center; }
	.cont button:disabled { opacity: 0.45; }
	output { min-width: 32px; text-align: center; font: 600 var(--fs-24) var(--f-titulo); font-variant-numeric: tabular-nums; }
	.ag-corto { display: none; }
	@media (max-width: 600px) {
		.ag-largo { display: none; }
		.ag-corto { display: inline; }
		footer :global(button:last-child) { flex: 1; white-space: nowrap; }
		dialog {
			width: 100%;
			max-width: 100%;
			max-height: 92dvh;
			margin: auto auto 0;
			border-radius: var(--r-lg) var(--r-lg) 0 0;
		}
		.cuerpo {
			grid-template-columns: 1fr;
			gap: var(--sp-3);
			padding: var(--sp-4) var(--sp-4) var(--sp-2);
		}
		.cuerpo { padding: 0 0 var(--sp-2); }
		.foto {
			width: 100%;
			height: 46dvh;
			border-radius: 0;
			box-shadow: none;
			background: linear-gradient(180deg, #fbfaf6, #efebe1);
		}
		.foto img { width: 40dvh; height: 40dvh; max-width: 88vw; max-height: 88vw; border-radius: 50%; box-shadow: 0 14px 40px rgba(0, 0, 0, 0.18); }
		.datos { padding: 0 var(--sp-4); }
		.cerrar { background: rgba(255, 255, 255, 0.9); box-shadow: var(--sh-1); }
		h2 { font-size: var(--fs-28, 28px); margin: var(--sp-2) 0 var(--sp-3); }
		p { font-size: var(--fs-14); margin-bottom: var(--sp-2); }
		.pildoras button { min-height: 40px; font-size: var(--fs-14); padding: 0 14px; }
		.fila { font-size: var(--fs-14); min-height: 40px; }
		.ing-pill { min-height: 36px; font-size: var(--fs-12); padding: 0 10px; }
		footer { padding: var(--sp-3) var(--sp-4); gap: var(--sp-3); }
		.cont button { width: 44px; height: 44px; }
		output { font-size: var(--fs-20); }
	}
</style>
