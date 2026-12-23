<script lang="ts">
	import { DIAS, HORARIO, diaSemana, hora12, horasSemana, horasTurno } from './tareas';

	let { hoy, resaltar }: { hoy: string; resaltar?: string } = $props();
	const diaHoy = $derived(diaSemana(hoy));
	const fmtHoras = (h: number) => (Number.isInteger(h) ? `${h}` : h.toFixed(2).replace(/0$/, ''));
</script>

<section class="horario">
	<h2>Horario de la semana</h2>
	<div class="tabla-scroll">
		<table>
			<thead>
				<tr>
					<th>Día</th>
					{#each HORARIO as p (p.nombre)}<th class:yo={p.nombre === resaltar}>{p.nombre}</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each DIAS as d, i (d)}
					<tr class:hoy={i === diaHoy}>
						<th scope="row">{d}{#if i === diaHoy} <span class="chip">Hoy</span>{/if}</th>
						{#each HORARIO as p (p.nombre)}
							{@const t = p.dias[i]}
							<td class:descanso={!t} class:yo={p.nombre === resaltar}>
								{#if t}{hora12(t[0])} – {hora12(t[1])} <small>{fmtHoras(horasTurno(t))} h</small>{:else}Descanso{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
			<tfoot>
				<tr>
					<th scope="row">Total</th>
					{#each HORARIO as p (p.nombre)}<td class:yo={p.nombre === resaltar}>{fmtHoras(horasSemana(p.dias))} horas</td>{/each}
				</tr>
			</tfoot>
		</table>
	</div>
</section>

<style>
	.horario { background: var(--c-blanco, #fff); border-radius: 12px; padding: 16px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
	h2 { margin: 0 0 12px; font-size: 1.15rem; }
	.tabla-scroll { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; font-size: .95rem; }
	th, td { padding: 8px 10px; border-bottom: 1px solid #eee; text-align: center; white-space: nowrap; }
	th[scope='row'] { text-align: left; }
	thead th { background: #6b4423; color: #fff; }
	thead th.yo { background: #2e5e3a; }
	td small { color: #888; margin-left: 4px; }
	.descanso { color: #999; }
	tr.hoy { background: #fff6e0; font-weight: 600; }
	td.yo { background: rgba(46, 94, 58, .07); }
	tfoot th, tfoot td { font-weight: 700; border-top: 2px solid #ddd; }
	.chip { background: #e8a33d; color: #fff; border-radius: 99px; padding: 1px 8px; font-size: .75rem; margin-left: 4px; }
</style>
