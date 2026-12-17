<script lang="ts">
	import { untrack } from 'svelte';
	import { proyectar, puntoEquilibrio, ritmoReciente, sumaGastos, type ConfigProyeccion } from '$lib/proyeccion';

	let { data } = $props();
	let c = $state<ConfigProyeccion>(untrack(() => structuredClone(data.config)));
	let guardado = $state(untrack(() => JSON.stringify(data.config)));
	let aviso = $state('');
	let guardando = $state(false);
	const sinGuardar = $derived(JSON.stringify(c) !== guardado);

	const pesos = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('es-MX')}`;
	const corto = (v: number) => (v >= 1000 ? `$${+(v / 1000).toFixed(1)}k` : `$${v}`);
	const fecha = (f: string, o: Intl.DateTimeFormatOptions) =>
		new Date(f + 'T12:00:00').toLocaleDateString('es-MX', o).replace('.', '');

	const meta = $derived(puntoEquilibrio(c));
	const ritmo = $derived(ritmoReciente(data.ventas, data.hoy));
	const falta = $derived(meta.diario - ritmo.diaria);
	const pedidosMeta = $derived(ritmo.ticket ? Math.ceil(meta.diario / ritmo.ticket) : 0);
	const pedidosHoy = $derived(ritmo.ticket ? Math.round(ritmo.diaria / ritmo.ticket) : 0);

	const tarjetas = $derived([
		...(ritmo.dias ? [{ nombre: 'Como vamos ahora', diaria: ritmo.diaria, real: true }] : []),
		...c.escenarios.map((e) => ({ ...e, real: false }))
	]);

	// Simulador
	let sim = $state(untrack(() => Math.round(puntoEquilibrio(data.config).diario / 100) * 100 || 4000));
	const rSim = $derived(proyectar(sim, c));

	// Gráfica: cada día de este mes contra la meta
	const diasMes = $derived.by(() => {
		const [a, m] = data.hoy.split('-').map(Number);
		const por = new Map(data.ventas.map((v) => [v.fecha, v]));
		return Array.from({ length: new Date(a, m, 0).getDate() }, (_, i) => {
			const f = `${data.hoy.slice(0, 8)}${String(i + 1).padStart(2, '0')}`;
			return { fecha: f, n: i + 1, total: por.get(f)?.total ?? 0, pedidos: por.get(f)?.pedidos ?? 0 };
		});
	});
	const tope = $derived(Math.max(1000, meta.diario, ...diasMes.map((d) => d.total)) * 1.12);
	const ejes = $derived.by(() => {
		const paso = Math.ceil(tope / 4 / 1000) * 1000;
		return [1, 2, 3, 4].map((i) => i * paso).filter((v) => v < tope);
	});
	const conVenta = $derived(diasMes.filter((d) => d.total > 0));
	const cumplidos = $derived(conVenta.filter((d) => d.total >= meta.diario).length);
	const acumulado = $derived(conVenta.reduce((s, d) => s + d.total, 0));

	async function guardar() {
		guardando = true;
		aviso = '';
		try {
			const r = await fetch('/api/proyeccion', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(c)
			});
			if (!r.ok) throw new Error('No se guardó. Revisa que no haya nombres o montos vacíos.');
			guardado = JSON.stringify(c);
			aviso = 'Guardado';
		} catch (e) {
			aviso = (e as Error).message;
		}
		guardando = false;
	}
</script>

<svelte:head><title>Proyección | Atoyac Café</title></svelte:head>

<div class="pagina">
	<h1>Proyección</h1>

	<section class="meta">
		<div>
			<p class="m-etq">Para no perder hay que vender</p>
			<p class="m-num">{pesos(meta.diario)} <small>al día</small></p>
			<p class="m-sub">{pesos(meta.mensual)} al mes, abriendo {c.diasMes} días{#if pedidosMeta}. Son unos {pedidosMeta} pedidos diarios{/if}</p>
		</div>
		{#if ritmo.dias}
			<div class="m-real">
				<p class="m-etq">Estamos vendiendo</p>
				<p class="m-num">{pesos(ritmo.diaria)} <small>al día</small></p>
				<p class="m-sub">
					{#if falta > 0}<strong>Faltan {pesos(falta)} diarios</strong>{#if pedidosMeta > pedidosHoy}, unos {pedidosMeta - pedidosHoy} pedidos más{/if}
					{:else}<strong>Vamos {pesos(-falta)} arriba de la meta</strong>{/if}
				</p>
				<p class="m-nota">Últimos {ritmo.dias} días con venta. Ticket promedio: {pesos(ritmo.ticket)}</p>
			</div>
		{/if}
	</section>

	<section class="escenarios" aria-label="Escenarios del mes">
		{#each tarjetas as t}
			{@const r = proyectar(t.diaria, c)}
			<article class="panel esc" class:esc-real={t.real}>
				<h2>{t.nombre}</h2>
				<p class="e-dia">{pesos(t.diaria)} al día</p>
				<dl>
					<div><dt>Ventas del mes</dt><dd>{pesos(r.ventas)}</dd></div>
					<div><dt>Insumos ({c.insumosPct}%)</dt><dd>-{pesos(r.insumos)}</dd></div>
					<div><dt>Gastos y sueldos</dt><dd>-{pesos(r.fijos)}</dd></div>
				</dl>
				<p class="e-queda" class:mal={r.queda < 0}>
					<span>{r.queda < 0 ? 'Se pierden' : 'Quedan'}</span>
					<strong>{pesos(Math.abs(r.queda))}</strong>
				</p>
			</article>
		{/each}
	</section>

	<section class="panel">
		<div class="g-cab">
			<h2>{fecha(data.hoy, { month: 'long' })}, día por día</h2>
			<p>{pesos(acumulado)} vendidos. {cumplidos} de {conVenta.length} días llegaron a la meta</p>
		</div>
		<div class="leyenda">
			<span><i class="si"></i>Llegó a la meta</span>
			<span><i class="no"></i>No llegó</span>
			<span><i class="raya"></i>Meta: {pesos(meta.diario)}</span>
		</div>
		<div class="grafica">
			{#each ejes as v}<div class="eje" style="bottom:{(v / tope) * 100}%"><span>{corto(v)}</span></div>{/each}
			<div class="linea-meta" style="bottom:{(meta.diario / tope) * 100}%"></div>
			<div class="barras">
				{#each diasMes as d (d.fecha)}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<div class="col" role="img" tabindex={d.total ? 0 : -1} aria-label="{fecha(d.fecha, { day: 'numeric', month: 'long' })}: {pesos(d.total)}">
						<span class="barra" class:si={d.total >= meta.diario} style="height:{(d.total / tope) * 100}%"></span>
						{#if d.total}
							<span class="tip"><b>{fecha(d.fecha, { weekday: 'long', day: 'numeric' })}</b>{pesos(d.total)} en {d.pedidos} pedidos<br />{d.total >= meta.diario ? `${pesos(d.total - meta.diario)} arriba` : `Faltaron ${pesos(meta.diario - d.total)}`}</span>
						{/if}
					</div>
				{/each}
			</div>
		</div>
		<div class="dias">{#each diasMes as d}<span class:hoy={d.fecha === data.hoy} class:par={d.n % 2 === 0}>{d.n}</span>{/each}</div>
	</section>

	<section class="panel sim">
		<div>
			<h2>¿Y si vendemos…?</h2>
			<label for="sim"><strong>{pesos(sim)}</strong> al día</label>
			<input id="sim" type="range" min="1000" max="10000" step="100" bind:value={sim} />
		</div>
		<p class="e-queda" class:mal={rSim.queda < 0}>
			<span>{rSim.queda < 0 ? 'Se pierden al mes' : 'Quedan al mes'}</span>
			<strong>{pesos(Math.abs(rSim.queda))}</strong>
		</p>
	</section>

	<details class="panel editar">
		<summary><h2>Cambiar gastos y supuestos</h2><span>{pesos(sumaGastos(c.gastos))} al mes entre gastos y sueldos</span></summary>
		<div class="cols">
			{#each [['fijo', 'Gastos fijos'], ['sueldo', 'Sueldos']] as [tipo, titulo]}
				<div>
					<h3>{titulo} <small>{pesos(sumaGastos(c.gastos.filter((g) => g.tipo === tipo)))}</small></h3>
					{#each c.gastos as g, i}
						{#if g.tipo === tipo}
							<div class="linea">
								<input aria-label="Nombre" bind:value={g.nombre} maxlength="60" />
								<input aria-label="Monto de {g.nombre}" type="number" min="0" step="1" bind:value={g.monto} />
								<button class="btn quieto chico" aria-label="Quitar {g.nombre}" onclick={() => c.gastos.splice(i, 1)}>✕</button>
							</div>
						{/if}
					{/each}
					<button class="btn sec chico" onclick={() => c.gastos.push({ nombre: '', monto: 0, tipo: tipo as 'fijo' | 'sueldo' })}>Agregar</button>
				</div>
			{/each}
			<div>
				<h3>Supuestos</h3>
				<label class="linea2">Insumos, % de la venta <input type="number" min="0" max="95" bind:value={c.insumosPct} /></label>
				<label class="linea2">Días abiertos al mes <input type="number" min="1" max="31" bind:value={c.diasMes} /></label>
				{#each c.escenarios as e}
					<label class="linea2">{e.nombre}, venta diaria <input type="number" min="0" step="1" bind:value={e.diaria} /></label>
				{/each}
			</div>
		</div>
	</details>

	{#if sinGuardar || aviso}
		<div class="guardar" role="status">
			<span>{sinGuardar && !aviso ? 'Hay cambios sin guardar' : aviso}</span>
			{#if sinGuardar}<button class="btn chico" disabled={guardando} onclick={guardar}>Guardar cambios</button>{/if}
		</div>
	{/if}
</div>

<style>
	p { margin: 0; }
	.pagina > * { min-width: 0; }
	.meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-5); background: var(--c-bosque); color: var(--c-texto-inverso); border-radius: var(--r-lg); padding: var(--sp-5) var(--sp-6); }
	.m-real { border-left: 1px solid rgb(255 255 255 / 0.2); padding-left: var(--sp-5); }
	.m-etq { font-weight: 600; color: var(--c-menta-tv); }
	.m-num { font: 700 clamp(2rem, 5vw, 3.25rem) / 1.15 var(--f-titulo); }
	.m-num small { font-size: var(--fs-18); font-weight: 500; }
	.m-nota { font-size: var(--fs-14); color: var(--c-menta-tv); }

	.escenarios { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: var(--sp-4); }
	.esc { display: flex; flex-direction: column; }
	.esc-real { outline: 2px solid var(--c-hoja); }
	.e-dia { color: var(--c-texto-suave); }
	dl { margin: var(--sp-3) 0; font-size: var(--fs-14); }
	dl div { display: flex; justify-content: space-between; gap: var(--sp-2); padding: 5px 0; border-bottom: 1px solid var(--c-linea); }
	dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
	.e-queda { margin-top: auto; display: flex; justify-content: space-between; align-items: center; gap: var(--sp-3); padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); background: var(--c-listo-bg); color: var(--c-listo); }
	.e-queda.mal { background: var(--c-cancelado-bg); color: var(--c-cancelado); }
	.e-queda strong { font: 700 var(--fs-24) var(--f-titulo); }

	.g-cab { display: flex; justify-content: space-between; align-items: baseline; gap: var(--sp-2) var(--sp-4); flex-wrap: wrap; color: var(--c-texto-suave); }
	.g-cab h2 { color: var(--c-texto); }
	.g-cab h2::first-letter { text-transform: uppercase; }
	.leyenda { display: flex; flex-wrap: wrap; gap: var(--sp-1) var(--sp-4); margin: var(--sp-3) 0 var(--sp-4); font-size: var(--fs-14); color: var(--c-texto-suave); }
	.leyenda span { display: inline-flex; align-items: center; gap: 6px; }
	.leyenda i { width: 12px; height: 12px; border-radius: 3px; background: var(--c-maiz); }
	.leyenda i.si { background: var(--c-listo); }
	.leyenda i.raya { height: 0; width: 18px; border-top: 2px dashed var(--c-bosque); background: none; border-radius: 0; }
	.grafica { position: relative; height: 220px; margin-left: 40px; border-bottom: 1px solid var(--c-linea-fuerte); }
	.eje { position: absolute; inset-inline: 0; border-top: 1px solid var(--c-linea); }
	.eje span { position: absolute; right: calc(100% + 8px); top: -9px; font-size: var(--fs-12); color: var(--c-texto-suave); }
	.linea-meta { position: absolute; inset-inline: 0; border-top: 2px dashed var(--c-bosque); z-index: 1; pointer-events: none; }
	.barras { position: absolute; inset: 0; display: flex; gap: 2px; }
	.col { flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; position: relative; border-radius: 4px 4px 0 0; }
	.col:hover { background: var(--c-arena); }
	.barra { width: 76%; max-width: 24px; background: var(--c-maiz); border-radius: 4px 4px 0 0; }
	.barra.si { background: var(--c-listo); }
	.tip { display: none; position: absolute; z-index: 3; bottom: calc(100% - 60px); left: 50%; transform: translateX(-50%); width: max-content; padding: var(--sp-2) var(--sp-3); background: var(--c-blanco); border: 1px solid var(--c-linea-fuerte); border-radius: var(--r-sm); box-shadow: var(--sh-2); font-size: var(--fs-14); pointer-events: none; }
	.tip b { display: block; }
	.col:hover .tip, .col:focus .tip { display: block; }
	.col:nth-child(-n + 8) .tip { left: 0; transform: none; }
	.col:nth-last-child(-n + 8) .tip { left: auto; right: 0; transform: none; }
	.dias { display: flex; gap: 2px; margin: 4px 0 0 40px; font-size: var(--fs-12); color: var(--c-texto-suave); }
	.dias span { flex: 1; text-align: center; min-width: 0; }
	.dias .hoy { font-weight: 800; color: var(--c-texto); }

	.sim { display: grid; grid-template-columns: 1fr auto; gap: var(--sp-5); align-items: center; }
	.sim label { display: block; margin-top: var(--sp-2); }
	.sim label strong { font: 700 var(--fs-24) var(--f-titulo); }
	.sim input { width: 100%; padding: 0; border: 0; background: none; accent-color: var(--c-hoja-fuerte); }
	.sim .e-queda { margin: 0; min-width: 280px; }

	summary { cursor: pointer; display: flex; justify-content: space-between; align-items: baseline; gap: var(--sp-2) var(--sp-4); flex-wrap: wrap; color: var(--c-texto-suave); }
	summary h2 { color: var(--c-texto); }
	summary h2::before { content: '›'; display: inline-block; margin-right: var(--sp-2); transition: transform var(--dur-1); }
	details[open] summary h2::before { transform: rotate(90deg); }
	.cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: var(--sp-5); margin-top: var(--sp-4); }
	h3 { margin-bottom: var(--sp-2) !important; }
	h3 small { font-weight: 500; color: var(--c-texto-suave); }
	.linea { display: grid; grid-template-columns: minmax(0, 1fr) 110px auto; gap: var(--sp-2); margin-bottom: var(--sp-2); }
	.linea2 { display: flex; justify-content: space-between; align-items: center; gap: var(--sp-3); margin-bottom: var(--sp-2); }
	.linea2 input { width: 100px; }
	.guardar { position: sticky; bottom: var(--sp-3); z-index: 5; justify-self: center; display: flex; align-items: center; gap: var(--sp-4); padding: var(--sp-2) var(--sp-4); min-height: 48px; border-radius: var(--r-pill); background: var(--c-blanco); border: 1px solid var(--c-linea-fuerte); box-shadow: var(--sh-2); }

	@media (max-width: 700px) {
		.meta, .sim { grid-template-columns: minmax(0, 1fr); }
		.meta { padding: var(--sp-5); }
		.m-real { border-left: 0; padding-left: 0; border-top: 1px solid rgb(255 255 255 / 0.2); padding-top: var(--sp-4); }
		.sim .e-queda { min-width: 0; }
		.dias .par { visibility: hidden; }
	}
</style>
