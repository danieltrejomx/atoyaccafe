<script lang="ts">
	import { page } from '$app/state';
	import { CATEGORIAS, type Producto, type Opcion } from '$lib/types';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Modo evento: sin pago, solo preorden
	const evento = $derived(page.url.searchParams.get('evento'));
	const esEvento = $derived(!!evento);

	let categoria = $state<string>(CATEGORIAS[0]);
	let carrito = $state<{ producto: Producto; opciones: Opcion[]; cantidad: number }[]>([]);
	let nombre = $state('');
	let notas = $state('');
	let paso = $state<'menu' | 'carrito' | 'pagando' | 'listo' | 'error'>('menu');
	let turnoConfirmado = $state(0);
	let error = $state('');
	let ocupado = $state(false);

	const visibles = $derived(data.productos.filter(p => p.categoria === categoria));
	const totalCarrito = $derived(carrito.reduce((s, l) => s + (l.producto.precio + l.opciones.reduce((a, o) => a + o.precioExtra, 0)) * l.cantidad, 0));
	const cantidadCarrito = $derived(carrito.reduce((s, l) => s + l.cantidad, 0));

	function agregar(p: Producto) {
		const ya = carrito.find(l => l.producto.id === p.id);
		if (ya) ya.cantidad++;
		else carrito = [...carrito, { producto: p, opciones: [], cantidad: 1 }];
	}

	function quitar(idx: number) {
		carrito = carrito.filter((_, i) => i !== idx);
	}

	function cambiar(idx: number, delta: number) {
		const l = carrito[idx];
		l.cantidad = Math.max(0, l.cantidad + delta);
		if (l.cantidad === 0) quitar(idx);
		else carrito = [...carrito];
	}

	function precioLinea(l: typeof carrito[0]) {
		return (l.producto.precio + l.opciones.reduce((a, o) => a + o.precioExtra, 0)) * l.cantidad;
	}

	async function preordenar() {
		if (!carrito.length || !nombre.trim()) return;
		ocupado = true;
		error = '';
		try {
			const res = await fetch('/api/pedidos', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					canal: 'online',
					cliente: nombre.trim(),
					pagoMetodo: 'efectivo',
					notas: [`Evento: ${evento}`, notas.trim()].filter(Boolean).join(' · '),
					items: carrito.map(l => ({
						productoId: l.producto.id,
						cantidad: l.cantidad,
						opcionIds: l.opciones.map(o => o.id)
					}))
				})
			});
			if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Error al crear pedido'); }
			const pedido = await res.json();
			turnoConfirmado = pedido.turno;
			carrito = [];
			paso = 'listo';
		} catch (e) {
			error = (e as Error).message;
		} finally {
			ocupado = false;
		}
	}

	async function pagar() {
		if (!carrito.length) return;
		ocupado = true;
		error = '';
		try {
			// 1. Crear pedido
			const res = await fetch('/api/pedidos', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					canal: 'online',
					cliente: nombre.trim() || undefined,
					pagoMetodo: 'tarjeta',
					items: carrito.map(l => ({
						productoId: l.producto.id,
						cantidad: l.cantidad,
						opcionIds: l.opciones.map(o => o.id)
					}))
				})
			});
			if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Error al crear pedido'); }
			const pedido = await res.json();

			// 2. Crear preferencia de pago
			const res2 = await fetch('/api/cobro/online', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ pedidoId: pedido.id })
			});
			if (!res2.ok) { const d = await res2.json(); throw new Error(d.error || 'Error al crear pago'); }
			const pref = await res2.json();

			// 3. Redirigir a MercadoPago
			paso = 'pagando';
			window.location.href = pref.initPoint;
		} catch (e) {
			error = (e as Error).message;
			paso = 'error';
		} finally {
			ocupado = false;
		}
	}

	// Verificar horario
	function fueraDeHorario() {
		const ahora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
		const mins = ahora.getHours() * 60 + ahora.getMinutes();
		return mins < 450 || mins >= 1170;
	}
	let cerrado = $state(fueraDeHorario());
</script>

<svelte:head>
	<title>Menú | Atoyac Café</title>
	<meta name="viewport" content="width=device-width, initial-scale=1" />
</svelte:head>

{#if !esEvento && cerrado}
	<div class="cerrado">
		<img src="/img/logo.svg" alt="Atoyac Café" />
		<h1>¡Nos vemos pronto!</h1>
		<p>Horario: <strong>7:30 am</strong> a <strong>7:30 pm</strong></p>
		<p>Lunes a Sábado</p>
	</div>
{:else if paso === 'listo'}
	<div class="cerrado">
		<img src="/img/logo.svg" alt="Atoyac Café" />
		<h1>¡Pedido registrado!</h1>
		<p class="turno-grande">#{turnoConfirmado}</p>
		<p>Tu preorden para <strong>{evento}</strong> fue registrada.</p>
		<p>Te esperamos en Atoyac Café</p>
		<button class="btn-pagar" onclick={() => { paso = 'menu'; nombre = ''; }}>Hacer otro pedido</button>
	</div>
{:else if paso === 'pagando'}
	<div class="cerrado">
		<h1>Redirigiendo al pago...</h1>
		<p>Si no te redirige, recarga la página.</p>
	</div>
{:else if paso === 'error'}
	<div class="cerrado">
		<h1>Hubo un error</h1>
		<p>{error}</p>
		<button class="btn-pagar" onclick={() => (paso = 'menu')}>Volver al menú</button>
	</div>
{:else if paso === 'carrito'}
	<div class="pagina">
		<header>
			<button class="btn-volver" onclick={() => (paso = 'menu')}>← Menú</button>
			<img src="/img/logo.svg" alt="Atoyac Café" class="logo" />
		</header>
		<h1>Tu pedido</h1>
		{#if carrito.length === 0}
			<p class="vacio">Tu carrito está vacío</p>
		{:else}
			<ul class="lista-carrito">
				{#each carrito as l, i}
					<li>
						<div class="item-info">
							{#if l.producto.foto}<img src={l.producto.foto} alt={l.producto.nombre} class="item-foto" />{/if}
							<div>
								<strong>{l.producto.nombre}</strong>
								<span class="item-precio">${precioLinea(l)}</span>
							</div>
						</div>
						<div class="item-controles">
							<button onclick={() => cambiar(i, -1)}>−</button>
							<span>{l.cantidad}</span>
							<button onclick={() => cambiar(i, 1)}>+</button>
						</div>
					</li>
				{/each}
			</ul>
			<input class="input-nombre" bind:value={nombre} placeholder={esEvento ? 'Tu nombre *' : 'Tu nombre (opcional)'} maxlength="60" />
			<textarea class="input-notas" bind:value={notas} placeholder="Notas: sin cebolla, sin aderezo, alérgico a..." maxlength="300" rows="2"></textarea>
			{#if error}<p class="error">{error}</p>{/if}
			{#if esEvento}
				<button class="btn-pagar" disabled={ocupado || !nombre.trim()} onclick={preordenar}>
					{ocupado ? 'Enviando...' : `Confirmar preorden`}
				</button>
				{#if !nombre.trim()}<p class="nota-nombre">Escribe tu nombre para continuar</p>{/if}
			{:else}
				<button class="btn-pagar" disabled={ocupado} onclick={pagar}>
					{ocupado ? 'Procesando...' : `Pagar $${totalCarrito}`}
				</button>
			{/if}
		{/if}
	</div>
{:else}
	<div class="pagina">
		<header>
			<img src="/img/logo.svg" alt="Atoyac Café" class="logo" />
			{#if cantidadCarrito > 0}
				<button class="btn-carrito" onclick={() => (paso = 'carrito')}>
					🛒 {cantidadCarrito} · ${totalCarrito}
				</button>
			{/if}
		</header>
		{#if esEvento}
			<div class="evento-banner">Preorden para: <strong>{evento}</strong></div>
		{/if}

		<div class="categorias">
			{#each CATEGORIAS as c}
				<button class="cat" class:cat-on={categoria === c} onclick={() => (categoria = c)}>{c}</button>
			{/each}
		</div>

		<div class="productos">
			{#each visibles as p (p.id)}
				<button class="producto" onclick={() => agregar(p)}>
					{#if p.foto}<img src={p.foto} alt={p.nombre} />{/if}
					<span class="prod-nombre">{p.nombre}</span>
					<span class="prod-precio">${p.precio}</span>
				</button>
			{:else}
				<p class="vacio">Sin productos en esta categoría</p>
			{/each}
		</div>
	</div>
{/if}

<style>
	:global(body) { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #faf8f5; color: #2d3a2e; }
	.pagina { max-width: 480px; margin: 0 auto; padding: 16px; min-height: 100dvh; }
	header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
	.logo { height: 40px; }
	.btn-volver { border: 0; background: none; font-size: 16px; font-weight: 600; color: #2e7d32; cursor: pointer; padding: 8px 0; }
	.btn-carrito { border: 0; background: #2e7d32; color: #fff; font: 700 14px system-ui; padding: 10px 18px; border-radius: 24px; cursor: pointer; }
	h1 { font-size: 22px; margin: 0 0 12px; }

	/* Categorías */
	.categorias { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 12px; -webkit-overflow-scrolling: touch; }
	.categorias::-webkit-scrollbar { display: none; }
	.cat { border: 1.5px solid #d4c9b8; background: #fff; color: #2d3a2e; font: 600 13px system-ui; padding: 8px 16px; border-radius: 20px; white-space: nowrap; cursor: pointer; flex-shrink: 0; }
	.cat-on { background: #2e7d32; color: #fff; border-color: #2e7d32; }

	/* Productos */
	.productos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; padding-bottom: 80px; }
	.producto { border: 1.5px solid #e8e0d4; background: #fff; border-radius: 12px; padding: 0; overflow: hidden; cursor: pointer; display: flex; flex-direction: column; text-align: left; }
	.producto:active { transform: scale(0.97); }
	.producto img { width: 100%; aspect-ratio: 4/3; object-fit: cover; }
	.prod-nombre { font: 600 14px system-ui; padding: 8px 10px 2px; }
	.prod-precio { font: 700 16px system-ui; color: #2e7d32; padding: 2px 10px 10px; }

	/* Carrito */
	.lista-carrito { list-style: none; padding: 0; margin: 0 0 16px; }
	.lista-carrito li { display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #e8e0d4; }
	.item-info { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; }
	.item-foto { width: 56px; height: 56px; border-radius: 8px; object-fit: cover; }
	.item-info strong { display: block; font-size: 15px; }
	.item-precio { font-size: 14px; color: #2e7d32; font-weight: 700; }
	.item-controles { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
	.item-controles button { width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid #d4c9b8; background: #fff; font-size: 18px; font-weight: 700; cursor: pointer; display: grid; place-items: center; }
	.item-controles span { min-width: 20px; text-align: center; font-weight: 700; }
	.input-nombre { width: 100%; padding: 12px; border: 1.5px solid #d4c9b8; border-radius: 10px; font-size: 16px; margin-bottom: 12px; box-sizing: border-box; }

	/* Botón pagar */
	.btn-pagar { width: 100%; padding: 16px; background: linear-gradient(135deg, #2e7d32, #4caf50); color: #fff; border: 0; border-radius: 12px; font: 700 18px system-ui; cursor: pointer; }
	.btn-pagar:disabled { opacity: 0.5; }
	.btn-pagar:active { filter: brightness(0.9); }

	.input-notas { width: 100%; padding: 12px; border: 1.5px solid #d4c9b8; border-radius: 10px; font-size: 14px; margin-bottom: 12px; box-sizing: border-box; font-family: inherit; resize: vertical; }
	.nota-nombre { font-size: 13px; color: #999; text-align: center; margin: 4px 0 0; }
	.evento-banner { background: #e8f5e9; color: #2e7d32; padding: 10px 16px; border-radius: 10px; font-size: 15px; margin-bottom: 12px; text-align: center; }
	.turno-grande { font: 700 56px system-ui; color: #2e7d32; margin: 0; }
	.vacio { text-align: center; color: #999; padding: 40px 0; }
	.error { color: #c62828; font-weight: 600; font-size: 14px; margin-bottom: 8px; }

	.cerrado { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; padding: 24px; background: #f5f0e8; }
	.cerrado img { width: 80px; }
	.cerrado h1 { font-size: 28px; color: #2e7d32; margin: 0; }
	.cerrado p { margin: 0; font-size: 18px; color: #666; }
</style>
