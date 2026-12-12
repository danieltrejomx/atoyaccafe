<script lang="ts">
	import Icono from './Icono.svelte';

	let visible = $state(true);
</script>

{#if visible}
	<aside class="popup" aria-label="Aviso">
		<p>Popup de prueba</p>
		<button type="button" aria-label="Cerrar aviso" onclick={() => (visible = false)}>
			<Icono nombre="cerrar" />
		</button>
	</aside>
{/if}

<style>
	.popup { position: fixed; right: var(--sp-5); bottom: var(--sp-5); z-index: var(--z-barra); display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-1) var(--sp-1) var(--sp-1) var(--sp-4); background: var(--c-blanco); color: var(--c-texto); border: 1px solid var(--c-linea); border-radius: var(--r-md); box-shadow: var(--sh-2); animation: entrar var(--dur-3) var(--ease-salida); }
	p { margin: 0; font-size: var(--fs-14); font-weight: 600; }
	button { display: inline-flex; align-items: center; justify-content: center; width: var(--toque); height: var(--toque); border: 0; border-radius: var(--r-sm); background: none; color: var(--c-texto-suave); cursor: pointer; }
	button:hover { color: var(--c-texto); }
	button:focus-visible { outline: none; box-shadow: var(--foco); }
	@keyframes entrar { from { opacity: 0; transform: translateY(12px); } }
	@media (max-width: 760px) { .popup { right: var(--sp-4); bottom: var(--sp-4); } }
	@media (prefers-reduced-motion: reduce) { .popup { animation: none; } }
</style>
