<script lang="ts">
	import type { PagoMetodo } from '$lib/types';
	import Teclado from './Teclado.svelte';
	import Icono from '$lib/ui/Icono.svelte';

	let {
		oncobrar,
		oncerrar
	}: { oncobrar: (monto: number, metodo: PagoMetodo, propina?: number, concepto?: string) => void; oncerrar: () => void } = $props();

	const MINIMO = 5;

	let montoStr = $state('');
	let concepto = $state('');
	let metodo = $state<PagoMetodo | null>(null);
	let opcionPropina = $state<'0' | '10' | '15' | '20' | 'otra'>('0');
	let otraCantidad = $state('');

	const monto = $derived(parseInt(montoStr || '0', 10));
	const propinaCalculada = $derived(
		opcionPropina === '0' ? 0
		: opcionPropina === 'otra' ? Math.max(0, parseInt(otraCantidad || '0', 10))
		: Math.round(monto * parseInt(opcionPropina) / 100)
	);
	const totalConPropina = $derived(monto + propinaCalculada);
	const valido = $derived(monto >= MINIMO && metodo !== null);
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="velo" role="dialog" aria-modal="true" aria-labelledby="cl-titulo" onkeydown={(e) => e.key === 'Escape' && oncerrar()}>
	<div class="modal">
		<div class="modal-cabeza">
			<h2 id="cl-titulo">Cobro libre</h2>
			<button class="cerrar" aria-label="Cerrar" onclick={oncerrar}><Icono nombre="cerrar" tam={24} /></button>
		</div>

		<div class="display">
			<span class="signo">$</span>
			<span class="monto">{montoStr || '0'}</span>
		</div>

		<input
			class="concepto"
			type="text"
			bind:value={concepto}
			placeholder="¿Qué compró? (opcional)"
			maxlength="80"
		/>

		<Teclado bind:valor={montoStr} max={6} />

		{#if monto > 0 && monto < MINIMO}
			<p class="aviso" role="alert">El mínimo es $5 (límite de la terminal)</p>
		{/if}

		<div class="metodos" role="radiogroup" aria-label="Forma de pago">
			<button
				class="metodo"
				class:metodo-on={metodo === 'efectivo'}
				role="radio"
				aria-checked={metodo === 'efectivo'}
				onclick={() => (metodo = 'efectivo')}
			>
				<Icono nombre="efectivo" tam={32} />
				<span>Efectivo</span>
			</button>
			<button
				class="metodo"
				class:metodo-on={metodo === 'tarjeta'}
				role="radio"
				aria-checked={metodo === 'tarjeta'}
				onclick={() => (metodo = 'tarjeta')}
			>
				<Icono nombre="tarjeta" tam={32} />
				<span>Tarjeta</span>
			</button>
		</div>

		{#if metodo === 'tarjeta' && monto >= MINIMO}
			<div class="propina-bloque">
				<p class="propina-label">¿Propina?</p>
				<div class="propina-opciones">
					{#each [['0', 'Sin propina'], ['10', '10%'], ['15', '15%'], ['20', '20%'], ['otra', 'Otra']] as [val, label]}
						<button class="propina-btn" class:propina-on={opcionPropina === val} onclick={() => (opcionPropina = val as typeof opcionPropina)}>{label}</button>
					{/each}
				</div>
				{#if opcionPropina === 'otra'}
					<input class="propina-input" type="number" bind:value={otraCantidad} placeholder="Monto propina" min="0" inputmode="numeric" />
				{/if}
				{#if propinaCalculada > 0}
					<p class="propina-resumen">Propina: ${propinaCalculada} · Total: ${totalConPropina}</p>
				{/if}
			</div>
		{/if}

		<button class="cobrar" disabled={!valido} onclick={() => valido && oncobrar(monto, metodo!, propinaCalculada || undefined, concepto.trim() || undefined)}>
			Cobrar · {monto > 0 ? `$${metodo === 'tarjeta' && propinaCalculada ? totalConPropina : monto}` : '—'}
		</button>
	</div>
</div>

<style>
	.velo {
		position: fixed;
		inset: 0;
		background: rgba(31, 45, 36, 0.6);
		display: grid;
		place-items: center;
		z-index: var(--z-aviso);
	}
	.modal {
		background: var(--c-papel);
		border-radius: var(--r-lg);
		padding: var(--sp-6);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-4);
		width: min(400px, calc(100vw - var(--sp-6)));
		box-shadow: var(--sh-3);
	}
	.modal-cabeza {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	h2 {
		margin: 0;
		font: 600 var(--fs-28) var(--f-titulo);
		color: var(--c-bosque);
	}
	.cerrar {
		width: 40px;
		height: 40px;
		border: 0;
		border-radius: 50%;
		background: var(--c-arena);
		color: var(--c-texto);
		display: grid;
		place-items: center;
		cursor: pointer;
		touch-action: manipulation;
	}
	.cerrar:active { background: var(--c-linea-fuerte); }
	.cerrar:focus-visible { outline: none; box-shadow: var(--foco); }

	.display {
		display: flex;
		align-items: baseline;
		gap: var(--sp-2);
		min-width: 200px;
		justify-content: center;
		background: var(--c-arena);
		border-radius: var(--r-md);
		padding: var(--sp-3) var(--sp-5);
	}
	.signo {
		font: 600 var(--fs-40) var(--f-titulo);
		color: var(--c-texto-suave);
	}
	.monto {
		font: 700 var(--fs-56) var(--f-titulo);
		font-variant-numeric: tabular-nums;
		color: var(--c-bosque);
		min-width: 2ch;
		text-align: right;
	}

	.concepto {
		width: 100%;
		height: 44px;
		border: 1.5px solid var(--c-linea-fuerte);
		border-radius: var(--r-md);
		padding: 0 var(--sp-3);
		font: 400 var(--fs-16) var(--f-titulo);
		color: var(--c-texto);
		background: var(--c-blanco);
		text-align: center;
	}
	.concepto::placeholder { color: var(--c-texto-suave); opacity: 0.6; }
	.concepto:focus { outline: none; border-color: var(--c-hoja-fuerte); box-shadow: var(--foco); }

	.aviso {
		margin: 0;
		font-size: var(--fs-14);
		color: var(--c-peligro);
		font-weight: 600;
		text-align: center;
	}

	.metodos {
		display: flex;
		gap: var(--sp-3);
	}
	.metodo {
		width: 130px;
		height: 90px;
		border: 0;
		border-radius: var(--r-lg);
		background: var(--c-blanco);
		box-shadow: var(--sh-1);
		color: var(--c-bosque);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--sp-1);
		font: 600 var(--fs-16) var(--f-titulo);
		cursor: pointer;
		touch-action: manipulation;
		transition: transform var(--dur-1);
	}
	.metodo:active { transform: scale(0.97); }
	.metodo:focus-visible { outline: none; box-shadow: var(--foco); }
	.metodo-on {
		background: var(--c-hoja-fuerte);
		color: #fff;
		transform: scale(1.03);
	}

	.cobrar {
		width: 100%;
		height: 60px;
		border: 0;
		border-radius: var(--r-md);
		background: var(--c-bosque);
		color: var(--c-texto-inverso);
		font: 700 var(--fs-24) var(--f-titulo);
		font-variant-numeric: tabular-nums;
		cursor: pointer;
		touch-action: manipulation;
		transition: background var(--dur-1);
	}
	.cobrar:active { background: var(--c-hoja-fuerte); }
	.cobrar:disabled { opacity: 0.4; cursor: default; }
	.cobrar:focus-visible { outline: none; box-shadow: var(--foco); }

	.propina-bloque { width: 100%; display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); }
	.propina-label { margin: 0; font: 600 var(--fs-16) var(--f-titulo); color: var(--c-texto-suave); }
	.propina-opciones { display: flex; gap: var(--sp-2); flex-wrap: wrap; justify-content: center; }
	.propina-btn { padding: var(--sp-2) var(--sp-3); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-pill); background: var(--c-blanco); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.propina-on { background: var(--c-hoja-fuerte); color: #fff; border-color: var(--c-hoja-fuerte); }
	.propina-input { width: 140px; height: 44px; text-align: center; font-size: var(--fs-20); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); }
	.propina-resumen { margin: 0; font: 600 var(--fs-16) var(--f-titulo); color: var(--c-bosque); }

	@media (max-width: 600px) {
		.modal { padding: var(--sp-4); gap: var(--sp-3); }
		h2 { font-size: var(--fs-20); }
		.monto { font-size: var(--fs-40); }
		.metodo { width: 110px; height: 80px; font-size: var(--fs-14); }
		.cobrar { height: 52px; font-size: var(--fs-18); }
	}
</style>
