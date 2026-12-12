<script lang="ts">
	import { NEGOCIO } from '$lib/sitio/negocio';

	let razonSocial = $state('');
	let tipoPersona = $state<'fisica' | 'moral'>('fisica');
	let rfc = $state('');
	let codigoPostal = $state('');
	let usoCFDI = $state('G03');
	let metodoPago = $state('tarjeta_debito');
	let enviado = $state(false);

	const usosCFDI = [
		{ id: 'G01', nombre: 'Adquisición de mercancías' },
		{ id: 'G03', nombre: 'Gastos en general' },
		{ id: 'D01', nombre: 'Honorarios médicos' },
		{ id: 'D04', nombre: 'Donativos' },
		{ id: 'P01', nombre: 'Por definir' },
		{ id: 'S01', nombre: 'Sin efectos fiscales' }
	];

	const metodosPago = [
		{ id: 'tarjeta_debito', nombre: 'Tarjeta de débito' },
		{ id: 'tarjeta_credito', nombre: 'Tarjeta de crédito' },
		{ id: 'efectivo', nombre: 'Efectivo' },
		{ id: 'transferencia', nombre: 'Transferencia' }
	];

	function enviar() {
		if (!razonSocial.trim() || !rfc.trim() || !codigoPostal.trim()) return;
		const uso = usosCFDI.find(u => u.id === usoCFDI)?.nombre ?? usoCFDI;
		const metodo = metodosPago.find(m => m.id === metodoPago)?.nombre ?? metodoPago;
		const texto = `🧾 *Solicitud de factura*

*Razón social:* ${razonSocial.trim()}
*Tipo:* Persona ${tipoPersona === 'fisica' ? 'física' : 'moral'}
*RFC:* ${rfc.trim().toUpperCase()}
*Código postal:* ${codigoPostal.trim()}
*Uso CFDI:* ${uso} (${usoCFDI})
*Método de pago:* ${metodo}

_Por favor adjunte el ticket/recibo que recibió por WhatsApp._`;

		const url = `https://wa.me/${NEGOCIO.waNumero}?text=${encodeURIComponent(texto)}`;
		window.open(url, '_blank');
		enviado = true;
	}
</script>

<svelte:head>
	<title>Facturación | Atoyac Café</title>
	<meta name="viewport" content="width=device-width, initial-scale=1" />
</svelte:head>

<div class="pagina">
	<a href="/" class="volver">← Inicio</a>
	<img src="/img/logo.svg" alt="Atoyac Café" class="logo" />
	<h1>Solicitar factura</h1>
	<p class="sub">Completa tus datos y te enviaremos tu factura por WhatsApp.</p>

	{#if enviado}
		<div class="exito">
			<h2>¡Listo!</h2>
			<p>Se abrió WhatsApp con tu solicitud. Envía el mensaje y adjunta tu ticket/recibo.</p>
			<p>Te enviaremos la factura en un máximo de 72 horas.</p>
			<a href="/" class="btn-volver">Volver al inicio</a>
		</div>
	{:else}
		<form onsubmit={(e) => { e.preventDefault(); enviar(); }}>
			<label>
				<span>Razón social *</span>
				<input bind:value={razonSocial} placeholder="Nombre o empresa" required maxlength="200" />
			</label>

			<div class="tipo-persona">
				<span>Tipo de persona *</span>
				<div class="tipo-btns">
					<button type="button" class:activo={tipoPersona === 'fisica'} onclick={() => (tipoPersona = 'fisica')}>Física</button>
					<button type="button" class:activo={tipoPersona === 'moral'} onclick={() => (tipoPersona = 'moral')}>Moral</button>
				</div>
			</div>

			<label>
				<span>RFC *</span>
				<input bind:value={rfc} placeholder={tipoPersona === 'fisica' ? 'XXXX000000XXX (13 caracteres)' : 'XXX000000XXX (12 caracteres)'} required maxlength="13" style="text-transform: uppercase" />
			</label>

			<label>
				<span>Código postal *</span>
				<input bind:value={codigoPostal} placeholder="00000" required maxlength="5" inputmode="numeric" />
			</label>

			<label>
				<span>Uso de CFDI</span>
				<select bind:value={usoCFDI}>
					{#each usosCFDI as u}
						<option value={u.id}>{u.id} – {u.nombre}</option>
					{/each}
				</select>
			</label>

			<label>
				<span>¿Cómo pagaste?</span>
				<select bind:value={metodoPago}>
					{#each metodosPago as m}
						<option value={m.id}>{m.nombre}</option>
					{/each}
				</select>
			</label>

			<p class="nota">Al enviar se abrirá WhatsApp. Adjunta el ticket/recibo que recibiste al pedir.</p>

			<button type="submit" class="btn-enviar" disabled={!razonSocial.trim() || !rfc.trim() || !codigoPostal.trim()}>
				Enviar solicitud por WhatsApp
			</button>
		</form>
	{/if}
</div>

<style>
	:global(body) { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #faf8f5; color: #2d3a2e; }
	.pagina { max-width: 440px; margin: 0 auto; padding: 24px 20px 60px; min-height: 100dvh; }
	.volver { color: #2e7d32; font-weight: 600; text-decoration: none; font-size: 14px; }
	.logo { display: block; width: 56px; margin: 20px auto 12px; }
	h1 { text-align: center; font-size: 24px; color: #2e7d32; margin: 0 0 4px; }
	.sub { text-align: center; color: #888; font-size: 14px; margin: 0 0 24px; }

	form { display: flex; flex-direction: column; gap: 16px; }
	label { display: flex; flex-direction: column; gap: 4px; }
	label span, .tipo-persona span { font: 600 13px system-ui; color: #555; }
	input, select {
		padding: 12px 14px;
		border: 1.5px solid #d4c9b8;
		border-radius: 10px;
		font-size: 16px;
		background: #fff;
		font-family: inherit;
	}
	input:focus, select:focus { outline: none; border-color: #2e7d32; box-shadow: 0 0 0 3px rgba(46,125,50,0.1); }
	select { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24'%3E%3Cpath fill='%23888' d='M7 10l5 5 5-5z'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; padding-right: 32px; }

	.tipo-persona { display: flex; flex-direction: column; gap: 6px; }
	.tipo-btns { display: flex; gap: 8px; }
	.tipo-btns button { flex: 1; padding: 10px; border: 1.5px solid #d4c9b8; border-radius: 10px; background: #fff; font: 600 14px system-ui; cursor: pointer; color: #555; }
	.tipo-btns button.activo { background: #2e7d32; color: #fff; border-color: #2e7d32; }

	.nota { font-size: 12px; color: #999; text-align: center; margin: 4px 0; }

	.btn-enviar {
		padding: 16px;
		background: linear-gradient(135deg, #2e7d32, #4caf50);
		color: #fff;
		border: 0;
		border-radius: 12px;
		font: 700 16px system-ui;
		cursor: pointer;
	}
	.btn-enviar:disabled { opacity: 0.4; cursor: not-allowed; }
	.btn-enviar:active { filter: brightness(0.9); }

	.exito { text-align: center; padding: 40px 0; }
	.exito h2 { color: #2e7d32; font-size: 28px; margin: 0 0 12px; }
	.exito p { color: #666; margin: 4px 0; }
	.btn-volver { display: inline-block; margin-top: 20px; padding: 12px 24px; background: #2e7d32; color: #fff; border-radius: 10px; text-decoration: none; font-weight: 600; }
</style>
