<script lang="ts">
	import { onMount } from 'svelte';
	import type { Pedido } from '$lib/types';
	import Boton from '$lib/ui/Boton.svelte';
	import { hablar } from '$lib/turnos/anuncios';

	const VIDEOS = ['/video/turno-listo.mp4', '/video/turno-listo-2.mp4'];
	let contador = Math.floor(Math.random() * VIDEOS.length);

	let { pedido, clabe, alTerminar }: { pedido: Pedido; clabe: string; alTerminar: () => void } = $props();
	let fase = $state<'video' | 'resultado'>('video');
	const videoSrc = VIDEOS[contador++ % VIDEOS.length];
	let videoEl: HTMLVideoElement;

	onMount(() => {
		if (!videoEl) return;
		// Intentar con sonido primero, si falla poner muted
		videoEl.muted = false;
		videoEl.play().catch(() => {
			videoEl.muted = true;
			videoEl.play().catch(() => {});
		});
	});

	function alTerminarVideo() {
		fase = 'resultado';
		const nombre = pedido.cliente || '';
		hablar(`${nombre}, tu turno es el ${pedido.turno}. En breve aparecerá en pantalla. Recuerda regresar cubiertos y platos a la ventanilla. Gracias.`);
	}

	function omitirVideo() {
		fase = 'resultado';
		const nombre = pedido.cliente || '';
		hablar(`${nombre}, tu turno es el ${pedido.turno}. Recuerda regresar cubiertos y platos a la ventanilla.`);
	}
</script>

<div class="turno">
	{#if fase === 'video'}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video bind:this={videoEl} src={videoSrc} playsinline onended={alTerminarVideo} class="video-celebra"></video>
		<div class="franja">
			<span class="ft-nombre">{pedido.cliente || ''}</span>
			<span class="ft-etq">TURNO</span>
			<span class="ft-num">{pedido.turno}</span>
		</div>
		<button class="btn-omitir" onclick={omitirVideo}>Omitir</button>
	{:else}
		<div class="resultado">
			<p class="res-nombre">{pedido.cliente || ''}</p>
			<p class="res-etq">Tu turno es el</p>
			<div class="res-num">{pedido.turno}</div>
			{#if pedido.pagoEstado === 'pendiente'}
				<p class="res-pago">Pasa a caja para pagar</p>
			{/if}
			<Boton variante="secundario" tamano="xl" onclick={alTerminar}>Terminar</Boton>
		</div>
	{/if}
</div>

<style>
	.turno { height: 100%; position: relative; overflow: hidden; background: #000; }

	/* === VIDEO === */
	.video-celebra { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; }
	.franja {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 24px;
		padding: 28px 40px;
		background: linear-gradient(180deg, rgba(31, 45, 36, 0.92) 0%, rgba(31, 45, 36, 0.6) 80%, transparent 100%);
		z-index: 1;
	}
	.ft-nombre {
		font: 600 var(--fs-32) var(--f-titulo);
		color: var(--c-menta-tv, #6ee7a0);
	}
	.ft-etq {
		font: 700 24px var(--f-titulo);
		letter-spacing: 0.12em;
		color: rgba(255,255,255,0.7);
		text-transform: uppercase;
	}
	.ft-num {
		font: 700 72px/1 var(--f-titulo);
		color: #fff;
		font-variant-numeric: tabular-nums;
		animation: entra var(--dur-3) var(--ease-rebote);
	}
	.btn-omitir {
		position: absolute;
		bottom: 24px;
		right: 24px;
		padding: 10px 28px;
		border: 0;
		border-radius: var(--r-pill);
		background: rgba(255,255,255,0.25);
		color: #fff;
		font: 600 var(--fs-16) var(--f-titulo);
		cursor: pointer;
		z-index: 2;
		backdrop-filter: blur(4px);
	}

	/* === RESULTADO === */
	.resultado {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--sp-3);
		background: var(--c-arena);
		text-align: center;
		padding: var(--sp-5);
	}
	.res-nombre {
		margin: 0;
		font: 700 var(--fs-56) var(--f-titulo);
		color: var(--c-hoja);
	}
	.res-etq {
		margin: 0;
		font: 600 var(--fs-32) var(--f-titulo);
		text-transform: uppercase;
		letter-spacing: var(--ls-etiqueta);
	}
	.res-num {
		font: 700 280px/1 var(--f-titulo);
		color: var(--c-hoja);
		font-variant-numeric: tabular-nums;
		animation: entra var(--dur-3) var(--ease-rebote);
	}
	.res-pago {
		margin: 0;
		font: 600 var(--fs-24) var(--f-texto);
		color: var(--c-texto-suave);
		margin-bottom: var(--sp-4);
	}

	@keyframes entra { from { transform: scale(0.7); opacity: 0; } }
</style>
