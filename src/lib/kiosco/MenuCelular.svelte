<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { esBebida, type Producto } from '$lib/types';
	import Icono from '$lib/ui/Icono.svelte';

	/** Toda la carta en una sola hoja; el riel de arriba salta a cada sección. */
	let {
		productos,
		categorias,
		inicio = '',
		onelegir
	}: { productos: Producto[]; categorias: readonly string[]; inicio?: string; onelegir: (p: Producto) => void } = $props();

	const CON_DESCRIPCION = new Set(['Paquetes', 'Promos']);
	const secciones = $derived(categorias.map((c) => ({ c, ps: productos.filter((p) => p.categoria === c) })).filter((s) => s.ps.length));

	let activa = $state('');
	let riel: HTMLDivElement;
	let hoja: HTMLDivElement;
	let tocado = $state(false); // el riel deja de moverse solo cuando la persona lo toca
	let saltando = false;

	const idDe = (c: string) => 'sec-' + c.normalize('NFD').replace(/[^\w]/g, '');

	async function ir(c: string, suave = true) {
		const el = document.getElementById(idDe(c));
		if (!el) return;
		saltando = true;
		activa = c;
		hoja.scrollTo({ top: el.offsetTop - 62, behavior: suave ? 'smooth' : 'auto' });
		setTimeout(() => (saltando = false), 700);
		centrarChip(c);
	}

	function centrarChip(c: string) {
		const b = riel?.querySelector<HTMLElement>(`[data-c="${c}"]`);
		if (b && tocado) riel.scrollTo({ left: b.offsetLeft - riel.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' });
	}

	function alScroll() {
		if (saltando) return;
		let actual = secciones[0]?.c ?? '';
		for (const s of secciones) {
			const el = document.getElementById(idDe(s.c));
			if (el && el.offsetTop - 80 <= hoja.scrollTop) actual = s.c;
		}
		if (actual !== activa) { activa = actual; centrarChip(actual); }
	}

	// La bienvenida elige a dónde saltar (el menú ya está montado debajo)
	$effect(() => {
		const c = inicio;
		if (c) tick().then(() => ir(c, false));
	});

	onMount(() => {
		activa = secciones[0]?.c ?? '';
		// Riel: se desliza muy lento de un lado a otro para que se note que hay más
		let dir = 1;
		let pausa = 0;
		const id = setInterval(() => {
			if (tocado || !riel) return;
			if (pausa > 0) { pausa--; return; }
			const max = riel.scrollWidth - riel.clientWidth;
			if (max <= 0) return;
			riel.scrollLeft += dir * 0.6;
			if (riel.scrollLeft >= max - 1) { dir = -1; pausa = 60; }
			else if (riel.scrollLeft <= 0) { dir = 1; pausa = 60; }
		}, 30);
		return () => clearInterval(id);
	});
</script>

<div class="cel">
	<header>
		<img src="/img/logo.svg" alt="Atoyac Café" />
		<div class="riel" bind:this={riel} onpointerdown={() => (tocado = true)} ontouchstart={() => (tocado = true)} onwheel={() => (tocado = true)}>
			{#each secciones as s (s.c)}
				<button data-c={s.c} class:on={activa === s.c} onclick={() => ((tocado = true), ir(s.c))}>{s.c}</button>
			{/each}
		</div>
	</header>
	<div class="hoja" bind:this={hoja} onscroll={alScroll}>
		{#each secciones as s (s.c)}
			<section id={idDe(s.c)}>
				<h2>{s.c}</h2>
				{#each s.ps as p (p.id)}
					<button class="plato" class:agotado={!p.disponible} aria-disabled={!p.disponible} onclick={() => p.disponible && onelegir(p)}>
						<span class="foto">
							{#if p.foto}<img src={p.foto} alt="" loading="lazy" />{:else}<Icono nombre={esBebida(p.categoria) ? 'taza' : 'cubiertos'} tam={56} />{/if}
						</span>
						<span class="info">
							<span class="nombre">{p.nombre}</span>
							{#if CON_DESCRIPCION.has(p.categoria) && p.descripcion}<span class="desc">{p.descripcion}</span>{/if}
							<span class="pie">
								<span class="precio">${p.precio}</span>
								{#if p.disponible}<span class="mas">Agregar <Icono nombre="mas" tam={18} /></span>{:else}<span class="agot">Agotado por hoy</span>{/if}
							</span>
						</span>
					</button>
				{/each}
			</section>
		{/each}
		<p class="final">¿Alergias? Avísanos en el último paso de tu pedido.</p>
	</div>
</div>

<style>
	.cel { height: 100%; display: flex; flex-direction: column; background: #f7f3ea; }
	header { display: flex; align-items: center; gap: 10px; padding: 10px 0 10px 12px; background: #f7f3ea; box-shadow: 0 2px 10px rgba(37, 51, 31, 0.06); z-index: 2; }
	header img { width: 38px; flex: none; }
	.riel { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding-right: 12px; -webkit-overflow-scrolling: touch; }
	.riel::-webkit-scrollbar { display: none; }
	.riel button { flex: none; border: 0; background: #fff; color: #5b6650; font: 600 13px var(--f-titulo); text-transform: uppercase; letter-spacing: 0.06em; padding: 11px 15px; border-radius: 999px; cursor: pointer; touch-action: manipulation; transition: background 0.2s, color 0.2s; }
	.riel button.on { background: #3f4f24; color: #fff; }
	.hoja { flex: 1; overflow-y: auto; padding: 6px 14px 180px; scroll-behavior: auto; }
	section { padding-top: 14px; }
	h2 { margin: 8px 4px 12px; font: 400 30px Georgia, var(--f-titulo); color: #3f4f24; }
	.plato { width: 100%; display: flex; flex-direction: column; align-items: stretch; border: 0; padding: 0; margin-bottom: 16px; background: #fff; border-radius: 26px; overflow: hidden; box-shadow: 0 4px 18px rgba(37, 51, 31, 0.07); cursor: pointer; text-align: left; color: #25331f; touch-action: manipulation; }
	.plato:active { transform: scale(0.99); }
	.foto { height: 230px; display: grid; place-items: center; background: linear-gradient(180deg, #fbfaf6, #f1eee5); color: #9aa58c; }
	.foto img { height: 210px; width: 210px; object-fit: cover; border-radius: 50%; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12); }
	.info { display: flex; flex-direction: column; gap: 6px; padding: 14px 18px 18px; }
	.nombre { font: 600 22px/1.2 var(--f-titulo); }
	.desc { font-size: 15px; line-height: 1.4; color: #6b7462; }
	.pie { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; }
	.precio { font: 700 24px var(--f-titulo); color: #3f4f24; }
	.mas { display: inline-flex; align-items: center; gap: 6px; background: #3f4f24; color: #fff; font: 600 15px var(--f-titulo); padding: 10px 16px; border-radius: 999px; }
	.agotado { opacity: 0.55; }
	.agot { font: 600 14px var(--f-titulo); color: #a4493d; }
	.final { text-align: center; color: #8a927f; font-size: 14px; margin: 10px 0 0; }
	@media (min-width: 700px) { .hoja { padding-left: calc(50vw - 300px); padding-right: calc(50vw - 300px); } }
</style>
