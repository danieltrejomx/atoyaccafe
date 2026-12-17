<script lang="ts">
	import { onMount, tick } from 'svelte';

	type Chat = { telefono: string; nombre: string | null; noLeidos: number; correoTicket: string | null; actualizadoEn: number; ultimo: string | null };
	type Mensaje = { id: number; direccion: 'entra' | 'sale'; texto: string; estado: string | null; error: string | null; usuario: string | null; creadoEn: number };
	type Abierto = { telefono: string; nombre: string | null; correoTicket: string | null; cierra: number; mensajes: Mensaje[] };

	let conectado = $state(true);
	let cargado = $state(false);
	let chats = $state<Chat[]>([]);
	let abierto = $state<Abierto | null>(null);
	let busca = $state('');
	let texto = $state('');
	let enviando = $state(false);
	let error = $state('');
	let lista = $state<HTMLElement>();

	const visibles = $derived(chats.filter((c) => `${c.nombre ?? ''} ${c.telefono}`.toLowerCase().includes(busca.trim().toLowerCase())));
	const puede = $derived(conectado && !!abierto && abierto.cierra > Date.now());

	const tel = (t: string) => t.replace(/^52(\d{2})(\d{4})(\d{4})$/, '$1 $2 $3');
	const hora = (ts: number) => {
		const d = new Date(ts);
		return d.toDateString() === new Date().toDateString()
			? d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })
			: d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
	};
	const ESTADO: Record<string, string> = { sent: 'Enviado', delivered: 'Entregado', read: 'Leído', failed: 'No se entregó' };

	async function pedir<T>(url: string, o?: RequestInit): Promise<T> {
		const r = await fetch(url, o);
		const d = await r.json().catch(() => ({}));
		if (!r.ok) throw new Error(d.error || 'No se pudo conectar');
		return d;
	}

	async function mostrar(d: Abierto) {
		const alFondo = abierto?.telefono !== d.telefono || !lista || lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80;
		abierto = d;
		await tick();
		if (alFondo && lista) lista.scrollTop = lista.scrollHeight;
	}

	async function actualizar() {
		try {
			const t = abierto?.telefono;
			if (t) {
				const d = await pedir<Abierto>(`/api/wa/chats/${t}`);
				if (abierto?.telefono === t) await mostrar(d);
			}
			const d = await pedir<{ conectado: boolean; chats: Chat[] }>('/api/wa/chats');
			conectado = d.conectado;
			chats = d.chats;
			cargado = true;
		} catch (e) { error = (e as Error).message; }
	}

	async function abrir(t: string) {
		error = '';
		texto = '';
		try {
			await mostrar(await pedir<Abierto>(`/api/wa/chats/${t}`));
			chats = chats.map((c) => (c.telefono === t ? { ...c, noLeidos: 0 } : c));
		} catch (e) { error = (e as Error).message; }
	}

	async function enviar(e: SubmitEvent) {
		e.preventDefault();
		if (!abierto || !texto.trim() || enviando) return;
		enviando = true;
		error = '';
		try {
			const d = await pedir<Abierto>(`/api/wa/chats/${abierto.telefono}`, {
				method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texto })
			});
			texto = '';
			await mostrar(d);
		} catch (e) { error = (e as Error).message; }
		enviando = false;
	}

	async function correoListo() {
		if (!abierto) return;
		try { await mostrar(await pedir<Abierto>(`/api/wa/chats/${abierto.telefono}`, { method: 'PATCH' })); } catch (e) { error = (e as Error).message; }
	}

	onMount(() => {
		actualizar();
		const i = setInterval(() => { if (!document.hidden) actualizar(); }, 5000);
		return () => clearInterval(i);
	});
</script>

<svelte:head><title>WhatsApp | Atoyac Café</title></svelte:head>

<div class="wa" class:con-chat={!!abierto}>
	<aside>
		<div class="buscar">
			<h1>WhatsApp</h1>
			<input type="search" bind:value={busca} placeholder="Buscar nombre o teléfono" aria-label="Buscar chat" />
		</div>
		{#if !conectado}<p class="aviso">El número oficial todavía no está conectado.</p>{/if}
		{#each visibles as c (c.telefono)}
			<button class="chat" class:sel={abierto?.telefono === c.telefono} onclick={() => abrir(c.telefono)}>
				<span class="c-nom">{c.nombre || tel(c.telefono)}</span>
				<span class="c-hora">{hora(c.actualizadoEn)}</span>
				<span class="c-txt">{c.correoTicket ? 'Pidió su ticket por correo' : c.ultimo}</span>
				{#if c.noLeidos}<span class="c-num" aria-label="{c.noLeidos} sin leer">{c.noLeidos}</span>{/if}
			</button>
		{:else}
			{#if cargado}<p class="vacio">{busca ? 'Ningún chat coincide.' : 'Aquí aparecerán los mensajes de tus clientes.'}</p>{/if}
		{/each}
	</aside>

	<section>
		{#if abierto}
			<header>
				<button class="volver" aria-label="Volver a los chats" onclick={() => (abierto = null)}>‹</button>
				<div><strong>{abierto.nombre || tel(abierto.telefono)}</strong>{#if abierto.nombre}<span>{tel(abierto.telefono)}</span>{/if}</div>
			</header>
			{#if abierto.correoTicket}
				<div class="aviso correo"><span>Mandar ticket a <strong>{abierto.correoTicket}</strong></span><button class="btn sec chico" onclick={correoListo}>Ya lo mandé</button></div>
			{/if}
			<div class="mensajes" bind:this={lista}>
				{#each abierto.mensajes as m (m.id)}
					<div class="msj" class:mio={m.direccion === 'sale'}>
						<p>{#each m.texto.split(/(\*[^*\n]+\*)/) as t}{#if /^\*[^*]+\*$/.test(t)}<strong>{t.slice(1, -1)}</strong>{:else}{t}{/if}{/each}</p>
						<small class:falla={m.estado === 'failed'} title={m.error}>{hora(m.creadoEn)}{#if m.direccion === 'sale'}{m.usuario ? `, ${m.usuario}` : ', automático'}. {ESTADO[m.estado ?? ''] ?? ''}{/if}</small>
					</div>
				{/each}
			</div>
			{#if error}<p class="error" role="alert">{error}</p>{/if}
			{#if puede}
				<form onsubmit={enviar}>
					<input bind:value={texto} placeholder="Escribe un mensaje" aria-label="Mensaje" maxlength="4000" autocomplete="off" />
					<button class="btn" disabled={!texto.trim() || enviando}>Enviar</button>
				</form>
			{:else}
				<p class="aviso">{conectado ? 'Pasaron más de 24 horas desde su último mensaje. Podrás contestar cuando vuelva a escribir.' : 'Podrás contestar cuando el número esté conectado.'}</p>
			{/if}
		{:else}
			<p class="vacio">{error || 'Elige un chat para leerlo.'}</p>
		{/if}
	</section>
</div>

<style>
	p { margin: 0; }
	/* La bandeja ocupa justo lo que deja libre el menú, mida lo que mida */
	:global(.portal:has(.wa)) { display: flex; flex-direction: column; height: 100dvh; }
	.wa { display: grid; grid-template-columns: 340px minmax(0, 1fr); flex: 1; min-height: 0; background: var(--c-blanco); }
	aside { border-right: 1px solid var(--c-linea); overflow-y: auto; }
	.buscar { position: sticky; top: 0; z-index: 1; display: grid; gap: var(--sp-3); padding: var(--sp-4); background: var(--c-blanco); }
	h1 { font-size: var(--fs-24); }
	.buscar input { width: 100%; box-sizing: border-box; }
	.chat { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px var(--sp-2); width: 100%; padding: var(--sp-3) var(--sp-4); border: 0; border-bottom: 1px solid var(--c-linea); background: none; color: inherit; text-align: left; font-size: var(--fs-14); cursor: pointer; }
	.chat:hover { background: var(--c-papel); }
	.chat:focus-visible { outline: 2px solid var(--c-hoja); outline-offset: -2px; }
	.sel, .sel:hover { background: var(--c-salvia-claro); }
	.c-nom { font-weight: 700; font-size: var(--fs-16); }
	.c-hora { color: var(--c-texto-suave); font-size: var(--fs-12); }
	.c-nom, .c-txt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.c-txt { color: var(--c-texto-suave); }
	.c-num { justify-self: end; min-width: 20px; box-sizing: border-box; padding: 0 6px; border-radius: 10px; background: var(--c-listo); color: #fff; font-size: var(--fs-12); font-weight: 700; line-height: 20px; text-align: center; }

	section { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--c-papel); }
	section > .vacio { margin: auto; }
	header { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); background: var(--c-blanco); border-bottom: 1px solid var(--c-linea); }
	header span { margin-left: var(--sp-2); color: var(--c-texto-suave); font-size: var(--fs-14); }
	.volver { display: none; width: 44px; height: 44px; border: 0; background: none; color: inherit; font-size: 28px; cursor: pointer; }
	.mensajes { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: var(--sp-2); padding: var(--sp-4); }
	.msj { max-width: min(75%, 520px); align-self: flex-start; padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); background: var(--c-blanco); }
	.mio { align-self: flex-end; background: var(--c-listo-bg); }
	.msj p { white-space: pre-wrap; overflow-wrap: anywhere; }
	.msj small { color: var(--c-texto-suave); font-size: var(--fs-12); }
	.msj small.falla { color: var(--c-peligro); font-weight: 600; }
	form { display: flex; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); background: var(--c-blanco); border-top: 1px solid var(--c-linea); }
	form input { flex: 1; min-width: 0; }
	.aviso { padding: var(--sp-3) var(--sp-4); background: var(--c-maiz-claro); font-size: var(--fs-14); }
	.correo { display: flex; justify-content: space-between; align-items: center; gap: var(--sp-3); }
	.correo span { min-width: 0; overflow-wrap: anywhere; }
	.error { padding: 0 var(--sp-4); }

	@media (max-width: 760px) {
		.wa { grid-template-columns: minmax(0, 1fr); }
		section { display: none; }
		.con-chat aside { display: none; }
		.con-chat section { display: flex; }
		.volver { display: block; }
	}
</style>
