<script lang="ts">
	import Icono from '$lib/sitio/Icono.svelte';
	import Seo from '$lib/sitio/Seo.svelte';
	import { NEGOCIO, enlaceWa } from '$lib/sitio/negocio';

	let facNombre = $state('');
	let facRfc = $state('');
	let facNotas = $state('');

	const enlaceFactura = () => {
		const lineas = [
			'Hola, solicito factura.',
			facNombre ? `Nombre/Razón social: ${facNombre}` : '',
			facRfc ? `RFC: ${facRfc}` : '',
			facNotas ? `Notas: ${facNotas}` : '',
			'Adjunto foto de mi ticket.'
		].filter(Boolean).join('\n');
		return enlaceWa(lineas);
	};
</script>

<Seo titulo="Inicio" descripcion="Ensaladas, chilaquiles, chapatas y café de grano en Santa Cruz Atoyac. Av. Popocatépetl 289, CDMX." />

<!-- ══ HERO ══ -->
<section class="hero seccion">
	<div class="contenedor hero-inner">
		<div>
			<p class="etiqueta">Healthy Kitchen &amp; Coffee</p>
			<h1>Comida para tu <span class="acento">día a día</span></h1>
			<p class="suave lead">Ensaladas, chilaquiles, chapatas y café de grano. Come aquí, llévalo o pídelo a domicilio.</p>
			<div class="hero-btns">
				<a class="btn lg" href="#menu">Ver Menú</a>
				<a class="btn lg secundario" href="/menu-atoyac.pdf" target="_blank" rel="noopener">Menú PDF</a>
			</div>
		</div>
		<img class="hero-foto" src="/img/local-interior.jpg" alt="Interior de Atoyac Café" width="560" height="400" />
	</div>
</section>

<!-- ══ MENÚ (literal del PDF) ══ -->
<section id="menu" class="seccion fondo-claro">
	<div class="contenedor centro">
		<p class="etiqueta">Nuestro Menú</p>
		<h2>Todo lo que <span class="acento">preparamos</span></h2>
		<div class="menu-imgs">
			<img src="/img/menu-p1.jpg" alt="Menú Atoyac – Ensaladas, Chilaquiles, Chapatas, Molletes, Fruta y Postres" width="1100" height="850" loading="lazy" />
			<img src="/img/menu-p2.jpg" alt="Menú Atoyac – Promos, Café caliente y Bebidas frías" width="1100" height="850" loading="lazy" />
		</div>
		<a class="btn lg" href="/menu-atoyac.pdf" target="_blank" rel="noopener">Descargar Menú PDF</a>
	</div>
</section>

<!-- ══ PEDIR EN LÍNEA ══ -->
<section id="pedir" class="seccion">
	<div class="contenedor centro">
		<p class="etiqueta">Pide a domicilio</p>
		<h2>Encuéntranos en tu <span class="acento">app favorita</span></h2>
		<div class="apps">
			<a class="tarjeta app" href={NEGOCIO.didi} target="_blank" rel="noopener">
				<img src="/img/apps/didi.svg" alt="" width="56" height="56" />
				<strong>DiDi Food</strong>
				<span class="suave tag">Pedir ahora</span>
			</a>
			<a class="tarjeta app" href={NEGOCIO.rappi} target="_blank" rel="noopener">
				<img src="/img/apps/rappi.svg" alt="" width="56" height="56" />
				<strong>Rappi</strong>
				<span class="suave tag">Pedir ahora</span>
			</a>
			<div class="tarjeta app pronto">
				<img src="/img/apps/uber-eats.svg" alt="" width="56" height="56" />
				<strong>Uber Eats</strong>
				<span class="suave tag">Próximamente</span>
			</div>
		</div>
	</div>
</section>

<!-- ══ PEDIR EN SUCURSAL ══ -->
<section id="sucursal" class="seccion fondo-claro">
	<div class="contenedor centro">
		<p class="etiqueta">Pide en sucursal</p>
		<h2>Ordena desde tu <span class="acento">mesa</span></h2>
		<p class="suave lead">Usa nuestro kiosco digital para hacer tu pedido sin filas.</p>
		<a class="btn lg" href="/kiosco">Abrir Kiosco</a>
	</div>
</section>

<!-- ══ FACTURACIÓN ══ -->
<section id="facturacion" class="seccion">
	<div class="contenedor">
		<div class="fac-grid">
			<div class="centro">
				<p class="etiqueta">Facturación</p>
				<h2>Solicita tu <span class="acento">factura</span></h2>
				<p class="suave">Llena tus datos y envíanos la foto de tu ticket por WhatsApp. Te enviaremos tu factura.</p>
			</div>
			<form class="tarjeta fac-form" onsubmit={(e) => { e.preventDefault(); window.open(enlaceFactura(), '_blank', 'noopener'); }}>
				<label class="campo">Nombre o Razón Social<input bind:value={facNombre} required autocomplete="organization" /></label>
				<label class="campo">RFC<input bind:value={facRfc} required autocomplete="off" placeholder="XAXX010101000" /></label>
				<label class="campo">Notas (opcional)<textarea bind:value={facNotas} rows="2" placeholder="Uso de CFDI, régimen fiscal, etc."></textarea></label>
				<p class="suave nota">Al enviar se abrirá WhatsApp. Adjunta la foto de tu ticket en el chat.</p>
				<button class="btn lg" type="submit"><Icono nombre="whatsapp" />Enviar por WhatsApp</button>
			</form>
		</div>
	</div>
</section>

<!-- ══ REDES Y CALIFICANOS ══ -->
<section id="redes" class="seccion fondo-claro">
	<div class="contenedor centro">
		<p class="etiqueta">Síguenos</p>
		<h2>Encuéntranos en <span class="acento">redes</span></h2>
		<div class="redes">
			<a class="tarjeta red ig" href={NEGOCIO.instagram} target="_blank" rel="noopener">
				<Icono nombre="instagram" tam={32} />
				<strong>Instagram</strong>
				<span class="suave">@atoyaccafe</span>
			</a>
			<a class="tarjeta red fb" href={NEGOCIO.facebook} target="_blank" rel="noopener">
				<Icono nombre="facebook" tam={32} />
				<strong>Facebook</strong>
				<span class="suave">Atoyac Café</span>
			</a>
			<a class="tarjeta red gm" href={NEGOCIO.google} target="_blank" rel="noopener">
				<Icono nombre="pin" tam={32} />
				<strong>Google Maps</strong>
				<span class="suave">Califícanos</span>
			</a>
		</div>
	</div>
</section>

<!-- ══ UBICACIÓN ══ -->
<section id="ubicacion" class="seccion">
	<div class="contenedor centro">
		<p class="etiqueta">Visítanos</p>
		<h2><span class="acento">{NEGOCIO.direccion}</span></h2>
		<p class="suave lead">{NEGOCIO.zona}</p>
		<p class="suave">{NEGOCIO.horario} · Domingo cerrado</p>
		<a class="btn lg" href={NEGOCIO.mapa} target="_blank" rel="noopener"><Icono nombre="pin" />Ver en Google Maps</a>
	</div>
</section>

<style>
	/* ── Hero ── */
	.hero-inner { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-6); align-items: center; }
	.lead { font-size: var(--fs-18); max-width: 48ch; margin: var(--sp-3) 0 var(--sp-5); }
	.hero-btns { display: flex; gap: var(--sp-3); flex-wrap: wrap; }
	.hero-foto { width: 100%; max-width: 560px; border-radius: var(--r-lg); object-fit: cover; aspect-ratio: 7/5; }

	/* ── Generales ── */
	.centro { text-align: center; }
	.fondo-claro { background: var(--c-salvia-claro, #f4f1ec); }
	h2 { margin-bottom: var(--sp-5); }

	/* ── Menú imágenes ── */
	.menu-imgs { display: grid; gap: var(--sp-4); margin: var(--sp-5) auto; max-width: 900px; }
	.menu-imgs img { width: 100%; height: auto; border-radius: var(--r-lg); box-shadow: var(--sh-1); }

	/* ── Apps delivery ── */
	.apps { display: grid; gap: var(--sp-4); grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); max-width: 720px; margin: var(--sp-5) auto 0; }
	.app { display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); padding: var(--sp-5); text-decoration: none; text-align: center; transition: transform .15s, box-shadow .15s; }
	a.app:hover { transform: translateY(-2px); box-shadow: var(--sh-2); }
	.app img { width: 56px; height: 56px; border-radius: var(--r-md); }
	.app strong { font-size: var(--fs-18); }
	.tag { font-size: var(--fs-14); }
	.pronto { opacity: .5; cursor: default; }

	/* ── Facturación ── */
	.fac-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-6); align-items: start; }
	.fac-form { display: grid; gap: var(--sp-4); padding: var(--sp-5); }
	.campo { display: grid; gap: var(--sp-1); font-weight: 600; font-size: var(--fs-14); }
	.campo input, .campo textarea { font: inherit; font-weight: 400; min-height: var(--toque); padding: 10px 14px; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); background: var(--c-papel); color: inherit; }
	.nota { font-size: var(--fs-14); }

	/* ── Redes ── */
	.redes { display: grid; gap: var(--sp-4); grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); max-width: 640px; margin: var(--sp-5) auto 0; }
	.red { display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); padding: var(--sp-5); text-decoration: none; text-align: center; transition: transform .15s; }
	.red:hover { transform: translateY(-2px); }
	.ig { color: #E4405F; }
	.fb { color: #1877F2; }
	.gm { color: #4285F4; }
	.red strong { color: var(--c-texto); }

	/* ── Responsive ── */
	@media (max-width: 760px) {
		.hero-inner { grid-template-columns: 1fr; text-align: center; }
		.lead { margin-inline: auto; }
		.hero-btns { justify-content: center; }
		.hero-foto { max-width: 100%; }
		.fac-grid { grid-template-columns: 1fr; }
		.fac-grid > .centro { text-align: center; }
	}
</style>
