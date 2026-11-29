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
	}: { error: string; ocupado: boolean; onpagar: (m: PagoMetodo, cliente: string, paraLlevar: boolean, telefono: string, cupon?: string) => void; onvolver: () => void } = $props();

	let cliente = $state('');
	let telefono = $state('');
	let paraLlevar = $state(false);
	let mostrarCupon = $state(false);
	let cupon = $state('');
	const metodos: { id: PagoMetodo; nombre: string; icono: NombreIcono }[] = [
		{ id: 'efectivo', nombre: 'Efectivo', icono: 'efectivo' },
		{ id: 'tarjeta', nombre: 'Tarjeta', icono: 'tarjeta' }
	];
</script>

<div class="pago">
	<!-- Resumen del pedido -->
	<div class="resumen">
		<div class="res-header">
			<Boton variante="quieto" tamano="lg" icono="flecha-izq" onclick={onvolver}>Agregar más</Boton>
			<strong class="res-total">Total: ${carrito.total}</strong>
		</div>
		<ul class="res-lista">
			{#each carrito.lineas as l (l.clave)}
				<li>
					<span class="res-cant">{l.cantidad}×</span>
					<span class="res-nombre">{l.producto.nombre}{l.opciones.length ? ` (${l.opciones.map((o) => o.nombre).join(', ')})` : ''}</span>
					<span class="res-precio">${precioUnit(l) * l.cantidad}</span>
				</li>
			{/each}
		</ul>
	</div>

	<!-- Contenido central -->
	<div class="centro">
		<!-- Comer aquí / Para llevar -->
		<div class="donde" role="radiogroup" aria-label="Dónde lo comes">
			<button role="radio" aria-checked={!paraLlevar} class:on={!paraLlevar} onclick={() => (paraLlevar = false)}>Comer aquí</button>
			<button role="radio" aria-checked={paraLlevar} class:on={paraLlevar} onclick={() => (paraLlevar = true)}>Para llevar</button>
		</div>

		<!-- Nombre -->
		<label class="nombre-label">
			<span>¿A nombre de quién? <small>(opcional)</small></span>
			<input class="nombre-input" bind:value={cliente} maxlength="60" autocomplete="off" placeholder="Escribe tu nombre" />
		</label>

		<!-- Teléfono para recibo -->
		<label class="tel-label">
			<span>WhatsApp para tu recibo <small>(opcional)</small></span>
			<input class="tel-input" bind:value={telefono} maxlength="10" autocomplete="off" placeholder="10 dígitos" inputmode="numeric" />
		</label>

		<!-- Pago -->
		<h2>¿Cómo quieres pagar?</h2>
		{#if error}<p class="error" role="alert"><Icono nombre="alerta" tam={20} /> {error}</p>{/if}
		<div class="metodos">
			{#each metodos as m (m.id)}
				<button class="metodo" disabled={ocupado} onclick={() => onpagar(m.id, cliente.trim(), paraLlevar, telefono.trim())}>
					<Icono nombre={m.icono} tam={36} />
					<span>{m.nombre}</span>
				</button>
			{/each}
		</div>

		<!-- Cupón -->
		{#if mostrarCupon}
			<div class="cupon-zona">
				<label>
					<span>Clave de dueño</span>
					<input bind:value={cupon} maxlength="30" autocomplete="off" placeholder="Ingresa tu clave" />
				</label>
				<Boton tamano="lg" disabled={!cupon.trim() || ocupado} onclick={() => onpagar('efectivo', cliente.trim(), paraLlevar, telefono.trim(), cupon.trim())}>Aplicar cupón</Boton>
			</div>
		{:else}
			<button class="link-cupon" onclick={() => (mostrarCupon = true)}>Tengo un cupón</button>
		{/if}
	</div>
</div>

<style>
	.pago { display: flex; flex-direction: column; height: 100%; background: var(--c-arena); overflow: hidden; }

	/* Resumen del pedido */
	.resumen {
		background: var(--c-papel);
		border-bottom: 1px solid var(--c-linea);
		flex-shrink: 0;
		padding: var(--sp-2) var(--sp-4);
	}
	.res-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.res-total { font: 700 var(--fs-24) var(--f-titulo); font-variant-numeric: tabular-nums; color: var(--c-bosque); }
	.res-lista {
		list-style: none;
		margin: var(--sp-2) 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.res-lista li {
		display: flex;
		align-items: baseline;
		gap: var(--sp-2);
		font-size: var(--fs-14);
	}
	.res-cant { font-weight: 700; color: var(--c-bosque); min-width: 24px; }
	.res-nombre { flex: 1; color: var(--c-texto); }
	.res-precio { font: 600 var(--fs-14) var(--f-titulo); font-variant-numeric: tabular-nums; color: var(--c-texto-suave); }

	/* Contenido central */
	.centro {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--sp-3);
		padding: var(--sp-3) var(--sp-5);
		overflow-y: auto;
	}

	/* Comer aquí / Para llevar */
	.donde { display: flex; gap: var(--sp-2); width: 100%; max-width: 400px; }
	.donde button { flex: 1; min-height: 48px; border-radius: var(--r-pill); border: 1.5px solid var(--c-linea-fuerte); background: var(--c-blanco); font: 600 var(--fs-16) var(--f-titulo); cursor: pointer; }
	.donde button.on { background: var(--c-hoja-fuerte); border-color: var(--c-hoja-fuerte); color: #fff; }

	/* Nombre */
	.nombre-label { display: grid; gap: var(--sp-1); font: 600 var(--fs-16) var(--f-titulo); width: 100%; max-width: 400px; text-align: center; }
	.nombre-input { height: 56px; font-size: var(--fs-24) !important; text-align: center; border: 2.5px solid var(--c-hoja-fuerte); border-radius: var(--r-md); padding: 0 var(--sp-4); font-family: var(--f-texto); background: var(--c-blanco); }
	.nombre-input::placeholder { color: var(--c-texto-suave); font-size: var(--fs-16); }
	.nombre-input:focus-visible { outline: none; box-shadow: var(--foco); }

	/* Pago */
	h2 { margin: 0; font: 600 var(--fs-20) var(--f-titulo); }
	.error { margin: 0; display: flex; gap: var(--sp-2); align-items: center; color: var(--c-peligro); font-weight: 600; }
	.metodos { display: flex; gap: var(--sp-3); }
	.metodo { width: 140px; height: 100px; border: 0; border-radius: var(--r-lg); background: var(--c-blanco); box-shadow: var(--sh-1); color: var(--c-bosque); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-1); font: 600 var(--fs-16) var(--f-titulo); cursor: pointer; touch-action: manipulation; transition: transform var(--dur-1); }
	.metodo:active { transform: scale(0.97); }
	.metodo:disabled { opacity: 0.45; }

	/* Teléfono */
	.tel-label { display: grid; gap: var(--sp-1); font: 600 var(--fs-14) var(--f-titulo); width: 100%; max-width: 400px; text-align: center; }
	.tel-label small { font-weight: 400; color: var(--c-texto-suave); }
	.tel-input { height: 48px; font-size: var(--fs-20) !important; text-align: center; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); padding: 0 var(--sp-4); font-family: var(--f-texto); background: var(--c-blanco); font-variant-numeric: tabular-nums; letter-spacing: 0.05em; }
	.tel-input:focus-visible { outline: none; box-shadow: var(--foco); }

	/* Cupón */
	.link-cupon { border: 0; background: none; color: var(--c-texto-suave); font: 400 var(--fs-14) var(--f-texto); text-decoration: underline; cursor: pointer; }
	.cupon-zona { display: flex; gap: var(--sp-3); align-items: flex-end; width: 100%; max-width: 400px; }
	.cupon-zona label { flex: 1; display: grid; gap: var(--sp-1); font: 600 var(--fs-14) var(--f-texto); }
	.cupon-zona input { height: 44px; border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte); padding: 0 var(--sp-3); font: 400 var(--fs-16) var(--f-texto); background: var(--c-blanco); }
	.cupon-zona input:focus-visible { outline: none; box-shadow: var(--foco); }

	button:focus-visible { outline: none; box-shadow: var(--foco); }
</style>
