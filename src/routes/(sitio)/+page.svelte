<script lang="ts">
	import Icono from '$lib/sitio/Icono.svelte';
	import Seo from '$lib/sitio/Seo.svelte';
	import { NEGOCIO } from '$lib/sitio/negocio';
</script>

<Seo titulo="Inicio" descripcion="Ensaladas, chilaquiles, chapatas y café de grano en Santa Cruz Atoyac. Av. Popocatépetl 289, CDMX." />

<!-- ══ MENÚ (literal del PDF) ══ -->
<section id="menu" class="seccion">
	<div class="contenedor centro">
		<p class="etiqueta">Nuestro Menú</p>
		<h1>Todo lo que <span class="acento">preparamos</span></h1>
		<div class="menu-imgs">
			<img src="/img/menu-p1.jpg" alt="Menú Atoyac – Ensaladas, Chilaquiles, Chapatas, Molletes, Fruta y Postres" width="1100" height="850" />
			<img src="/img/menu-p2.jpg" alt="Menú Atoyac – Promos, Café caliente y Bebidas frías" width="1100" height="850" loading="lazy" />
		</div>
		<div class="menu-btns">
			<a class="btn lg" href="/menu-atoyac.pdf" target="_blank" rel="noopener">Descargar Menú PDF</a>
			<a class="btn lg secundario" href="/menu">Ver menú interactivo</a>
		</div>
	</div>
</section>

<!-- ══ FOTOS DEL LOCAL ══ -->
<section class="seccion fondo-claro">
	<div class="contenedor">
		<div class="fotos-local">
			<img src="/img/local-barra.jpg" alt="Barra y kiosco de Atoyac Café" width="800" height="600" loading="lazy" />
			<img src="/img/local-mesas.jpg" alt="Mesas de Atoyac Café" width="800" height="600" loading="lazy" />
		</div>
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
	/* ── Generales ── */
	.centro { text-align: center; }
	.fondo-claro { background: var(--c-salvia-claro, #f4f1ec); }
	h2 { margin-bottom: var(--sp-5); }
	.lead { font-size: var(--fs-18); max-width: 48ch; margin: var(--sp-3) auto var(--sp-5); }

	/* ── Menú imágenes ── */
	.menu-imgs { display: grid; gap: var(--sp-4); margin: var(--sp-5) auto; max-width: 900px; }
	.menu-imgs img { width: 100%; height: auto; border-radius: var(--r-lg); box-shadow: var(--sh-1); }
	.menu-btns { display: flex; gap: var(--sp-3); justify-content: center; flex-wrap: wrap; }

	/* ── Fotos del local ── */
	.fotos-local { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-4); }
	.fotos-local img { width: 100%; height: 100%; object-fit: cover; border-radius: var(--r-lg); aspect-ratio: 4/3; }

	/* ── Apps delivery ── */
	.apps { display: grid; gap: var(--sp-4); grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); max-width: 720px; margin: var(--sp-5) auto 0; }
	.app { display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); padding: var(--sp-5); text-decoration: none; text-align: center; transition: transform .15s, box-shadow .15s; }
	a.app:hover { transform: translateY(-2px); box-shadow: var(--sh-2); }
	.app img { width: 56px; height: 56px; border-radius: var(--r-md); }
	.app strong { font-size: var(--fs-18); }
	.tag { font-size: var(--fs-14); }
	.pronto { opacity: .5; cursor: default; }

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
		.fotos-local { grid-template-columns: 1fr; }
	}
</style>
