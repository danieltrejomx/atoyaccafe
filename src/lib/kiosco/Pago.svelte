<script lang="ts">
	import { carrito, precioUnit } from './carrito.svelte';
	import type { PagoMetodo } from '$lib/types';
	import Boton from '$lib/ui/Boton.svelte';
	import Icono, { type NombreIcono } from '$lib/ui/Icono.svelte';

	let {
		error,
		ocupado,
		tablet = true,
		onpagar,
		onvolver
	}: { error: string; ocupado: boolean; tablet?: boolean; onpagar: (m: PagoMetodo, cliente: string, paraLlevar: boolean, telefono: string, cupon?: string, propina?: number, notas?: string) => void; onvolver: () => void } = $props();

	let cliente = $state('');
	let telefono = $state('');
	let paraLlevar = $state(false);
	let notasEspeciales = $state('');
	let mostrarCupon = $state(false);
	let cupon = $state('');
	let validandoCupon = $state(false);
	let cuponEstado = $state<'idle' | 'valido' | 'invalido'>('idle');
	let cuponPorcentaje = $state(0);

	async function validarCodigo() {
		const codigo = cupon.trim();
		if (!codigo) return;
		validandoCupon = true;
		cuponEstado = 'idle';
		try {
			const res = await fetch('/api/descuento', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ codigo })
			});
			const data = await res.json();
			if (data.valido) {
				cuponEstado = 'valido';
				cuponPorcentaje = data.porcentaje;
			} else {
				cuponEstado = 'invalido';
				cuponPorcentaje = 0;
			}
		} catch {
			cuponEstado = 'invalido';
			cuponPorcentaje = 0;
		} finally {
			validandoCupon = false;
		}
	}

	function quitarCupon() {
		cupon = '';
		cuponEstado = 'idle';
		cuponPorcentaje = 0;
	}

	const descuentoMonto = $derived(cuponEstado === 'valido' && cuponPorcentaje < 100
		? Math.round(carrito.total * cuponPorcentaje / 100)
		: 0);
	const totalConDescuento = $derived(cuponEstado === 'valido' && cuponPorcentaje < 100
		? carrito.total - descuentoMonto
		: carrito.total);
	let metodoSeleccionado = $state<PagoMetodo | null>(tablet ? 'tarjeta' : null);
	const metodos = $derived(tablet
		? [
			{ id: 'efectivo' as PagoMetodo, nombre: 'Efectivo', icono: 'efectivo' as NombreIcono },
			{ id: 'tarjeta' as PagoMetodo, nombre: 'Tarjeta', icono: 'tarjeta' as NombreIcono }
		]
		: [
			{ id: 'tarjeta' as PagoMetodo, nombre: 'Pagar ahora con tarjeta', icono: 'tarjeta' as NombreIcono },
			// Se guarda como efectivo; en caja se anota si al final pagó con tarjeta.
			{ id: 'efectivo' as PagoMetodo, nombre: 'Pagar en caja', icono: 'efectivo' as NombreIcono }
		]
	);

	type OpcionPropina = '0' | '10' | '15' | '20' | 'otra';
	let opcionPropina = $state<OpcionPropina>('0');
	let otraCantidad = $state('');

	const opcionesPropina: { val: OpcionPropina; etiqueta: string }[] = [
		{ val: '0', etiqueta: 'Sin propina' },
		{ val: '10', etiqueta: '10%' },
		{ val: '15', etiqueta: '15%' },
		{ val: '20', etiqueta: '20%' },
		{ val: 'otra', etiqueta: 'Otra cantidad' }
	];

	const propinaCalculada = $derived.by(() => {
		if (metodoSeleccionado !== 'tarjeta') return 0;
		if (opcionPropina === '0') return 0;
		if (opcionPropina === 'otra') {
			const v = parseInt(otraCantidad, 10);
			return isNaN(v) || v < 0 ? 0 : v;
		}
		return Math.round(totalConDescuento * (parseInt(opcionPropina) / 100));
	});

	const totalConPropina = $derived(totalConDescuento + propinaCalculada);

	let dondeElegido = $state(false);
	let faltaDonde = $state(false);
	let avisoTelMostrado = $state(false);

	function handleMetodo(id: PagoMetodo) {
		metodoSeleccionado = id;
		if (id !== 'tarjeta') {
			opcionPropina = '0';
			otraCantidad = '';
		}
	}

	function elegirDonde(llevar: boolean) {
		paraLlevar = llevar;
		dondeElegido = true;
		faltaDonde = false;
	}
</script>

<div class="pago">
	<!-- Contenido scrollable -->
	<div class="scroll">
		<!-- Resumen del pedido con fotos -->
		<div class="resumen">
			<div class="res-header">
				<Boton variante="quieto" tamano="lg" icono="flecha-izq" onclick={onvolver}>Agregar más</Boton>
				{#if descuentoMonto > 0}
				<span class="res-total-grupo">
					<small class="res-subtotal-tachado">${carrito.total}</small>
					<strong class="res-total res-total-descuento">${totalConDescuento}</strong>
					<span class="res-badge-desc">−{cuponPorcentaje}%</span>
				</span>
			{:else}
				<strong class="res-total">Total: ${carrito.total}</strong>
			{/if}
			</div>
			<ul class="res-lista">
				{#each carrito.lineas as l (l.clave)}
					<li>
						<span class="res-foto">
							{#if l.producto.foto}
								<img src={l.producto.foto} alt={l.producto.nombre} />
							{:else}
								<Icono nombre="cubiertos" tam={20} />
							{/if}
						</span>
						<span class="res-info">
							<span class="res-nombre">{l.cantidad}× {l.producto.nombre}{l.opciones.length ? ` (${l.opciones.map((o) => o.nombre).join(', ')})` : ''}</span>
							{#if l.notas}<span class="res-notas">{l.notas}</span>{/if}
						</span>
						<span class="res-precio">${precioUnit(l) * l.cantidad}</span>
					</li>
				{/each}
			</ul>
		</div>

		<!-- Contenido central -->
		<div class="centro">
			<!-- Comer aquí / Para llevar -->
			<p class="donde-titulo" id="donde-titulo">¿Comer aquí o para llevar? <span class="obligatorio">*obligatorio</span></p>
			<div class="donde" class:donde-pulso={!dondeElegido} class:donde-falta={faltaDonde} role="radiogroup" aria-labelledby="donde-titulo">
				<button role="radio" aria-checked={!paraLlevar && dondeElegido} class:on={!paraLlevar && dondeElegido} onclick={() => elegirDonde(false)}>
					<span class="donde-icono">🍽️</span>
					<span>Comer aquí</span>
				</button>
				<button role="radio" aria-checked={paraLlevar && dondeElegido} class:on={paraLlevar && dondeElegido} onclick={() => elegirDonde(true)}>
					<span class="donde-icono">🛍️</span>
					<span>Para llevar</span>
				</button>
			</div>
			{#if faltaDonde}<p class="error" role="alert">Elige si es para comer aquí o para llevar.</p>{/if}

			<!-- Nombre -->
			<label class="nombre-label">
				<span>¿A nombre de quién? <small>(opcional)</small></span>
				<input class="nombre-input" bind:value={cliente} maxlength="60" autocomplete="off" placeholder="Escribe tu nombre" />
			</label>

			<!-- Teléfono para recibo -->
			<label class="tel-label">
				<span>WhatsApp para recibo y factura <small>(opcional)</small></span>
				<input class="tel-input" bind:value={telefono} maxlength="10" autocomplete="off" placeholder="10 dígitos" inputmode="numeric" />
				<small class="tel-nota">Te enviamos tu recibo por WhatsApp. Si necesitas factura, la puedes solicitar en cafeatoyac.com.mx</small>
			</label>

			<!-- Aviso celular -->
			{#if !tablet}
				<div class="aviso-cel">
					<strong>Recoge en sucursal</strong>
					<span>Tu pedido estará listo en 10-15 min. Si dejas tu WhatsApp te avisamos cuando esté listo.</span>
				</div>
			{/if}

			<!-- Notas especiales -->
			<label class="notas-label">
				<span>¿Algo especial? <small>(opcional)</small></span>
				<textarea class="notas-input" bind:value={notasEspeciales} maxlength="300" rows="2" placeholder="Sin cebolla, alérgico a..., sin aderezos, etc."></textarea>
			</label>

			<!-- Pago -->
			<h2>¿Cómo quieres pagar?</h2>
			{#if error}<p class="error" role="alert"><Icono nombre="alerta" tam={20} /> {error}</p>{/if}
			<div class="metodos">
				{#each metodos as m (m.id)}
					<button class="metodo" class:metodo-on={metodoSeleccionado === m.id} disabled={ocupado} onclick={() => handleMetodo(m.id)}>
						<Icono nombre={m.icono} tam={36} />
						<span>{m.nombre}</span>
					</button>
				{/each}
			</div>
			{#if !tablet && metodoSeleccionado === 'efectivo'}
				<p class="nota-caja">Pagas en caja al recoger tu pedido, en efectivo o con tarjeta de crédito o débito.</p>
			{/if}

			<!-- Propina (solo tarjeta) -->
			{#if metodoSeleccionado === 'tarjeta'}
				<div class="propina-bloque">
					<h3>¿Deseas dejar propina?</h3>
					<div class="propina-opciones" role="radiogroup" aria-label="Propina">
						{#each opcionesPropina as op (op.val)}
							<button
								role="radio"
								aria-checked={opcionPropina === op.val}
								class="propina-btn"
								class:propina-on={opcionPropina === op.val}
								onclick={() => { opcionPropina = op.val; if (op.val !== 'otra') otraCantidad = ''; }}
							>{op.etiqueta}</button>
						{/each}
					</div>
					{#if opcionPropina === 'otra'}
						<label class="otra-label">
							<span>Monto de propina ($)</span>
							<input class="otra-input" bind:value={otraCantidad} inputmode="numeric" maxlength="6" placeholder="0" autocomplete="off" />
						</label>
					{/if}
					{#if propinaCalculada > 0}
						<p class="propina-resumen">
							Propina: <strong>${propinaCalculada}</strong> · Total a cobrar: <strong>${totalConPropina}</strong>
						</p>
					{/if}
				</div>
			{/if}

			<!-- Código de descuento -->
			{#if mostrarCupon}
				<div class="cupon-zona">
					{#if cuponEstado === 'valido'}
						<div class="cupon-aplicado">
							<span class="cupon-check">✓</span>
							<span class="cupon-info">
								{#if cuponPorcentaje === 100}
									<strong>Cupón dueño aplicado</strong>
								{:else}
									<strong>{cuponPorcentaje}% de descuento</strong>
									<small>Código: {cupon.toUpperCase()} · Ahorro: −${descuentoMonto}</small>
								{/if}
							</span>
							<button class="cupon-quitar" onclick={quitarCupon}>Quitar</button>
						</div>
						{#if cuponPorcentaje === 100}
							<Boton tamano="lg" disabled={ocupado} onclick={() => onpagar('efectivo', cliente.trim(), paraLlevar, telefono.trim(), cupon.trim(), 0, notasEspeciales.trim() || undefined)}>Aplicar cupón dueño</Boton>
						{/if}
					{:else}
						<label>
							<span>Código de descuento</span>
							<div class="cupon-input-row">
								<input
									bind:value={cupon}
									maxlength="30"
									autocomplete="off"
									placeholder="Ej: FRESCURA30"
									class:cupon-error={cuponEstado === 'invalido'}
									oninput={() => { if (cuponEstado !== 'idle') cuponEstado = 'idle'; }}
									onkeydown={(e) => { if (e.key === 'Enter') validarCodigo(); }}
								/>
								<Boton tamano="lg" disabled={!cupon.trim() || validandoCupon} onclick={validarCodigo}>
									{validandoCupon ? 'Validando…' : 'Aplicar'}
								</Boton>
							</div>
						</label>
						{#if cuponEstado === 'invalido'}
							<p class="cupon-msg-error">Código no válido. Verifica e intenta de nuevo.</p>
						{/if}
					{/if}
				</div>
			{:else}
				<button class="link-cupon" onclick={() => (mostrarCupon = true)}>¿Tienes un código de descuento?</button>
			{/if}
		</div>
	</div>

	<!-- Botón fijo abajo -->
	{#if metodoSeleccionado}
		<button class="pagar-ahora" disabled={ocupado} onclick={() => {
			if (!dondeElegido) { faltaDonde = true; document.getElementById('donde-titulo')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
			if (!telefono.trim() && !avisoTelMostrado) { avisoTelMostrado = true; return; }
			onpagar(metodoSeleccionado!, cliente.trim(), paraLlevar, telefono.trim(), cuponEstado === 'valido' ? cupon.trim() : undefined, metodoSeleccionado === 'tarjeta' ? propinaCalculada : 0, notasEspeciales.trim() || undefined);
		}}>
			<Icono nombre="carrito" tam={28} />
			{avisoTelMostrado && !telefono.trim() ? 'Continuar sin recibo' : `Comprar · $${metodoSeleccionado === 'tarjeta' ? totalConPropina : totalConDescuento}`}
		</button>
		{#if avisoTelMostrado && !telefono.trim()}
			<div class="aviso-tel-fijo">
				⚠️ Sin tu celular no podremos enviarte recibo ni podrás facturar
			</div>
		{/if}
	{/if}

</div>

<style>
	.pago { display: flex; flex-direction: column; height: 100%; background: var(--c-arena); overflow: hidden; }

	/* Scroll container */
	.scroll { flex: 1; overflow-y: auto; }

	/* Resumen del pedido */
	.resumen {
		background: var(--c-papel);
		border-bottom: 1px solid var(--c-linea);
		padding: var(--sp-2) var(--sp-4) var(--sp-3);
	}
	.res-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.res-total { font: 700 var(--fs-24) var(--f-titulo); font-variant-numeric: tabular-nums; color: var(--c-bosque); }
	.res-lista {
		list-style: none;
		margin: var(--sp-3) 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.res-lista li {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		font-size: var(--fs-16);
	}
	.res-foto {
		width: 56px;
		height: 56px;
		border-radius: 50%;
		background: var(--c-arena);
		color: var(--c-salvia);
		display: grid;
		place-items: center;
		overflow: hidden;
		flex-shrink: 0;
		box-shadow: var(--sh-1);
	}
	.res-foto img { width: 100%; height: 100%; object-fit: cover; }
	.res-info { flex: 1; display: flex; flex-direction: column; gap: 2px; }
	.res-nombre { font-weight: 600; color: var(--c-texto); }
	.res-notas { font-size: var(--fs-12); color: var(--c-texto-suave); }
	.res-precio { font: 600 var(--fs-16) var(--f-titulo); font-variant-numeric: tabular-nums; color: var(--c-bosque); white-space: nowrap; }

	/* Contenido central */
	.centro {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-4) var(--sp-5) var(--sp-6);
	}

	/* Keyframes for pagar-ahora button */
	@keyframes pagar-entrada {
		from { transform: translateY(100%); opacity: 0; }
		to   { transform: translateY(0);    opacity: 1; }
	}
	@keyframes pagar-pulso {
		0%,  100% { transform: scale(1);    box-shadow: 0 4px 18px rgba(76, 175, 80, 0.45); }
		50%        { transform: scale(1.025); box-shadow: 0 6px 28px rgba(76, 175, 80, 0.70); }
	}

	/* Botón fijo pagar ahora */
	.donde-titulo { margin: 0; font: 700 var(--fs-18) var(--f-titulo); text-align: center; }
	.obligatorio { font: 600 var(--fs-14) var(--f-texto); color: var(--c-barro, #b4532a); }
	.donde-falta button { outline: 3px solid var(--c-barro, #b4532a); outline-offset: 2px; }
	.pagar-ahora {
		flex-shrink: 0;
		width: 100%;
		height: 64px;
		border: 0;
		background: linear-gradient(135deg, #2e7d32, #4caf50);
		color: #fff;
		font: 700 var(--fs-24) var(--f-titulo);
		font-variant-numeric: tabular-nums;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-3);
		cursor: pointer;
		touch-action: manipulation;
		box-shadow: 0 4px 18px rgba(76, 175, 80, 0.45);
		animation:
			pagar-entrada 0.35s cubic-bezier(0.22, 1, 0.36, 1) both,
			pagar-pulso   2s ease-in-out 0.5s infinite;
		transition: filter var(--dur-1);
	}
	.pagar-ahora:active { filter: brightness(0.9); }
	.pagar-ahora:disabled { opacity: 0.45; animation: pagar-entrada 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
	.pagar-ahora:focus-visible { outline: none; box-shadow: var(--foco); }

	/* Comer aquí / Para llevar */
	.donde { display: flex; gap: var(--sp-3); width: 100%; max-width: 420px; }
	.donde button { flex: 1; min-height: 72px; border-radius: var(--r-lg); border: 2.5px solid var(--c-linea-fuerte); background: var(--c-blanco); font: 700 var(--fs-18) var(--f-titulo); cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; transition: transform 0.15s, background 0.15s, border-color 0.15s; }
	.donde button:active { transform: scale(0.96); }
	.donde button.on { background: var(--c-hoja-fuerte); border-color: var(--c-hoja-fuerte); color: #fff; transform: scale(1.03); box-shadow: 0 4px 16px rgba(76,175,80,0.3); }
	.donde-icono { font-size: 24px; }
	@keyframes donde-pulso {
		0%, 100% { border-color: var(--c-hoja-fuerte); box-shadow: 0 0 0 0 rgba(76,175,80,0.4); }
		50% { border-color: #4caf50; box-shadow: 0 0 0 6px rgba(76,175,80,0); }
	}
	.donde-pulso button { animation: donde-pulso 1.8s ease-in-out infinite; }

	/* Aviso teléfono */
	.aviso-tel-fijo { text-align: center; padding: 10px 16px; background: #fff3e0; color: #e65100; font: 600 var(--fs-14) var(--f-titulo); border-top: 2px solid #ff9800; }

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
	.metodo-on { background: var(--c-hoja-fuerte); color: #fff; box-shadow: var(--sh-2, var(--sh-1)); transform: scale(1.03); }

	/* Teléfono */
	.tel-label { display: grid; gap: var(--sp-1); font: 600 var(--fs-14) var(--f-titulo); width: 100%; max-width: 400px; text-align: center; }
	.tel-label small { font-weight: 400; color: var(--c-texto-suave); }
	.tel-input { height: 48px; font-size: var(--fs-20) !important; text-align: center; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); padding: 0 var(--sp-4); font-family: var(--f-texto); background: var(--c-blanco); font-variant-numeric: tabular-nums; letter-spacing: 0.05em; }
	.tel-input:focus-visible { outline: none; box-shadow: var(--foco); }
	.tel-nota { font-size: var(--fs-12) !important; color: var(--c-texto-suave); text-align: center; font-weight: 400; line-height: 1.4; }

	/* Propina */
	.propina-bloque {
		width: 100%;
		max-width: 400px;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		background: var(--c-papel);
		border-radius: var(--r-lg);
		padding: var(--sp-3) var(--sp-4);
		box-shadow: var(--sh-1);
	}
	h3 { margin: 0; font: 600 var(--fs-16) var(--f-titulo); color: var(--c-bosque); }
	.propina-opciones { display: flex; flex-wrap: wrap; gap: var(--sp-2); }
	.propina-btn {
		flex: 1;
		min-width: 80px;
		height: 44px;
		border-radius: var(--r-pill);
		border: 1.5px solid var(--c-linea-fuerte);
		background: var(--c-blanco);
		font: 600 var(--fs-14) var(--f-titulo);
		cursor: pointer;
		touch-action: manipulation;
		transition: background var(--dur-1), color var(--dur-1), border-color var(--dur-1);
	}
	.propina-btn:active { transform: scale(0.97); }
	.propina-on { background: var(--c-bosque); border-color: var(--c-bosque); color: #fff; }
	.otra-label { display: grid; gap: var(--sp-1); font: 600 var(--fs-14) var(--f-titulo); width: 100%; }
	.otra-input { height: 48px; font-size: var(--fs-20) !important; text-align: center; border: 1.5px solid var(--c-hoja-fuerte); border-radius: var(--r-md); padding: 0 var(--sp-4); font-family: var(--f-texto); background: var(--c-blanco); font-variant-numeric: tabular-nums; }
	.otra-input:focus-visible { outline: none; box-shadow: var(--foco); }
	.propina-resumen { margin: 0; font-size: var(--fs-14); color: var(--c-texto-suave); font-variant-numeric: tabular-nums; text-align: center; }
	.propina-resumen strong { color: var(--c-bosque); }

	/* Aviso celular */
	.aviso-cel { background: #fff8e1; border: 1.5px solid #ffc107; border-radius: var(--r-md); padding: var(--sp-2) var(--sp-3); text-align: center; width: 100%; max-width: 400px; }
	.aviso-cel strong { display: block; color: #e65100; font: 600 var(--fs-16) var(--f-titulo); margin-bottom: 4px; }
	.aviso-cel span { font-size: var(--fs-14); color: var(--c-texto-suave); }
	/* Notas especiales */
	.notas-label { display: grid; gap: var(--sp-1); font: 600 var(--fs-14) var(--f-titulo); width: 100%; max-width: 400px; text-align: center; }
	.notas-label small { font-weight: 400; color: var(--c-texto-suave); }
	.notas-input { font-size: var(--fs-16) !important; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); padding: var(--sp-2) var(--sp-3); font-family: var(--f-texto); background: var(--c-blanco); resize: vertical; }
	.notas-input::placeholder { color: var(--c-texto-suave); font-size: var(--fs-14); }
	.notas-input:focus-visible { outline: none; box-shadow: var(--foco); }
	.nota-caja { margin: 0; max-width: 400px; text-align: center; font-size: var(--fs-14); color: var(--c-texto-suave); }
	/* Código de descuento */
	.link-cupon { border: 0; background: none; color: var(--c-texto-suave); font: 400 var(--fs-14) var(--f-texto); text-decoration: underline; cursor: pointer; }
	.cupon-zona { display: flex; flex-direction: column; gap: var(--sp-2); width: 100%; max-width: 400px; }
	.cupon-zona label { display: grid; gap: var(--sp-1); font: 600 var(--fs-14) var(--f-texto); }
	.cupon-input-row { display: flex; gap: var(--sp-2); }
	.cupon-input-row input { flex: 1; height: 44px; border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte); padding: 0 var(--sp-3); font: 600 var(--fs-16) var(--f-texto); background: var(--c-blanco); text-transform: uppercase; letter-spacing: 0.05em; }
	.cupon-input-row input:focus-visible { outline: none; box-shadow: var(--foco); }
	.cupon-input-row input.cupon-error { border-color: var(--c-peligro); }
	.cupon-msg-error { margin: 0; font-size: var(--fs-12); color: var(--c-peligro); font-weight: 600; }
	.cupon-aplicado {
		display: flex; align-items: center; gap: var(--sp-2);
		background: #e8f5e9; border: 1.5px solid #66bb6a; border-radius: var(--r-md);
		padding: var(--sp-2) var(--sp-3);
	}
	.cupon-check { width: 28px; height: 28px; border-radius: 50%; background: #43a047; color: #fff; display: grid; place-items: center; font-size: 16px; font-weight: 700; flex-shrink: 0; }
	.cupon-info { flex: 1; display: flex; flex-direction: column; }
	.cupon-info strong { font: 700 var(--fs-14) var(--f-titulo); color: #2e7d32; }
	.cupon-info small { font-size: var(--fs-12); color: #388e3c; }
	.cupon-quitar { border: 0; background: none; color: #c62828; font: 600 var(--fs-12) var(--f-texto); text-decoration: underline; cursor: pointer; flex-shrink: 0; }
	/* Resumen con descuento */
	.res-total-grupo { display: flex; align-items: center; gap: var(--sp-2); }
	.res-subtotal-tachado { font: 400 var(--fs-16) var(--f-titulo); color: var(--c-texto-suave); text-decoration: line-through; }
	.res-total-descuento { color: #2e7d32 !important; }
	.res-badge-desc { background: #43a047; color: #fff; font: 700 var(--fs-12) var(--f-titulo); padding: 2px 8px; border-radius: var(--r-pill); }

	button:focus-visible { outline: none; box-shadow: var(--foco); }
	@media (max-width: 600px) {
		/* Order summary: smaller photos, tighter layout */
		.resumen { padding: var(--sp-2) var(--sp-3) var(--sp-2); }
		.res-foto { width: 40px; height: 40px; }
		.res-lista li { font-size: var(--fs-14); gap: var(--sp-2); }
		.res-total { font-size: var(--fs-18); }

		/* Central content: full-width, less horizontal padding */
		.centro { padding: var(--sp-3) var(--sp-3) var(--sp-5); gap: var(--sp-3); align-items: stretch; }

		/* Where to eat buttons */
		.donde { max-width: 100%; }
		.donde button { min-height: 44px; font-size: var(--fs-14); }

		/* Name input */
		.nombre-label { max-width: 100%; text-align: left; }
		.nombre-input { height: 48px; font-size: var(--fs-18) !important; }

		/* Phone input */
		.tel-label { max-width: 100%; text-align: left; }
		.tel-input { height: 44px; font-size: var(--fs-16) !important; }

		/* Payment methods: stack side by side, full available width */
		h2 { font-size: var(--fs-16); align-self: flex-start; }
		.metodos { width: 100%; justify-content: center; gap: var(--sp-2); }
		.metodo { flex: 1; min-width: 0; width: auto; height: 80px; font-size: var(--fs-14); }

		/* Tip block */
		.propina-bloque { max-width: 100%; }
		.propina-btn { min-width: 60px; font-size: var(--fs-12); }

		/* Coupon zone */
		.cupon-zona { max-width: 100%; }
		.cupon-input-row { flex-direction: column; }
		.cupon-input-row input { width: 100%; }

		/* Pay button */
		.pagar-ahora { height: 56px; font-size: var(--fs-18); box-shadow: 0 4px 14px rgba(76, 175, 80, 0.45); }
	}
</style>
