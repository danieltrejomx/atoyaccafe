<script lang="ts">
	import { onMount } from 'svelte';
	import Boton from '$lib/ui/Boton.svelte';

	type Contacto = { jid: string; nombre: string | null; creadoEn: number; ultimoMensaje: number };

	let contactos = $state<Contacto[]>([]);
	let total = $state(0);
	let mensaje = $state('');
	let enviando = $state(false);
	let resultado = $state('');
	let error = $state('');

	function telefono(jid: string) {
		return jid.replace('@s.whatsapp.net', '');
	}
	function fecha(ts: number) {
		return new Date(ts).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
	}

	async function cargar() {
		try {
			const r = await fetch('/api/wa/contactos');
			const d = await r.json();
			contactos = d.contactos ?? [];
			total = d.total ?? 0;
		} catch (e) {
			error = (e as Error).message;
		}
	}

	async function enviarPromo() {
		if (!mensaje.trim() || enviando) return;
		if (!confirm(`¿Enviar este mensaje a ${total} contactos?`)) return;
		enviando = true;
		resultado = '';
		error = '';
		try {
			const r = await fetch('/api/wa/promo', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ texto: mensaje })
			});
			const d = await r.json();
			if (!r.ok) throw new Error(d.error);
			resultado = `Enviado a ${d.enviados} de ${total} contactos`;
			mensaje = '';
		} catch (e) {
			error = (e as Error).message;
		} finally {
			enviando = false;
		}
	}

	onMount(cargar);
</script>

<div class="wa-page">
	<h1>WhatsApp</h1>

	<!-- Enviar promo -->
	<section class="promo">
		<h2>Enviar promoción</h2>
		<p class="desc">Envía un mensaje a todos los contactos que han escrito al WhatsApp del café ({total} contactos).</p>
		<textarea bind:value={mensaje} rows="4" placeholder="Escribe tu promoción aquí... Puedes usar *negritas* y emojis 🎉"></textarea>
		<div class="acciones">
			<Boton tamano="lg" disabled={!mensaje.trim() || enviando} onclick={enviarPromo}>
				{enviando ? 'Enviando...' : `Enviar a ${total} contactos`}
			</Boton>
		</div>
		{#if resultado}<p class="ok">{resultado}</p>{/if}
		{#if error}<p class="err">{error}</p>{/if}
	</section>

	<!-- Lista de contactos -->
	<section class="contactos">
		<h2>Contactos ({total})</h2>
		{#if contactos.length === 0}
			<p class="vacio">Aún no hay contactos. Cuando alguien escriba al WhatsApp del café aparecerá aquí.</p>
		{:else}
			<div class="tabla-wrap">
				<table>
					<thead>
						<tr>
							<th>Teléfono</th>
							<th>Nombre</th>
							<th>Primer contacto</th>
							<th>Último mensaje</th>
						</tr>
					</thead>
					<tbody>
						{#each contactos as c (c.jid)}
							<tr>
								<td class="tel">{telefono(c.jid)}</td>
								<td>{c.nombre || '—'}</td>
								<td>{fecha(c.creadoEn)}</td>
								<td>{fecha(c.ultimoMensaje)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>

<style>
	.wa-page { padding: var(--sp-5); max-width: 900px; margin: 0 auto; }
	h1 { font: 700 var(--fs-32) var(--f-titulo); margin: 0 0 var(--sp-5); }
	h2 { font: 600 var(--fs-20) var(--f-titulo); margin: 0 0 var(--sp-2); }
	.desc { margin: 0 0 var(--sp-3); color: var(--c-texto-suave); font-size: var(--fs-14); }
	.promo { background: var(--c-papel); border-radius: var(--r-lg); padding: var(--sp-5); margin-bottom: var(--sp-5); box-shadow: var(--sh-1); }
	textarea {
		width: 100%;
		border: 1.5px solid var(--c-linea-fuerte);
		border-radius: var(--r-md);
		padding: var(--sp-3);
		font: 400 var(--fs-16) var(--f-texto);
		resize: vertical;
		background: var(--c-blanco);
	}
	textarea:focus { outline: none; box-shadow: var(--foco); }
	.acciones { margin-top: var(--sp-3); }
	.ok { color: var(--c-hoja-fuerte); font-weight: 600; margin: var(--sp-2) 0 0; }
	.err { color: var(--c-peligro); font-weight: 600; margin: var(--sp-2) 0 0; }
	.contactos { background: var(--c-papel); border-radius: var(--r-lg); padding: var(--sp-5); box-shadow: var(--sh-1); }
	.vacio { color: var(--c-texto-suave); }
	.tabla-wrap { overflow-x: auto; margin-top: var(--sp-3); }
	table { width: 100%; border-collapse: collapse; font-size: var(--fs-14); }
	th { text-align: left; padding: var(--sp-2) var(--sp-3); border-bottom: 2px solid var(--c-linea); font-weight: 600; color: var(--c-texto-suave); }
	td { padding: var(--sp-2) var(--sp-3); border-bottom: 1px solid var(--c-linea); }
	.tel { font-variant-numeric: tabular-nums; font-weight: 600; }
</style>
