<script lang="ts">
	import { api, type ChecklistItem } from '$lib/api';
	import { TAREAS_APERTURA, TAREAS_CIERRE, TAREAS_SEMANALES, DIAS, HORARIO, diaSemana, hora12, responsables, type Tarea } from './tareas';

	let { hoy }: { hoy: string } = $props();
	let fecha = $state('');
	let items = $state<ChecklistItem[]>([]);
	let error = $state('');
	let cargando = $state(false);

	$effect(() => { if (!fecha) fecha = hoy; });
	$effect(() => {
		const f = fecha;
		if (!f) return;
		cargando = true;
		api.checklist(f).then((r) => { items = r; error = ''; }).catch((e) => (error = (e as Error).message)).finally(() => (cargando = false));
	});

	const dia = $derived(fecha ? diaSemana(fecha) : 0);
	const resp = $derived(responsables(dia));
	const hecho = (id: string) => items.find((i) => i.tarea === id);
	const hora = (ts: number) => new Date(ts).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Mexico_City' });

	function bloque(titulo: string, lista: Tarea[], quien: string | null, turno: string) {
		const hechas = lista.filter((t) => hecho(t.id));
		const porPersona = new Map<string, number>();
		for (const t of hechas) { const n = hecho(t.id)!.usuario ?? '¿?'; porPersona.set(n, (porPersona.get(n) ?? 0) + 1); }
		return { titulo, quien, turno, total: lista.length, hechas: hechas.length, porPersona: [...porPersona], faltan: lista.filter((t) => !hecho(t.id)) };
	}
	const turnoDe = (n: string | null) => {
		const t = HORARIO.find((p) => p.nombre === n)?.dias[dia];
		return t ? `${hora12(t[0])} – ${hora12(t[1])}` : '';
	};
	const bloques = $derived([
		bloque('Entrada', TAREAS_APERTURA, resp.abre, turnoDe(resp.abre)),
		bloque('Salida', TAREAS_CIERRE, resp.cierra, turnoDe(resp.cierra)),
		bloque('Semanales', TAREAS_SEMANALES, null, 'cualquier día de la semana')
	]);
	const futuro = $derived(fecha > hoy);
</script>

<section class="revision">
	<header>
		<h2>Revisión de tareas</h2>
		<label>Día <input type="date" bind:value={fecha} max={hoy} /></label>
	</header>
	<p class="dia">{DIAS[dia]}{fecha === hoy ? ' (hoy)' : ''}</p>
	{#if error}<p class="error">{error}</p>{/if}
	{#if futuro}
		<p>Ese día todavía no pasa.</p>
	{:else}
		<div class="tarjetas" class:cargando>
			{#each bloques as b (b.titulo)}
				{@const completo = b.hechas === b.total}
				<article class:completo class:nada={b.hechas === 0}>
					<h3>{b.titulo}</h3>
					<p class="quien">
						{#if b.quien}Le toca a <strong>{b.quien}</strong> · {b.turno}{:else if b.titulo === 'Semanales'}{b.turno}{:else}Nadie en horario{/if}
					</p>
					<p class="avance"><strong>{b.hechas} de {b.total}</strong> {completo ? '✅ Completo' : b.hechas === 0 ? '❌ Nada marcado' : '⚠️ Incompleto'}</p>
					<div class="barra"><span style="width: {(b.hechas / b.total) * 100}%"></span></div>
					{#if b.porPersona.length}
						<p class="marco">Marcó: {b.porPersona.map(([n, c]) => `${n} (${c})`).join(', ')}</p>
					{/if}
					{#if b.faltan.length && b.hechas > 0}
						<details>
							<summary>Faltaron {b.faltan.length}</summary>
							<ul>{#each b.faltan as t (t.id)}<li>{t.nombre}</li>{/each}</ul>
						</details>
					{/if}
					{#if b.hechas > 0}
						<details>
							<summary>Ver lo que sí hicieron</summary>
							<ul>
								{#each [...(b.titulo === 'Entrada' ? TAREAS_APERTURA : b.titulo === 'Salida' ? TAREAS_CIERRE : TAREAS_SEMANALES)].filter((t) => hecho(t.id)) as t (t.id)}
									{@const h = hecho(t.id)!}
									<li>{t.nombre} · <small>{h.usuario ?? '¿?'} {hora(h.completadoEn)}</small>{#if h.foto} · <a href="/api/avisos/fotos/{h.foto}" target="_blank">foto</a>{/if}{#if h.nota} · <small>{h.nota}</small>{/if}</li>
								{/each}
							</ul>
						</details>
					{/if}
				</article>
			{/each}
		</div>
	{/if}
</section>

<style>
	.revision { background: #fff; border-radius: 12px; padding: 16px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
	header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
	h2 { margin: 0; font-size: 1.15rem; }
	header input { font: inherit; padding: 6px 8px; border: 1px solid #ccc; border-radius: 8px; }
	.dia { margin: 4px 0 12px; color: #666; }
	.tarjetas { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
	.tarjetas.cargando { opacity: .5; }
	article { border: 2px solid #e8a33d; border-radius: 10px; padding: 12px; }
	article.completo { border-color: #3a8a4f; }
	article.nada { border-color: #c0392b; }
	h3 { margin: 0 0 4px; }
	.quien, .marco { margin: 4px 0; font-size: .9rem; color: #444; }
	.avance { margin: 6px 0 4px; }
	.barra { height: 8px; background: #eee; border-radius: 99px; overflow: hidden; }
	.barra span { display: block; height: 100%; background: #3a8a4f; }
	details { margin-top: 8px; font-size: .9rem; }
	summary { cursor: pointer; font-weight: 600; }
	ul { margin: 6px 0 0; padding-left: 18px; }
	.error { color: #c0392b; }
</style>
