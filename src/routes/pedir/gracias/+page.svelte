<script lang="ts">
	import { page } from '$app/state';

	const pedidoId = $derived(page.url.searchParams.get('pedido'));
	const esError = $derived(page.url.searchParams.get('error'));
	const esPendiente = $derived(page.url.searchParams.get('pendiente'));
</script>

<svelte:head><title>Pedido | Atoyac Café</title></svelte:head>

<div class="gracias">
	<img src="/img/logo.svg" alt="Atoyac Café" />
	{#if esError}
		<h1>Pago no completado</h1>
		<p>Tu pago no se pudo procesar. Intenta de nuevo o paga en caja.</p>
		<a href="/pedir" class="btn">Volver al menú</a>
	{:else if esPendiente}
		<h1>Pago pendiente</h1>
		<p>Tu pago está siendo procesado. Te avisaremos cuando esté listo.</p>
		<p class="pedido-num">Pedido #{pedidoId}</p>
	{:else}
		<h1>¡Pago exitoso!</h1>
		<p>Tu pedido está en preparación. Te llamaremos cuando esté listo.</p>
		<p class="pedido-num">Pedido #{pedidoId}</p>
		<p class="gracias-msg">Gracias por tu compra</p>
	{/if}
</div>

<style>
	:global(body) { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
	.gracias { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center; padding: 24px; background: #f5f0e8; }
	.gracias img { width: 80px; }
	.gracias h1 { font-size: 28px; color: #2e7d32; margin: 0; }
	.gracias p { margin: 0; font-size: 18px; color: #666; }
	.pedido-num { font: 700 32px system-ui; color: #2e7d32; }
	.gracias-msg { font-size: 16px !important; color: #999 !important; }
	.btn { display: inline-block; padding: 14px 28px; background: #2e7d32; color: #fff; border-radius: 12px; font: 700 16px system-ui; text-decoration: none; margin-top: 8px; }
</style>
