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

	async function abrirMesa() {
		const n = parseInt(numeroMesa);
		if (isNaN(n) || n < 1) { error = 'Número de mesa inválido'; return; }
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

	async function cobrarYCerrar() {
		if (!mesaActiva) return;
		cerrando = true;
		errorCobro = '';
		try {
			// Si hay pedidos pendientes de pago, confirmarlos
			for (const p of pedidosPendientes) {
				await api.confirmarPago(p.id, metodoPago);
			}
			// Cerrar la mesa
			await api.cerrarMesa(mesaActiva.id);
			mesaActiva = null;
			mostrarCobro = false;
			await cargarMesas();
		} catch (e) {
			errorCobro = (e as Error).message;
		}
		cerrando = false;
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
		<div class="form-abrir">
			<input
				type="number"
				bind:value={numeroMesa}
				placeholder="Nº de mesa"
				min="1"
				max="99"
				onkeydown={(e) => e.key === 'Enter' && abrirMesa()}
			/>
			<button class="btn" onclick={abrirMesa} disabled={abriendo}>
				{abriendo ? 'Abriendo…' : 'Abrir mesa'}
			</button>
		</div>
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

<!-- Modal: Agregar pedido -->
{#if mostrarPicker && mesaActiva}
	<div class="modal-fondo" role="presentation" onclick={(e) => e.target === e.currentTarget && (mostrarPicker = false)}>
		<div class="modal picker-modal" role="dialog" aria-modal="true" aria-label="Agregar pedido a mesa">
			<div class="picker-header">
				<h2>Agregar pedido — Mesa {mesaActiva.numero}</h2>
				<button class="btn quieto chico" onclick={() => (mostrarPicker = false)}>✕</button>
			</div>

			<div class="picker-contenido">
				<div class="picker-cats">
					{#each productosPorCategoria as [cat]}
						<button class="picker-cat-btn" class:activa-cat={catActiva === cat} onclick={() => (catActiva = cat)}>{cat}</button>
					{/each}
				</div>
				<div class="grilla-prods-cards">
					{#each (productosPorCategoria.find(([c]) => c === catActiva)?.[1] ?? []) as prod (prod.id)}
						{@const pf = PROMO_FOTOS[prod.nombre]}
						<button class="prod-card" onclick={() => ajustarCantidad(prod.id, 1)}>
							{#if pf}
								<span class="prod-foto-promo">
									<img src={pf[0]} alt="" class="promo-img-sm" />
									<span class="promo-mas-sm">+</span>
									<img src={pf[1]} alt="" class="promo-img-sm" />
								</span>
							{:else}
								<span class="prod-foto">
									{#if prod.foto}<img src={prod.foto} alt={prod.nombre} />{/if}
								</span>
							{/if}
							<span class="prod-card-nombre">{prod.nombre}</span>
							<span class="prod-card-precio">{pesos(prod.precio)}</span>
							{#if cantidades[prod.id]}
								<span class="prod-badge">{cantidades[prod.id]}</span>
							{/if}
						</button>
					{/each}
				</div>
			</div>

			<div class="picker-footer">
				{#if errorPedido}<p class="error">{errorPedido}</p>{/if}
				<div class="picker-resumen">
					<span>{itemsSeleccionados.length} producto{itemsSeleccionados.length !== 1 ? 's' : ''} · {pesos(totalPicker)}</span>
					<button class="btn" onclick={agregarPedido} disabled={enviandoPedido || itemsSeleccionados.length === 0}>
						{enviandoPedido ? 'Agregando…' : 'Agregar a mesa'}
					</button>
				</div>
			</div>
		</div>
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

			{#if errorCobro}<p class="error">{errorCobro}</p>{/if}

			<div class="cobro-btns">
				<button class="btn lg" onclick={cobrarYCerrar} disabled={cerrando}>
					{cerrando ? 'Procesando…' : totalPendiente > 0 ? `Cobrar ${pesos(totalPendiente)} y cerrar` : 'Cerrar mesa'}
				</button>
				<button class="btn sec" onclick={() => (mostrarCobro = false)}>Cancelar</button>
			</div>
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

	/* Modal picker */
	.picker-modal { display: flex; flex-direction: column; max-height: 90dvh; width: min(700px, 95vw); }
	.picker-header { display: flex; align-items: center; justify-content: space-between; padding: var(--sp-4) var(--sp-5); border-bottom: 1px solid var(--c-linea); flex-shrink: 0; }
	.picker-header h2 { margin: 0; }
	.picker-contenido { overflow-y: auto; padding: var(--sp-4) var(--sp-5); flex: 1; }
	.picker-footer { padding: var(--sp-4) var(--sp-5); border-top: 1px solid var(--c-linea); flex-shrink: 0; }
	.picker-cats { display: flex; gap: var(--sp-2); overflow-x: auto; padding-bottom: var(--sp-3); scrollbar-width: none; }
	.picker-cats::-webkit-scrollbar { display: none; }
	.picker-cat-btn { padding: var(--sp-2) var(--sp-3); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-pill); background: var(--c-papel); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; white-space: nowrap; flex-shrink: 0; }
	.picker-cat-btn.activa-cat { background: var(--c-bosque); color: #fff; border-color: var(--c-bosque); }
	.grilla-prods-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: var(--sp-3); padding-top: var(--sp-2); }
	.prod-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: var(--sp-1); padding: var(--sp-3) var(--sp-2); background: var(--c-papel); border: 1.5px solid var(--c-linea); border-radius: var(--r-lg); cursor: pointer; text-align: center; transition: transform 0.1s; }
	.prod-card:active { transform: scale(0.96); }
	.prod-foto { width: 72px; height: 72px; border-radius: 50%; background: var(--c-arena); overflow: hidden; display: grid; place-items: center; }
	.prod-foto img { width: 100%; height: 100%; object-fit: cover; }
	.prod-card-nombre { font: 600 var(--fs-12) var(--f-titulo); text-transform: uppercase; letter-spacing: 0.03em; }
	.prod-card-precio { font: 600 var(--fs-16) var(--f-titulo); color: var(--c-bosque); }
	.prod-badge { position: absolute; top: -6px; right: -6px; width: 28px; height: 28px; border-radius: 50%; background: var(--c-hoja-fuerte); color: #fff; font: 700 var(--fs-14) var(--f-titulo); display: grid; place-items: center; }
	.prod-foto-promo { display: flex; align-items: center; gap: 4px; }
	.promo-img-sm { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; box-shadow: var(--sh-1); }
	.promo-mas-sm { font: 700 16px var(--f-titulo); color: var(--c-hoja-fuerte); }
	.btn-eliminar-mesa { border: 1.5px solid var(--c-cancelado); background: none; color: var(--c-cancelado); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.btn-eliminar-mesa:hover { background: var(--c-cancelado); color: #fff; }
	.btn-eliminar { border: 0; background: none; color: var(--c-cancelado); font-size: var(--fs-16); font-weight: 700; cursor: pointer; padding: 2px 8px; border-radius: var(--r-sm); margin-left: var(--sp-2); }
	.btn-eliminar:hover { background: var(--c-cancelado-bg); }
	.picker-resumen { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); flex-wrap: wrap; }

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
</style>
