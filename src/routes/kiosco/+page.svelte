<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { api } from '$lib/api';
	import { crearStream } from '$lib/stream.svelte';
	import { CATEGORIAS, type Opcion, type PagoMetodo, type Pedido, type Producto } from '$lib/types';
	import { carrito, precioUnit } from '$lib/kiosco/carrito.svelte';
	import { cobro, enviarTicket } from '$lib/kiosco/cliente';
	import { desbloquearAudio } from '$lib/turnos/anuncios';
	import CobroLibre from '$lib/kiosco/CobroLibre.svelte';
	import HojaProducto from '$lib/kiosco/HojaProducto.svelte';
	import Pago from '$lib/kiosco/Pago.svelte';
	import Turno from '$lib/kiosco/Turno.svelte';
	import Bienvenida from '$lib/kiosco/Bienvenida.svelte';
	import MenuCelular from '$lib/kiosco/MenuCelular.svelte';
	import PagoPasos from '$lib/kiosco/PagoPasos.svelte';
	import Cactus from '$lib/kiosco/Cactus.svelte';
	import Boton from '$lib/ui/Boton.svelte';
	import CajonCarrito from '$lib/ui/CajonCarrito.svelte';
	import Icono from '$lib/ui/Icono.svelte';
	import RielCategorias from '$lib/ui/RielCategorias.svelte';
	import TarjetaProducto from '$lib/ui/TarjetaProducto.svelte';
	import type { PageProps } from './$types';

	const IDLE_AVISO = 75;
	const IDLE_CUENTA = 15;

	let { data }: PageProps = $props();
	type Paso = 'menu' | 'pago' | 'tarjeta' | 'error-pago' | 'turno' | 'cobro-libre';
	let paso = $state<Paso>('menu');
	let categoria = $state<string>(CATEGORIAS[0]);
	let elegido = $state<Producto | null>(null);
	let cajon = $state(false);
	let pedido = $state<Pedido | null>(null);
	let error = $state('');
	let ocupado = $state(false);
	let inactivo = $state(0); // segundos desde el último toque
	let intento = 0; // invalida el sondeo de un cobro abandonado
	let ordenId = '';
	// Tablet del local (/kiosco?tablet=1, se recuerda): terminal Point, Cobro libre y reinicio solo.
	// Sin eso es el celular del cliente (QR de las mesas): Checkout Pro y el turno se queda en pantalla.
	let tablet = $state(false);
	let listo = $state(false); // ya se sabe si es tablet o celular
	let bienvenida = $state(false);
	let inicioCat = $state('');
	let aviso = $state<string | null>(null); // "¡Perfecto, …!" del cactus al agregar
	let avisoTimer: ReturnType<typeof setTimeout>;
	let verPedido = $state(false);
	const disponiblesCel = $derived(data.productos.filter((p) => !(horaMx >= 12 && esDesayuno(p))));

	// Desayunos solo antes de las 12:00 (hora CDMX); se revisa cada minuto
	let horaMx = $state(0);
	function leerHora() {
		const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
		horaMx = d.getHours();
	}
	leerHora();
	$effect(() => { const t = setInterval(leerHora, 60_000); return () => clearInterval(t); });
	const esDesayuno = (p: Producto) => p.nombre.startsWith('Desayuno ');
	const visibles = $derived(data.productos.filter((p) => p.categoria === categoria && !(horaMx >= 12 && esDesayuno(p))));

	// Horario de atención: 7:30am a 7:30pm
	let fueraDeHorario = $state(false);
	function verificarHorario() {
		const ahora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
		const mins = ahora.getHours() * 60 + ahora.getMinutes();
		fueraDeHorario = false; // TODO: restaurar → mins < 450 || mins >= 1170
	}
	const stream = crearStream({ 'pedido.creado': () => invalidateAll(), 'pedido.actualizado': () => invalidateAll(), 'producto.actualizado': () => invalidateAll() }, { alAbrir: () => invalidateAll() });

	onMount(() => {
		stream.abrir();
		verificarHorario();
		const u = new URL(location.href);
		if (u.searchParams.has('tablet')) localStorage.setItem('kiosco-tablet', u.searchParams.get('tablet') === '0' ? '' : '1');
		tablet = !!localStorage.getItem('kiosco-tablet');
		bienvenida = !tablet && !u.searchParams.has('pedido');
		listo = true;
		if (u.searchParams.has('pedido')) volverDeCheckout(u);
		const h = setInterval(verificarHorario, 60_000);
		const t = setInterval(() => {
			inactivo++;
			if (tablet && inactivo >= IDLE_AVISO + IDLE_CUENTA && !['menu', 'cobro-libre', 'tarjeta', 'turno'].includes(paso)) reposo();
		}, 1000);
		return () => (clearInterval(t), clearInterval(h), stream.cerrar());
	});

	// Pantalla de turno: vuelve sola (más tiempo si falta copiar la CLABE).
	$effect(() => {
		if (paso !== 'turno' || !tablet) return;
		const t = setTimeout(reposo, pedido?.pagoMetodo === 'transferencia' ? 45_000 : 20_000);
		return () => clearTimeout(t);
	});

	const avisando = $derived(tablet && inactivo >= IDLE_AVISO && !['menu', 'cobro-libre', 'tarjeta', 'turno'].includes(paso));

	function reposo() {
		intento++;
		carrito.vaciar();
		(elegido = null), (cajon = false), (pedido = null), (error = ''), (ocupado = false);
		categoria = CATEGORIAS[0];
		paso = 'menu';
	}

	function agregar(p: Producto, o: Opcion[], n: number, notas: string) {
		carrito.agregar(p, o, n, notas);
		if (!tablet) {
			aviso = (n > 1 ? `${n} ` : '') + p.nombre;
			clearTimeout(avisoTimer);
			avisoTimer = setTimeout(() => (aviso = null), 7000);
		}
	}
	function irAPagar() {
		error = '';
		aviso = null;
		verPedido = false;
		paso = 'pago';
	}

	let telefonoCliente = '';

	async function pagar(metodo: PagoMetodo, cliente: string, paraLlevar: boolean, telefono: string, cupon?: string, propina?: number, notasExtra?: string) {
		ocupado = true;
		error = '';
		telefonoCliente = telefono;
		try {
			pedido = await api.crearPedido({
				canal: 'kiosco',
				origen: tablet ? 'sucursal' : 'celular',
				cliente: cliente || undefined,
				pagoMetodo: metodo,
				notas: [paraLlevar ? 'Para llevar' : 'Comer aquí', notasExtra].filter(Boolean).join(' · '),
				cupon: cupon || undefined,
				propina: propina && propina > 0 ? propina : undefined,
				items: carrito.items()
			});
			// Enviar recibo por WhatsApp en segundo plano
			if (telefono.length === 10 && pedido) {
				enviarTicket(pedido.id, telefono).catch(() => {});
			}
			if (cupon && pedido.pagoEstado === 'pagado') paso = 'turno';
			else if (metodo === 'tarjeta') await cobrar(pedido);
			else paso = 'turno';
		} catch (e) {
			error = (e as Error).message;
		} finally {
			ocupado = false;
		}
	}

	async function pagarLibre(monto: number, metodo: PagoMetodo, propina?: number, concepto?: string) {
		ocupado = true;
		error = '';
		paso = 'menu'; // cerrar modal antes de continuar
		try {
			pedido = await api.crearPedido({
				canal: 'kiosco',
				origen: tablet ? 'sucursal' : 'celular',
				pagoMetodo: metodo,
				propina: propina ?? 0,
				items: [{ nombre: concepto || 'Cobro libre', precioManual: monto, cantidad: 1, opcionIds: [] }]
			});
			if (metodo === 'tarjeta') await cobrar(pedido);
			else paso = 'turno';
		} catch (e) {
			error = (e as Error).message;
			paso = 'menu';
		} finally {
			ocupado = false;
		}
	}

	const RECHAZO = 'No se completó el pago con tarjeta. Haz tu pedido de nuevo o paga en efectivo.';
	async function cobrar(p: Pedido) {
		if (tablet) return cobrarTerminal(p);
		paso = 'tarjeta';
		try {
			location.href = (await cobro.checkout(p.id)).initPoint;
		} catch (e) {
			error = (e as Error).message; // el carrito sigue: puede reintentar o pagar en efectivo
			paso = 'pago';
		}
	}
	const RECHAZO_TERMINAL = 'No se pudo cobrar. Intenta de nuevo o elige otra forma de pago.';
	async function cobrarTerminal(p: Pedido) {
		const mio = ++intento;
		paso = 'tarjeta';
		try {
			ordenId = (await cobro.iniciar(p.id)).ordenId;
		} catch (e) {
			return falloTerminal((e as Error).message);
		}
		while (mio === intento) {
			await new Promise((r) => setTimeout(r, 2000));
			if (mio !== intento) return;
			const { estado } = await cobro.estado(ordenId).catch(() => ({ estado: 'pendiente' as const }));
			if (estado === 'aprobado') return void ((pedido = { ...p, pagoEstado: 'pagado' }), (paso = 'turno'));
			if (estado !== 'pendiente') return falloTerminal(RECHAZO_TERMINAL);
		}
	}
	function falloTerminal(msg: string) {
		intento++;
		error = msg;
		paso = 'pago';
	}
	async function cancelarCobro() {
		intento++;
		await cobro.cancelar(ordenId).catch(() => {});
		error = '';
		paso = 'pago';
	}
	function fallo(msg: string) {
		error = msg;
		paso = 'error-pago';
	}

	/** Regreso del checkout de Mercado Pago: el servidor verifica el pago, no se confía en la URL. */
	async function volverDeCheckout(u: URL) {
		const id = Number(u.searchParams.get('pedido'));
		history.replaceState(history.state, '', '/kiosco');
		if (!id) return;
		paso = 'tarjeta';
		const paymentId = u.searchParams.get('payment_id');
		for (let i = 0; i < 5; i++) {
			try {
				const r = await cobro.verificar(id, paymentId);
				pedido = r.pedido;
				if (r.estado === 'aprobado') return void (paso = 'turno');
				if (r.estado !== 'pendiente') break;
			} catch (e) {
				return fallo((e as Error).message);
			}
			await new Promise((r) => setTimeout(r, 2000));
		}
		pedido = null;
		fallo(RECHAZO);
	}

	async function ticket(telefono: string) {
		try {
			await enviarTicket(pedido!.id, telefono);
			paso = 'turno';
			return null;
		} catch (e) {
			return (e as Error).message;
		}
	}
</script>

<svelte:head><title>Kiosco | Atoyac Café</title></svelte:head>
<svelte:window onpointerdown={() => { inactivo = 0; desbloquearAudio(); }} oncontextmenu={(e) => e.preventDefault()} />

<main>
	{#if fueraDeHorario}
		<div class="cerrado">
			<img src="/img/logo.svg" alt="Atoyac Café" />
			<h1>¡Nos vemos pronto!</h1>
			<p>Nuestro horario de atención es de <strong>7:30 am</strong> a <strong>7:30 pm</strong></p>
			<p class="cerrado-sub">Lunes a Sábado</p>
		</div>
	{:else if !listo}
		<div class="espera"></div>
	{:else if !tablet && paso === 'menu'}
		<MenuCelular productos={disponiblesCel} categorias={CATEGORIAS} inicio={inicioCat} onelegir={(x) => (elegido = x)} />
		{#if aviso}
			<div class="aviso-cactus" role="status">
				<div class="ac-cactus"><Cactus tam={64} /></div>
				<div class="ac-globo">
					<strong>¡Perfecto! {aviso}</strong>
					<span>¿Algo más o prefieres pagar?</span>
					<div class="ac-botones">
						<button onclick={() => (aviso = null)}>Seguir pidiendo</button>
						<button class="ac-pagar" onclick={irAPagar}>Pagar</button>
					</div>
				</div>
			</div>
		{/if}
		{#if carrito.cantidad}
			<div class="barra-cel" class:abierta={verPedido}>
				{#if verPedido}
					<div class="bc-cabeza">
						<strong>Tu pedido</strong>
						<button class="bc-vaciar" onclick={() => (carrito.vaciar(), (verPedido = false))}>Vaciar</button>
					</div>
					<ul class="bc-lista">
						{#each carrito.lineas as l (l.clave)}
							<li>
								<span class="flot-img">{#if l.producto.foto}<img src={l.producto.foto} alt="" />{:else}<Icono nombre="cubiertos" tam={18} />{/if}</span>
								<span class="bc-info">
									<span class="bc-nombre">{l.producto.nombre}</span>
									{#if l.opciones.length || l.notas}<span class="bc-det">{[...l.opciones.map((o) => o.nombre), l.notas].filter(Boolean).join(' · ')}</span>{/if}
									<span class="bc-precio">${precioUnit(l) * l.cantidad}</span>
								</span>
								<span class="flot-controles">
									<button class="flot-ctrl" onclick={() => carrito.cambiar(l.clave, -1)} aria-label="Quitar uno">−</button>
									<span class="flot-cant">{l.cantidad}</span>
									<button class="flot-ctrl" onclick={() => carrito.cambiar(l.clave, 1)} aria-label="Agregar uno">+</button>
								</span>
							</li>
						{/each}
					</ul>
				{/if}
				<div class="bc-pie">
					<button class="bc-ver" onclick={() => (verPedido = !verPedido)}>
						<span class="bc-bolsa">🛍️<b>{carrito.cantidad}</b></span>
						<span>{verPedido ? 'Ocultar' : 'Ver pedido'}</span>
					</button>
					<button class="bc-pagar" onclick={irAPagar}>Pagar · ${carrito.total} →</button>
				</div>
			</div>
		{/if}
		<HojaProducto producto={elegido} onagregar={agregar} oncerrar={() => (elegido = null)} />
		{#if bienvenida}
			<Bienvenida manana={horaMx < 12} onir={(c) => ((inicioCat = c), (bienvenida = false))} />
		{/if}
	{:else if paso === 'menu' || paso === 'cobro-libre'}
		<div class="menu">
			<nav>
				<img src="/img/logo.svg" alt="Atoyac Café" />
				<RielCategorias categorias={CATEGORIAS} activa={categoria} oncambiar={(c) => (categoria = c)} />
				{#if tablet}
					<button class="btn-cobro-libre" onclick={() => (paso = 'cobro-libre')}>
						<Icono nombre="efectivo" tam={20} />
						<span>Cobro libre</span>
					</button>
				{/if}
			</nav>
			<section>
				<h1>{categoria}</h1>
				{#key categoria}
					<div class="rejilla">
						{#each visibles as p, i (p.id)}
							<div class="entra" style:--i={Math.min(i, 8)}><TarjetaProducto producto={p} onelegir={(x) => (elegido = x)} /></div>
						{:else}
							<p class="vacio">Por ahora no hay nada aquí. Prueba otra categoría.</p>
						{/each}
					</div>
				{/key}
			</section>
			{#if carrito.cantidad}
				<div class="flotante-panel">
					<ul class="flot-lista">
						{#each carrito.lineas as l (l.clave)}
							<li>
								<span class="flot-img">
									{#if l.producto.foto}
										<img src={l.producto.foto} alt={l.producto.nombre} />
									{:else}
										<Icono nombre="cubiertos" tam={18} />
									{/if}
								</span>
								<span class="flot-info">
									<span class="flot-nombre">{l.producto.nombre}</span>
									<span class="flot-precio">${precioUnit(l) * l.cantidad}</span>
								</span>
								<span class="flot-controles">
									<button class="flot-ctrl" onclick={() => carrito.cambiar(l.clave, -1)} aria-label="Quitar uno">−</button>
									<span class="flot-cant">{l.cantidad}</span>
									<button class="flot-ctrl" onclick={() => carrito.cambiar(l.clave, 1)} aria-label="Agregar uno">+</button>
									<button class="flot-borrar" onclick={() => carrito.quitar(l.clave)} aria-label="Eliminar">✕</button>
								</span>
							</li>
						{/each}
					</ul>
					<div class="flot-acciones">
						<button class="flot-vaciar" onclick={() => carrito.vaciar()}>Vaciar pedido</button>
						<button class="flotante-btn" onclick={() => ((error = ''), (paso = 'pago'))}>
							<Icono nombre="carrito" tam={28} />
							<span>Pagar · ${carrito.total}</span>
						</button>
					</div>
				</div>
			{/if}
		</div>
		<HojaProducto producto={elegido} onagregar={agregar} oncerrar={() => (elegido = null)} />
		{#if paso === 'cobro-libre'}
			<CobroLibre oncobrar={pagarLibre} oncerrar={() => (paso = 'menu')} />
		{/if}
	{:else if paso === 'pago' && !tablet}
		<PagoPasos {error} {ocupado} onpagar={pagar} onvolver={() => (paso = 'menu')} />
	{:else if paso === 'pago'}
		<Pago {error} {ocupado} {tablet} onpagar={pagar} onvolver={() => (paso = 'menu')} />
	{:else if paso === 'tarjeta' && tablet}
		<div class="espera">
			<Icono nombre="terminal" tam={48} />
			<h1>Acerca o inserta tu tarjeta en la terminal</h1>
			<p>Esperando el pago…</p>
			<Boton variante="quieto" tamano="xl" onclick={cancelarCobro}>Cancelar cobro</Boton>
		</div>
	{:else if paso === 'tarjeta'}
		<div class="espera">
			<Icono nombre="tarjeta" tam={48} />
			<h1>Procesando tu pago con Mercado Pago…</h1>
			<p>No cierres esta pantalla.</p>
		</div>
	{:else if paso === 'error-pago'}
		<div class="espera">
			<Icono nombre="alerta" tam={48} />
			<h1>{error}</h1>
			<Boton tamano="xl" onclick={reposo}>Volver al menú</Boton>
		</div>
	{:else if pedido}
		<Turno {pedido} clabe={data.clabe} alTerminar={reposo} />
	{/if}

	{#if avisando}
		<div class="velo">
			<div role="alertdialog" aria-labelledby="sigues">
				<h2 id="sigues">¿Sigues ahí?</h2>
				<p>Empezamos de nuevo en {IDLE_AVISO + IDLE_CUENTA - inactivo} s</p>
				<div>
					<Boton tamano="xl" onclick={() => (inactivo = 0)}>Seguir ordenando</Boton>
					<Boton variante="secundario" tamano="xl" onclick={reposo}>Empezar de nuevo</Boton>
				</div>
			</div>
		</div>
	{/if}
</main>

<style>
	:global(html, body) { height: 100%; margin: 0; overflow: hidden; }

	/* Promo banner */
	.promo-banner {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		background: linear-gradient(135deg, #4a6741, #3d5a35);
		color: #fff;
		border-radius: var(--r-lg);
		padding: var(--sp-3) var(--sp-4);
		margin-bottom: var(--sp-3);
		box-shadow: 0 2px 12px rgba(0,0,0,0.15);
	}
	.promo-icono { font-size: 36px; flex-shrink: 0; }
	.promo-texto { display: flex; flex-direction: column; gap: 2px; }
	.promo-texto strong { font: 700 var(--fs-20) var(--f-titulo); letter-spacing: 0.02em; }
	.promo-texto span { font-size: var(--fs-14); opacity: 0.92; line-height: 1.4; }
	.promo-texto b { color: #c8e6c9; }
	.cerrado { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-4); background: var(--c-arena); text-align: center; padding: var(--sp-6); }
	.cerrado img { width: 120px; margin-bottom: var(--sp-4); }
	.cerrado h1 { margin: 0; font: 700 var(--fs-56) var(--f-titulo); color: var(--c-bosque); }
	.cerrado p { margin: 0; font-size: var(--fs-24); color: var(--c-texto-suave); }
	.cerrado-sub { font-size: var(--fs-20) !important; color: var(--c-hoja) !important; font-weight: 600; }
	main {
		height: 100dvh;
		overflow: hidden;
		background: var(--c-blanco);
		color: var(--c-texto);
		font-family: var(--f-texto);
		user-select: none;
		-webkit-user-select: none;
		touch-action: manipulation;
	}
	.menu { display: grid; grid-template-columns: 232px 1fr; height: 100%; position: relative; }
	nav { background: var(--c-arena); display: flex; flex-direction: column; align-items: center; padding: var(--sp-6) var(--sp-3); gap: var(--sp-6); }
	nav img { width: 72px; }
	nav :global(.riel) { margin: auto 0; }
	.btn-cobro-libre {
		width: 100%;
		border: 0;
		border-radius: var(--r-md);
		background: var(--c-bosque);
		color: var(--c-texto-inverso);
		font: 600 var(--fs-14) var(--f-titulo);
		padding: var(--sp-2) var(--sp-3);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		cursor: pointer;
		touch-action: manipulation;
		transition: background var(--dur-1);
	}
	.btn-cobro-libre:active { background: var(--c-hoja-fuerte); }
	.btn-cobro-libre:focus-visible { outline: none; box-shadow: var(--foco); }
	section { padding: var(--sp-6); overflow-y: auto; }
	h1 { margin: 0 0 var(--sp-5); font: 600 var(--fs-40) var(--f-titulo); }
	.rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--sp-5); padding-bottom: 420px; }
	.entra { animation: entra var(--dur-3) var(--ease-salida) backwards; animation-delay: calc(var(--i) * 40ms); display: contents; }
	.entra > :global(*) { animation: inherit; animation-delay: inherit; }
	@keyframes entra { from { opacity: 0; transform: translateY(12px); } }
	.vacio { color: var(--c-texto-suave); font-size: var(--fs-20); }
	.flotante-panel {
		position: absolute;
		right: var(--sp-5);
		bottom: var(--sp-5);
		width: 340px;
		max-height: 400px;
		border-radius: var(--r-lg);
		background: var(--c-papel);
		box-shadow: var(--sh-3);
		display: flex;
		flex-direction: column;
		overflow: hidden;
		animation: sube var(--dur-3) var(--ease-salida);
	}
	@keyframes sube { from { opacity: 0; transform: translateY(16px); } }
	.flot-lista {
		list-style: none;
		margin: 0;
		padding: var(--sp-3);
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		overflow-y: auto;
		flex: 1;
	}
	.flot-lista li {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
	}
	.flot-img {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--c-arena);
		color: var(--c-salvia);
		display: grid;
		place-items: center;
		overflow: hidden;
		flex-shrink: 0;
		box-shadow: var(--sh-1);
	}
	.flot-img img { width: 100%; height: 100%; object-fit: cover; }
	.flot-info { flex: 1; display: flex; justify-content: space-between; align-items: center; gap: var(--sp-2); min-width: 0; }
	.flot-nombre { font: 600 var(--fs-14) var(--f-titulo); color: var(--c-texto); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.flot-precio { font: 600 var(--fs-14) var(--f-titulo); color: var(--c-bosque); font-variant-numeric: tabular-nums; white-space: nowrap; }
	.flot-controles { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
	.flot-ctrl { width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid var(--c-linea-fuerte); background: var(--c-papel); color: var(--c-texto); font-size: 18px; font-weight: 700; cursor: pointer; display: grid; place-items: center; touch-action: manipulation; }
	.flot-ctrl:active { background: var(--c-salvia-claro); }
	.flot-cant { min-width: 24px; text-align: center; font: 700 var(--fs-16) var(--f-titulo); font-variant-numeric: tabular-nums; }
	.flot-borrar { width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid var(--c-cancelado); background: none; color: var(--c-cancelado); font-size: 14px; font-weight: 700; cursor: pointer; display: grid; place-items: center; margin-left: 4px; touch-action: manipulation; }
	.flot-borrar:active { background: var(--c-cancelado); color: #fff; }
	.flot-acciones { display: flex; }
	.flot-vaciar { flex: none; border: 0; background: var(--c-cancelado); color: #fff; font: 600 var(--fs-14) var(--f-titulo); padding: 0 var(--sp-4); cursor: pointer; touch-action: manipulation; }
	.flot-vaciar:active { opacity: .8; }
	.flotante-btn {
		border: 0;
		background: var(--c-bosque);
		color: var(--c-texto-inverso);
		font: 700 var(--fs-20) var(--f-titulo);
		font-variant-numeric: tabular-nums;
		height: 56px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--sp-2);
		cursor: pointer;
		touch-action: manipulation;
		transition: background var(--dur-1);
	}
	.flotante-btn:active { background: var(--c-hoja-fuerte); }
	.flotante-btn:focus-visible { outline: none; box-shadow: var(--foco); }
	.espera { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-4); background: var(--c-arena); color: var(--c-hoja); text-align: center; padding: var(--sp-6); }
	.espera h1 { margin: 0; color: var(--c-bosque); font-size: var(--fs-56); }
	.espera p { margin: 0; font-size: var(--fs-24); color: var(--c-texto-suave); }
	.velo { position: fixed; inset: 0; background: rgba(31, 45, 36, 0.6); display: grid; place-items: center; z-index: var(--z-aviso); }
	[role='alertdialog'] { background: var(--c-papel); border-radius: var(--r-lg); padding: var(--sp-7); text-align: center; box-shadow: var(--sh-3); }
	[role='alertdialog'] h2 { margin: 0; font: 600 var(--fs-56) var(--f-titulo); }
	[role='alertdialog'] p { font-size: var(--fs-24); color: var(--c-texto-suave); font-variant-numeric: tabular-nums; }
	[role='alertdialog'] div { display: flex; gap: var(--sp-4); justify-content: center; }
	@media (max-width: 640px) {
		.menu { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
		nav { flex-direction: row; padding: var(--sp-3); gap: var(--sp-3); overflow-x: auto; }
		nav img { width: 40px; }
		section { padding: var(--sp-4); }
		h1 { font-size: var(--fs-24); margin-bottom: var(--sp-3); }
		.rejilla { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--sp-3); padding-bottom: 80px; }
		.flotante-panel { right: var(--sp-3); bottom: var(--sp-3); width: calc(100% - var(--sp-6)); }
	}
	@media (max-width: 600px) {
		/* Layout: single column, nav on top as horizontal scroll strip */
		.menu { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
		nav {
			flex-direction: row;
			align-items: center;
			padding: var(--sp-2) var(--sp-3);
			gap: var(--sp-2);
			overflow-x: auto;
			-webkit-overflow-scrolling: touch;
			scrollbar-width: none;
		}
		nav::-webkit-scrollbar { display: none; }
		nav img { width: 36px; flex-shrink: 0; }
		nav :global(.riel) { margin: 0; flex-direction: row; flex-wrap: nowrap; gap: var(--sp-1); }

		/* Cobro libre button: compact inline version for mobile nav */
		.btn-cobro-libre {
			flex-direction: row;
			flex-shrink: 0;
			width: auto;
			padding: var(--sp-2) var(--sp-3);
			font-size: var(--fs-12);
			gap: var(--sp-1);
			white-space: nowrap;
		}

		/* Product grid: 2 columns */
		section { padding: var(--sp-3); padding-bottom: 220px; overflow-y: auto; }
		h1 { font-size: var(--fs-20); margin-bottom: var(--sp-2); }
		.rejilla {
			grid-template-columns: repeat(2, 1fr);
			gap: var(--sp-2);
			padding-bottom: 0;
		}

		/* Floating cart panel: full width, anchored to bottom of viewport */
		.flotante-panel {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 0;
			width: 100%;
			max-height: 55vh;
			border-radius: var(--r-lg) var(--r-lg) 0 0;
			box-shadow: 0 -4px 24px rgba(0,0,0,0.18);
		}
		.flotante-btn {
			font-size: var(--fs-16);
			height: 48px;
		}
		.flot-ctrl { width: 28px; height: 28px; }
		.flot-borrar { width: 28px; height: 28px; }
		.flot-cant { font-size: var(--fs-14); }

		/* Terminal waiting screen */
		.espera h1 { font-size: var(--fs-32); }
		.espera p { font-size: var(--fs-18); }

		/* Idle overlay — full-screen safe modal */
		[role='alertdialog'] {
			padding: var(--sp-5);
			margin: var(--sp-3);
			max-width: calc(100vw - var(--sp-6));
			box-sizing: border-box;
		}
		[role='alertdialog'] h2 { font-size: var(--fs-32); }
		[role='alertdialog'] p { font-size: var(--fs-18); }
		[role='alertdialog'] div { flex-direction: column; gap: var(--sp-3); }
	}
	/* ── Celular: aviso del cactus y barra de pedido ── */
	.aviso-cactus { position: fixed; left: 10px; right: 10px; bottom: 92px; z-index: 30; display: flex; align-items: flex-end; gap: 4px; animation: avisoIn 0.45s cubic-bezier(0.2, 1.3, 0.4, 1) both; pointer-events: none; }
	@keyframes avisoIn { from { opacity: 0; transform: translateY(30px); } }
	.ac-cactus { flex: none; animation: avisoCactus 0.6s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
	@keyframes avisoCactus { from { transform: translateX(-70px); } }
	.ac-globo { flex: 1; background: #fff; border-radius: 20px; border-bottom-left-radius: 6px; padding: 14px 16px; box-shadow: 0 10px 34px rgba(37, 51, 31, 0.22); display: flex; flex-direction: column; gap: 4px; margin-bottom: 30px; pointer-events: auto; }
	.ac-globo strong { font: 700 17px var(--f-titulo); color: #3f4f24; }
	.ac-globo span { font-size: 15px; color: #5b6650; }
	.ac-botones { display: flex; gap: 8px; margin-top: 8px; }
	.ac-botones button { flex: 1; border: 1.5px solid #3f4f24; background: #fff; color: #3f4f24; font: 600 15px var(--f-titulo); padding: 10px; border-radius: 999px; cursor: pointer; }
	.ac-botones .ac-pagar { background: #3f4f24; color: #fff; }
	.barra-cel { position: fixed; left: 0; right: 0; bottom: 0; z-index: 25; background: #fff; border-radius: 24px 24px 0 0; box-shadow: 0 -6px 30px rgba(37, 51, 31, 0.16); padding: 12px 14px calc(12px + env(safe-area-inset-bottom)); animation: sube 0.3s ease-out; }
	.bc-cabeza { display: flex; justify-content: space-between; align-items: center; padding: 4px 4px 10px; }
	.bc-cabeza strong { font: 700 20px var(--f-titulo); color: #25331f; }
	.bc-vaciar { border: 0; background: none; color: #a4493d; font: 600 14px var(--f-titulo); text-decoration: underline; cursor: pointer; }
	.bc-lista { list-style: none; margin: 0 0 10px; padding: 0; max-height: 45dvh; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
	.bc-lista li { display: flex; align-items: center; gap: 10px; }
	.bc-info { flex: 1; min-width: 0; display: flex; flex-direction: column; }
	.bc-nombre { font: 600 15px var(--f-titulo); }
	.bc-det { font-size: 12px; color: #6b7462; }
	.bc-precio { font: 700 14px var(--f-titulo); color: #3f4f24; }
	.bc-pie { display: flex; gap: 10px; }
	.bc-ver { display: flex; align-items: center; gap: 8px; border: 0; background: #f1eee5; color: #25331f; font: 600 15px var(--f-titulo); padding: 0 16px; border-radius: 16px; cursor: pointer; }
	.bc-bolsa { position: relative; font-size: 22px; }
	.bc-bolsa b { position: absolute; top: -6px; right: -10px; background: #3f4f24; color: #fff; font: 700 11px var(--f-titulo); min-width: 18px; height: 18px; border-radius: 9px; display: grid; place-items: center; }
	.bc-pagar { flex: 1; border: 0; background: #3f4f24; color: #fff; font: 700 18px var(--f-titulo); padding: 17px; border-radius: 16px; cursor: pointer; box-shadow: 0 8px 20px rgba(63, 79, 36, 0.3); }
	@media (prefers-reduced-motion: reduce) { .entra, .flotante, .aviso-cactus, .ac-cactus { animation: none; } }
</style>
