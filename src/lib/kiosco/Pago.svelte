<script lang="ts">
	import { carrito, precioUnit } from './carrito.svelte';
	import type { PagoMetodo } from '$lib/types';
	import Boton from '$lib/ui/Boton.svelte';
	import Icono, { type NombreIcono } from '$lib/ui/Icono.svelte';

	let {
		error,
		ocupado,
		onpagar,
		onvolver
	}: { error: string; ocupado: boolean; onpagar: (m: PagoMetodo, cliente: string, paraLlevar: boolean, cupon?: string) => void; onvolver: () => void } = $props();

	let cliente = $state('');
	let paraLlevar = $state(false);
	let mostrarCupon = $state(false);
	let cupon = $state('');
	const metodos: { id: PagoMetodo; nombre: string; icono: NombreIcono }[] = [
		{ id: 'efectivo', nombre: 'Efectivo', icono: 'efectivo' },
		{ id: 'tarjeta', nombre: 'Tarjeta', icono: 'tarjeta' }
	];
</script>

<div class="pago">
	<div class="pago-header">
		<Boton variante="quieto" tamano="lg" icono="flecha-izq" onclick={onvolver}>Volver</Boton>
		<div class="resumen-inline">
			{#each carrito.lineas as l (l.clave)}
				<span class="item-inline">{l.cantidad}× {l.producto.nombre}</span>
			{/each}
		</div>
		<strong class="total-inline">${carrito.total}</strong>
	</div>
	<section>
		<div class="fila-superior">
			<div class="donde" role="radiogroup" aria-label="Dónde lo comes">
				<button role="radio" aria-checked={!paraLlevar} class:on={!paraLlevar} onclick={() => (paraLlevar = false)}>Comer aquí</button>
				<button role="radio" aria-checked={paraLlevar} class:on={paraLlevar} onclick={() => (paraLlevar = true)}>Para llevar</button>
			</div>
			<label class="nombre-label">
				<span>¿A nombre de quién?</span>
				<input class="nombre-input" bind:value={cliente} maxlength="60" autocomplete="off" placeholder="Escribe tu nombre" required />
			</label>
		</div>
		<h2>¿Cómo quieres pagar?</h2>
		{#if error}<p class="error" role="alert"><Icono nombre="alerta" tam={20} /> {error}</p>{/if}
		<div class="metodos">
			{#each metodos as m (m.id)}
				<button class="metodo" disabled={ocupado || !cliente.trim()} onclick={() => onpagar(m.id, cliente.trim(), paraLlevar)}>
					<Icono nombre={m.icono} tam={48} />
					<span>{m.nombre}</span>
				</button>
			{/each}
		</div>
		{#if mostrarCupon}
			<div class="cupon-zona">
				<label>
					<span>Clave de dueño</span>
					<input bind:value={cupon} maxlength="30" autocomplete="off" placeholder="Ingresa tu clave" />
				</label>
				<Boton tamano="lg" disabled={!cupon.trim() || !cliente.trim() || ocupado} onclick={() => onpagar('efectivo', cliente.trim(), paraLlevar, cupon.trim())}>Aplicar cupón</Boton>
			</div>
		{:else}
			<button class="link-cupon" onclick={() => (mostrarCupon = true)}>Tengo un cupón</button>
		{/if}
	</section>
</div>

<style>
	.pago { display: flex; flex-direction: column; height: 100%; background: var(--c-arena); }
	.pago-header { display: flex; align-items: center; gap: var(--sp-3); padding: var(--sp-3) var(--sp-5); background: var(--c-papel); border-bottom: 1px solid var(--c-linea); }
	.resumen-inline { display: flex; flex-wrap: wrap; gap: var(--sp-2); flex: 1; }
	.item-inline { font: 400 var(--fs-14) var(--f-texto); color: var(--c-texto-suave); background: var(--c-arena); padding: 4px 12px; border-radius: var(--r-pill); }
	.total-inline { font: 700 var(--fs-32) var(--f-titulo); font-variant-numeric: tabular-nums; color: var(--c-bosque); }
	h2 { margin: 0; font: 600 var(--fs-24) var(--f-titulo); }
	section { padding: var(--sp-4) var(--sp-5); display: flex; flex-direction: column; gap: var(--sp-4); justify-content: center; flex: 1; }
	.fila-superior { display: grid; grid-template-columns: auto 1fr; gap: var(--sp-4); align-items: end; }
	.donde { display: flex; gap: var(--sp-2); }
	.donde button { flex: 1; min-height: var(--toque-kiosco); border-radius: var(--r-pill); border: 1.5px solid var(--c-linea-fuerte); background: var(--c-blanco); font: 600 var(--fs-18) var(--f-titulo); cursor: pointer; }
	.donde button.on { background: var(--c-hoja-fuerte); border-color: var(--c-hoja-fuerte); color: #fff; }
	label { display: grid; gap: var(--sp-2); font: 600 var(--fs-16) var(--f-texto); }
	small { font-weight: 400; color: var(--c-texto-suave); }
	input { height: var(--toque-kiosco); border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte); padding: 0 var(--sp-4); font: 400 var(--fs-20) var(--f-texto); background: var(--c-blanco); user-select: text; }
	input:focus-visible { outline: none; box-shadow: var(--foco); }
	.error { margin: 0; display: flex; gap: var(--sp-2); align-items: center; color: var(--c-peligro); font-weight: 600; }
	.metodos { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--sp-3); max-width: 500px; }
	.metodo { height: 120px; border: 0; border-radius: var(--r-lg); background: var(--c-blanco); box-shadow: var(--sh-1); color: var(--c-bosque); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-2); font: 600 var(--fs-20) var(--f-titulo); cursor: pointer; touch-action: manipulation; transition: transform var(--dur-1); }
	.metodo:active { transform: scale(0.97); }
	.metodo:disabled { opacity: 0.45; }
	button:focus-visible { outline: none; box-shadow: var(--foco); }
	.nombre-label { font: 600 var(--fs-18) var(--f-titulo); }
	.nombre-input { height: 60px !important; font-size: var(--fs-24) !important; text-align: center; border: 2.5px solid var(--c-hoja-fuerte) !important; }
	.nombre-input::placeholder { color: var(--c-texto-suave); font-size: var(--fs-18); }
	.link-cupon { border: 0; background: none; color: var(--c-texto-suave); font: 400 var(--fs-16) var(--f-texto); text-decoration: underline; cursor: pointer; align-self: center; }
	.cupon-zona { display: flex; gap: var(--sp-3); align-items: flex-end; }
	.cupon-zona label { flex: 1; }
</style>
