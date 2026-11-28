<script lang="ts">
	import { onMount } from 'svelte';
	import type { Pedido } from '$lib/types';
	import Boton from '$lib/ui/Boton.svelte';
	import Teclado from './Teclado.svelte';
	import { hablar } from '$lib/turnos/anuncios';
	import { enviarTicket } from '$lib/kiosco/cliente';

	const VIDEOS = ['/video/turno-listo.mp4', '/video/turno-listo-2.mp4'];

	let { pedido, clabe, alTerminar }: { pedido: Pedido; clabe: string; alTerminar: () => void } = $props();
	let fase = $state<'video' | 'resultado'>('video');
	const videoSrc = VIDEOS[pedido.turno % VIDEOS.length];
	let videoEl: HTMLVideoElement;

	let tel = $state('');
	let enviando = $state(false);
	let enviado = $state(false);
	let errorTel = $state('');

	onMount(() => {
		if (!videoEl) return;
		videoEl.muted = false;
		videoEl.play().catch(() => {
			videoEl.muted = true;
			videoEl.play().catch(() => {});
		});
	});

	function alTerminarVideo() {
		fase = 'resultado';
		const nombre = pedido.cliente || '';
		hablar(`${nombre}, tu turno es el ${pedido.turno}. Gracias.`);
	}

	function omitirVideo() {
		fase = 'resultado';
		const nombre = pedido.cliente || '';
		hablar(`${nombre}, tu turno es el ${pedido.turno}. Gracias.`);
	}

	async function enviar() {
		enviando = true;
		errorTel = '';
		try {
			await enviarTicket(pedido.id, tel);
			enviado = true;
		} catch (e) {
			errorTel = (e as Error).message;
		} finally {
			enviando = false;
		}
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

			<div class="recibo">
				{#if enviado}
					<p class="enviado-ok">Recibo enviado</p>
				{:else}
					<p class="recibo-titulo">¿Te enviamos tu recibo por WhatsApp?</p>
					<output class:vacio={!tel}>{tel.replace(/(\d{2})(\d{4})?(\d{4})?/, (_, a, b, c) => [a, b, c].filter(Boolean).join(' ')) || 'Tu número a 10 dígitos'}</output>
					<Teclado bind:valor={tel} />
					{#if errorTel}<p class="error-tel">{errorTel}</p>{/if}
					<Boton tamano="lg" disabled={tel.length !== 10} cargando={enviando} onclick={enviar}>Enviar recibo</Boton>
				{/if}
			</div>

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
		gap: var(--sp-2);
		background: var(--c-arena);
		text-align: center;
		padding: var(--sp-4);
		overflow-y: auto;
	}
	.res-nombre {
		margin: 0;
		font: 700 var(--fs-40) var(--f-titulo);
		color: var(--c-hoja);
	}
	.res-etq {
		margin: 0;
		font: 600 var(--fs-24) var(--f-titulo);
		text-transform: uppercase;
		letter-spacing: var(--ls-etiqueta);
	}
	.res-num {
		font: 700 160px/1 var(--f-titulo);
		color: var(--c-hoja);
		font-variant-numeric: tabular-nums;
		animation: entra var(--dur-3) var(--ease-rebote);
	}
	.res-pago {
		margin: 0;
		font: 600 var(--fs-20) var(--f-texto);
		color: var(--c-texto-suave);
	}

	/* === RECIBO === */
	.recibo {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-2);
		margin: var(--sp-3) 0;
	}
	.recibo-titulo {
		margin: 0;
		font: 600 var(--fs-18) var(--f-titulo);
		color: var(--c-bosque);
	}
	output {
		font: 600 var(--fs-24) var(--f-titulo);
		font-variant-numeric: tabular-nums;
		color: var(--c-bosque);
		letter-spacing: 0.05em;
		min-width: 240px;
		text-align: center;
		height: 36px;
	}
	output.vacio {
		font-size: var(--fs-16);
		font-weight: 400;
		font-family: var(--f-texto);
		letter-spacing: 0;
		color: var(--c-texto-suave);
		line-height: 36px;
	}
	.error-tel { margin: 0; color: var(--c-peligro); font-weight: 600; font-size: var(--fs-14); }
	.enviado-ok { margin: 0; font: 600 var(--fs-20) var(--f-titulo); color: var(--c-hoja); }

	@keyframes entra { from { transform: scale(0.7); opacity: 0; } }
</style>
