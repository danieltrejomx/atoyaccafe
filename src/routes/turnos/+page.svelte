<script lang="ts">
	import { onMount } from 'svelte';
	import { crearApi } from '$lib/api';
	import { crearStream } from '$lib/stream.svelte';
	import type { TurnosRespuesta } from '$lib/types';
	import { campana, crearCola, desbloquearAudio, hablar } from '$lib/turnos/anuncios';

	const api = crearApi();
	let datos = $state<TurnosRespuesta>({ actual: null, proximos: [], listos: [] });
	let llamado = $state<number | null>(null);
	let sonidoActivo = $state(false);
	let iniciado = $state(false);
	let fraseActual = $state('');

	// ── Datos curiosos de México y cultura general ──
	const DATOS_CURIOSOS = [
		'¿Sabías que México tiene 35 sitios declarados Patrimonio de la Humanidad por la UNESCO? Es el país con más en toda América.',
		'El aguacate es originario de México. Su nombre viene del náhuatl "ahuácatl". México produce el 30% del aguacate mundial.',
		'La UNAM, fundada en 1551, es la universidad más antigua de América del Norte y una de las más grandes del mundo con más de 350,000 estudiantes.',
		'El chocolate viene de México. Los aztecas preparaban una bebida amarga con cacao llamada "xocolātl" que significa agua amarga.',
		'México tiene la cueva de cristales más grande del mundo, en Naica, Chihuahua. Los cristales miden hasta 12 metros de largo.',
		'El chile es originario de México y se cultiva aquí desde hace más de 6,000 años. Existen más de 60 variedades de chile en el país.',
		'Chichén Itzá fue elegida como una de las Nuevas 7 Maravillas del Mundo en 2007. La pirámide de Kukulcán tiene 365 escalones, uno por cada día del año.',
		'El ajolote, ese animalito sonriente que vive en Xochimilco, puede regenerar sus extremidades, corazón e incluso partes de su cerebro.',
		'México es el país con más hablantes de español en el mundo, con más de 130 millones de personas.',
		'La Ciudad de México fue construida sobre un lago. Los aztecas fundaron Tenochtitlán en 1325 sobre el lago de Texcoco.',
		'El maíz fue domesticado en México hace unos 9,000 años. Hoy existen más de 60 razas de maíz nativo en el país.',
		'La Biblioteca Vasconcelos en la Ciudad de México es considerada una de las bibliotecas más impresionantes del mundo por su diseño.',
		'México es el cuarto país con mayor biodiversidad del planeta. Tiene el 10% de todas las especies del mundo.',
		'El Día de Muertos fue declarado Patrimonio Cultural Inmaterial de la Humanidad por la UNESCO en 2003.',
		'El volcán Popocatépetl significa "montaña que humea" en náhuatl. Es el segundo volcán más alto de México con 5,426 metros.',
		'La tortilla de maíz es el alimento más consumido en México. Se estima que los mexicanos comen más de 300 tortillas por persona al año.',
		'El cenote sagrado de Chichén Itzá tiene 60 metros de diámetro y 35 metros de profundidad. Los mayas lo consideraban una entrada al inframundo.',
		'México tiene el sistema de cuevas submarinas más grande del mundo en la Península de Yucatán, con más de 370 kilómetros explorados.',
		'La vainilla es originaria de México. Los totonacas de Veracruz fueron los primeros en cultivarla hace más de 1,000 años.',
		'El Ángel de la Independencia en la Ciudad de México mide 36 metros de altura y la estatua del ángel pesa 7 toneladas.',
		'El mariachi fue declarado Patrimonio Cultural Inmaterial de la Humanidad por la UNESCO en 2011.',
		'México tiene más de 11,000 kilómetros de costa. Es uno de los destinos de playa más visitados del mundo.',
		'El peso mexicano fue la primera moneda en usar el símbolo $, que después adoptó el dólar estadounidense.',
		'La gastronomía mexicana fue declarada Patrimonio Inmaterial de la Humanidad por la UNESCO en 2010, junto con la francesa.',
		'El Cañón del Sumidero en Chiapas tiene paredes de hasta 1,000 metros de altura. Es más profundo que el Gran Cañón en algunos puntos.',
		'México es el mayor productor de plata del mundo. La ciudad de Taxco en Guerrero es famosa por su platería artesanal.',
		'El árbol del Tule en Oaxaca tiene el tronco más grueso del mundo con 14 metros de diámetro. Tiene más de 2,000 años de edad.',
		'La charrería es el deporte nacional de México y fue declarada Patrimonio Cultural Inmaterial de la Humanidad por la UNESCO.',
		'El jitomate es originario de México. Su nombre viene del náhuatl "xītomatl". Italia lo adoptó para hacer sus famosas salsas.',
		'Frida Kahlo es la artista latinoamericana más reconocida en el mundo. Su casa azul en Coyoacán recibe más de 800,000 visitantes al año.',
		// Datos de alimentación sana
		'El aguacate es una de las frutas con más nutrientes del mundo. Contiene más potasio que el plátano y grasas saludables para el corazón.',
		'Comer ensalada antes del plato fuerte ayuda a la digestión y te hace sentir satisfecho con menos calorías.',
		'La espinaca es un superalimento: tiene hierro, calcio, vitamina K y antioxidantes. Popeye tenía razón.',
		'Desayunar bien activa tu metabolismo. Las personas que desayunan tienen mejor concentración y energía durante el día.',
		'El nopal tiene más fibra que la avena y ayuda a regular los niveles de azúcar en la sangre. Es un superalimento mexicano.',
		'Tomar agua antes de comer ayuda a comer la cantidad justa. A veces el cuerpo confunde sed con hambre.',
		'Las nueces y semillas como el girasol son ricas en omega 3 y vitamina E. Con un puñado al día cuidas tu corazón y tu piel.',
		'El frijol es una de las mejores fuentes de proteína vegetal y fibra. Los mexicanos lo hemos comido por más de 8,000 años.',
		'Los tomates cherry tienen más vitamina C que los tomates grandes. Son un snack perfecto y bajo en calorías.',
		'El yogurt natural tiene probióticos que fortalecen tu sistema digestivo e inmunológico. Es mejor sin azúcar añadida.',
		'Masticar bien la comida mejora la digestión y te ayuda a disfrutar más cada bocado. Intenta masticar al menos 20 veces.',
		'La zanahoria es rica en betacaroteno que tu cuerpo convierte en vitamina A. Mejora tu vista y protege tu piel del sol.',
		'Comer frutas y verduras de diferentes colores te asegura obtener distintas vitaminas. Mientras más colorido tu plato, más nutritivo.',
		'El café en cantidades moderadas tiene antioxidantes y puede mejorar la concentración y el estado de ánimo.',
		'La granola casera con avena y miel es una excelente fuente de energía. La fibra de la avena te mantiene satisfecho por más tiempo.',
	];

	function obtenerFrase(): string {
		return DATOS_CURIOSOS[Math.floor(Math.random() * DATOS_CURIOSOS.length)];
	}

	function activarSonido() {
		desbloquearAudio();
		sonidoActivo = true;
		campana();
	}

	async function recargar() {
		try {
			datos = await api.turnos();
		} catch {
			/* se reintenta con el siguiente evento o reconexión */
		}
	}

	let clienteLlamado = $state<string | null>(null);
	let ultimoListo = $state<{ turno: number; cliente: string | null } | null>(null);
	let ultimoTimer: ReturnType<typeof setTimeout>;
	const VIDEOS_TV = ['/video/turno-listo-tv.mp4', '/video/turno-listo-tv-2.mp4'];
	let videoIdx = 0;
	let videoSrc = $state(VIDEOS_TV[0]);

	let fin: ReturnType<typeof setTimeout>;
	const cola = crearCola<{ turno: number; cliente: string | null }>((item) => {
		llamado = item.turno;
		clienteLlamado = item.cliente;
		videoSrc = VIDEOS_TV[videoIdx++ % VIDEOS_TV.length];
		campana();
		clearTimeout(fin);
		clearTimeout(ultimoTimer);
		ultimoListo = null;
	}, 20000);

	function alTerminarVideo() {
		const nombre = clienteLlamado ? `${clienteLlamado}, tu` : 'Tu';
		hablar(`${nombre} pedido número ${llamado} está listo.`);
		const turnoInfo = { turno: llamado!, cliente: clienteLlamado };
		fin = setTimeout(() => {
			llamado = null;
			clienteLlamado = null;
			ultimoListo = turnoInfo;
			ultimoTimer = setTimeout(() => (ultimoListo = null), 5000);
		}, 1000);
	}

	const stream = crearStream(
		{
			'turno.listo': (d) => cola.agregar({ turno: d.turno, cliente: d.cliente }),
			'pedido.creado': recargar,
			'pedido.actualizado': recargar,
			'frase.hablar': (d) => {
				const texto = d.texto || obtenerFrase();
				fraseActual = texto;
				hablar(texto);
				clearTimeout(fraseTimer);
				fraseTimer = setTimeout(() => (fraseActual = ''), 30_000);
			}
		},
		{ alAbrir: recargar }
	);

	let fraseTimer: ReturnType<typeof setTimeout>;

	onMount(() => {
		desbloquearAudio();
		stream.abrir();
		let lock: WakeLockSentinel | undefined;
		const pedirLock = () => navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
		pedirLock();
		document.addEventListener('visibilitychange', pedirLock);
		const refresco = setInterval(recargar, 30_000);
		return () => {
			document.removeEventListener('visibilitychange', pedirLock);
			clearInterval(refresco);
			clearTimeout(fin);
			clearTimeout(fraseTimer);
			stream.cerrar();
			lock?.release();
		};
	});
</script>

<svelte:head><title>Turnos | Atoyac Café</title></svelte:head>
<svelte:window onpointerdown={() => desbloquearAudio()} />

<div class="ventana">
	<main class="tv">
		<!-- Video fullscreen -->
		<video src="/video/menu.mp4" muted loop autoplay playsinline></video>

		<!-- Barra lateral QR -->
		<div class="sidebar-qr">
			<div class="sidebar-texto">
				<span>P</span><span>I</span><span>D</span><span>E</span>
				<span class="espacio"></span>
				<span>D</span><span>E</span><span>S</span><span>D</span><span>E</span>
			</div>
			<div class="sidebar-texto2">
				<span>T</span><span>U</span>
				<span class="espacio"></span>
				<span>C</span><span>E</span><span>L</span><span>U</span><span>L</span><span>A</span><span>R</span>
			</div>
			<div class="sidebar-sub">Escanea y ordena en línea</div>
			<div class="sidebar-flecha">↓</div>
			<div class="sidebar-qr-img">
				<img src="/img/qr-kiosco.svg" alt="Escanea para ordenar" />
			</div>
		</div>

		<!-- Badge último turno listo -->
		{#if ultimoListo && !llamado}
			<div class="badge-listo">
				<span class="bl-etq">LISTO</span>
				<span class="bl-turno">{ultimoListo.turno}</span>
				{#if ultimoListo.cliente}<span class="bl-nombre">{ultimoListo.cliente}</span>{/if}
			</div>
		{/if}

		<!-- Lower-third dato curioso -->
		{#if fraseActual && !llamado}
			{#key fraseActual}
				<div class="lower-third">
					<div class="lt-icono">💡</div>
					<div class="lt-contenido">
						<span class="lt-etiqueta">Dato curioso</span>
						<p class="lt-texto">{fraseActual}</p>
					</div>
				</div>
			{/key}
		{/if}

		<!-- Overlay de turno cuando se llama -->
		{#if llamado !== null}
			<div class="overlay-turno">
				<!-- Video de celebración -->
				<!-- svelte-ignore a11y_media_has_caption -->
				<video
					src={videoSrc}
					autoplay
					playsinline
					onended={alTerminarVideo}
					class="video-listo"
				></video>
				<!-- Franja central con turno y nombre -->
				<div class="franja-turno">
					{#key llamado}
						<span class="ft-etq">TURNO</span>
						<span class="ft-num">{llamado}</span>
						{#if clienteLlamado}<span class="ft-nombre">{clienteLlamado}</span>{/if}
					{/key}
				</div>
			</div>
		{/if}

		{#if !stream.conectado}<span class="chip">Reconectando…</span>{/if}
		{#if !sonidoActivo}<button class="btn-sonido" onclick={() => { desbloquearAudio(); sonidoActivo = true; }}>Activar sonido</button>{/if}
	</main>
</div>

<style>
	:global(html, body) { margin: 0; overflow: hidden; background: #000; }
	.ventana { position: fixed; inset: 0; overflow: hidden; cursor: none; }
	.tv {
		width: 100vh;
		height: 100vw;
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%) rotate(90deg);
		transform-origin: center center;
		background: #000;
		font-family: var(--f-texto);
		color: var(--c-texto);
	}

	/* === VIDEO FULLSCREEN === */
	video {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	/* === SIDEBAR QR === */
	.sidebar-qr {
		position: absolute;
		top: 0;
		right: 0;
		width: 14%;
		height: 100%;
		background: linear-gradient(180deg, #2d4a35 0%, #1f2d24 100%);
		z-index: 5;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 3% 1%;
		box-sizing: border-box;
		border-left: 4px solid var(--c-maiz, #c5942a);
	}
	.sidebar-texto, .sidebar-texto2 {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
	}
	.sidebar-texto span, .sidebar-texto2 span {
		font: 900 clamp(20px, 3.5vh, 48px)/1 var(--f-titulo);
		color: var(--c-maiz, #c5942a);
		text-transform: uppercase;
		letter-spacing: 0.15em;
	}
	.sidebar-texto .espacio, .sidebar-texto2 .espacio {
		height: 0.8vh;
	}
	.sidebar-sub {
		writing-mode: vertical-rl;
		text-orientation: mixed;
		font: 600 clamp(10px, 1.5vh, 18px) var(--f-titulo);
		color: rgba(255,255,255,0.7);
		margin-top: 2vh;
		letter-spacing: 0.05em;
	}
	.sidebar-flecha {
		font-size: clamp(24px, 4vh, 56px);
		color: var(--c-maiz, #c5942a);
		margin-top: auto;
		animation: flechaBounce 1.5s ease-in-out infinite;
	}
	@keyframes flechaBounce {
		0%, 100% { transform: translateY(0); }
		50% { transform: translateY(10px); }
	}
	.sidebar-qr-img {
		background: #fff;
		border-radius: 12px;
		padding: clamp(8px, 1.5vh, 16px);
		margin-top: 2vh;
		margin-bottom: 1vh;
		width: 85%;
		aspect-ratio: 1;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.sidebar-qr-img img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	/* === BADGE ÚLTIMO TURNO LISTO === */
	.badge-listo {
		position: absolute;
		top: 20px;
		right: 20px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 24px;
		background: rgba(31, 45, 36, 0.9);
		border-radius: 16px;
		z-index: 3;
		animation: badgeIn 0.4s ease-out, badgeOut 0.4s ease-in 4.6s forwards;
	}
	.bl-etq {
		font: 700 14px var(--f-titulo);
		letter-spacing: 0.1em;
		color: var(--c-menta-tv, #6ee7a0);
		text-transform: uppercase;
	}
	.bl-turno {
		font: 700 48px/1 var(--f-titulo);
		color: #fff;
		font-variant-numeric: tabular-nums;
	}
	.bl-nombre {
		font: 600 20px var(--f-titulo);
		color: rgba(255,255,255,0.8);
	}
	@keyframes badgeIn { from { transform: translateY(-20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
	@keyframes badgeOut { from { opacity: 1; } to { opacity: 0; } }

	/* === LOWER-THIRD DATO CURIOSO === */
	.lower-third {
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		display: flex;
		align-items: flex-start;
		gap: 16px;
		padding: 20px 32px 24px;
		background: linear-gradient(0deg, rgba(31, 45, 36, 0.92) 0%, rgba(31, 45, 36, 0.8) 85%, transparent 100%);
		z-index: 2;
		animation: slideUp 0.6s ease-out;
	}
	@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }

	.lt-icono {
		font-size: 48px;
		flex-shrink: 0;
		margin-top: 4px;
	}
	.lt-contenido {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.lt-etiqueta {
		font: 700 20px var(--f-titulo);
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--c-menta-tv, #6ee7a0);
	}
	.lt-texto {
		margin: 0;
		font: 500 28px/1.4 var(--f-titulo);
		color: #fff;
	}

	/* === OVERLAY TURNO (video + franja) === */
	.overlay-turno {
		position: absolute;
		inset: 0;
		z-index: 10;
		background: #000;
		animation: overlayIn 0.3s ease-out;
	}
	@keyframes overlayIn { from { opacity: 0; } to { opacity: 1; } }

	.video-listo {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.franja-turno {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		padding: 40px 80px;
		background: rgba(31, 45, 36, 0.85);
		border-radius: 24px;
		z-index: 11;
		animation: franjaIn 0.5s ease-out;
		text-align: center;
	}
	@keyframes franjaIn { from { transform: translate(-50%, -50%) scale(0.8); opacity: 0; } to { transform: translate(-50%, -50%) scale(1); opacity: 1; } }

	.ft-etq {
		font: 700 36px var(--f-titulo);
		letter-spacing: 0.15em;
		color: rgba(255,255,255,0.7);
		text-transform: uppercase;
	}
	.ft-num {
		font: 700 140px/1 var(--f-titulo);
		font-variant-numeric: tabular-nums;
		color: #fff;
		animation: numEntra 0.5s var(--ease-rebote);
	}
	@keyframes numEntra { from { transform: scale(0.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }

	.ft-nombre {
		font: 600 52px var(--f-titulo);
		color: var(--c-menta-tv, #6ee7a0);
		margin-top: 8px;
	}

	/* === UTILIDADES === */
	.chip {
		position: absolute;
		left: 16px;
		bottom: 8px;
		padding: 4px 12px;
		border-radius: var(--r-pill);
		background: var(--c-maiz-claro);
		color: var(--c-preparando);
		font: 600 14px var(--f-titulo);
		z-index: 20;
	}

	.btn-sonido {
		position: absolute;
		left: 24px;
		top: 24px;
		padding: 10px 24px;
		border: 0;
		border-radius: 24px;
		background: rgba(31, 45, 36, 0.8);
		color: #fff;
		font: 600 18px var(--f-titulo);
		cursor: pointer;
		z-index: 20;
		animation: parpadeo 1.5s ease-in-out infinite alternate;
	}

	.btn-sonido {
		position: absolute;
		left: 24px;
		top: 24px;
		padding: 10px 24px;
		border: 0;
		border-radius: 24px;
		background: rgba(31, 45, 36, 0.8);
		color: #fff;
		font: 600 18px var(--f-titulo);
		cursor: pointer;
		z-index: 20;
		animation: parpadeo 1.5s ease-in-out infinite alternate;
	}

	@keyframes parpadeo { from { opacity: 1; } to { opacity: 0.4; } }
	@media (prefers-reduced-motion: reduce) { .ov-num, .overlay-turno, .frase-flotante { animation: none; } .ov-listo { animation: none; } }
</style>
