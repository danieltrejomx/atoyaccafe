<script lang="ts">
	import type { Pedido } from '$lib/types';
	import Boton from '$lib/ui/Boton.svelte';
	import { hablar } from '$lib/turnos/anuncios';

	const VIDEOS = ['/video/turno-listo.mp4', '/video/turno-listo-2.mp4'];
	let contador = Math.floor(Math.random() * VIDEOS.length);

	let { pedido, clabe, alTerminar }: { pedido: Pedido; clabe: string; alTerminar: () => void } = $props();
	let videoTerminado = $state(false);
	const videoSrc = VIDEOS[contador++ % VIDEOS.length];

	function alTerminarVideo() {
		videoTerminado = true;
		hablar('En breve tu turno aparecerá en pantalla. Recuerda regresar cubiertos y platos a la ventanilla. Gracias.');
	}
</script>

<div class="turno">
	<!-- svelte-ignore a11y_media_has_caption -->
	<video src={videoSrc} autoplay playsinline muted onended={alTerminarVideo} class="video-celebra"></video>
	<div class="franja">
		<span class="ft-etq">TU TURNO ES EL</span>
		<span class="ft-num">{pedido.turno}</span>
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
	.franja {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 20px;
		padding: 24px 40px;
		background: linear-gradient(180deg, rgba(31, 45, 36, 0.9) 0%, rgba(31, 45, 36, 0.6) 80%, transparent 100%);
		z-index: 1;
	}
	.ft-etq {
		font: 700 var(--fs-32) var(--f-titulo);
		letter-spacing: var(--ls-etiqueta);
		color: rgba(255,255,255,0.8);
		text-transform: uppercase;
	}
	.ft-num {
		font: 700 100px/1 var(--f-titulo);
		color: #fff;
		font-variant-numeric: tabular-nums;
		animation: entra var(--dur-3) var(--ease-rebote);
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
</style>
