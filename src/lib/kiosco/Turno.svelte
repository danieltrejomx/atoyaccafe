<script lang="ts">
	import { onMount } from 'svelte';
	import type { Pedido } from '$lib/types';
	import Boton from '$lib/ui/Boton.svelte';
	import { hablar } from '$lib/turnos/anuncios';

	let { pedido, clabe, alTerminar }: { pedido: Pedido; clabe: string; alTerminar: () => void } = $props();
	let videoTerminado = $state(false);
	let videoEl: HTMLVideoElement;

	onMount(() => {
		if (!videoEl) return;
		videoEl.muted = false;
		videoEl.play().catch(() => {
			videoEl.muted = true;
			videoEl.play().catch(() => {});
		});

		// Detener el video a los 5 segundos y decir nombre + turno
		const onTime = () => {
			if (videoEl.currentTime >= 5) {
				videoEl.pause();
				videoEl.removeEventListener('timeupdate', onTime);
				videoTerminado = true;
				const nombre = pedido.cliente || '';
				hablar(`${nombre}, tu turno es el ${pedido.turno}. Gracias.`);
			}
		};
		videoEl.addEventListener('timeupdate', onTime);
	});
</script>

<div class="turno">
	<!-- svelte-ignore a11y_media_has_caption -->
	<video bind:this={videoEl} src="/video/turno-listo.mp4" playsinline onended={() => (videoTerminado = true)} class="video-celebra"></video>

	<!-- Nombre y turno siempre visible encima del video -->
	<div class="overlay-info">
		{#if pedido.cliente}<p class="ov-nombre">{pedido.cliente}</p>{/if}
		<p class="ov-etq">Tu turno es el</p>
		<div class="ov-num">{pedido.turno}</div>
		{#if pedido.pagoEstado === 'pendiente'}
			<p class="ov-pago">Pasa a caja para pagar</p>
		{/if}
	</div>

	{#if videoTerminado}
		<div class="boton-terminar">
			<Boton variante="secundario" tamano="xl" onclick={alTerminar}>Terminar</Boton>
		</div>
	{/if}
</div>

<style>
	.turno { height: 100%; position: relative; overflow: hidden; background: #000; }
	.video-celebra { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; }

	.overlay-info {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		z-index: 1;
		text-align: center;
		background: rgba(0, 0, 0, 0.4);
	}
	.ov-nombre {
		margin: 0;
		font: 700 var(--fs-40) var(--f-titulo);
		color: var(--c-menta-tv, #6ee7a0);
		text-shadow: 0 2px 8px rgba(0,0,0,0.5);
	}
	.ov-etq {
		margin: 0;
		font: 600 var(--fs-24) var(--f-titulo);
		color: rgba(255,255,255,0.9);
		text-transform: uppercase;
		letter-spacing: var(--ls-etiqueta);
		text-shadow: 0 2px 8px rgba(0,0,0,0.5);
	}
	.ov-num {
		font: 700 200px/1 var(--f-titulo);
		color: #fff;
		font-variant-numeric: tabular-nums;
		text-shadow: 0 4px 16px rgba(0,0,0,0.5);
		animation: entra var(--dur-3) var(--ease-rebote);
	}
	.ov-pago {
		margin: var(--sp-2) 0 0;
		font: 600 var(--fs-20) var(--f-texto);
		color: rgba(255,255,255,0.8);
		text-shadow: 0 2px 8px rgba(0,0,0,0.5);
	}

	.boton-terminar {
		position: absolute;
		bottom: 40px;
		left: 0;
		right: 0;
		display: flex;
		justify-content: center;
		z-index: 2;
	}

	@keyframes entra { from { transform: scale(0.7); opacity: 0; } }
	@media (max-width: 600px) {
		.ov-nombre { font-size: var(--fs-24); }
		.ov-etq { font-size: var(--fs-16); }
		.ov-num { font-size: 100px; line-height: 1; }
		.ov-pago { font-size: var(--fs-16); }
		.boton-terminar { bottom: 24px; }
	}
</style>
