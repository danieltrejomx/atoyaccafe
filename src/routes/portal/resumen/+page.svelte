<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { NOMBRE_CANAL, pesos } from '$lib/portal/acceso';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// ── Rango de fechas ──────────────────────────────────────────────────
	let fechaInicio = $state(data.fechaInicio);
	let fechaFin = $state(data.fechaFin);

	function aplicarFiltro() {
		const params = new URLSearchParams(page.url.search);
		params.set('desde', fechaInicio);
		params.set('hasta', fechaFin);
		goto(`?${params}`, { invalidateAll: true });
	}

	function atajo(dias: number) {
		const hoy = new Date();
		const hasta = hoy.toLocaleDateString('en-CA');
		const desde = new Date(hoy);
		desde.setDate(hoy.getDate() - dias + 1);
		fechaInicio = desde.toLocaleDateString('en-CA');
		fechaFin = hasta;
		goto(`?desde=${fechaInicio}&hasta=${fechaFin}`, { invalidateAll: true });
	}

	// ── Gráfica ventas por día ───────────────────────────────────────────
	const horaCorta = (ts: number) => new Date(ts).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Mexico_City' });
	const maxVentaDia = $derived(Math.max(1, ...data.resumenVentas.map((r) => r.totalVentas)));

	// ── Horas pico: calcular barra máxima ───────────────────────────────
	const maxHora = $derived(Math.max(1, ...data.horasPico.map((h) => h.numPedidos)));

	function etiquetaHora(h: number) {
		const sufijo = h < 12 ? 'am' : 'pm';
		const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
		return `${h12}${sufijo}`;
	}

	// ── Checklist diario (local, como antes) ─────────────────────────────
	const LISTAS = {
		Apertura: ['Revisar temperatura del refrigerador (4 °C o menos)', 'Recibir pan del día y revisar frescura', 'Verificar fondo de caja', 'Encender kiosco, TV de turnos y luces'],
		Cierre: ['Corte final de caja (efectivo y terminal)', 'Registrar merma del día', 'Limpieza de plancha, barra y piso', 'Etiquetar y refrigerar lo guardado', 'Pedir pan para mañana']
	};
	const clave = `atoyac_checklist_${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })}`;
	let hechos = $state<Record<string, boolean>>({});

	// Inicializar desde localStorage solo en cliente
	$effect(() => {
		try { hechos = JSON.parse(localStorage.getItem(clave) ?? '{}'); } catch { /* sin almacenamiento */ }
	});

	function marcar(k: string) {
		hechos[k] = !hechos[k];
		try { localStorage.setItem(clave, JSON.stringify(hechos)); } catch { /* ignorar */ }
	}

	function formatearFecha(fecha: string) {
		const [, mes, dia] = fecha.split('-');
		return `${dia}/${mes}`;
	}

	const porDueno = $derived(
		Object.entries(Object.groupBy(data.pedidosCupon, (p) => p.dueno)) as [string, typeof data.pedidosCupon][]
	);

	// Título del rango activo
	const tituloRango = $derived(
		fechaInicio === fechaFin
			? `${formatearFecha(fechaInicio)}`
			: `${formatearFecha(fechaInicio)} – ${formatearFecha(fechaFin)}`
	);
</script>

<div class="pagina">
	<div class="cabecera-resumen">
		<h1>Resumen</h1>
		<p class="etiqueta rango-activo">Periodo: {tituloRango}</p>
	</div>

	<!-- ── Selector de rango ───────────────────────────────────────────── -->
	<div class="panel filtros">
		<p class="etiqueta" style="margin-bottom: var(--sp-3)">Filtrar por rango de fechas</p>
		<div class="filtros-fila">
			<label class="campo-fecha">
				<span>Desde</span>
				<input type="date" bind:value={fechaInicio} max={fechaFin} />
			</label>
			<label class="campo-fecha">
				<span>Hasta</span>
				<input type="date" bind:value={fechaFin} min={fechaInicio} />
			</label>
			<button class="btn" onclick={aplicarFiltro}>Aplicar</button>
		</div>
		<div class="atajos">
			<button class="btn sec chico" onclick={() => atajo(1)}>Hoy</button>
			<button class="btn sec chico" onclick={() => atajo(7)}>7 días</button>
			<button class="btn sec chico" onclick={() => atajo(30)}>30 días</button>
		</div>
	</div>

	<!-- ── Tarjetas resumen del rango ─────────────────────────────────── -->
	<div class="cuatro">
		<div class="panel tarjeta-stat">
			<p class="etiqueta">Ventas totales</p>
			<p class="num-grande">{pesos(data.totalesRango.totalVentas)}</p>
		</div>
		<div class="panel tarjeta-stat">
			<p class="etiqueta">Pedidos</p>
			<p class="num-grande">{data.totalesRango.numPedidos}</p>
		</div>
		<div class="panel tarjeta-stat">
			<p class="etiqueta">Ticket promedio</p>
			<p class="num-grande">
				{data.totalesRango.numPedidos > 0 ? pesos(Math.round(data.totalesRango.totalVentas / data.totalesRango.numPedidos)) : '$—'}
			</p>
		</div>
		<div class="panel tarjeta-stat">
			<p class="etiqueta">Efectivo / Tarjeta</p>
			<p class="num-grande pago-split">
				<span class="verde">{pesos(data.totalesRango.efectivo)}</span>
				<span class="separador">/</span>
				<span class="azul">{pesos(data.totalesRango.tarjeta)}</span>
			</p>
		</div>
	</div>

	<!-- ── El café les debe ────────────────────────────────────────────── -->
	<div class="balance-cards">
		{#each data.resumenCajaPersonas.filter(p => p.nombre === 'Aldo' || p.nombre === 'Oscar') as a}
			{@const topGastos = [...a.detalleGastos].sort((x, y) => y.monto - x.monto).slice(0, 5)}
			{@const ultRetiros = [...a.detalleRetiros].slice(-5).reverse()}
			<div class="panel balance-card celda-hover">
				<p class="etiqueta">El café le debe a {a.nombre}</p>
				<p class="balance-num rojo">
					{pesos(Math.max(0, a.totalSalidas - a.totalVentas))}
				</p>
				<p class="balance-detalle">Invirtió: {pesos(a.retiros + a.gastos)} · Recuperó: {pesos(a.totalVentas)}</p>
				{#if topGastos.length > 0 || ultRetiros.length > 0}
					<div class="tt-celda tt-balance">
						{#if topGastos.length > 0}
							<p class="tt-titulo">Top 5 gastos</p>
							{#each topGastos as d}<div class="tt-r"><span>{d.concepto}</span><strong>{pesos(d.monto)}</strong></div>{/each}
						{/if}
						{#if ultRetiros.length > 0}
							<p class="tt-titulo" style="margin-top:8px">Últimos retiros</p>
							{#each ultRetiros as d}<div class="tt-r"><span>{d.concepto}</span><strong>{pesos(d.monto)}</strong></div>{/each}
						{/if}
					</div>
				{/if}
			</div>
		{/each}
		<div class="panel balance-card balance-mp">
			<p class="etiqueta">Fondo en MercadoPago</p>
			<p class="balance-num azul">{pesos(data.fondoMP)}</p>
			<p class="balance-detalle">Tarjeta{data.totalRetirosMP > 0 ? ` − Retiros ${pesos(data.totalRetirosMP)}` : ''} − Gastos MP</p>
		</div>
	</div>

	<!-- ── Caja por persona ───────────────────────────────────────────── -->
	{#if data.resumenCajaPersonas.length > 0}
		{@const totalEfectivo = data.resumenCajaPersonas.reduce((s, p) => s + p.ventasEfectivo, 0)}
		{@const estimadoPropEfectivo = Math.round(totalEfectivo * 0.10)}
		{@const totalPropRegistradas = data.resumenCajaPersonas.reduce((s, p) => s + p.propinas, 0)}
		<div class="panel">
			<p class="etiqueta" style="margin-bottom: var(--sp-3)">Caja por persona — {tituloRango}</p>
			<div class="tabla-scroll">
				<table>
					<thead>
						<tr>
							<th>Persona</th>
							<th class="num">Pedidos</th>
							<th class="num">Ventas efectivo</th>
							<th class="num">Ventas tarjeta</th>
							<th class="num">Total ventas</th>
							<th class="num">Ticket prom.</th>
							<th class="num">Retiros</th>
							<th class="num">Gastos</th>
							<th class="num">Propinas</th>
							<th class="num">Total salidas</th>
						</tr>
					</thead>
					<tbody>
						{#each data.resumenCajaPersonas as p}
							{@const detalleSalidas = [...p.detalleRetiros, ...p.detalleGastos, ...p.detallePropinas]}
							<tr>
								<td class="nombre-emp">{p.nombre}</td>
								<td class="num">{p.numPedidos > 0 ? p.numPedidos : '—'}</td>
								<td class="num verde">{p.ventasEfectivo > 0 ? pesos(p.ventasEfectivo) : '—'}</td>
								<td class="num azul">{p.ventasTarjeta > 0 ? pesos(p.ventasTarjeta) : '—'}</td>
								<td class="num peso-col">{pesos(p.totalVentas)}</td>
								<td class="num">{p.ticketPromedio > 0 ? pesos(p.ticketPromedio) : '—'}</td>
								<td class="num rojo celda-hover">{p.retiros > 0 ? pesos(p.retiros) : '—'}{#if p.detalleRetiros.length}<div class="tt-celda">{#each p.detalleRetiros as d}<div class="tt-r"><span>{d.concepto}</span><strong>{pesos(d.monto)}</strong></div>{/each}</div>{/if}</td>
								<td class="num rojo celda-hover">{p.gastos > 0 ? pesos(p.gastos) : '—'}{#if p.detalleGastos.length}<div class="tt-celda">{#each p.detalleGastos as d}<div class="tt-r"><span>{d.concepto}</span><strong>{pesos(d.monto)}</strong></div>{/each}</div>{/if}</td>
								<td class="num celda-hover">{p.propinas > 0 ? pesos(p.propinas) : '—'}{#if p.detallePropinas.length}<div class="tt-celda">{#each p.detallePropinas as d}<div class="tt-r"><span>{d.concepto}</span><strong>{pesos(d.monto)}</strong></div>{/each}</div>{/if}</td>
								<td class="num rojo peso-col celda-hover">{pesos(p.totalSalidas)}{#if detalleSalidas.length}<div class="tt-celda">{#each detalleSalidas as d}<div class="tt-r"><span>{d.concepto}</span><strong>{pesos(d.monto)}</strong></div>{/each}</div>{/if}</td>
							</tr>
						{/each}
						<tr class="fila-total">
							<td><strong>Total</strong></td>
							<td class="num"><strong>{data.resumenCajaPersonas.reduce((s, p) => s + p.numPedidos, 0)}</strong></td>
							<td class="num verde"><strong>{pesos(data.resumenCajaPersonas.reduce((s, p) => s + p.ventasEfectivo, 0))}</strong></td>
							<td class="num azul"><strong>{pesos(data.resumenCajaPersonas.reduce((s, p) => s + p.ventasTarjeta, 0))}</strong></td>
							<td class="num peso-col"><strong>{pesos(data.resumenCajaPersonas.reduce((s, p) => s + p.totalVentas, 0))}</strong></td>
							<td class="num"><strong>{data.resumenCajaPersonas.reduce((s, p) => s + p.numPedidos, 0) > 0 ? pesos(Math.round(data.resumenCajaPersonas.reduce((s, p) => s + p.totalVentas, 0) / data.resumenCajaPersonas.reduce((s, p) => s + p.numPedidos, 0))) : '—'}</strong></td>
							<td class="num rojo"><strong>{pesos(data.resumenCajaPersonas.reduce((s, p) => s + p.retiros, 0))}</strong></td>
							<td class="num rojo"><strong>{pesos(data.resumenCajaPersonas.reduce((s, p) => s + p.gastos, 0))}</strong></td>
							<td class="num"><strong>{pesos(data.resumenCajaPersonas.reduce((s, p) => s + p.propinas, 0))}</strong></td>
							<td class="num rojo peso-col"><strong>{pesos(data.resumenCajaPersonas.reduce((s, p) => s + p.totalSalidas, 0))}</strong></td>
						</tr>
					</tbody>
				</table>
			</div>
			<div class="estimado-propinas">
				<p class="etiqueta" style="margin-top: var(--sp-4)">Estimado de propinas</p>
				<div class="propinas-grid">
					<div class="propina-item">
						<span class="propina-label">Propinas registradas (tarjeta/retiros)</span>
						<span class="propina-valor">{pesos(totalPropRegistradas)}</span>
					</div>
					<div class="propina-item">
						<span class="propina-label">Estimado propinas efectivo (~10% de ventas efectivo)</span>
						<span class="propina-valor suave">{pesos(estimadoPropEfectivo)}</span>
					</div>
					<div class="propina-item propina-total">
						<span class="propina-label">Total estimado propinas</span>
						<span class="propina-valor">{pesos(totalPropRegistradas + estimadoPropEfectivo)}</span>
					</div>
				</div>
			</div>
		</div>
	{/if}

	<!-- ── Gráfica ventas por día ─────────────────────────────────────── -->
	{#if data.resumenVentas.length > 1}
		<div class="panel">
			<p class="etiqueta" style="margin-bottom: var(--sp-4)">Ventas por día</p>
			<div class="grafica-dias" role="img" aria-label="Ventas por día">
				{#each data.resumenVentas as r}
					<div class="gd-col" title="{formatearFecha(r.fecha)}: {pesos(r.totalVentas)} ({r.numPedidos} pedidos)">
						<span class="gd-monto">{pesos(r.totalVentas)}</span>
						<div class="gd-barra-wrap">
							<div class="gd-barra gd-efectivo" style="height: {Math.max(2, Math.round((r.efectivo / maxVentaDia) * 160))}px" title="Efectivo: {pesos(r.efectivo)}"></div>
							<div class="gd-barra gd-tarjeta" style="height: {Math.max(0, Math.round((r.tarjeta / maxVentaDia) * 160))}px" title="Tarjeta: {pesos(r.tarjeta)}"></div>
						</div>
						<span class="gd-fecha">{formatearFecha(r.fecha)}</span>
						<span class="gd-pedidos">{r.numPedidos}p</span>
					</div>
				{/each}
			</div>
			<div class="gd-leyenda">
				<span class="gd-ley-item"><span class="gd-dot gd-dot-ef"></span> Efectivo</span>
				<span class="gd-ley-item"><span class="gd-dot gd-dot-tj"></span> Tarjeta</span>
			</div>
		</div>
	{/if}

	<!-- ── Turnos de caja, cada uno por separado ─────────────────────────── -->
	{#if data.turnosDetalle.length > 0}
		<div class="panel">
			<p class="etiqueta" style="margin-bottom: var(--sp-3)">Cierres de turno</p>
			<div class="tabla-scroll">
				<table>
					<thead>
						<tr>
							<th>Fecha</th><th>Quién</th><th>Horario</th>
							<th class="num">Efectivo</th><th class="num">Tarjeta</th><th class="num">Propinas</th>
							<th class="num">Debía haber</th><th class="num">Contó</th><th class="num">Sobra / falta</th><th>Entregó</th>
						</tr>
					</thead>
					<tbody>
						{#each data.turnosDetalle as t (t.id)}
							<tr>
								<td>{t.fecha}</td>
								<td><strong>{t.nombre}</strong></td>
								<td>{horaCorta(t.abiertoEn)} – {t.cerradoEn ? horaCorta(t.cerradoEn) : 'abierto'}</td>
								<td class="num">{pesos(t.efectivo)}</td>
								<td class="num">{pesos(t.tarjeta)}</td>
								<td class="num">{pesos(t.propinas)}</td>
								<td class="num">{pesos(t.esperado)}</td>
								<td class="num">{t.efectivoContado != null ? pesos(t.efectivoContado) : '—'}</td>
								<td class="num" style:color={t.sobrante == null || t.sobrante === 0 ? undefined : t.sobrante > 0 ? '#7a5300' : '#9b2c1f'}>
									{t.sobrante == null ? (t.tipoCierre === 'parcial' ? 'parcial' : '—') : t.sobrante === 0 ? 'Cuadra' : t.sobrante > 0 ? `+${pesos(t.sobrante)}` : `−${pesos(-t.sobrante)}`}
								</td>
								<td>{t.montoEntrega ? `${pesos(t.montoEntrega)} · ${t.entregaA === 'Bolsa' ? '👜 Bolsa' : t.entregaA}` : '—'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}

	<!-- ── Desglose por día (tabla) ───────────────────────────────────── -->
	{#if data.resumenVentas.length > 0}
		<div class="panel">
			<p class="etiqueta" style="margin-bottom: var(--sp-3)">Detalle por día</p>
			<div class="tabla-scroll">
				<table>
					<thead>
						<tr>
							<th>Fecha</th>
							<th class="num">Pedidos</th>
							<th class="num">Total</th>
							<th class="num">Ticket prom.</th>
							<th class="num">Efectivo</th>
							<th class="num">Tarjeta</th>
							{#if data.resumenVentas.some((r) => r.transferencia > 0)}<th class="num">Transfer.</th>{/if}
						</tr>
					</thead>
					<tbody>
						{#each data.resumenVentas as r}
							<tr>
								<td class="fecha-dia">{formatearFecha(r.fecha)}</td>
								<td class="num">{r.numPedidos}</td>
								<td class="num peso-col">{pesos(r.totalVentas)}</td>
								<td class="num">{pesos(r.ticketPromedio)}</td>
								<td class="num verde">{r.efectivo > 0 ? pesos(r.efectivo) : '—'}</td>
								<td class="num azul">{r.tarjeta > 0 ? pesos(r.tarjeta) : '—'}</td>
								{#if data.resumenVentas.some((x) => x.transferencia > 0)}
									<td class="num">{r.transferencia > 0 ? pesos(r.transferencia) : '—'}</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else}
		<div class="panel">
			<p class="vacio">Sin ventas registradas en este periodo.</p>
		</div>
	{/if}

	<!-- ── Horas pico ──────────────────────────────────────────────────── -->
	<div class="panel">
		<p class="etiqueta" style="margin-bottom: var(--sp-4)">Horas pico (pedidos por hora)</p>
		{#if data.horasPico.every((h) => h.numPedidos === 0)}
			<p class="vacio">Sin datos de horarios en este periodo.</p>
		{:else}
			<div class="barras" role="img" aria-label="Distribución de pedidos por hora del día">
				{#each data.horasPico as h}
					<div class="barra-col">
						<span class="barra-num">{h.numPedidos > 0 ? h.numPedidos : ''}</span>
						<div
							class="barra"
							class:barra-pico={h.numPedidos === maxHora && h.numPedidos > 0}
							style="height: {h.numPedidos === 0 ? '4px' : `${Math.max(8, Math.round((h.numPedidos / maxHora) * 120))}px`}"
							title="{etiquetaHora(h.hora)}: {h.numPedidos} pedidos"
						></div>
						<span class="barra-etiq">{etiquetaHora(h.hora)}</span>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<!-- ── Desempeño de empleados ──────────────────────────────────────── -->
	<div class="panel">
		<p class="etiqueta" style="margin-bottom: var(--sp-3)">Desempeño de empleados — {tituloRango}</p>
		{#if data.desempenoEmpleados.length === 0}
			<p class="vacio">Sin datos de empleados en este periodo.</p>
		{:else}
			<div class="tabla-scroll">
				<table>
					<thead>
						<tr>
							<th>Empleado</th>
							<th class="num">Pedidos</th>
							<th class="num">Ventas</th>
							<th class="num">Ticket prom.</th>
							<th class="num">Checklist</th>
						</tr>
					</thead>
					<tbody>
						{#each data.desempenoEmpleados.sort((a, b) => b.totalVentas - a.totalVentas) as e}
							<tr>
								<td class="nombre-emp">{e.nombre}</td>
								<td class="num">{e.numPedidos}</td>
								<td class="num peso-col">{pesos(e.totalVentas)}</td>
								<td class="num">{e.numPedidos > 0 ? pesos(Math.round(e.totalVentas / e.numPedidos)) : '—'}</td>
								<td class="num">
									{#if e.checklistTotal > 0}
										<span class="chip-pct" class:bueno={e.porcentajeChecklist >= 80} class:medio={e.porcentajeChecklist >= 50 && e.porcentajeChecklist < 80} class:bajo={e.porcentajeChecklist < 50}>
											{e.porcentajeChecklist}%
										</span>
										<span class="pct-detalle">({e.checklistCompletadas}/{e.checklistTotal})</span>
									{:else}
										<span class="suave">—</span>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</div>

	<!-- ── Horas trabajadas ────────────────────────────────────────────── -->
	<div class="panel">
		<p class="etiqueta" style="margin-bottom: var(--sp-3)">Horas trabajadas (semana / mes actual)</p>
		{#if data.horasEmpleados.length === 0}
			<p class="vacio">Sin registros de asistencia o turnos en el periodo actual.</p>
		{:else}
			<div class="tabla-scroll">
				<table>
					<thead>
						<tr>
							<th>Empleado</th>
							<th class="num">Horas semana</th>
							<th class="num">Turnos semana</th>
							<th class="num">Horas mes</th>
							<th class="num">Turnos mes</th>
						</tr>
					</thead>
					<tbody>
						{#each data.horasEmpleados as e}
							<tr>
								<td class="nombre-emp">{e.nombre}</td>
								<td class="num">{e.horasSemana > 0 ? `${e.horasSemana}h` : '—'}</td>
								<td class="num">{e.turnosSemana > 0 ? e.turnosSemana : '—'}</td>
								<td class="num">{e.horasMes > 0 ? `${e.horasMes}h` : '—'}</td>
								<td class="num">{e.turnosMes > 0 ? e.turnosMes : '—'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</div>

	<!-- ── Consumo dueños ─────────────────────────────────────────────── -->
	<div class="panel">
		<p class="etiqueta">Consumo dueños — mes actual</p>
		{#if data.pedidosCupon.length === 0}
			<p class="vacio">Sin pedidos con cupón este mes.</p>
		{:else}
			<div class="resumen-duenos">
				{#each porDueno as [dueno, lista]}
					<p class="subtotal"><strong>{dueno}</strong> — {lista.length} pedido{lista.length !== 1 ? 's' : ''}</p>
				{/each}
			</div>
			<table class="tabla-cupon"><tbody>
				<tr><th>Fecha</th><th>Dueño</th><th>Pedido</th></tr>
				{#each data.pedidosCupon as p}
					<tr>
						<td class="fecha-col">{formatearFecha(p.fecha)}</td>
						<td class="dueno-col">{p.dueno}</td>
						<td>{p.items.map((i) => (i.cantidad > 1 ? `${i.cantidad}× ${i.nombre}` : i.nombre)).join(', ')}</td>
					</tr>
				{/each}
			</tbody></table>
		{/if}
	</div>

	<!-- ── Checklists del día ─────────────────────────────────────────── -->
	<div class="dos">
		{#each Object.entries(LISTAS) as [titulo, items]}
			<div class="panel">
				<h2 style="margin-bottom: var(--sp-3)">{titulo}</h2>
				{#each items as t}
					<label class="fila"><input type="checkbox" checked={!!hechos[titulo + t]} onchange={() => marcar(titulo + t)} /> {t}</label>
				{/each}
			</div>
		{/each}
	</div>
</div>

<style>
	/* ── Cabecera ── */
	.cabecera-resumen { display: flex; align-items: baseline; gap: var(--sp-4); flex-wrap: wrap; }
	.rango-activo { font-size: var(--fs-14); color: var(--c-hoja); }

	/* ── Filtros ── */
	.filtros-fila { display: flex; gap: var(--sp-3); flex-wrap: wrap; align-items: flex-end; }
	.campo-fecha { display: flex; flex-direction: column; gap: var(--sp-1); font-size: var(--fs-14); font-weight: 600; }
	.campo-fecha input { min-width: 140px; }
	.atajos { display: flex; gap: var(--sp-2); flex-wrap: wrap; margin-top: var(--sp-3); }

	/* ── Tarjetas resumen ── */
	.cuatro { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--sp-4); }
	.tarjeta-stat { text-align: center; }
	.num-grande { font: 700 var(--fs-32) var(--f-titulo); margin: var(--sp-2) 0 0; }
	.pago-split { display: flex; align-items: center; justify-content: center; gap: var(--sp-2); font-size: var(--fs-20); }
	.separador { color: var(--c-linea-fuerte); }

	/* ── Colores ── */
	.verde { color: var(--c-listo); }
	.azul { color: var(--c-nuevo); }
	.rojo { color: var(--c-cancelado); }
	.suave { color: var(--c-texto-suave); }
	/* Balance dueños */
	.balance-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--sp-3); margin-bottom: var(--sp-1); }
	.balance-card { text-align: center; padding: var(--sp-4) !important; }
	.balance-num { font: 700 var(--fs-32, 32px) var(--f-titulo); margin: var(--sp-1) 0; }
	.balance-detalle { font-size: var(--fs-12); color: var(--c-texto-suave); margin: 0; }
	.balance-mp { border: 2px solid var(--c-nuevo, #42a5f5); }
	.tt-balance { left: 0; right: 0; transform: none; text-align: left; }
	.tt-titulo { font: 700 var(--fs-12) var(--f-titulo); text-transform: uppercase; color: var(--c-hoja); margin: 0 0 4px; }
	.azul { color: var(--c-nuevo, #42a5f5); }

	/* Gráfica ventas por día */
	.grafica-dias { display: flex; align-items: flex-end; gap: 4px; overflow-x: auto; padding-bottom: var(--sp-2); min-height: 220px; }
	.gd-col { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 48px; flex: 1; }
	.gd-monto { font: 700 var(--fs-12) var(--f-titulo); color: var(--c-bosque); white-space: nowrap; }
	.gd-barra-wrap { display: flex; flex-direction: column-reverse; align-items: center; width: 32px; }
	.gd-barra { width: 100%; border-radius: 4px 4px 0 0; transition: height 0.3s ease; }
	.gd-efectivo { background: var(--c-listo); }
	.gd-tarjeta { background: var(--c-nuevo, #42a5f5); border-radius: 4px 4px 0 0; }
	.gd-fecha { font: 600 var(--fs-12) var(--f-titulo); color: var(--c-texto-suave); }
	.gd-pedidos { font-size: 10px; color: var(--c-hoja); }
	.gd-leyenda { display: flex; gap: var(--sp-4); justify-content: center; margin-top: var(--sp-2); font-size: var(--fs-12); color: var(--c-texto-suave); }
	.gd-ley-item { display: flex; align-items: center; gap: 4px; }
	.gd-dot { width: 10px; height: 10px; border-radius: 2px; }
	.gd-dot-ef { background: var(--c-listo); }
	.gd-dot-tj { background: var(--c-nuevo, #42a5f5); }

	.fila-total { border-top: 2px solid var(--c-bosque); background: var(--c-arena); }
	.celda-hover { position: relative; cursor: pointer; }
	.tt-celda { display: none; position: absolute; top: 100%; right: 0; background: var(--c-papel); border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-md); padding: var(--sp-2) var(--sp-3); box-shadow: 0 4px 20px rgba(0,0,0,0.2); z-index: 100; min-width: 240px; max-height: 300px; overflow-y: auto; }
	.celda-hover:hover .tt-celda { display: block; }
	.tabla-scroll { overflow: visible; }
	.tt-r { display: flex; justify-content: space-between; gap: var(--sp-3); padding: 3px 0; font-size: var(--fs-12); border-bottom: 1px solid var(--c-linea); white-space: nowrap; }
	.tt-r:last-child { border-bottom: none; }
	.tt-r strong { color: var(--c-cancelado); }

	/* ── Tabla ── */
	.tabla-scroll { overflow-x: auto; }
	.fecha-dia { white-space: nowrap; }
	.peso-col { font-weight: 600; }
	.nombre-emp { font-weight: 600; }

	/* ── Chips porcentaje checklist ── */
	.chip-pct { display: inline-block; padding: 2px 8px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 700; }
	.chip-pct.bueno { background: var(--c-listo-bg); color: var(--c-listo); }
	.chip-pct.medio { background: var(--c-preparando-bg); color: var(--c-preparando); }
	.chip-pct.bajo { background: var(--c-cancelado-bg); color: var(--c-cancelado); }
	.pct-detalle { font-size: var(--fs-12); color: var(--c-texto-suave); margin-left: var(--sp-1); }

	/* ── Barras horas pico ── */
	.barras {
		display: flex;
		align-items: flex-end;
		gap: 6px;
		overflow-x: auto;
		padding-bottom: var(--sp-2);
		min-height: 160px;
	}
	.barra-col {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		flex: 1;
		min-width: 36px;
	}
	.barra {
		width: 100%;
		background: var(--c-salvia-claro);
		border-radius: 4px 4px 0 0;
		transition: height var(--dur-2);
		min-height: 4px;
	}
	.barra.barra-pico { background: var(--c-hoja-fuerte); }
	.barra-num { font: 700 var(--fs-12) var(--f-titulo); color: var(--c-texto-suave); min-height: 16px; }
	.barra-etiq { font-size: 10px; color: var(--c-texto-suave); white-space: nowrap; }

	/* ── Horas trabajadas / desempeño ── */
	.dos { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: var(--sp-4); }
	input[type='checkbox'] { min-height: 0; width: 20px; height: 20px; }

	/* ── Consumo dueños ── */
	.resumen-duenos { display: flex; gap: var(--sp-4); flex-wrap: wrap; margin-bottom: var(--sp-3); }
	.subtotal { margin: 0; }
	.tabla-cupon { width: 100%; border-collapse: collapse; }
	.tabla-cupon th { text-align: left; font-size: var(--fs-12); text-transform: uppercase; opacity: 0.6; padding-bottom: var(--sp-1); }
	.tabla-cupon td { padding: var(--sp-1) var(--sp-2) var(--sp-1) 0; border-top: 1px solid color-mix(in srgb, currentColor 10%, transparent); }
	.fecha-col { white-space: nowrap; width: 3.5rem; }
	.dueno-col { white-space: nowrap; width: 5rem; font-weight: 600; text-transform: capitalize; }

	/* ── Estimado propinas ── */
	.estimado-propinas { margin-top: var(--sp-3); padding-top: var(--sp-3); border-top: 1px dashed var(--c-linea-fuerte); }
	.propinas-grid { display: flex; flex-direction: column; gap: var(--sp-2); }
	.propina-item { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); background: var(--c-arena); }
	.propina-label { font-size: var(--fs-14); }
	.propina-valor { font: 700 var(--fs-16) var(--f-titulo); }
	.propina-total { background: var(--c-salvia-claro); border: 1.5px solid var(--c-hoja); }
	.propina-total .propina-valor { color: var(--c-bosque); font-size: var(--fs-20); }

	/* ── Responsive ── */
	@media (max-width: 900px) {
		.cuatro { grid-template-columns: repeat(2, 1fr); }
	}
	@media (max-width: 540px) {
		.cuatro { grid-template-columns: 1fr; }
		.pago-split { font-size: var(--fs-16); }
		.barra-col { min-width: 28px; }
		.barra-etiq { font-size: 9px; }
	}
</style>
