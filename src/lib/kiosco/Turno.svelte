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
		const nombre = pedido.cliente || '';
		hablar(`${nombre}, tu turno es el ${pedido.turno}. En breve aparecerá en pantalla. Recuerda regresar cubiertos y platos a la ventanilla. Gracias.`);
	}
</script>

<div class="turno">
	<!-- svelte-ignore a11y_media_has_caption -->
	<video src={videoSrc} autoplay playsinline muted onended={alTerminarVideo} class="video-celebra"></video>
	{#if videoTerminado}
		<div class="boton-terminar">
			<Boton variante="secundario" tamano="xl" onclick={alTerminar}>Terminar</Boton>
		</div>
	{/if}
</div>

<style>
	.turno { height: 100%; position: relative; overflow: hidden; background: #000; }
	.video-celebra { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; }
	.boton-terminar {
		position: absolute;
		bottom: 40px;
		left: 0;
		right: 0;
		display: flex;
		justify-content: center;
		z-index: 2;
	}
</style>
