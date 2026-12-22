<script lang="ts">
	import { page } from '$app/state';
	const noExiste = $derived(page.status === 404);
</script>

<svelte:head><title>{noExiste ? 'Página no encontrada' : 'Algo salió mal'} | Atoyac Café</title><meta name="robots" content="noindex" /></svelte:head>

<section class="contenedor error">
	<img src="/img/logo.svg" alt="" width="72" height="72" />
	<h1>{noExiste ? 'No encontramos esta página' : 'Algo salió mal'}</h1>
	<p>{noExiste ? 'Puede que el enlace esté mal escrito o que la página ya no exista.' : 'Intenta de nuevo en un momento.'}</p>
	<div class="acciones">
		<a class="btn" href="/">Ir al inicio</a>
		<a class="btn sec" href="/menu">Ver menú</a>
		<a class="btn sec" href="/kiosco">Pedir en línea</a>
	</div>
</section>

<style>
	.error { display: grid; justify-items: center; gap: var(--sp-3); padding-block: var(--sp-8, 64px); text-align: center; }
	h1 { font-size: var(--fs-32, 32px); margin: 0; }
	p { margin: 0; color: var(--c-texto-suave); }
	.acciones { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--sp-3); margin-top: var(--sp-3); }
</style>
