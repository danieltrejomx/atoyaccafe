<script lang="ts">
	import '$lib/portal/portal.css';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { NAV, pesos } from '$lib/portal/acceso';
	import type { CierreTurno, ResumenTurno } from '$lib/portal/cierre';
	import { api, type TurnoCaja } from '$lib/api';
	import Icono from '$lib/portal/Icono.svelte';
	import Intercom from '$lib/portal/Intercom.svelte';
	import { crearStream } from '$lib/stream.svelte';

	let { data, children } = $props();
	const items = $derived(data.usuario ? NAV.filter((n) => n.roles.includes(data.usuario!.rol)) : []);

	// Hamburger menu state (mobile)
	let menuAbierto = $state(false);
	function cerrarMenu() { menuAbierto = false; }

	let turno = $state<TurnoCaja | null>(null);
	let cargandoTurno = $state(true);
	let cajaInicial = $state('400');
	let ultimoCierre = $state<number | null>(null);
	let ultimoNombre = $state<string | null>(null);
	let errorTurno = $state('');
	let cerrando = $state(false);
	let enviando = $state(false);
	let adminSinTurno = $state(false);
	const esAdmin = $derived(data.usuario?.rol === 'admin');
	interface PropinaPersona { nombre: string; bruto: number; neto: number }
	const CAJA_BASE = 400;
	let resumenTurno = $state<ResumenTurno | null>(null);
	let entregarA = $state<string>('');
	let contado = $state<number | string | null>('');
	let cierreHecho = $state<CierreTurno | null>(null);
	/** Qué hacer después de ver el ticket: salir, o abrir mi turno (si cerré el de otra persona). */
	let despuesDeCierre = $state<'salir' | 'abrir'>('salir');
	const contadoNum = $derived(contado === '' || contado == null || isNaN(Number(contado)) ? null : Math.round(Number(contado)));
	const diferencia = $derived(resumenTurno && contadoNum != null && !isNaN(contadoNum) ? contadoNum - resumenTurno.esperado : null);
	const aEntregar = $derived(contadoNum != null && !isNaN(contadoNum) ? Math.max(0, contadoNum - CAJA_BASE) : 0);

	// Badge de pedidos nuevos para el tab Monitor
	let badgeMonitor = $state(0);
	const enMonitor = $derived(page.url.pathname.replace(/\/$/, '') === '/portal');

	$effect(() => {
		if (enMonitor) badgeMonitor = 0;
	});

	const streamBadge = crearStream({
		'pedido.creado': () => {
			if (!enMonitor) badgeMonitor++;
		}
	});

	onMount(() => {
		streamBadge.abrir();
		return streamBadge.cerrar;
	});

	async function cargarResumenTurno() {
		resumenTurno = null;
		contado = '';
		entregarA = '';
		errorTurno = '';
		try { resumenTurno = await api.resumenTurnoAbierto(); }
		catch (e) { errorTurno = (e as Error).message; }
	}

	const esCajaOAdmin = $derived(data.usuario?.rol === 'admin' || data.usuario?.rol === 'caja');
	const turnoAjeno = $derived(turno && data.usuario && turno.usuarioId !== data.usuario.id);

	function hoyNegocio() {
		return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' });
	}

	onMount(async () => {
		if (!data.usuario) { cargandoTurno = false; return; }
		try {
			const r = await api.turnoActivo();
			turno = r.turno;
			// Si el turno es de un día anterior, cerrarlo y abrir uno nuevo con $400
			if (turno && turno.fecha !== hoyNegocio() && esCajaOAdmin) {
				try {
					await api.cerrarTurno({ olvidado: true });
					const nuevo = await api.abrirTurno(400);
					turno = nuevo.turno;
				} catch { /* si falla, dejar que el flujo normal lo maneje */ }
			}
			// Admin entra directo si ya hay turno abierto
			if (turno && esAdmin) adminSinTurno = true;
		} catch { /* sin turno */ }
		// Si no hay turno activo, buscar cuánto dejó el último turno cerrado
		if (!turno && esCajaOAdmin) {
			try {
				const r2 = await fetch('/api/turno-caja/ultimo');
				if (r2.ok) {
					const d = await r2.json();
					if (d.cajaCierre != null) {
						ultimoCierre = d.cajaCierre;
						ultimoNombre = d.nombre || null;
						cajaInicial = String(d.cajaCierre);
					}
				}
			} catch {}
		}
		cargandoTurno = false;
	});

	async function abrirTurno() {
		const val = parseInt(cajaInicial);
		if (isNaN(val) || val < 0) { errorTurno = 'Ingresa un monto válido.'; return; }
		enviando = true;
		errorTurno = '';
		try {
			const r = await api.abrirTurno(val);
			turno = r.turno;
		} catch (e) {
			const msg = (e as Error).message;
			// Si ya hay turno abierto, recuperarlo y continuar
			if (msg.includes('Ya hay un turno abierto')) {
				try {
					const r = await api.turnoActivo();
					turno = r.turno;
				} catch { errorTurno = msg; }
			} else {
				errorTurno = msg;
			}
		}
		enviando = false;
	}

	const hora = (ts: number) => new Date(ts).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Mexico_City' });

	async function confirmarCierre() {
		if (contadoNum == null || isNaN(contadoNum) || contadoNum < 0) { errorTurno = 'Escribe cuánto efectivo contaste.'; return; }
		if (aEntregar > 0 && !entregarA) { errorTurno = '¿A quién entregas el dinero? Si no hay nadie, elige Bolsa.'; return; }
		enviando = true;
		errorTurno = '';
		try {
			const r = await api.cerrarTurno({ efectivoContado: contadoNum, entregaA: entregarA || 'Bolsa' });
			cierreHecho = r.cierre ?? null;
			cerrando = false;
		} catch (e) {
			errorTurno = (e as Error).message;
		}
		enviando = false;
	}

	function cerrarTurnoAjeno() {
		despuesDeCierre = 'abrir';
		cerrando = true;
		cargarResumenTurno();
	}

	async function terminarCierre() {
		const c = cierreHecho;
		cierreHecho = null;
		if (despuesDeCierre === 'abrir' && c) {
			despuesDeCierre = 'salir';
			turno = null;
			cajaInicial = String(c.cajaCierre);
			ultimoCierre = c.cajaCierre;
			ultimoNombre = c.nombre;
			return;
		}
		salirSinCerrar();
	}

	function salirSinCerrar() {
		window.location.href = '/api/logout';
	}
</script>

<svelte:head><title>Portal | Atoyac Café</title></svelte:head>

<div class="portal">
	{#if data.usuario}
		<nav>
			<strong class="marca">Atoyac</strong>

			<!-- Desktop nav links -->
			<div class="nav-links">
				{#each items as n}
					<a href={n.href} aria-current={page.url.pathname.replace(/\/$/, '') === n.href ? 'page' : undefined}>
						{n.texto}
						{#if n.href === '/portal' && badgeMonitor > 0}
							<span class="badge-pedidos">{badgeMonitor}</span>
						{/if}
					</a>
				{/each}
			</div>

			{#if turno}
				<span class="turno-info">Turno: {turno.nombre} · Caja inicial: {pesos(turno.cajaInicial)}</span>
			{/if}
			{#if data.usuario}
				<Intercom rol={data.usuario.rol} />
			{/if}
			<span class="yo">{data.usuario.nombre}</span>
			{#if esCajaOAdmin && turno}
				<button class="btn quieto chico cerrar-btn desktop-only" onclick={() => { cerrando = true; cargarResumenTurno(); }}>
					<Icono nombre="salir" /> Cerrar turno
				</button>
				<button class="btn quieto chico cerrar-btn desktop-only" onclick={salirSinCerrar}>
					Salir
				</button>
			{:else if adminSinTurno}
				<button class="btn quieto chico cerrar-btn desktop-only" onclick={() => (adminSinTurno = false)}>
					Abrir turno
				</button>
				<button class="btn quieto chico cerrar-btn desktop-only" onclick={salirSinCerrar}>
					<Icono nombre="salir" /> Salir
				</button>
			{:else}
				<button class="btn quieto chico cerrar-btn desktop-only" onclick={salirSinCerrar}>
					<Icono nombre="salir" /> Salir
				</button>
			{/if}

			<!-- Hamburger button (mobile only) -->
			<button class="hamburguesa" onclick={() => (menuAbierto = true)} aria-label="Abrir menú" aria-expanded={menuAbierto}>
				<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
					<line x1="2" y1="5" x2="20" y2="5"/>
					<line x1="2" y1="11" x2="20" y2="11"/>
					<line x1="2" y1="17" x2="20" y2="17"/>
				</svg>
				{#if badgeMonitor > 0}
					<span class="badge-hamburguesa">{badgeMonitor}</span>
				{/if}
			</button>
		</nav>

		<!-- Mobile slide-out menu backdrop -->
		{#if menuAbierto}
			<div class="menu-fondo" role="presentation" onclick={cerrarMenu}></div>
			<aside class="menu-lateral" aria-label="Menú de navegación">
				<div class="menu-lateral-links">
					{#each items as n}
						<a
							href={n.href}
							class="menu-lateral-link"
							aria-current={page.url.pathname.replace(/\/$/, '') === n.href ? 'page' : undefined}
							onclick={cerrarMenu}
						>
							{n.texto}
							{#if n.href === '/portal' && badgeMonitor > 0}
								<span class="badge-pedidos">{badgeMonitor}</span>
							{/if}
						</a>
					{/each}
				</div>
				<div class="menu-lateral-footer">
					<span class="menu-usuario">{data.usuario.nombre}</span>
					{#if esCajaOAdmin && turno}
						<button class="btn sec" onclick={() => { cerrarMenu(); cerrando = true; cargarResumenTurno(); }}>
							<Icono nombre="salir" /> Cerrar turno
						</button>
						<button class="btn sec" onclick={salirSinCerrar}>
							Salir sin cerrar turno
						</button>
					{:else if adminSinTurno}
						<button class="btn sec" onclick={() => { cerrarMenu(); adminSinTurno = false; }}>
							Abrir turno
						</button>
						<button class="btn sec" onclick={salirSinCerrar}>
							<Icono nombre="salir" /> Salir
						</button>
					{:else}
						<button class="btn sec" onclick={salirSinCerrar}>
							<Icono nombre="salir" /> Salir
						</button>
					{/if}
				</div>
			</aside>
		{/if}

		{#if cargandoTurno}
			<main class="centro-turno"><p>Cargando...</p></main>
		{:else if turnoAjeno && !esAdmin}
			<!-- Hay un turno abierto de otra persona -->
			<main class="centro-turno">
				<div class="tarjeta turno-card">
					<div class="turno-ajeno-banner">
						<span class="ta-dot"></span>
						<span>En turno: <strong>{turno?.nombre}</strong></span>
					</div>
					<h1>Hola, {data.usuario?.nombre}</h1>
					<p class="suave">Si abres tu turno, se le cerrar&aacute; el turno a <strong>{turno?.nombre}</strong>.</p>
					<p class="suave">Primero hay que hacer su cierre: cuenta el efectivo de la caja.</p>
					{#if errorTurno}<p class="error">{errorTurno}</p>{/if}
					<button class="btn lg" onclick={cerrarTurnoAjeno} disabled={enviando}>Hacer el cierre de {turno?.nombre}</button>
				</div>
			</main>
		{:else if !turno && esCajaOAdmin && !adminSinTurno}
			<!-- Abrir turno -->
			<main class="centro-turno">
				<div class="tarjeta turno-card">
					<h1>Abrir turno</h1>
					<p class="suave">Hola, {data.usuario.nombre}.</p>
					{#if ultimoCierre != null && ultimoNombre}
						<p class="suave"><strong>{ultimoNombre}</strong> te dejó <strong>{pesos(ultimoCierre)}</strong> en caja. ¿Confirmas?</p>
					{:else if ultimoCierre != null}
						<p class="suave">El turno anterior dejó <strong>{pesos(ultimoCierre)}</strong> en caja.</p>
					{/if}
					<label class="campo">Empiezas con ($)
						<input type="number" bind:value={cajaInicial} placeholder="400" min="0" autofocus
							onkeydown={(e) => e.key === 'Enter' && abrirTurno()} />
					</label>
					{#if errorTurno}<p class="error">{errorTurno}</p>{/if}
					<button class="btn lg" onclick={abrirTurno} disabled={enviando}>{enviando ? 'Abriendo…' : `Abrir turno · ${pesos(parseInt(cajaInicial) || 0)}`}</button>
					{#if esAdmin}
						<button class="btn sec" onclick={() => (adminSinTurno = true)}>Entrar sin abrir turno</button>
					{/if}
				</div>
			</main>
		{:else}
			{@render children()}
		{/if}
	{:else}
		{@render children()}
	{/if}
</div>

<!-- Modal cerrar turno -->
{#if cerrando}
	<div class="modal-fondo portal" role="presentation" onclick={(e) => e.target === e.currentTarget && (cerrando = false)}>
		<div class="modal turno-card" role="dialog" aria-modal="true" aria-label="Cerrar turno">
			<h2>Cierre de turno{resumenTurno ? ` · ${resumenTurno.nombre}` : ''}</h2>
			{#if resumenTurno}
				{@const r = resumenTurno}
				<div class="resumen-turno">
					<div class="rt-fila"><span>Empezó con</span><strong>{pesos(r.fondoInicial)}</strong></div>
					<div class="rt-fila"><span>Ventas en efectivo</span><strong class="rt-propina-color">+{pesos(r.efectivo)}</strong></div>
					{#if r.ingresos > 0}<div class="rt-fila"><span>Otros ingresos</span><strong>+{pesos(r.ingresos)}</strong></div>{/if}
					{#if r.gastos > 0}
						<div class="rt-fila"><span>Gastos / retiros</span><strong class="rojo-txt">−{pesos(r.gastos)}</strong></div>
						{#each r.detalleGastos as g}<div class="rt-fila rt-sub"><span>{g.concepto}</span><span>{pesos(g.monto)}</span></div>{/each}
					{/if}
					{#if r.propinasNetas > 0}
						<div class="rt-fila"><span>Propinas que te llevas</span><strong class="rojo-txt">−{pesos(r.propinasNetas)}</strong></div>
						<p class="suave" style="margin:0;font-size:11px">Propinas {pesos(r.propinas)} − 2.5% de terminal</p>
					{/if}
					<div class="rt-fila rt-saldo"><span>Debe haber en caja</span><strong>{pesos(r.esperado)}</strong></div>
					<div class="rt-fila"><span>Ventas con tarjeta (van al banco)</span><strong class="azul-txt">{pesos(r.tarjeta)}</strong></div>
				</div>

				<label class="campo">¿Cuánto efectivo contaste? (ya sin tus propinas)
					<input type="number" inputmode="numeric" bind:value={contado} placeholder="0" min="0" autofocus />
				</label>
				{#if diferencia != null}
					<p class="cuadre" class:ok={diferencia === 0} class:sobra={diferencia > 0} class:falta={diferencia < 0}>
						{diferencia === 0 ? '✅ Cuadra exacto' : diferencia > 0 ? `⬆️ Sobran ${pesos(diferencia)}` : `⬇️ Faltan ${pesos(-diferencia)}`}
					</p>
					<div class="rt-fila rt-saldo"><span>Dejas en caja</span><strong>{pesos((contadoNum ?? 0) - aEntregar)}</strong></div>
					{#if aEntregar > 0}
						<p class="rt-seccion" style="margin-top:var(--sp-3)">¿A QUIÉN ENTREGAS {pesos(aEntregar)}?</p>
						<div class="rt-selector-btns">
							{#each ['Aldo', 'Oscar', 'Jen', 'Bolsa'] as n (n)}
								<button class:activo={entregarA === n} onclick={() => (entregarA = n)}>{n === 'Bolsa' ? '👜 Bolsa (no hay nadie)' : n}</button>
							{/each}
						</div>
						{#if entregarA === 'Bolsa'}<p class="suave" style="margin:var(--sp-1) 0">Déjalo amarrado en la bolsa, en el lugar de siempre, y manda la foto del cierre.</p>{/if}
					{/if}
				{/if}
			{:else if !errorTurno}
				<p>Cargando…</p>
			{/if}
			{#if errorTurno}<p class="error">{errorTurno}</p>{/if}
			<div class="turno-btns">
				<button class="btn lg" onclick={confirmarCierre} disabled={enviando || !resumenTurno}>{enviando ? 'Cerrando…' : 'Cerrar turno'}</button>
				<button class="btn sec" onclick={() => { cerrando = false; despuesDeCierre = 'salir'; }}>Cancelar</button>
			</div>
		</div>
	</div>
{/if}

<!-- Ticket del cierre: para tomarle foto -->
{#if cierreHecho}
	{@const c = cierreHecho}
	<div class="modal-fondo portal" role="presentation">
		<div class="modal turno-card ticket" role="dialog" aria-modal="true" aria-label="Ticket de cierre">
			<p class="ticket-aviso">📸 Toma foto de esta pantalla y mándala por WhatsApp</p>
			<h2>Cierre de turno</h2>
			<p class="ticket-quien"><strong>{c.nombre}</strong> · {c.fecha}<br />{hora(c.abiertoEn)} a {hora(c.cerradoEn)}{c.cerroPor !== c.nombre ? ` · cerró ${c.cerroPor}` : ''}</p>
			<div class="resumen-turno">
				<div class="rt-fila"><span>Empezó con</span><strong>{pesos(c.fondoInicial)}</strong></div>
				<div class="rt-fila"><span>Ventas efectivo</span><strong>{pesos(c.efectivo)}</strong></div>
				<div class="rt-fila"><span>Ventas tarjeta</span><strong>{pesos(c.tarjeta)}</strong></div>
				<div class="rt-fila"><span>Total vendido</span><strong>{pesos(c.efectivo + c.tarjeta)}</strong></div>
				{#if c.ingresos > 0}<div class="rt-fila"><span>Otros ingresos</span><strong>{pesos(c.ingresos)}</strong></div>{/if}
				{#if c.gastos > 0}<div class="rt-fila"><span>Gastos / retiros</span><strong>−{pesos(c.gastos)}</strong></div>{/if}
				<div class="rt-fila"><span>Propinas (se las llevó)</span><strong>{pesos(c.propinasNetas)}</strong></div>
				<div class="rt-fila rt-saldo"><span>Debía haber</span><strong>{pesos(c.esperado)}</strong></div>
				<div class="rt-fila"><span>Contó</span><strong>{pesos(c.efectivoContado)}</strong></div>
				<p class="cuadre" class:ok={c.sobrante === 0} class:sobra={c.sobrante > 0} class:falta={c.sobrante < 0}>
					{c.sobrante === 0 ? '✅ Cuadra exacto' : c.sobrante > 0 ? `⬆️ Sobrante ${pesos(c.sobrante)}` : `⬇️ Faltante ${pesos(-c.sobrante)}`}
				</p>
				<div class="rt-fila rt-saldo"><span>Dejó en caja</span><strong>{pesos(c.cajaCierre)}</strong></div>
				{#if c.montoEntrega > 0}
					<div class="rt-fila rt-saldo"><span>{c.entregaA === 'Bolsa' ? '👜 En la bolsa' : `Entregó a ${c.entregaA}`}</span><strong>{pesos(c.montoEntrega)}</strong></div>
				{/if}
			</div>
			<button class="btn lg" onclick={terminarCierre}>{despuesDeCierre === 'abrir' ? 'Ya tomé la foto · Abrir mi turno' : 'Ya tomé la foto · Salir'}</button>
		</div>
	</div>
{/if}

<style>
	.cuadre { margin: var(--sp-2) 0; padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); font-weight: 700; text-align: center; }
	.cuadre.ok { background: #e3f3e6; color: #22603a; }
	.cuadre.sobra { background: #fff4d6; color: #7a5300; }
	.cuadre.falta { background: #fde4e1; color: #9b2c1f; }
	.rt-sub { font-size: 12px; color: var(--c-texto-suave); padding-left: var(--sp-3); }
	.ticket-aviso { margin: 0 0 var(--sp-2); padding: var(--sp-2); background: #fff4d6; border-radius: var(--r-md); text-align: center; font-weight: 700; }
	.ticket-quien { margin: 0 0 var(--sp-2); text-align: center; }
	nav { display: flex; align-items: center; gap: var(--sp-4); padding: var(--sp-2) var(--sp-5); background: var(--c-bosque); color: var(--c-texto-inverso); position: sticky; top: 0; z-index: var(--z-barra); flex-wrap: nowrap; }
	.marca { font: 700 var(--fs-20) var(--f-titulo); margin-right: var(--sp-3); flex-shrink: 0; }
	.nav-links { display: flex; align-items: center; gap: var(--sp-1); flex: 1; flex-wrap: wrap; }
	a { color: var(--c-menta-tv); text-decoration: none; font: 600 var(--fs-16) var(--f-titulo); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-pill); }
	a[aria-current] { color: var(--c-bosque); background: var(--c-papel); }
	a:focus-visible { outline: none; box-shadow: var(--foco); }
	.badge-pedidos {
		display: inline-flex; align-items: center; justify-content: center;
		background: #e53935; color: #fff;
		font-size: 11px; font-weight: 700; line-height: 1;
		min-width: 18px; height: 18px; padding: 0 5px;
		border-radius: 9px;
		margin-left: 2px;
		vertical-align: super;
		animation: badge-pulso 0.3s ease-out;
	}
	@keyframes badge-pulso { from { transform: scale(0.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }
	.yo { margin-left: auto; color: var(--c-menta-tv); font-size: var(--fs-14); flex-shrink: 0; }
	.turno-info { color: var(--c-maiz); font-size: var(--fs-14); font-weight: 600; flex-shrink: 0; }
	.cerrar-btn { color: var(--c-menta-tv) !important; margin-left: var(--sp-2); flex-shrink: 0; }
	nav :global(.btn.quieto) { color: var(--c-menta-tv); }

	/* Hamburger button — hidden on desktop */
	.hamburguesa {
		display: none;
		border: 0;
		background: none;
		color: var(--c-texto-inverso);
		cursor: pointer;
		padding: var(--sp-1);
		border-radius: var(--r-md);
		touch-action: manipulation;
		flex-shrink: 0;
		margin-left: auto;
	}
	.hamburguesa { position: relative; }
	.hamburguesa:hover { background: rgba(255,255,255,0.15); }
	.badge-hamburguesa {
		position: absolute; top: -4px; right: -4px;
		display: flex; align-items: center; justify-content: center;
		background: #e53935; color: #fff;
		font-size: 10px; font-weight: 700; line-height: 1;
		min-width: 16px; height: 16px; padding: 0 4px;
		border-radius: 8px;
		pointer-events: none;
	}

	/* Slide-out menu (mobile) */
	.menu-fondo {
		position: fixed;
		inset: 0;
		background: rgba(0,0,0,0.45);
		z-index: calc(var(--z-barra) + 1);
		animation: fondo-entra 0.2s ease;
	}
	@keyframes fondo-entra { from { opacity: 0; } }
	.menu-lateral {
		position: fixed;
		top: 0;
		left: 0;
		bottom: 0;
		width: 280px;
		max-width: 85vw;
		background: var(--c-bosque);
		color: var(--c-texto-inverso);
		z-index: calc(var(--z-barra) + 2);
		display: flex;
		flex-direction: column;
		padding: var(--sp-6) 0 var(--sp-5);
		animation: lateral-entra 0.22s var(--ease-salida, ease-out);
		box-shadow: 4px 0 24px rgba(0,0,0,0.25);
	}
	@keyframes lateral-entra { from { transform: translateX(-100%); } }
	.menu-lateral-links { flex: 1; display: flex; flex-direction: column; padding: var(--sp-4) 0; overflow-y: auto; }
	.menu-lateral-link {
		display: block;
		padding: var(--sp-3) var(--sp-5);
		color: var(--c-menta-tv);
		text-decoration: none;
		font: 600 var(--fs-18) var(--f-titulo);
		border-left: 3px solid transparent;
		transition: background 0.12s;
	}
	.menu-lateral-link[aria-current] {
		color: #fff;
		background: rgba(255,255,255,0.12);
		border-left-color: var(--c-menta-tv);
	}
	.menu-lateral-link:hover { background: rgba(255,255,255,0.08); }
	.menu-lateral-footer {
		padding: var(--sp-4) var(--sp-5);
		border-top: 1px solid rgba(255,255,255,0.15);
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.menu-usuario { font-size: var(--fs-14); color: var(--c-menta-tv); font-weight: 600; }
	.menu-lateral-footer :global(.btn.sec) { width: 100%; justify-content: center; }

	/* Laptops: que quepan todas las secciones en un renglón */
	@media (min-width: 601px) and (max-width: 1480px) {
		nav { gap: var(--sp-3); }
		.nav-links { gap: 0; }
		.nav-links a { padding-inline: 8px; font-size: var(--fs-14); }
	}
	@media (max-width: 600px) {
		nav { padding: var(--sp-2) var(--sp-3); gap: var(--sp-2); }
		.marca { font-size: var(--fs-16); }
		.nav-links { display: none; }
		.turno-info { display: none; }
		.yo { display: none; }
		.desktop-only { display: none !important; }
		.hamburguesa { display: grid; place-items: center; margin-left: auto; }
	}

	.centro-turno { display: grid; place-content: center; min-height: calc(100dvh - 52px); padding: var(--sp-5); }
	.turno-ajeno-banner { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-2) var(--sp-3); background: #fff3e0; border: 1.5px solid #e65100; border-radius: var(--r-pill); font-size: var(--fs-14); margin-bottom: var(--sp-3); }
	.ta-dot { width: 10px; height: 10px; border-radius: 50%; background: #e65100; animation: pulso 2s infinite; }
	@keyframes pulso { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
	.turno-card { display: grid; gap: var(--sp-4); padding: var(--sp-6); max-width: 400px; text-align: center; }
	.turno-card h1, .turno-card h2 { font-size: var(--fs-24); }
	.campo { display: grid; gap: var(--sp-1); font-weight: 600; font-size: var(--fs-14); text-align: left; }
	.campo input { font: inherit; font-weight: 400; font-size: var(--fs-20); min-height: var(--toque); padding: 10px 14px; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); background: var(--c-papel); color: inherit; text-align: center; }
	.error { color: var(--c-cancelado); font-weight: 600; font-size: var(--fs-14); }
	.turno-btns { display: grid; gap: var(--sp-2); }
	.resumen-turno { background: var(--c-arena); border-radius: var(--r-md); padding: var(--sp-3); display: grid; gap: var(--sp-2); font-size: var(--fs-14); }
	.rt-fila { display: flex; justify-content: space-between; }
	.rt-total { border-top: 1.5px solid var(--c-linea-fuerte); padding-top: var(--sp-2); font-size: var(--fs-16); }
	.rt-saldo { border-top: 2px solid var(--c-bosque); padding-top: var(--sp-2); margin-top: var(--sp-1); }
	.rt-saldo strong { color: var(--c-bosque); font-size: var(--fs-20); }
	.rt-propinas-bloque { border-top: 1.5px solid var(--c-linea-fuerte); padding-top: var(--sp-2); display: grid; gap: var(--sp-1); }
	.rt-propina-titulo { font-weight: 600; }
	.rt-propina-persona { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-1) var(--sp-2); background: var(--c-blanco); border-radius: var(--r-sm); }
	.rt-pp-nombre { font-weight: 700; color: var(--c-hoja-fuerte); }
	.rt-pp-detalle { text-align: right; }
	.rt-pp-detalle strong { color: var(--c-listo); }
	.rt-pp-detalle small { display: block; font-size: 11px; color: var(--c-texto-suave); }
	.rt-corte { border-top: 2px solid var(--c-bosque); padding-top: var(--sp-2); margin-top: var(--sp-1); display: grid; gap: var(--sp-1); }
	.rt-corte h3 { margin: 0; font-size: var(--fs-14); color: var(--c-bosque); font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
	.rt-corte-fila { padding: var(--sp-1) 0; }
	.rt-propina-color { color: var(--c-listo); }
	.rt-dueno { border-top: 1px solid var(--c-linea); padding-top: var(--sp-2); }
	.rt-dueno strong { color: var(--c-bosque); font-size: var(--fs-20); }
	.rt-queda strong { color: var(--c-hoja); }
	.rt-selector { display: grid; gap: var(--sp-1); font: 600 var(--fs-14) var(--f-titulo); }
	.rt-selector-btns { display: flex; gap: var(--sp-2); }
	.rt-selector-btns button { flex: 1; padding: var(--sp-2); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); background: var(--c-blanco); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.rt-selector-btns button.activo { background: var(--c-bosque); color: #fff; border-color: var(--c-bosque); }
	.rt-seccion { font: 700 var(--fs-12) var(--f-titulo); text-transform: uppercase; letter-spacing: 0.08em; color: var(--c-hoja); margin: 0 0 var(--sp-1); }
	.rt-opciones { margin-top: var(--sp-3); padding-top: var(--sp-3); border-top: 1px solid var(--c-linea); display: grid; gap: var(--sp-3); }
	.rt-entrega { margin-top: var(--sp-2); }
	.rt-check { display: flex; align-items: center; gap: var(--sp-2); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.rt-check input { width: 20px; height: 20px; }
	.rt-resultado { margin-top: var(--sp-3); padding: var(--sp-3); background: var(--c-arena); border-radius: var(--r-md); }
	.azul-txt { color: var(--c-nuevo, #42a5f5); }
	.rojo-txt { color: var(--c-cancelado); }
	.rt-propina { color: var(--c-hoja-fuerte); }
	.rt-pedidos { max-height: 150px; overflow-y: auto; font-size: var(--fs-12); padding: var(--sp-2); background: var(--c-blanco); border-radius: var(--r-sm); margin-top: var(--sp-1); }
	.rt-pedido { display: flex; justify-content: space-between; padding: 2px 0; border-bottom: 1px solid var(--c-linea); }
</style>
