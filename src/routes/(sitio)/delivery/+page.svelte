<script lang="ts">
	import Seo from '$lib/sitio/Seo.svelte';
	import { NEGOCIO } from '$lib/sitio/negocio';
</script>

<Seo titulo="Pedir a domicilio" descripcion="Pide Atoyac a domicilio por DiDi Food, Rappi o Uber Eats. Chilaquiles, quesadillas, sándwiches, ensaladas y café de grano." />

<section class="seccion">
	<div class="contenedor centro">
		<p class="etiqueta">Delivery</p>
		<h1>Pide a <span class="acento">domicilio</span></h1>
		<p class="suave lead">Encuéntranos en tu app favorita y recibe tu pedido donde estés.</p>

		<div class="apps">
			<a class="tarjeta app" href={NEGOCIO.didi} target="_blank" rel="noopener">
				<img src="/img/apps/didi.svg" alt="DiDi Food" width="48" height="48" />
				<div>
					<strong>DiDi Food</strong>
					<span class="suave">Pedir ahora</span>
				</div>
			</a>
			<a class="tarjeta app" href={NEGOCIO.rappi} target="_blank" rel="noopener">
				<img src="/img/apps/rappi.svg" alt="Rappi" width="48" height="48" />
				<div>
					<strong>Rappi</strong>
					<span class="suave">Pedir ahora</span>
				</div>
			</a>
			<div class="tarjeta app pronto">
				<img src="/img/apps/uber-eats.svg" alt="Uber Eats" width="48" height="48" />
				<div>
					<strong>Uber Eats</strong>
					<span class="suave">Próximamente</span>
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.centro { text-align: center; }
	.lead { font-size: var(--fs-18); max-width: 42ch; margin: var(--sp-4) auto var(--sp-7); }
	.apps { display: grid; gap: var(--sp-4); grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); max-width: 820px; margin: 0 auto; }
	.app { display: flex; align-items: center; gap: var(--sp-4); padding: var(--sp-5); text-decoration: none; text-align: left; transition: transform .15s, box-shadow .15s; }
	a.app:hover { transform: translateY(-2px); box-shadow: var(--sh-2); }
	.app img { width: 48px; height: 48px; flex: none; border-radius: var(--r-md); }
	.app strong { display: block; font-size: var(--fs-18); }
	.app .suave { font-size: var(--fs-14); }
	.pronto { opacity: .5; cursor: default; }
</style>
