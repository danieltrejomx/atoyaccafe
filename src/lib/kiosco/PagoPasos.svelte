<script lang="ts">
	import { carrito } from './carrito.svelte';
	import type { PagoMetodo } from '$lib/types';
	import Cactus from './Cactus.svelte';
	import Escribe from './Escribe.svelte';

	/** Pago del celular, una pregunta a la vez con el cactus. Misma salida que Pago.svelte. */
	let {
		error,
		ocupado,
		onpagar,
		onvolver
	}: { error: string; ocupado: boolean; onpagar: (m: PagoMetodo, cliente: string, paraLlevar: boolean, telefono: string, cupon?: string, propina?: number, notas?: string) => void; onvolver: () => void } = $props();

	type Paso = 'donde' | 'nombre' | 'recibo' | 'notas' | 'pago' | 'propina';
	const ORDEN: Paso[] = ['donde', 'nombre', 'recibo', 'notas', 'pago', 'propina'];
	let paso = $state<Paso>('donde');
	let dir = $state(1);
	let escrito = $state(false);

	let paraLlevar = $state(false);
	let cliente = $state('');
	let quiereRecibo = $state<boolean | null>(null);
	let telefono = $state('');
	let notas = $state('');
	let metodo = $state<PagoMetodo | null>(null);
	let mostrarCupon = $state(false);
	let cupon = $state('');
	let cuponEstado = $state<'idle' | 'valido' | 'invalido'>('idle');
	let cuponPorcentaje = $state(0);
	let validando = $state(false);

	const nombreCorto = $derived(cliente.trim().split(' ')[0]);
	const preguntas: Record<Paso, string> = $derived({
		donde: '¿Va a ser para comer aquí o para llevar?',
		nombre: '¿Cuál es tu nombre?',
		recibo: `${nombreCorto ? '¡Perfecto, ' + nombreCorto + '! ' : '¡Perfecto! '}¿Quieres tu recibo o factura? Te lo mandamos a tu WhatsApp.`,
		notas: '¿Quieres algo especial en tu pedido?',
		pago: '¿Cómo quieres pagar?',
		propina: 'Ehh… ¿deseas dejar propina? 😅 Es para el equipo que preparó tu pedido.'
	});

	const descuento = $derived(cuponEstado === 'valido' && cuponPorcentaje < 100 ? Math.round((carrito.total * cuponPorcentaje) / 100) : 0);
	const total = $derived(carrito.total - descuento);
	let opProp = $state<'0' | '10' | '15' | 'libre'>('0');
	let libre = $state('');
	const propina = $derived(opProp === 'libre' ? Math.max(0, parseInt(libre, 10) || 0) : Math.round((total * Number(opProp)) / 100));
	const telOk = $derived(/^\d{10}$/.test(telefono.trim()));

	function ir(p: Paso) {
		dir = ORDEN.indexOf(p) >= ORDEN.indexOf(paso) ? 1 : -1;
		escrito = false;
		paso = p;
	}
	const siguiente = () => ir(ORDEN[Math.min(ORDEN.length - 1, ORDEN.indexOf(paso) + 1)]);
	function atras() {
		const i = ORDEN.indexOf(paso);
		if (i === 0) onvolver();
		else ir(ORDEN[i - 1]);
	}

	async function validarCupon() {
		const codigo = cupon.trim();
		if (!codigo) return;
		validando = true;
		try {
			const r = await fetch('/api/descuento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo }) });
			const d = await r.json();
			cuponEstado = d.valido ? 'valido' : 'invalido';
			cuponPorcentaje = d.valido ? d.porcentaje : 0;
		} catch {
			cuponEstado = 'invalido';
		} finally {
			validando = false;
		}
	}

	function pagar() {
		if (!metodo) return;
		const conCupon = cuponEstado === 'valido' ? cupon.trim() : undefined;
		onpagar(cuponPorcentaje === 100 && conCupon ? 'efectivo' : metodo, cliente.trim(), paraLlevar, quiereRecibo && telOk ? telefono.trim() : '', conCupon, metodo === 'tarjeta' ? propina : 0, notas.trim() || undefined);
	}
</script>

<div class="pasos">
	<header>
		<button class="atras" onclick={atras} aria-label="Regresar">← {paso === 'donde' ? 'Mi pedido' : 'Regresar'}</button>
		<div class="puntos" aria-hidden="true">
			{#each ORDEN.slice(0, metodo === 'tarjeta' ? 6 : 5) as p, i (p)}<span class:on={ORDEN.indexOf(paso) >= i}></span>{/each}
		</div>
		<strong>${total}</strong>
	</header>

	{#key paso}
		<div class="escena" style:--dir={dir}>
			<div class="habla">
				<div class="cactus"><Cactus tam={92} saluda={paso === 'donde'} apenado={paso === 'propina'} /></div>
				<p class="globo"><Escribe texto={preguntas[paso]} vel={22} alTerminar={() => (escrito = true)} /></p>
			</div>

			<div class="resp" class:ver={escrito}>
				{#if paso === 'donde'}
					<div class="dos">
						<button class="grande" onclick={() => ((paraLlevar = false), siguiente())}><span>🍽️</span>Comer aquí</button>
						<button class="grande" onclick={() => ((paraLlevar = true), siguiente())}><span>🛍️</span>Para llevar</button>
					</div>
				{:else if paso === 'nombre'}
					<input class="campo" bind:value={cliente} maxlength="60" autocomplete="given-name" placeholder="Tu nombre" enterkeyhint="next" onkeydown={(e) => e.key === 'Enter' && siguiente()} />
					<button class="seguir" onclick={siguiente}>{cliente.trim() ? 'Siguiente →' : 'Prefiero no decirlo →'}</button>
				{:else if paso === 'recibo'}
					{#if quiereRecibo !== true}
						<div class="dos">
							<button class="grande" onclick={() => (quiereRecibo = true)}><span>📲</span>Sí, mándalo</button>
							<button class="grande" onclick={() => ((quiereRecibo = false), siguiente())}><span>👌</span>No, gracias</button>
						</div>
					{:else}
						<input class="campo" bind:value={telefono} maxlength="10" inputmode="numeric" autocomplete="tel-national" placeholder="WhatsApp (10 dígitos)" />
						<button class="seguir" disabled={!telOk} onclick={siguiente}>Siguiente →</button>
						<button class="link" onclick={() => ((quiereRecibo = false), (telefono = ''), siguiente())}>Mejor no</button>
					{/if}
					<div class="nota">⏱️ Te recordamos que tu pedido estará listo entre <b>10 y 15 minutos</b>. Si dejas tu WhatsApp, ahí te avisamos cuando esté listo.</div>
				{:else if paso === 'notas'}
					<textarea class="campo" bind:value={notas} rows="3" maxlength="300" placeholder="Sin cebolla, soy alérgico a…, sin aderezo…"></textarea>
					<button class="seguir" onclick={siguiente}>{notas.trim() ? 'Siguiente →' : 'No, así está bien →'}</button>
				{:else if paso === 'pago'}
					<div class="dos">
						<button class="grande" class:on={metodo === 'tarjeta'} disabled={ocupado} onclick={() => (metodo = 'tarjeta')}><span>💳</span>Pagar con tarjeta</button>
						<!-- Se guarda como efectivo; en caja se anota si al final pagó con tarjeta. -->
						<button class="grande" class:on={metodo === 'efectivo'} disabled={ocupado} onclick={() => (metodo = 'efectivo')}><span>🏪</span>Pagar en caja</button>
					</div>
					{#if metodo === 'efectivo'}<p class="chico">Pagas al recoger, en efectivo o con tarjeta.</p>{/if}

					{#if cuponEstado === 'valido'}
						<p class="cupon-ok">✓ Código aplicado{cuponPorcentaje < 100 ? `: −${cuponPorcentaje}% (ahorras $${descuento})` : ''}</p>
					{:else if mostrarCupon}
						<div class="fila">
							<input class="campo" bind:value={cupon} maxlength="30" autocomplete="off" placeholder="Tu código" oninput={() => (cuponEstado = 'idle')} />
							<button class="aplicar" disabled={!cupon.trim() || validando} onclick={validarCupon}>{validando ? '…' : 'Aplicar'}</button>
						</div>
						{#if cuponEstado === 'invalido'}<p class="err">Ese código no es válido.</p>{/if}
					{:else}
						<button class="link" onclick={() => (mostrarCupon = true)}>🏷️ ¿Tienes un código de descuento? Tu pedido sale más económico</button>
					{/if}

					{#if error}<p class="err" role="alert">{error}</p>{/if}
					{#if metodo === 'tarjeta' && cuponPorcentaje !== 100}
						<button class="pagar" disabled={ocupado} onclick={siguiente}>Siguiente →</button>
					{:else}
						<button class="pagar" disabled={!metodo || ocupado} onclick={pagar}>
							{ocupado ? 'Enviando…' : `Hacer mi pedido · $${total}`}
						</button>
					{/if}
				{:else}
					<div class="props">
						{#each [['0', 'Sin propina'], ['10', '10%'], ['15', '15%'], ['libre', 'Libre']] as [v, t] (v)}
							<button class="prop" class:on={opProp === v} onclick={() => (opProp = v as typeof opProp)}>
								<b>{t}</b>{#if v === '10' || v === '15'}<small>${Math.round((total * Number(v)) / 100)}</small>{/if}
							</button>
						{/each}
					</div>
					{#if opProp === 'libre'}
						<input class="campo" bind:value={libre} inputmode="numeric" maxlength="5" placeholder="¿Cuánto? $" />
					{/if}
					<div class="cuenta">
						<span>Tu pedido</span><span>${total}</span>
						<span>Propina</span><span>${propina}</span>
						<strong>Total a pagar</strong><strong>${total + propina}</strong>
					</div>
					{#if error}<p class="err" role="alert">{error}</p>{/if}
					<button class="pagar" disabled={ocupado} onclick={pagar}>{ocupado ? 'Enviando…' : `Pagar con tarjeta · $${total + propina}`}</button>
					{#if propina > 0}<p class="chico">¡Gracias! 💚 Todo el equipo te lo agradece.</p>{/if}
				{/if}
			</div>
		</div>
	{/key}
</div>

<style>
	.pasos { position: fixed; inset: 0; z-index: 40; background: radial-gradient(circle at 15% 100%, #e7efd9 0%, #f7f3ea 60%); display: flex; flex-direction: column; color: #25331f; font-family: var(--f-texto); overflow-y: auto; }
	header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 16px; }
	header strong { font: 700 20px var(--f-titulo); color: #3f4f24; }
	.atras { border: 0; background: rgba(63, 79, 36, 0.08); color: #3f4f24; font: 600 15px var(--f-titulo); padding: 10px 14px; border-radius: 999px; cursor: pointer; }
	.puntos { display: flex; gap: 6px; }
	.puntos span { width: 8px; height: 8px; border-radius: 50%; background: #cfd5c3; transition: background 0.3s, width 0.3s; }
	.puntos span.on { background: #3f4f24; width: 18px; border-radius: 4px; }
	.escena { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 10px 18px 30px; animation: entra 0.45s cubic-bezier(0.2, 1, 0.3, 1) both; max-width: 560px; width: 100%; margin: 0 auto; box-sizing: border-box; }
	@keyframes entra { from { opacity: 0; transform: translateX(calc(var(--dir) * 60px)); } }
	.habla { display: flex; align-items: flex-end; gap: 6px; margin-bottom: 22px; }
	.cactus { flex: none; animation: asoma 0.6s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
	@keyframes asoma { from { transform: translateX(-60px); opacity: 0; } }
	.globo { position: relative; flex: 1; margin: 0 0 40px; background: #fff; padding: 16px 18px; border-radius: 22px; border-bottom-left-radius: 6px; font: 600 20px/1.35 var(--f-titulo); box-shadow: 0 8px 30px rgba(37, 51, 31, 0.1); min-height: 1.35em; }
	.resp { display: flex; flex-direction: column; gap: 12px; opacity: 0; transform: translateY(12px); transition: opacity 0.35s, transform 0.35s; pointer-events: none; }
	.resp.ver { opacity: 1; transform: none; pointer-events: auto; }
	.dos { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
	.grande { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 140px; border: 2px solid transparent; background: #fff; border-radius: 24px; font: 700 18px var(--f-titulo); color: #25331f; cursor: pointer; box-shadow: 0 6px 20px rgba(37, 51, 31, 0.08); touch-action: manipulation; }
	.grande span { font-size: 40px; }
	.grande:active, .grande.on { border-color: #3f4f24; background: #eef3e6; }
	.campo { width: 100%; box-sizing: border-box; border: 2px solid #d9dccf; background: #fff; border-radius: 18px; padding: 16px 18px; font: 500 19px var(--f-texto); color: #25331f; resize: none; }
	.campo:focus { outline: none; border-color: #3f4f24; }
	.seguir, .pagar { border: 0; background: #3f4f24; color: #fff; font: 700 19px var(--f-titulo); padding: 18px; border-radius: 18px; cursor: pointer; touch-action: manipulation; }
	.seguir:disabled, .pagar:disabled { opacity: 0.45; }
	.pagar { margin-top: 6px; font-size: 21px; padding: 20px; box-shadow: 0 10px 24px rgba(63, 79, 36, 0.3); }
	.link { border: 0; background: none; color: #3f4f24; font: 600 15px var(--f-titulo); text-decoration: underline; padding: 8px; cursor: pointer; }
	.nota { background: #fff8e4; border-radius: 16px; padding: 14px 16px; font-size: 15px; line-height: 1.45; color: #5b4a1e; }
	.chico { margin: 0; text-align: center; color: #6b7462; font-size: 14px; }
	.fila { display: flex; gap: 8px; }
	.aplicar { border: 0; background: #3f4f24; color: #fff; font: 700 16px var(--f-titulo); padding: 0 18px; border-radius: 16px; }
	.aplicar:disabled { opacity: 0.45; }
	.cupon-ok { margin: 0; color: #2f6b3a; font-weight: 600; text-align: center; }
	.err { margin: 0; color: #a4493d; font-weight: 600; text-align: center; }
	.props { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
	.prop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 76px; border: 2px solid transparent; background: #fff; border-radius: 18px; color: #25331f; cursor: pointer; box-shadow: 0 4px 14px rgba(37, 51, 31, 0.08); touch-action: manipulation; }
	.prop b { font: 700 16px var(--f-titulo); }
	.prop small { font-size: 13px; color: #6b7462; }
	.prop.on { border-color: #3f4f24; background: #eef3e6; }
	.cuenta { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; background: #fff; border-radius: 18px; padding: 14px 18px; font-size: 16px; color: #5b6650; }
	.cuenta strong { font: 700 19px var(--f-titulo); color: #25331f; padding-top: 6px; border-top: 1px solid #e6e3da; }
	@media (prefers-reduced-motion: reduce) { .escena, .cactus { animation: none; } }
</style>
