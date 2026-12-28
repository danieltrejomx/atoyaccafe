<script lang="ts">
	import Cactus from './Cactus.svelte';
	import Escribe from './Escribe.svelte';

	/** onir: categoría a la que hay que saltar ('' = ver la carta desde arriba). */
	let { manana, onir }: { manana: boolean; onir: (categoria: string) => void } = $props();

	type Chip = { t: string; c: string; e: string };
	const lineas: { texto: string; chips: Chip[] }[] = manana
		? [
				{ texto: '¡Hola, bienvenido a Atoyac!', chips: [] },
				{ texto: 'Tenemos desayunos para ti:', chips: [
					{ t: 'Chilaquiles', c: 'Chilaquiles', e: '🌶️' },
					{ t: 'Molletes', c: 'Molletes', e: '🥖' },
					{ t: 'Huevos al gusto', c: 'Huevos', e: '🍳' }
				] },
				{ texto: 'También tenemos cafés y paquetes con café incluido.', chips: [
					{ t: 'Cafés', c: 'Café caliente', e: '☕' },
					{ t: 'Paquetes', c: 'Paquetes', e: '🎁' }
				] },
				{ texto: '¿O prefieres ver la carta completa?', chips: [] }
			]
		: [
				{ texto: '¡Hola, bienvenido a Atoyac!', chips: [] },
				{ texto: 'Hoy tenemos comida rica para ti:', chips: [
					{ t: 'Paquetes de comida', c: 'Paquetes', e: '🎁' },
					{ t: 'Chilaquiles', c: 'Chilaquiles', e: '🌶️' },
					{ t: 'Quesadillas', c: 'Quesadillas', e: '🫓' },
					{ t: 'Asados', c: 'Asados', e: '🍗' }
				] },
				{ texto: 'También tenemos cafés, bebidas frías y postres.', chips: [
					{ t: 'Cafés', c: 'Café caliente', e: '☕' },
					{ t: 'Bebidas frías', c: 'Bebidas frías', e: '🧋' },
					{ t: 'Postres', c: 'Postres', e: '🍰' }
				] },
				{ texto: '¿O prefieres ver la carta completa?', chips: [] }
			];

	let visibles = $state(0); // líneas que ya empezaron
	let listas = $state(0); // líneas ya escritas
	let todo = $derived(listas >= lineas.length);

	$effect(() => {
		const t = setTimeout(() => (visibles = 1), 900); // primero entra el cactus
		return () => clearTimeout(t);
	});

	function terminoLinea(i: number) {
		listas = Math.max(listas, i + 1);
		const espera = lineas[i].chips.length ? 650 : 350;
		setTimeout(() => (visibles = Math.max(visibles, Math.min(lineas.length, i + 2))), espera);
	}
</script>

<div class="bienvenida">
	<button class="saltar" onclick={() => onir('')}>Ir a la carta</button>
	<div class="cactus"><Cactus tam={128} /></div>
	<div class="globo" aria-live="polite">
		{#each lineas.slice(0, visibles) as l, i (i)}
			<p class:titulo={i === 0}><Escribe texto={l.texto} alTerminar={() => terminoLinea(i)} /></p>
			{#if l.chips.length && listas > i}
				<div class="chips">
					{#each l.chips as ch, j (ch.t)}
						<button class="chip" style:--j={j} onclick={() => onir(ch.c)}><span>{ch.e}</span>{ch.t}</button>
					{/each}
				</div>
			{/if}
		{/each}
		{#if todo}
			<button class="carta" onclick={() => onir('')}>📖 Ver la carta completa</button>
		{/if}
	</div>
</div>

<style>
	.bienvenida {
		position: fixed;
		inset: 0;
		z-index: 50;
		background: radial-gradient(circle at 20% 90%, #e7efd9 0%, #f7f3ea 55%);
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		padding: 24px 18px 28px;
		overflow-y: auto;
		font-family: var(--f-texto);
		color: #25331f;
	}
	.saltar { position: absolute; top: 14px; right: 14px; border: 0; background: rgba(63, 79, 36, 0.08); color: #3f4f24; font: 600 14px var(--f-titulo); padding: 10px 16px; border-radius: 999px; cursor: pointer; }
	.cactus { animation: asoma 0.9s cubic-bezier(0.2, 1.4, 0.4, 1) both; margin-left: -6px; }
	@keyframes asoma { from { transform: translateX(-160px) rotate(-12deg); opacity: 0; } }
	.globo {
		position: relative;
		background: #fff;
		border-radius: 24px;
		border-top-left-radius: 6px;
		padding: 20px 20px 22px;
		box-shadow: 0 10px 40px rgba(37, 51, 31, 0.12);
		margin-top: 10px;
		animation: globo 0.4s 0.7s ease-out both;
		min-height: 120px;
	}
	.globo::before { content: ''; position: absolute; top: -12px; left: 34px; border: 12px solid transparent; border-bottom-color: #fff; border-top: 0; }
	@keyframes globo { from { opacity: 0; transform: scale(0.9); transform-origin: 30px 0; } }
	p { margin: 0 0 10px; font: 500 19px/1.4 var(--f-titulo); }
	p.titulo { font: 700 26px/1.2 var(--f-titulo); color: #3f4f24; margin-bottom: 14px; }
	.chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 4px 0 16px; }
	.chip {
		display: inline-flex; align-items: center; gap: 8px;
		border: 1.5px solid #3f4f24; background: #fff; color: #3f4f24;
		font: 600 17px var(--f-titulo); padding: 12px 18px; border-radius: 999px; cursor: pointer;
		animation: pop 0.35s cubic-bezier(0.2, 1.4, 0.4, 1) both; animation-delay: calc(var(--j) * 120ms);
		touch-action: manipulation;
	}
	.chip span { font-size: 22px; }
	.chip:active { background: #3f4f24; color: #fff; }
	@keyframes pop { from { opacity: 0; transform: scale(0.6); } }
	.carta {
		width: 100%; margin-top: 8px; border: 0; background: #3f4f24; color: #fff;
		font: 700 19px var(--f-titulo); padding: 18px; border-radius: 18px; cursor: pointer;
		animation: pop 0.4s cubic-bezier(0.2, 1.4, 0.4, 1) both; touch-action: manipulation;
	}
	@media (min-width: 700px) { .bienvenida { padding: 40px max(24px, calc(50vw - 300px)); } }
</style>
