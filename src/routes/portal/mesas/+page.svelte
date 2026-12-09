<script lang="ts">
	import { onMount } from 'svelte';
	import { api, type MesaAbierta, type MesaConPedidos } from '$lib/api';
	import { pesos } from '$lib/portal/acceso';
	import type { Pedido, Producto, PagoMetodo } from '$lib/types';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// ── Estado global ────────────────────────────────────────────────────────
	let mesas = $state<MesaAbierta[]>([]);
	let mesaActiva = $state<MesaConPedidos | null>(null);
	let error = $state('');
	let cargando = $state(false);

	// ── Abrir mesa ───────────────────────────────────────────────────────────
	let numeroMesa = $state('');
	let abriendo = $state(false);

	// ── Agregar pedido ───────────────────────────────────────────────────────
	let mostrarPicker = $state(false);
	let cantidades = $state<Record<number, number>>({});
	let enviandoPedido = $state(false);
	let errorPedido = $state('');
	let catActiva = $state(data.productos.length ? (Object.keys(Object.groupBy(data.productos.filter(p => p.activo && p.disponible), p => p.categoria))[0] ?? '') : '');

	// ── Cerrar y cobrar ──────────────────────────────────────────────────────
	let mostrarCobro = $state(false);
	let metodoPago = $state<PagoMetodo>('efectivo');
	let cerrando = $state(false);
	let errorCobro = $state('');

	// ── Totales de mesa activa ───────────────────────────────────────────────
	const pedidosPagados = $derived(
		mesaActiva?.pedidos.filter((p) => p.pagoEstado === 'pagado' && p.estado !== 'cancelado') ?? []
	);
	const pedidosPendientes = $derived(
		mesaActiva?.pedidos.filter((p) => p.pagoEstado === 'pendiente' && p.estado !== 'cancelado') ?? []
	);
	const totalPagado = $derived(pedidosPagados.reduce((s, p) => s + p.total, 0));
	const totalPendiente = $derived(pedidosPendientes.reduce((s, p) => s + p.total, 0));
	const totalMesa = $derived(totalPagado + totalPendiente);

	const PROMO_FOTOS: Record<string, [string, string]> = {
		'Promo de comida': ['/img/dishes/chilaquiles-pollo.jpg', '/img/dishes/cafe-olla.jpg'],
		'Promo Ensalada': ['/img/dishes/ensalada-pollo.jpg', '/img/dishes/agua.png'],
		'Promo Panini': ['/img/dishes/chapata-jamon.jpg', '/img/dishes/agua.png'],
		'Promo Cafetera 1': ['/img/dishes/cafe-olla.jpg', '/img/dishes/mini-donas.jpg'],
		'Promo Cafetera 2': ['/img/dishes/cappuccino.jpg', '/img/dishes/pastel-zanahoria.jpg'],
	};

	// Productos agrupados por categoría para el picker
	const productosPorCategoria = $derived(
		Object.entries(
			Object.groupBy(
				data.productos.filter((p) => p.activo && p.disponible),
				(p) => p.categoria
			)
		) as [string, Producto[]][]
	);

	// Items seleccionados en el picker
	const itemsSeleccionados = $derived(
		Object.entries(cantidades)
			.filter(([, c]) => c > 0)
			.map(([id, cantidad]) => {
				const prod = data.productos.find((p) => p.id === Number(id))!;
				return { prod, cantidad };
			})
	);
	const totalPicker = $derived(itemsSeleccionados.reduce((s, { prod, cantidad }) => s + prod.precio * cantidad, 0));

	// ── Funciones ────────────────────────────────────────────────────────────
	async function cargarMesas() {
		try {
			mesas = await api.mesasAbiertas();
		} catch (e) {
			error = (e as Error).message;
		}
	}

	async function cargarMesaActiva() {
		if (!mesaActiva) return;
		try {
			mesaActiva = await api.mesa(mesaActiva.id);
		} catch (e) {
			error = (e as Error).message;
		}
	}

	const siguienteNumero = $derived(mesas.length === 0 ? 1 : Math.max(...mesas.map(m => m.numero)) + 1);

	async function abrirMesa() {
		const n = siguienteNumero;
		abriendo = true;
		error = '';
		try {
			await api.abrirMesa(n);
			numeroMesa = '';
			await cargarMesas();
		} catch (e) {
			error = (e as Error).message;
		}
		abriendo = false;
	}

	async function seleccionarMesa(mesa: MesaAbierta) {
		cargando = true;
		error = '';
		try {
			mesaActiva = await api.mesa(mesa.id);
		} catch (e) {
			error = (e as Error).message;
		}
		cargando = false;
	}

	function ajustarCantidad(productoId: number, delta: number) {
		const actual = cantidades[productoId] ?? 0;
		const nueva = Math.max(0, actual + delta);
		if (nueva === 0) {
			const { [productoId]: _, ...resto } = cantidades;
			cantidades = resto;
		} else {
			cantidades = { ...cantidades, [productoId]: nueva };
		}
	}

	async function agregarPedido() {
		if (!mesaActiva || itemsSeleccionados.length === 0) return;
		enviandoPedido = true;
		errorPedido = '';
		try {
			await api.crearPedido({
				canal: 'mesa',
				mesaId: mesaActiva.id,
				pagoMetodo: 'efectivo',
				items: itemsSeleccionados.map(({ prod, cantidad }) => ({
					productoId: prod.id,
					cantidad,
					opcionIds: []
				}))
			});
			cantidades = {};
			mostrarPicker = false;
			await cargarMesaActiva();
			await cargarMesas();
		} catch (e) {
			errorPedido = (e as Error).message;
		}
		enviandoPedido = false;
	}

	let esperandoTerminal = $state(false);
	let ordenIdCobro = $state('');
	let propinaMesa = $state<'0' | '10' | '15' | '20' | 'otra'>('0');
	let propinaMesaOtra = $state('');
	const propinaMesaCalc = $derived(
		propinaMesa === '0' ? 0
		: propinaMesa === 'otra' ? Math.max(0, parseInt(propinaMesaOtra || '0', 10))
		: Math.round(totalPendiente * parseInt(propinaMesa) / 100)
	);
	const totalConPropinaMesa = $derived(totalPendiente + propinaMesaCalc);

	async function cobrarYCerrar() {
		if (!mesaActiva) return;
		cerrando = true;
		errorCobro = '';
		try {
			if (metodoPago === 'tarjeta' && totalPendiente > 0) {
				// Crear pedido consolidado para cobrar por terminal
				const pedidoConsolidado = await api.crearPedido({
					canal: 'mesa',
					mesaId: mesaActiva.id,
					pagoMetodo: 'tarjeta',
					propina: propinaMesaCalc,
					cliente: `Mesa ${mesaActiva.numero}`,
					items: [{ nombre: `Cierre Mesa ${mesaActiva.numero}`, precioManual: totalPendiente, cantidad: 1, opcionIds: [] }]
				});
				// Iniciar cobro en terminal
				const r = await fetch('/api/cobro', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ pedidoId: pedidoConsolidado.id })
				});
				const data = await r.json();
				if (!r.ok) throw new Error(data.error || 'No se pudo contactar la terminal');
				ordenIdCobro = data.ordenId;
				esperandoTerminal = true;
				cerrando = false;
				// Polling cada 2 seg
				while (esperandoTerminal) {
					await new Promise(resolve => setTimeout(resolve, 2000));
					if (!esperandoTerminal) break;
					const sr = await fetch(`/api/cobro/${encodeURIComponent(ordenIdCobro)}`);
					const sd = await sr.json();
					if (sd.estado === 'aprobado') {
						esperandoTerminal = false;
						for (const p of pedidosPendientes) {
							await api.confirmarPago(p.id, 'tarjeta');
						}
						await api.cerrarMesa(mesaActiva!.id);
						mesaActiva = null;
						mostrarCobro = false;
						await cargarMesas();
						return;
					} else if (sd.estado !== 'pendiente') {
						esperandoTerminal = false;
						errorCobro = 'No se pudo cobrar. Intenta de nuevo.';
						cerrando = false;
						return;
					}
				}
			} else {
				for (const p of pedidosPendientes) {
					await api.confirmarPago(p.id, metodoPago);
				}
				await api.cerrarMesa(mesaActiva.id);
				mesaActiva = null;
				mostrarCobro = false;
				await cargarMesas();
			}
		} catch (e) {
			errorCobro = (e as Error).message;
		}
		cerrando = false;
	}

	function cancelarCobroTerminal() {
		esperandoTerminal = false;
		fetch(`/api/cobro/${encodeURIComponent(ordenIdCobro)}`, { method: 'DELETE' }).catch(() => {});
		errorCobro = '';
	}

	async function eliminarMesa() {
		if (!mesaActiva) return;
		try {
			await api.cerrarMesa(mesaActiva.id);
			mesaActiva = null;
			await cargarMesas();
		} catch (e) {
			error = (e as Error).message;
		}
	}

	async function eliminarPedido(pedidoId: number) {
		try {
			await api.cambiarEstado(pedidoId, 'cancelado');
			await cargarMesaActiva();
			await cargarMesas();
		} catch (e) {
			error = (e as Error).message;
		}
	}

	// Cobro libre en mesa
	let mostrarCobroLibre = $state(false);
	let montoLibre = $state('');
	let errorLibre = $state('');
	let enviandoLibre = $state(false);

	async function agregarCobroLibre() {
		const monto = parseInt(montoLibre || '0', 10);
		if (monto < 5) { errorLibre = 'Mínimo $5'; return; }
		if (!mesaActiva) return;
		enviandoLibre = true;
		errorLibre = '';
		try {
			await api.crearPedido({
				canal: 'mesa',
				mesaId: mesaActiva.id,
				pagoMetodo: 'efectivo',
				items: [{ nombre: 'Cobro libre', precioManual: monto, cantidad: 1, opcionIds: [] }]
			});
			montoLibre = '';
			mostrarCobroLibre = false;
			await cargarMesaActiva();
			await cargarMesas();
		} catch (e) {
			errorLibre = (e as Error).message;
		}
		enviandoLibre = false;
	}

	function tiempoAbierta(abiertaEn: number): string {
		const min = Math.floor((Date.now() - abiertaEn) / 60000);
		if (min < 1) return 'recién abierta';
		if (min < 60) return `${min} min`;
		const h = Math.floor(min / 60);
		const m = min % 60;
		return m > 0 ? `${h}h ${m}min` : `${h}h`;
	}

	function hora(ts: number) {
		return new Date(ts).toLocaleTimeString('es-MX', {
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'America/Mexico_City'
		});
	}

	onMount(() => {
		cargarMesas();
		const intervalo = setInterval(cargarMesas, 15_000);
		return () => clearInterval(intervalo);
	});
</script>

<div class="pagina">
	<div class="encabezado">
		<h1>Mesas</h1>
		<button class="btn" onclick={abrirMesa} disabled={abriendo}>
			{abriendo ? 'Abriendo…' : `+ Mesa ${siguienteNumero}`}
		</button>
	</div>

	{#if error}<p class="error" role="alert">{error}</p>{/if}

	{#if mesas.length === 0}
		<div class="panel vacio-panel">
			<p class="vacio">No hay mesas abiertas. Abre una para comenzar.</p>
		</div>
	{:else}
		<div class="grilla-mesas">
			{#each mesas as mesa (mesa.id)}
				<button
					class="tarjeta-mesa"
					class:activa={mesaActiva?.id === mesa.id}
					onclick={() => seleccionarMesa(mesa)}
				>
					<span class="num-mesa">Mesa {mesa.numero}</span>
					<span class="total-mesa">{pesos(mesa.total)}</span>
					<span class="tiempo-mesa">{tiempoAbierta(mesa.abiertaEn)}</span>
				</button>
			{/each}
		</div>
	{/if}

	<!-- Panel de mesa activa -->
	{#if cargando}
		<div class="panel"><p>Cargando mesa…</p></div>
	{:else if mesaActiva}
		<div class="panel mesa-detalle">
			<div class="mesa-header">
				<h2>Mesa {mesaActiva.numero}</h2>
				<div class="mesa-acciones">
					<button class="btn sec" onclick={() => { mostrarPicker = true; cantidades = {}; errorPedido = ''; }}>
						+ Agregar pedido
					</button>
					<button class="btn sec" onclick={() => { mostrarCobroLibre = true; montoLibre = ''; errorLibre = ''; }}>
						$ Cobro libre
					</button>
					<button class="btn verde" onclick={() => { mostrarCobro = true; errorCobro = ''; }}>
						Cerrar y cobrar
					</button>
					{#if mesaActiva.pedidos.filter(p => p.estado !== 'cancelado').length === 0}
						<button class="btn-eliminar-mesa" onclick={eliminarMesa}>
							Eliminar mesa
						</button>
					{/if}
					<button class="btn quieto chico" onclick={() => (mesaActiva = null)}>✕</button>
				</div>
			</div>

			<div class="totales-mesa">
				<div class="total-item">
					<span class="etiqueta">Total consumido</span>
					<span class="monto">{pesos(totalMesa)}</span>
				</div>
				<div class="total-item">
					<span class="etiqueta">Pagado</span>
					<span class="monto verde">{pesos(totalPagado)}</span>
				</div>
				<div class="total-item">
					<span class="etiqueta">Por cobrar</span>
					<span class="monto {totalPendiente > 0 ? 'rojo' : ''}">{pesos(totalPendiente)}</span>
				</div>
			</div>

			{#if mesaActiva.pedidos.length === 0}
				<p class="vacio">Sin pedidos en esta mesa todavía.</p>
			{:else}
				<table class="tabla-pedidos">
					<thead>
						<tr><th>Hora</th><th>Productos</th><th class="num">Total</th><th>Estado pago</th></tr>
					</thead>
					<tbody>
						{#each mesaActiva.pedidos.filter(p => p.estado !== 'cancelado') as p (p.id)}
							<tr>
								<td class="hora-col">{hora(p.creadoEn)}</td>
								<td>
									{#each p.items as it}
										<span class="item-linea">{it.cantidad}× {it.nombre}</span>
									{/each}
								</td>
								<td class="num">{pesos(p.total)}</td>
								<td>
									<span class="chip {p.pagoEstado === 'pagado' ? 'chip-pagado' : 'chip-pendiente'}">
										{p.pagoEstado === 'pagado' ? 'Pagado' : 'Pendiente'}
									</span>
									{#if p.pagoEstado === 'pendiente'}
										<button class="btn-eliminar" onclick={() => eliminarPedido(p.id)}>✕</button>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</div>
	{/if}
</div>

<!-- Pantalla completa: Agregar pedido -->
{#if mostrarPicker && mesaActiva}
	<div class="picker-pantalla" role="dialog" aria-modal="true" aria-label="Agregar pedido a mesa">
		<!-- Barra superior -->
		<div class="picker-topbar">
			<button class="picker-volver" onclick={() => (mostrarPicker = false)} aria-label="Volver a la mesa">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
			</button>
			<span class="picker-titulo">Mesa {mesaActiva.numero}</span>
		</div>

		<!-- Categorías horizontales -->
		<div class="picker-cats-barra">
			{#each productosPorCategoria as [cat]}
				<button class="picker-cat-pill" class:activa-cat={catActiva === cat} onclick={() => (catActiva = cat)}>{cat}</button>
			{/each}
		</div>

		<!-- Grilla de productos -->
		<div class="picker-scroll">
			<div class="picker-grilla">
				{#each (productosPorCategoria.find(([c]) => c === catActiva)?.[1] ?? []) as prod (prod.id)}
					{@const pf = PROMO_FOTOS[prod.nombre]}
					{@const cant = cantidades[prod.id] ?? 0}
					<div class="kprod-card" class:seleccionado={cant > 0}>
						{#if pf}
							<div class="kprod-foto kprod-foto-promo" onclick={() => ajustarCantidad(prod.id, 1)}>
								<img src={pf[0]} alt="" class="promo-img" />
								<span class="promo-mas">+</span>
								<img src={pf[1]} alt="" class="promo-img" />
							</div>
						{:else}
							<div class="kprod-foto" onclick={() => ajustarCantidad(prod.id, 1)}>
								{#if prod.foto}<img src={prod.foto} alt={prod.nombre} />{/if}
							</div>
						{/if}
						<span class="kprod-nombre">{prod.nombre}</span>
						<span class="kprod-precio">{pesos(prod.precio)}</span>
						{#if cant > 0}
							<div class="kprod-controles">
								<button class="kprod-ctrl" onclick={() => ajustarCantidad(prod.id, -1)} aria-label="Quitar uno">−</button>
								<span class="kprod-cant">{cant}</span>
								<button class="kprod-ctrl" onclick={() => ajustarCantidad(prod.id, 1)} aria-label="Agregar uno">+</button>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		</div>

		<!-- Barra flotante inferior -->
		{#if itemsSeleccionados.length > 0}
			<div class="picker-barra-bottom">
				{#if errorPedido}<p class="picker-error">{errorPedido}</p>{/if}
				<div class="picker-barra-inner">
					<span class="picker-resumen-txt">{itemsSeleccionados.length} producto{itemsSeleccionados.length !== 1 ? 's' : ''} · {pesos(totalPicker)}</span>
					<button class="picker-agregar-btn" onclick={agregarPedido} disabled={enviandoPedido}>
						{enviandoPedido ? 'Agregando…' : 'Agregar a mesa'}
					</button>
				</div>
			</div>
		{/if}
	</div>
{/if}

<!-- Modal: Cobrar y cerrar -->
{#if mostrarCobro && mesaActiva}
	<div class="modal-fondo" role="presentation" onclick={(e) => e.target === e.currentTarget && (mostrarCobro = false)}>
		<div class="modal cobro-modal" role="dialog" aria-modal="true" aria-label="Cobrar y cerrar mesa">
			<h2>Cobrar y cerrar — Mesa {mesaActiva.numero}</h2>

			<div class="cobro-resumen">
				<div class="total-item">
					<span class="etiqueta">Total a cobrar</span>
					<span class="monto grande">{pesos(totalPendiente)}</span>
				</div>
				{#if totalPagado > 0}
					<p class="suave">Ya pagado previamente: {pesos(totalPagado)}</p>
				{/if}
			</div>

			{#if totalPendiente > 0}
				<fieldset class="metodo-pago">
					<legend>Forma de pago</legend>
					<label><input type="radio" bind:group={metodoPago} value="efectivo" /> Efectivo</label>
					<label><input type="radio" bind:group={metodoPago} value="tarjeta" /> Tarjeta</label>
				</fieldset>
			{/if}

			{#if metodoPago === 'tarjeta' && totalPendiente > 0}
				<div class="propina-mesa">
					<p class="propina-label">¿Propina?</p>
					<div class="propina-opciones">
						{#each [['0', 'Sin propina'], ['10', '10%'], ['15', '15%'], ['20', '20%'], ['otra', 'Otra']] as [val, label]}
							<button class="propina-btn" class:propina-on={propinaMesa === val} onclick={() => (propinaMesa = val as typeof propinaMesa)}>{label}</button>
						{/each}
					</div>
					{#if propinaMesa === 'otra'}
						<input class="propina-input" type="number" bind:value={propinaMesaOtra} placeholder="$" min="0" inputmode="numeric" />
					{/if}
					{#if propinaMesaCalc > 0}
						<p class="propina-total">Propina: {pesos(propinaMesaCalc)} · Total: {pesos(totalConPropinaMesa)}</p>
					{/if}
				</div>
			{/if}

			{#if errorCobro}<p class="error">{errorCobro}</p>{/if}

			{#if esperandoTerminal}
				<div class="terminal-espera">
					<p class="terminal-msg">📱 Acerca o inserta la tarjeta en la terminal</p>
					<p class="suave">Esperando pago de {pesos(totalPendiente)}...</p>
					<button class="btn sec" onclick={cancelarCobroTerminal}>Cancelar cobro</button>
				</div>
			{:else}
				<div class="cobro-btns">
					<button class="btn lg" onclick={cobrarYCerrar} disabled={cerrando}>
						{cerrando ? 'Procesando…' : totalPendiente > 0 ? `Cobrar ${pesos(totalPendiente)} y cerrar` : 'Cerrar mesa'}
					</button>
					<button class="btn sec" onclick={() => (mostrarCobro = false)}>Cancelar</button>
				</div>
			{/if}
		</div>
	</div>
{/if}

{#if mostrarCobroLibre && mesaActiva}
	<div class="modal-fondo" role="presentation" onclick={(e) => e.target === e.currentTarget && (mostrarCobroLibre = false)}>
		<div class="modal cobro-modal" role="dialog" aria-modal="true" aria-label="Cobro libre">
			<h2>Cobro libre — Mesa {mesaActiva.numero}</h2>
			<label class="campo">Monto ($)
				<input type="number" bind:value={montoLibre} placeholder="0" min="5" inputmode="numeric"
					onkeydown={(e) => e.key === 'Enter' && agregarCobroLibre()} />
			</label>
			{#if errorLibre}<p class="error">{errorLibre}</p>{/if}
			<div class="cobro-btns">
				<button class="btn lg" onclick={agregarCobroLibre} disabled={enviandoLibre}>
					{enviandoLibre ? 'Agregando…' : 'Agregar a mesa'}
				</button>
				<button class="btn sec" onclick={() => (mostrarCobroLibre = false)}>Cancelar</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.encabezado { display: flex; align-items: center; gap: var(--sp-4); flex-wrap: wrap; margin-bottom: var(--sp-5); }
	.encabezado h1 { margin: 0; }
	.form-abrir { display: flex; gap: var(--sp-2); align-items: center; }
	.form-abrir input { width: 120px; }

	.grilla-mesas { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: var(--sp-3); margin-bottom: var(--sp-5); }
	.tarjeta-mesa { display: grid; gap: var(--sp-1); padding: var(--sp-4); background: var(--c-papel); border: 2px solid var(--c-linea); border-radius: var(--r-lg); cursor: pointer; text-align: center; transition: border-color 0.15s, box-shadow 0.15s; }
	.tarjeta-mesa:hover { border-color: var(--c-bosque); box-shadow: var(--sombra-sm); }
	.tarjeta-mesa.activa { border-color: var(--c-bosque); background: color-mix(in srgb, var(--c-bosque) 8%, var(--c-papel)); }
	.num-mesa { font: 700 var(--fs-24) var(--f-titulo); }
	.total-mesa { font: 600 var(--fs-20) var(--f-titulo); color: var(--c-bosque); }
	.tiempo-mesa { font-size: var(--fs-12); color: var(--c-hoja); }
	.vacio-panel { text-align: center; padding: var(--sp-6); }

	.mesa-detalle { }
	.mesa-header { display: flex; align-items: center; gap: var(--sp-3); flex-wrap: wrap; margin-bottom: var(--sp-4); }
	.mesa-header h2 { margin: 0; flex: 1; }
	.mesa-acciones { display: flex; gap: var(--sp-2); flex-wrap: wrap; }

	.totales-mesa { display: flex; gap: var(--sp-5); flex-wrap: wrap; margin-bottom: var(--sp-4); padding: var(--sp-3) var(--sp-4); background: color-mix(in srgb, var(--c-bosque) 5%, transparent); border-radius: var(--r-md); }
	.total-item { display: flex; flex-direction: column; gap: 2px; }
	.monto { font: 700 var(--fs-20) var(--f-titulo); }
	.monto.grande { font-size: var(--fs-32); }
	.verde { color: var(--c-listo); }
	.rojo { color: var(--c-cancelado); }

	.tabla-pedidos { width: 100%; border-collapse: collapse; }
	.tabla-pedidos th { text-align: left; font-size: var(--fs-12); text-transform: uppercase; opacity: 0.6; padding-bottom: var(--sp-1); }
	.tabla-pedidos td { padding: var(--sp-2) var(--sp-2) var(--sp-2) 0; border-top: 1px solid var(--c-linea); vertical-align: top; }
	.hora-col { white-space: nowrap; width: 4rem; }
	.num { text-align: right; }
	.item-linea { display: block; font-size: var(--fs-14); }
	.chip { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 600; }
	.chip-pagado { background: var(--c-listo-bg); color: var(--c-listo); }
	.chip-pendiente { background: var(--c-cancelado-bg); color: var(--c-cancelado); }

	/* Pantalla completa picker (kiosk-style) */
	.picker-pantalla {
		position: fixed;
		inset: 0;
		z-index: var(--z-modal, 200);
		background: var(--c-blanco, #fff);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	.picker-topbar {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-3) var(--sp-4);
		background: var(--c-bosque);
		color: var(--c-texto-inverso);
		flex-shrink: 0;
	}
	.picker-volver {
		border: 0;
		background: none;
		color: var(--c-texto-inverso);
		cursor: pointer;
		padding: var(--sp-1);
		border-radius: var(--r-md);
		display: grid;
		place-items: center;
		touch-action: manipulation;
		flex-shrink: 0;
	}
	.picker-volver:hover { background: rgba(255,255,255,0.15); }
	.picker-titulo { font: 700 var(--fs-20) var(--f-titulo); }
	.picker-cats-barra {
		display: flex;
		gap: var(--sp-2);
		padding: var(--sp-3) var(--sp-4);
		overflow-x: auto;
		scrollbar-width: none;
		background: var(--c-papel);
		border-bottom: 1px solid var(--c-linea);
		flex-shrink: 0;
	}
	.picker-cats-barra::-webkit-scrollbar { display: none; }
	.picker-cat-pill {
		padding: var(--sp-2) var(--sp-4);
		border: 1.5px solid var(--c-linea-fuerte);
		border-radius: var(--r-pill);
		background: var(--c-papel);
		font: 600 var(--fs-14) var(--f-titulo);
		cursor: pointer;
		white-space: nowrap;
		flex-shrink: 0;
		touch-action: manipulation;
		transition: background 0.12s, border-color 0.12s;
	}
	.picker-cat-pill.activa-cat { background: var(--c-bosque); color: #fff; border-color: var(--c-bosque); }
	.picker-scroll { flex: 1; overflow-y: auto; padding: var(--sp-4); padding-bottom: 100px; }
	.picker-grilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--sp-4); }

	/* Tarjeta de producto al estilo kiosco */
	.kprod-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--sp-2);
		padding: var(--sp-3) var(--sp-2) var(--sp-2);
		background: var(--c-papel);
		border: 1.5px solid var(--c-linea);
		border-radius: var(--r-lg);
		text-align: center;
		cursor: pointer;
		transition: transform 0.1s, border-color 0.12s;
		touch-action: manipulation;
	}
	.kprod-card.seleccionado { border-color: var(--c-bosque); background: color-mix(in srgb, var(--c-bosque) 5%, var(--c-papel)); }
	.kprod-card:active { transform: scale(0.96); }
	.kprod-foto {
		width: 80px;
		height: 80px;
		border-radius: 50%;
		background: var(--c-arena);
		overflow: hidden;
		display: grid;
		place-items: center;
		cursor: pointer;
		flex-shrink: 0;
	}
	.kprod-foto img { width: 100%; height: 100%; object-fit: cover; }
	.kprod-foto-promo { display: flex; align-items: center; gap: 4px; border-radius: var(--r-lg); width: auto; height: auto; padding: 4px 6px; background: var(--c-arena); }
	.promo-img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; box-shadow: var(--sh-1); }
	.promo-mas { font: 700 16px var(--f-titulo); color: var(--c-hoja-fuerte); }
	.kprod-nombre { font: 600 var(--fs-12) var(--f-titulo); text-transform: uppercase; letter-spacing: 0.03em; line-height: 1.3; }
	.kprod-precio { font: 700 var(--fs-16) var(--f-titulo); color: var(--c-bosque); }
	.kprod-controles {
		display: flex;
		align-items: center;
		gap: var(--sp-1);
		margin-top: var(--sp-1);
	}
	.kprod-ctrl {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: 1.5px solid var(--c-linea-fuerte);
		background: var(--c-papel);
		color: var(--c-texto);
		font-size: 18px;
		font-weight: 700;
		cursor: pointer;
		display: grid;
		place-items: center;
		touch-action: manipulation;
		transition: background 0.1s;
	}
	.kprod-ctrl:active { background: var(--c-bosque); color: #fff; border-color: var(--c-bosque); }
	.kprod-cant { min-width: 24px; text-align: center; font: 700 var(--fs-16) var(--f-titulo); color: var(--c-bosque); }

	/* Barra flotante inferior */
	.picker-barra-bottom {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		background: var(--c-bosque);
		color: var(--c-texto-inverso);
		padding: var(--sp-3) var(--sp-5);
		z-index: calc(var(--z-modal, 200) + 1);
		animation: sube-barra 0.2s var(--ease-salida, ease-out);
	}
	@keyframes sube-barra { from { transform: translateY(100%); opacity: 0; } }
	.picker-barra-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-3);
		max-width: 800px;
		margin: 0 auto;
	}
	.picker-resumen-txt { font: 600 var(--fs-16) var(--f-titulo); }
	.picker-agregar-btn {
		border: 0;
		background: var(--c-papel);
		color: var(--c-bosque);
		font: 700 var(--fs-16) var(--f-titulo);
		padding: var(--sp-2) var(--sp-5);
		border-radius: var(--r-pill);
		cursor: pointer;
		touch-action: manipulation;
		transition: opacity 0.1s;
		white-space: nowrap;
	}
	.picker-agregar-btn:disabled { opacity: 0.5; cursor: not-allowed; }
	.picker-agregar-btn:active { opacity: 0.8; }
	.picker-error { color: var(--c-maiz, #f5c842); font-size: var(--fs-13, 13px); margin: 0 0 var(--sp-1); text-align: center; }

	.btn-eliminar-mesa { border: 1.5px solid var(--c-cancelado); background: none; color: var(--c-cancelado); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.btn-eliminar-mesa:hover { background: var(--c-cancelado); color: #fff; }
	.btn-eliminar { border: 0; background: none; color: var(--c-cancelado); font-size: var(--fs-16); font-weight: 700; cursor: pointer; padding: 2px 8px; border-radius: var(--r-sm); margin-left: var(--sp-2); }
	.btn-eliminar:hover { background: var(--c-cancelado-bg); }

	/* Modal cobro */
	.cobro-modal { width: min(420px, 95vw); padding: var(--sp-6); display: grid; gap: var(--sp-4); }
	.cobro-modal h2 { margin: 0; }
	.cobro-resumen { padding: var(--sp-3) var(--sp-4); background: color-mix(in srgb, var(--c-bosque) 5%, transparent); border-radius: var(--r-md); }
	.suave { margin: var(--sp-1) 0 0; font-size: var(--fs-14); opacity: 0.7; }
	.metodo-pago { border: 1.5px solid var(--c-linea); border-radius: var(--r-md); padding: var(--sp-3) var(--sp-4); display: flex; gap: var(--sp-4); flex-wrap: wrap; }
	.metodo-pago legend { font-weight: 600; font-size: var(--fs-14); padding: 0 var(--sp-1); }
	.metodo-pago label { display: flex; align-items: center; gap: var(--sp-2); cursor: pointer; }
	.cobro-btns { display: grid; gap: var(--sp-2); }
	.btn.verde { background: var(--c-listo); color: white; }
	.btn.lg { font-size: var(--fs-16); padding: var(--sp-3) var(--sp-5); }

	@media (max-width: 600px) {
		.encabezado { flex-direction: column; align-items: flex-start; gap: var(--sp-2); }
		.form-abrir { width: 100%; }
		.form-abrir input { flex: 1; }
		.grilla-mesas { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }
		.mesa-header { flex-direction: column; align-items: flex-start; }
		.mesa-acciones { width: 100%; }
		.mesa-acciones .btn { flex: 1; }
		.totales-mesa { gap: var(--sp-3); }
		/* Table scrolls horizontally */
		.mesa-detalle { overflow-x: auto; }
		.tabla-pedidos { min-width: 420px; font-size: var(--fs-13, 13px); }
		.cobro-modal { padding: var(--sp-4); }
	}
	.terminal-espera { text-align: center; padding: var(--sp-4); }
	.terminal-msg { font: 700 var(--fs-20) var(--f-titulo); margin: 0 0 var(--sp-2); }
	.propina-mesa { display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); }
	.propina-label { margin: 0; font: 600 var(--fs-14) var(--f-titulo); color: var(--c-texto-suave); }
	.propina-opciones { display: flex; gap: var(--sp-2); flex-wrap: wrap; justify-content: center; }
	.propina-btn { padding: var(--sp-1) var(--sp-3); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-pill); background: var(--c-papel); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.propina-on { background: var(--c-hoja-fuerte); color: #fff; border-color: var(--c-hoja-fuerte); }
	.propina-input { width: 100px; height: 36px; text-align: center; font-size: var(--fs-16); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); }
	.propina-total { margin: 0; font: 600 var(--fs-16) var(--f-titulo); color: var(--c-bosque); }
</style>
