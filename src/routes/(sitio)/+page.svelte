<script lang="ts">
	import Icono from '$lib/sitio/Icono.svelte';
	import Seo from '$lib/sitio/Seo.svelte';
	import { NEGOCIO, enlaceWa } from '$lib/sitio/negocio';
</script>

<Seo titulo="Inicio" descripcion="Ensaladas, chilaquiles, chapatas y café de grano en Santa Cruz Atoyac. Av. Popocatépetl 289, CDMX." />

<div class="linktree">
	<img src="/img/logo.svg" alt="Atoyac Café" class="logo" />
	<h1>Atoyac Café</h1>
	<p class="sub">Comida fresca para tu día a día</p>
	<p class="direccion">
		<a href={NEGOCIO.mapa} target="_blank" rel="noopener">
			<Icono nombre="pin" tam={16} />
			{NEGOCIO.direccion}
		</a>
	</p>
	<p class="horario">Lun – Sáb · 7:30 am a 7:30 pm</p>

	<!-- Links principales -->
	<div class="links">
		<a class="link link-promo" href={enlaceWa('¡Hola! Quiero reclamar mi cappuccino gratis 🎉')}>
			☕ Reclamar mi cappuccino GRATIS
		</a>
		<p class="promo-condiciones">Cappuccino 2×1 mostrando: reseña en Google, historia en IG y que nos sigues en @cafeatoyac</p>

		<a class="link link-menu" href="/menu">
			📋 Ver menú
		</a>

		<a class="link link-pedir" href="/kiosco">
			📱 Pedir y pagar desde mi cel
		</a>

		<a class="link link-factura" href="/facturacion">
			🧾 Solicitar factura
		</a>

		<a class="link link-mapa" href={NEGOCIO.mapa} target="_blank" rel="noopener">
			📍 Cómo llegar · Google Maps
		</a>
	</div>

	<!-- Apps delivery -->
	<p class="seccion-titulo">Pide a domicilio</p>
	<div class="apps">
		<a class="app-link" href={NEGOCIO.didi} target="_blank" rel="noopener">
			<img src="/img/apps/didi.svg" alt="DiDi Food" />
			<span>DiDi Food</span>
		</a>
		<a class="app-link" href={NEGOCIO.rappi} target="_blank" rel="noopener">
			<img src="/img/apps/rappi.svg" alt="Rappi" />
			<span>Rappi</span>
		</a>
		<div class="app-link app-pronto">
			<img src="/img/apps/uber-eats.svg" alt="Uber Eats" />
			<span>Uber Eats <small>pronto</small></span>
		</div>
	</div>

	<!-- Redes sociales -->
	<p class="seccion-titulo">Síguenos</p>
	<div class="redes">
		<a class="red-link" href={NEGOCIO.instagram} target="_blank" rel="noopener">
			<Icono nombre="instagram" tam={24} />
			<span>@atoyaccafe</span>
		</a>
		<a class="red-link" href={NEGOCIO.facebook} target="_blank" rel="noopener">
			<Icono nombre="facebook" tam={24} />
			<span>Atoyac Café</span>
		</a>
		<a class="red-link" href={NEGOCIO.google} target="_blank" rel="noopener">
			<Icono nombre="pin" tam={24} />
			<span>Califícanos</span>
		</a>
	</div>

	<p class="copy">© {new Date().getFullYear()} Atoyac Café · Santa Cruz Atoyac, CDMX</p>
</div>

<style>
	.linktree {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 40px 20px 60px;
		background: linear-gradient(180deg, #f5f0e8 0%, #fff 100%);
		font-family: var(--f-texto, system-ui);
	}
	.logo { width: 80px; margin-bottom: 12px; }
	h1 { font: 700 28px var(--f-titulo, system-ui); color: var(--c-bosque, #2e7d32); margin: 0; }
	.sub { color: #888; font-size: 15px; margin: 4px 0 12px; }
	.direccion { margin: 0; font-size: 13px; }
	.direccion a { color: var(--c-bosque, #2e7d32); text-decoration: none; display: flex; align-items: center; gap: 4px; }
	.horario { font-size: 13px; color: #999; margin: 4px 0 24px; }

	/* Links principales */
	.links { display: flex; flex-direction: column; gap: 12px; width: 100%; max-width: 380px; }
	.link {
		display: block;
		text-align: center;
		padding: 16px 20px;
		border-radius: 14px;
		font: 600 16px var(--f-titulo, system-ui);
		text-decoration: none;
		transition: transform 0.15s, box-shadow 0.15s;
	}
	.link:active { transform: scale(0.97); }
	.link-promo { background: linear-gradient(135deg, #2e7d32, #4caf50); color: #fff; font-size: 17px; box-shadow: 0 4px 16px rgba(76,175,80,0.3); }
	.link-menu { background: #fff; color: var(--c-bosque, #2e7d32); border: 2px solid var(--c-bosque, #2e7d32); }
	.link-pedir { background: #fff; color: #1565c0; border: 2px solid #1565c0; }
	.link-factura { background: #fff; color: #6d4c41; border: 2px solid #d7ccc8; }
	.link-mapa { background: #fff; color: #e65100; border: 2px solid #ffe0b2; }
	.promo-condiciones { font-size: 12px; color: #888; text-align: center; margin: -4px 0 0; max-width: 340px; line-height: 1.4; }

	/* Sección */
	.seccion-titulo { font: 600 13px var(--f-titulo, system-ui); color: #aaa; text-transform: uppercase; letter-spacing: 0.08em; margin: 32px 0 12px; }

	/* Apps */
	.apps { display: flex; gap: 16px; }
	.app-link { display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: var(--c-texto, #333); font: 600 13px var(--f-titulo, system-ui); }
	.app-link img { width: 64px; height: 64px; border-radius: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.15); }
	.app-pronto { opacity: 0.4; }
	.app-pronto small { font-weight: 400; color: #999; }

	/* Redes */
	.redes { display: flex; gap: 20px; }
	.red-link { display: flex; align-items: center; gap: 6px; text-decoration: none; color: var(--c-texto, #555); font: 500 14px var(--f-texto, system-ui); transition: color 0.15s; }
	.red-link:hover { color: var(--c-bosque, #2e7d32); }

	.copy { font-size: 11px; color: #ccc; margin-top: 40px; }

	@media (max-width: 480px) {
		.linktree { padding: 32px 16px 48px; }
		.logo { width: 64px; }
		h1 { font-size: 24px; }
		.redes { flex-direction: column; gap: 12px; }
	}
</style>
