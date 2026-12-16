<script lang="ts">
	import { onMount } from 'svelte';
	import CapturaManual from '$lib/portal/CapturaManual.svelte';
	import PanelAgotados from '$lib/portal/PanelAgotados.svelte';
	import Icono from '$lib/portal/Icono.svelte';

	import TarjetaPedido from '$lib/portal/TarjetaPedido.svelte';
	import { CANALES_CAPTURA, ETIQUETA_CANAL, NOMBRE_CANAL, TABS } from '$lib/portal/acceso';
	import { pedidosVivos } from '$lib/portal/pedidos.svelte';
	import type { Canal } from '$lib/types';

	let { data } = $props();
	const tab: Canal | 'todos' = 'todos';
	let canalCaptura = $state<Canal>('interno');
	const canalActivo = $derived(tab === 'todos' ? canalCaptura : tab);
	let sonido = $state(false);
	let destello = $state<Canal | null>(null);
	import { api } from '$lib/api';
	import type { Pedido, Producto } from '$lib/types';

	let capturando = $state(false);
	let agotados = $state(false);
	let turnosHoy = $state<{ nombre: string; abiertoEn: number; cerradoEn: number | null }[]>([]);
	let agregandoA = $state<Pedido | null>(null);
	let productosLista = $state<Producto[]>([]);
	let agregandoOcupado = $state(false);

	async function abrirAgregar(p: Pedido) {
		agregandoA = p;
		if (!productosLista.length) productosLista = await api.productos();
	}

	async function agregarProducto(prod: Producto) {
		if (!agregandoA || agregandoOcupado) return;
		agregandoOcupado = true;
		try {
			const r = await fetch(`/api/pedidos/${agregandoA.id}/items`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ items: [{ productoId: prod.id, cantidad: 1, opcionIds: [] }] })
			});
			if (!r.ok) { const d = await r.json(); alert(d.error); return; }
			await pv.recargar();
			agregandoA = null;
		} catch (e) { alert((e as Error).message); }
		finally { agregandoOcupado = false; }
	}
	let verCerrados = $state(false);
	let ctx: AudioContext | undefined;
	const puedeCobrar = $derived(data.usuario?.rol !== 'cocina');

	const pv = pedidosVivos((p) => {
		destello = p.canal;
		setTimeout(() => (destello = null), 3000);
		if (sonido) {
			pitar();
			const detalles = p.items.map(i => {
				let txt = `${i.cantidad} ${i.nombre}`;
				const ops = i.opciones?.map(o => o.nombre).filter(Boolean);
				if (ops?.length) txt += `, con ${ops.join(' y ')}`;
				if (i.notas) txt += `. ${i.notas}`;
				return txt;
			}).join('. ');
			const nota = p.notas ? `. Nota especial: ${p.notas}` : '';
			const llevar = p.notas?.toLowerCase().includes('llevar') ? ' Para llevar.' : '';
			// Intentar anunciar inmediatamente y con retry
			setTimeout(() => anunciar(`¡Nuevo pedido! Turno ${p.turno}.${llevar} ${detalles}${nota}. ¡Apúrale!`), 500);
		}
	});
	async function cargarTurnosHoy() {
		try {
			const r = await fetch('/api/turno-caja');
			if (!r.ok) return;
			const d = await r.json();
			// Cargar todos los turnos de hoy via movimientos (fondos iniciales)
			const movs = await api.movimientosCaja();
			const fondos = movs.filter((m: any) => m.tipo === 'fondo_inicial');
			turnosHoy = fondos.map((m: any) => ({
				nombre: m.usuario || '?',
				abiertoEn: m.creadoEn,
				cerradoEn: null as number | null
			})).reverse();
			// Marcar el turno activo
			if (d.turno) {
				const activo = turnosHoy.find(t => t.nombre === d.turno.nombre);
				if (activo) activo.cerradoEn = null;
				// Los demás ya cerraron
				for (const t of turnosHoy) {
					if (t !== activo) {
						// Aproximar cierre con el inicio del siguiente
						const idx = turnosHoy.indexOf(t);
						if (idx < turnosHoy.length - 1) t.cerradoEn = turnosHoy[idx + 1].abiertoEn;
						else t.cerradoEn = Date.now();
					}
				}
			} else {
				// Todos cerrados
				for (let i = 0; i < turnosHoy.length; i++) {
					if (i < turnosHoy.length - 1) turnosHoy[i].cerradoEn = turnosHoy[i + 1].abiertoEn;
					else turnosHoy[i].cerradoEn = Date.now();
				}
			}
		} catch {}
	}

	onMount(() => {
		cargarVoces();
		cargarTurnosHoy();
		return pv.iniciar();
	});

	function pitar() {
		if (!ctx) return;
		[880, 1175].forEach((f, i) => {
			const o = ctx!.createOscillator();
			const g = ctx!.createGain();
			o.frequency.value = f;
			o.connect(g).connect(ctx!.destination);
			const t = ctx!.currentTime + i * 0.2;
			g.gain.setValueAtTime(0.25, t);
			g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
			o.start(t);
			o.stop(t + 0.4);
		});
	}
	let voces: SpeechSynthesisVoice[] = [];
	function cargarVoces() {
		if (typeof speechSynthesis === 'undefined') return;
		voces = speechSynthesis.getVoices();
		if (!voces.length) speechSynthesis.addEventListener('voiceschanged', () => (voces = speechSynthesis.getVoices()), { once: true });
	}

	function anunciar(texto: string) {
		if (typeof speechSynthesis === 'undefined') return;
		// Recargar voces por si no se cargaron
		if (!voces.length) voces = speechSynthesis.getVoices();
		speechSynthesis.cancel();
		const u = new SpeechSynthesisUtterance(texto);
		u.lang = 'es-MX';
		u.rate = 0.85;
		u.pitch = 1.05;
		u.volume = 1;
		const voz = voces.find((v) => /es.MX/i.test(v.lang.replace('_', '-')))
			?? voces.find((v) => v.lang.startsWith('es'))
			?? voces[0];
		if (voz) u.voice = voz;
		speechSynthesis.speak(u);
	}
	const DATOS_CURIOSOS = [
		'¿Sabías que México tiene 35 sitios declarados Patrimonio de la Humanidad por la UNESCO? Es el país con más en toda América.',
		'El aguacate es originario de México. Su nombre viene del náhuatl ahuácatl. México produce el 30% del aguacate mundial.',
		'El chocolate viene de México. Los aztecas preparaban una bebida amarga con cacao llamada xocolātl que significa agua amarga.',
		'El chile es originario de México y se cultiva aquí desde hace más de 6,000 años. Existen más de 60 variedades de chile en el país.',
		'Chichén Itzá fue elegida como una de las Nuevas 7 Maravillas del Mundo. La pirámide de Kukulcán tiene 365 escalones, uno por cada día del año.',
		'El ajolote puede regenerar sus extremidades, corazón e incluso partes de su cerebro. Vive en los canales de Xochimilco.',
		'El maíz fue domesticado en México hace unos 9,000 años. Hoy existen más de 60 razas de maíz nativo en el país.',
		'México es el cuarto país con mayor biodiversidad del planeta. Tiene el 10% de todas las especies del mundo.',
		'La tortilla de maíz es el alimento más consumido en México. Se estima que comemos más de 300 tortillas por persona al año.',
		'La vainilla es originaria de México. Los totonacas de Veracruz fueron los primeros en cultivarla hace más de 1,000 años.',
		'El mariachi fue declarado Patrimonio Cultural Inmaterial de la Humanidad por la UNESCO en 2011.',
		'La gastronomía mexicana fue declarada Patrimonio Inmaterial de la Humanidad por la UNESCO en 2010.',
		'México es el mayor productor de plata del mundo.',
		'El jitomate es originario de México. Su nombre viene del náhuatl xītomatl. Italia lo adoptó para hacer sus famosas salsas.',
		'Frida Kahlo es la artista latinoamericana más reconocida en el mundo. Su casa azul en Coyoacán recibe más de 800,000 visitantes al año.',
	];

	function fraseAleatoria() {
		return DATOS_CURIOSOS[Math.floor(Math.random() * DATOS_CURIOSOS.length)];
	}

	function megafono() {
		fetch('/api/frase', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ texto: fraseAleatoria() })
		});
	}

	function activarAudio() {
		if (sonido) return;
		sonido = true;
		ctx ??= new AudioContext();
		void ctx.resume();
		cargarVoces();
	}

	const abierto = (e: string) => e !== 'entregado' && e !== 'cancelado';
	const activos = (c: Canal) => pv.lista.filter((p) => p.canal === c && abierto(p.estado)).length;
	const visibles = $derived(
		pv.lista
			.filter((p) => (tab === 'todos' || p.canal === tab) && (verCerrados || abierto(p.estado)))
			.sort((a, b) => a.creadoEn - b.creadoEn)
	);
	const hayNuevos = (c: Canal) => pv.lista.some((p) => p.canal === c && p.estado === 'nuevo');
	const COLUMNAS = [['nuevo', 'Nuevos'], ['preparando', 'Preparando'], ['listo', 'Listos']] as const;
	const cerrados = $derived(visibles.filter((p) => !abierto(p.estado)));
</script>

<svelte:window onpointerdown={activarAudio} />

<div class="monitor" class:flash={destello}>
	{#if turnosHoy.length > 0}
		<div class="turnos-barra">
			{#each turnosHoy as t, i}
				{@const horaIni = new Date(t.abiertoEn).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' })}
				{@const horaFin = t.cerradoEn ? new Date(t.cerradoEn).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' }) : 'ahora'}
				<div class="turno-bloque" class:turno-activo={!t.cerradoEn}>
					<span class="tb-nombre">{t.nombre}</span>
					<span class="tb-horas">{horaIni} - {horaFin}</span>
				</div>
			{/each}
		</div>
	{/if}

	<section class="pedidos">
		<div class="barra">
			<label class="fila ver"><input type="checkbox" bind:checked={verCerrados} /> Ver cerrados</label>
			<button class="btn sec" onclick={() => (agotados = true)}>Agotados</button>
			<button class="btn sec" onclick={() => (capturando = true)}><Icono nombre="plus" /> Capturar pedido</button>
		</div>

		{#if !pv.conectado}<p class="reconecta" role="status">Reconectando…</p>{/if}
		{#if pv.error}<p class="error" role="alert">{pv.error}</p>{/if}

		<div class="columnas">
			{#each COLUMNAS as [estado, titulo]}
				{@const grupo = visibles.filter((p) => p.estado === estado)}
				<div class="col">
					<h2 class="etiqueta">{titulo} ({grupo.length})</h2>
					{#each grupo as p (p.id)}
						<TarjetaPedido pedido={p} ahora={pv.ahora} {puedeCobrar} accion={pv.accion} onagregar={puedeCobrar ? abrirAgregar : undefined} />
					{:else}
						<p class="vacio">{estado === 'nuevo' ? `Sin pedidos${tab === 'todos' ? '' : ` de ${NOMBRE_CANAL[tab]}`} por ahora.` : 'Nada aquí.'}</p>
					{/each}
				</div>
			{/each}
		</div>
		{#if verCerrados}
			<h2 class="etiqueta">Cerrados hoy ({cerrados.length})</h2>
			<div class="rejilla">
				{#each cerrados as p (p.id)}
					<TarjetaPedido pedido={p} ahora={pv.ahora} {puedeCobrar} accion={pv.accion} onagregar={puedeCobrar ? abrirAgregar : undefined} />
				{:else}
					<p class="vacio">Ningún pedido cerrado{tab === 'todos' ? '' : ` de ${NOMBRE_CANAL[tab]}`}.</p>
				{/each}
			</div>
		{/if}
	</section>

</div>

{#if agotados}<PanelAgotados oncerrar={() => (agotados = false)} />{/if}

{#if capturando}
	<div class="modal-fondo" role="presentation" onclick={(e) => e.target === e.currentTarget && (capturando = false)}>
		<div class="modal" role="dialog" aria-modal="true" aria-label="Capturar pedido">
			<div class="fila" style="justify-content: space-between">
				{#if tab === 'todos'}
					<label class="fila"><h2>Capturar pedido de</h2>
						<select bind:value={canalCaptura}>{#each CANALES_CAPTURA as c}<option value={c}>{NOMBRE_CANAL[c]}</option>{/each}</select>
					</label>
				{:else}
					<h2>Capturar pedido de {NOMBRE_CANAL[tab]}</h2>
				{/if}
				<button class="btn quieto chico" onclick={() => (capturando = false)} aria-label="Cerrar"><Icono nombre="x" /></button>
			</div>
			{#key canalActivo}<CapturaManual canal={canalActivo} onCreado={() => ((capturando = false), pv.recargar())} />{/key}
		</div>
	</div>
{/if}

{#if agregandoA}
	<div class="modal-fondo" role="presentation" onclick={(e) => e.target === e.currentTarget && (agregandoA = null)}>
		<div class="modal-agregar" role="dialog">
			<div class="ma-header">
				<h2>Agregar al pedido #{agregandoA.turno}</h2>
				<button class="ma-cerrar" onclick={() => (agregandoA = null)}>✕</button>
			</div>
			<div class="ma-lista">
				{#each productosLista.filter(p => p.activo) as prod (prod.id)}
					<button class="ma-prod" disabled={agregandoOcupado} onclick={() => agregarProducto(prod)}>
						<span class="ma-nombre">{prod.nombre}</span>
						<span class="ma-precio">${prod.precio}</span>
					</button>
				{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	.monitor { display: grid; grid-template-columns: 1fr; height: calc(100dvh - 52px); transition: box-shadow var(--dur-2); }
	.monitor.flash { box-shadow: inset 0 0 0 6px var(--c-maiz); }

	/* Barra de turnos del día */
	.turnos-barra { display: flex; gap: 2px; padding: var(--sp-2) var(--sp-5); background: var(--c-arena); }
	.turno-bloque { flex: 1; display: flex; flex-direction: column; align-items: center; padding: var(--sp-1) var(--sp-2); background: var(--c-papel); border-radius: var(--r-md); border: 1.5px solid var(--c-linea); }
	.turno-activo { background: var(--c-salvia-claro); border-color: var(--c-hoja); }
	.tb-nombre { font: 700 var(--fs-14) var(--f-titulo); }
	.turno-activo .tb-nombre { color: var(--c-bosque); }
	.tb-horas { font-size: var(--fs-12); color: var(--c-texto-suave); }
	.pedidos { padding: 0 var(--sp-5) var(--sp-5); overflow-y: auto; display: grid; gap: var(--sp-4); align-content: start; }
	.barra { display: flex; gap: var(--sp-3); align-items: center; justify-content: flex-end; flex-wrap: wrap; padding-bottom: var(--sp-3); position: sticky; top: 0; background: var(--c-papel); z-index: 1; }
	.tabs { display: flex; flex: 1 1 100%; overflow-x: auto; border-bottom: 1px solid var(--c-linea); }
	.tab { font: 600 var(--fs-18) var(--f-titulo); letter-spacing: var(--ls-etiqueta); height: 64px; padding: 0 var(--sp-4); flex: none; border: 0; border-bottom: 4px solid transparent; background: none; color: var(--c-hoja); cursor: pointer; display: inline-flex; gap: var(--sp-2); align-items: center; }
	.tab i { width: 10px; height: 10px; border-radius: 50%; background: var(--canal); }
	.tab[aria-selected='true'] { color: var(--c-bosque); border-bottom-color: var(--canal); }
	.cuenta { background: var(--c-salvia-claro); color: var(--c-bosque); border-radius: var(--r-pill); min-width: 28px; padding: 0 var(--sp-2); text-align: center; font-size: var(--fs-14); letter-spacing: 0; line-height: 24px; font-variant-numeric: tabular-nums; }
	.cuenta.nuevos { background: var(--c-barro); color: #fff; }
	.parpadea { animation: pulso .6s 5 alternate; }
	@keyframes pulso { to { background: var(--c-maiz-claro); } }
	.ver { font-size: var(--fs-14); min-height: var(--toque); }
	.ver input { min-height: 0; width: 18px; height: 18px; accent-color: var(--c-hoja-fuerte); }
	.columnas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-4); align-items: start; }
	.col { display: grid; gap: var(--sp-3); align-content: start; }
	.rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: var(--sp-4); align-items: start; }
	.reconecta { margin: 0; justify-self: start; background: var(--c-maiz-claro); color: var(--c-preparando); padding: var(--sp-1) var(--sp-3); border-radius: var(--r-pill); font-size: var(--fs-14); font-weight: 600; }
	@media (max-width: 1100px) {
		.columnas { grid-template-columns: 1fr; }
	}
	@media (max-width: 600px) {
		.pedidos { padding: 0 var(--sp-2) var(--sp-3); gap: var(--sp-3); }
		.barra { gap: var(--sp-2); padding-bottom: var(--sp-2); }
		.tabs { border-bottom: none; gap: 0; }
		.tab { font-size: var(--fs-14); height: 44px; padding: 0 var(--sp-2); }
		.cuenta { min-width: 22px; font-size: var(--fs-12); line-height: 20px; }
		.rejilla { grid-template-columns: 1fr; gap: var(--sp-3); }
	}
	.megafono { background: var(--c-maiz); color: var(--c-bosque); }
	.megafono:hover { background: var(--c-maiz-claro); }
	@media (prefers-reduced-motion: reduce) { .parpadea { animation: none; background: var(--c-maiz-claro); } }
	/* Modal agregar producto */
	.modal-agregar { background: var(--c-papel); border-radius: var(--r-lg); width: 90%; max-width: 420px; max-height: 80vh; display: flex; flex-direction: column; overflow: hidden; }
	.ma-header { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--c-linea); }
	.ma-header h2 { margin: 0; font-size: var(--fs-18); }
	.ma-cerrar { border: 0; background: none; font-size: 20px; cursor: pointer; color: var(--c-texto-suave); }
	.ma-lista { overflow-y: auto; padding: var(--sp-2); display: flex; flex-direction: column; gap: 2px; }
	.ma-prod { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-2) var(--sp-3); border: 0; background: none; border-radius: var(--r-md); cursor: pointer; font: 400 var(--fs-14) var(--f-texto); text-align: left; }
	.ma-prod:hover { background: var(--c-arena); }
	.ma-prod:disabled { opacity: 0.5; }
	.ma-nombre { font-weight: 600; }
	.ma-precio { color: var(--c-bosque); font-weight: 700; }
</style>
