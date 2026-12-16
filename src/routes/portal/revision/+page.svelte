<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { api } from '$lib/api';
	import { pesos } from '$lib/portal/acceso';
	import type { Insumo } from '$lib/types';

	const esAdmin = $derived((page.data as any)?.usuario?.rol === 'admin');

	let paso = $state<'inicio' | 'insumos' | 'fotos' | 'enviando' | 'listo'>('inicio');
	let insumos = $state<Insumo[]>([]);
	let stockFisico = $state<Record<number, string>>({});
	let error = $state('');
	let revisionId = $state<number | null>(null);

	// Fotos
	const ZONAS = [
		{ id: 'refrigerador', nombre: 'Refrigerador' },
		{ id: 'charola', nombre: 'Charola de servicio' },
		{ id: 'cafetera', nombre: 'Área de cafetera' }
	] as const;
	let fotos = $state<Record<string, { archivo: File; preview: string } | null>>({
		refrigerador: null, charola: null, cafetera: null
	});
	let subiendoFoto = $state('');

	// Historial
	let historial = $state<any[]>([]);
	let verDetalle = $state<number | null>(null);

	const SECCIONES = ['Refrigerados', 'Bebidas', 'Panadería', 'Abarrotes', 'Desechables', 'Limpieza'];
	const insumosPorSeccion = $derived(() => {
		const m = new Map<string, Insumo[]>();
		for (const s of SECCIONES) m.set(s, []);
		for (const i of insumos) {
			const depto = i.departamento || 'Otros';
			if (!m.has(depto)) m.set(depto, []);
			m.get(depto)!.push(i);
		}
		// Ordenar dentro de cada sección
		for (const [, lista] of m) lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
		// Quitar secciones vacías
		return [...m.entries()].filter(([, v]) => v.length > 0);
	});
	const insumosOrdenados = $derived([...insumos].sort((a, b) => a.nombre.localeCompare(b.nombre)));
	const todosLlenados = $derived(insumos.length > 0 && insumos.every(i => stockFisico[i.id] !== undefined && stockFisico[i.id] !== ''));
	const todasFotos = $derived(ZONAS.every(z => fotos[z.id] !== null));
	const puedeEnviar = $derived(todosLlenados && todasFotos);

	// Diferencias
	const conDiferencia = $derived(insumos.filter(i => {
		const fisico = Number(stockFisico[i.id]);
		return !isNaN(fisico) && Math.abs(fisico - i.stock) > 0.01;
	}));

	async function iniciarRevision() {
		error = '';
		try {
			insumos = await api.insumos();
			// Prellenar con stock actual
			for (const i of insumos) {
				stockFisico[i.id] = '';
			}
			paso = 'insumos';
		} catch (e) { error = (e as Error).message; }
	}

	function irAFotos() {
		if (!todosLlenados) { error = 'Completa el stock físico de todos los insumos'; return; }
		error = '';
		paso = 'fotos';
	}

	function seleccionarFoto(zona: string, e: Event) {
		const input = e.target as HTMLInputElement;
		const archivo = input.files?.[0];
		if (!archivo) return;
		const preview = URL.createObjectURL(archivo);
		fotos[zona] = { archivo, preview };
	}

	async function enviarRevision() {
		if (!puedeEnviar) return;
		paso = 'enviando';
		error = '';

		try {
			// 1. Crear revisión con items
			const items = insumos.map(i => ({
				insumoId: i.id,
				stockSistema: i.stock,
				stockFisico: Number(stockFisico[i.id])
			}));
			const { id } = await api.crearRevision(items);
			revisionId = id;

			// 2. Subir fotos
			for (const zona of ZONAS) {
				const foto = fotos[zona.id];
				if (foto) {
					subiendoFoto = zona.nombre;
					await api.subirFotoRevision(id, zona.id, foto.archivo);
				}
			}
			subiendoFoto = '';
			paso = 'listo';
		} catch (e) {
			error = (e as Error).message;
			paso = 'fotos';
		}
	}

	async function cargarHistorial() {
		try { historial = await api.revisiones(); } catch (e) { error = (e as Error).message; }
	}

	function hora(ts: number) {
		return new Date(ts).toLocaleString('es-MX', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'America/Mexico_City' });
	}

	function resetear() {
		paso = 'inicio';
		stockFisico = {};
		fotos = { refrigerador: null, charola: null, cafetera: null };
		revisionId = null;
		error = '';
		cargarHistorial();
	}

	onMount(cargarHistorial);
</script>

<div class="pagina">
	<h1>Revisión de insumos</h1>
	{#if error}<p class="error" role="alert">{error}</p>{/if}

	<!-- ── INICIO ── -->
	{#if paso === 'inicio'}
		<div class="panel inicio-panel">
			<p>Revisa el stock físico de todos los insumos y sube fotos de que todo está ordenado.</p>
			<button class="btn btn-grande" onclick={iniciarRevision}>Realizar revisión</button>
		</div>

		<!-- Historial -->
		{#if historial.length > 0}
			<div class="panel">
				<h2>Revisiones anteriores</h2>
				<table>
					<thead><tr><th>Fecha</th><th>Quién</th><th>Diferencias</th><th>Fotos</th><th></th></tr></thead>
					<tbody>
						{#each historial as r (r.id)}
							{@const difs = r.items.filter((i: any) => Math.abs(i.stockSistema - i.stockFisico) > 0.01).length}
							{@const numFotos = [r.fotoRefrigerador, r.fotoCharola, r.fotoCafetera].filter(Boolean).length}
							<tr>
								<td class="fecha-col">{hora(r.creadoEn)}</td>
								<td><strong>{r.usuario || '—'}</strong></td>
								<td class="num">
									{#if difs > 0}<span class="chip-dif">{difs}</span>{:else}<span class="chip-ok">OK</span>{/if}
								</td>
								<td>
									{#if r.fotoRefrigerador && r.fotoCharola && r.fotoCafetera}
										<span class="chip-ok">3/3</span>
									{:else}
										<span class="chip-dif">{[r.fotoRefrigerador, r.fotoCharola, r.fotoCafetera].filter(Boolean).length}/3</span>
									{/if}
								</td>
								<td><button class="btn sec chico" onclick={() => verDetalle = verDetalle === r.id ? null : r.id}>Ver</button></td>
							</tr>
							{#if verDetalle === r.id}
								<tr><td colspan="5">
									<div class="detalle-revision">
										<div class="detalle-fotos">
											{#if r.fotoRefrigerador}<div><p class="etiqueta">Refrigerador</p><img src="/api/avisos/fotos/{r.fotoRefrigerador}" alt="Refrigerador" /></div>{/if}
											{#if r.fotoCharola}<div><p class="etiqueta">Charola</p><img src="/api/avisos/fotos/{r.fotoCharola}" alt="Charola" /></div>{/if}
											{#if r.fotoCafetera}<div><p class="etiqueta">Cafetera</p><img src="/api/avisos/fotos/{r.fotoCafetera}" alt="Cafetera" /></div>{/if}
										</div>
										{#if r.items.some((i: any) => Math.abs(i.stockSistema - i.stockFisico) > 0.01)}
											<h3>Diferencias encontradas</h3>
											<table class="tabla-difs">
												<thead><tr><th>Insumo</th><th class="num">Sistema</th><th class="num">Físico</th><th class="num">Diferencia</th></tr></thead>
												<tbody>
													{#each r.items.filter((i: any) => Math.abs(i.stockSistema - i.stockFisico) > 0.01) as item}
														<tr>
															<td>{item.insumo}</td>
															<td class="num">{item.stockSistema} {item.unidad}</td>
															<td class="num">{item.stockFisico} {item.unidad}</td>
															<td class="num" class:rojo={item.stockFisico < item.stockSistema} class:verde={item.stockFisico > item.stockSistema}>
																{item.stockFisico > item.stockSistema ? '+' : ''}{(item.stockFisico - item.stockSistema).toFixed(1)}
															</td>
														</tr>
													{/each}
												</tbody>
											</table>
										{:else}
											<p class="todo-ok">Todo coincide</p>
										{/if}
									</div>
								</td></tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		{/if}

	<!-- ── PASO 1: INSUMOS ── -->
	{:else if paso === 'insumos'}
		<div class="panel">
			<div class="paso-header">
				<h2>Paso 1 de 2 — Stock físico</h2>
				<span class="progreso">{Object.values(stockFisico).filter(v => v !== '').length} / {insumos.length}</span>
			</div>
			<p class="sub">Ingresa la cantidad real que ves de cada insumo, sección por sección.</p>
			{#each insumosPorSeccion() as [seccion, lista]}
			<div class="seccion-grupo">
				<h3 class="seccion-titulo">{seccion} <span class="seccion-count">({lista.filter(i => stockFisico[i.id] !== '' && stockFisico[i.id] !== undefined).length}/{lista.length})</span></h3>
				<table>
					<thead><tr><th>Insumo</th><th class="num">Sistema</th><th class="num">Físico</th><th>Estado</th></tr></thead>
					<tbody>
						{#each lista as i (i.id)}
							{@const fisico = Number(stockFisico[i.id])}
							{@const llenado = stockFisico[i.id] !== '' && stockFisico[i.id] !== undefined}
							{@const diferencia = llenado && Math.abs(fisico - i.stock) > 0.01}
							<tr class:fila-dif={diferencia}>
								<td class="nombre-insumo">{i.nombre}</td>
								<td class="num">{i.stock} {i.unidad}</td>
								<td class="num">
									<input
										type="number"
										step="any"
										min="0"
										bind:value={stockFisico[i.id]}
										placeholder={String(i.stock)}
										class="input-stock"
									/> <span class="unidad-label">{i.unidad}</span>
								</td>
								<td>
									{#if llenado}
										{#if diferencia}
											<span class="chip-dif">{fisico > i.stock ? '+' : ''}{(fisico - i.stock).toFixed(1)}</span>
										{:else}
											<span class="chip-ok">OK</span>
										{/if}
									{/if}
								</td>
							</tr>
					{/each}
					</tbody>
				</table>
			</div>
			{/each}
			<div class="paso-acciones">
				<button class="btn sec" onclick={resetear}>Cancelar</button>
				<button class="btn" disabled={!todosLlenados} onclick={irAFotos}>Siguiente: Fotos</button>
			</div>
		</div>

	<!-- ── PASO 2: FOTOS ── -->
	{:else if paso === 'fotos'}
		<div class="panel">
			<div class="paso-header">
				<h2>Paso 2 de 2 — Fotos</h2>
			</div>
			<p class="sub">Sube una foto de cada área para verificar que todo está ordenado.</p>
			<div class="zonas-grid">
				{#each ZONAS as z (z.id)}
					<div class="zona-card" class:zona-lista={fotos[z.id] !== null}>
						<h3>{z.nombre}</h3>
						{#if fotos[z.id]}
							<img src={fotos[z.id]!.preview} alt={z.nombre} class="foto-preview" />
							<button class="btn sec chico" onclick={() => fotos[z.id] = null}>Cambiar</button>
						{:else}
							<label class="btn-foto">
								Tomar foto
								<input type="file" accept="image/*" capture="environment" onchange={(e) => seleccionarFoto(z.id, e)} hidden />
							</label>
						{/if}
					</div>
				{/each}
			</div>

			{#if conDiferencia.length > 0}
				<div class="resumen-difs">
					<h3>Resumen de diferencias ({conDiferencia.length})</h3>
					{#each conDiferencia as i}
						{@const fisico = Number(stockFisico[i.id])}
						<div class="dif-fila">
							<span>{i.nombre}</span>
							<span class="num" class:rojo={fisico < i.stock} class:verde={fisico > i.stock}>
								{i.stock} → {fisico} {i.unidad}
							</span>
						</div>
					{/each}
				</div>
			{/if}

			<div class="paso-acciones">
				<button class="btn sec" onclick={() => paso = 'insumos'}>Regresar</button>
				<button class="btn" disabled={!puedeEnviar} onclick={enviarRevision}>Enviar revisión</button>
			</div>
		</div>

	<!-- ── ENVIANDO ── -->
	{:else if paso === 'enviando'}
		<div class="panel inicio-panel">
			<p class="enviando-txt">Enviando revisión...{#if subiendoFoto} subiendo foto: {subiendoFoto}{/if}</p>
		</div>

	<!-- ── LISTO ── -->
	{:else if paso === 'listo'}
		<div class="panel inicio-panel">
			<h2 class="verde">Revisión enviada</h2>
			<p>La revisión #{revisionId} se guardó correctamente.</p>
			{#if conDiferencia.length > 0}
				<p><strong>{conDiferencia.length} diferencia{conDiferencia.length !== 1 ? 's' : ''}</strong> encontrada{conDiferencia.length !== 1 ? 's' : ''}.</p>
			{:else}
				<p>Todo el stock coincide.</p>
			{/if}
			<button class="btn" onclick={resetear}>Volver al inicio</button>
		</div>
	{/if}
</div>

<style>
	h2 { margin-bottom: var(--sp-2); }
	.sub { margin: 0 0 var(--sp-3); font-size: var(--fs-14); color: var(--c-texto-suave); }
	.verde { color: var(--c-listo); }
	.rojo { color: var(--c-cancelado); }

	/* Inicio */
	.inicio-panel { text-align: center; padding: var(--sp-6) !important; }
	.btn-grande { font-size: var(--fs-18); padding: var(--sp-4) var(--sp-6); }

	/* Paso header */
	.paso-header { display: flex; justify-content: space-between; align-items: center; }
	.progreso { font: 700 var(--fs-14) var(--f-titulo); color: var(--c-hoja); background: var(--c-arena); padding: 4px 12px; border-radius: var(--r-pill); }

	/* Secciones */
	.seccion-grupo { margin-bottom: var(--sp-4); }
	.seccion-titulo { font: 700 var(--fs-18) var(--f-titulo); color: var(--c-bosque); margin: 0 0 var(--sp-2); padding: var(--sp-2) var(--sp-3); background: var(--c-arena); border-radius: var(--r-md); }
	.seccion-count { font-weight: 400; font-size: var(--fs-14); color: var(--c-hoja); }

	/* Tabla insumos */
	.nombre-insumo { font-weight: 600; }
	.input-stock { width: 80px; text-align: right; padding: 4px 8px; border-radius: var(--r-md); border: 1.5px solid var(--c-linea-fuerte); font-size: var(--fs-14); }
	.unidad-label { font-size: var(--fs-12); color: var(--c-texto-suave); }
	.fila-dif { background: #fff3e0; }
	.chip-dif { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 700; background: #fff3e0; color: #e65100; }
	.chip-ok { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 700; background: var(--c-listo-bg); color: var(--c-listo); }

	/* Acciones */
	.paso-acciones { display: flex; gap: var(--sp-3); justify-content: flex-end; margin-top: var(--sp-4); padding-top: var(--sp-3); border-top: 1px solid var(--c-linea); }

	/* Zonas fotos */
	.zonas-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--sp-4); margin-bottom: var(--sp-4); }
	.zona-card { background: var(--c-arena); border-radius: var(--r-lg); padding: var(--sp-4); display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); border: 2px dashed var(--c-linea-fuerte); }
	.zona-lista { border-color: var(--c-listo); border-style: solid; }
	.zona-card h3 { margin: 0; font-size: var(--fs-16); }
	.foto-preview { width: 100%; max-height: 200px; object-fit: cover; border-radius: var(--r-md); }
	.btn-foto { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); background: var(--c-bosque); color: #fff; border-radius: var(--r-md); cursor: pointer; font: 600 var(--fs-14) var(--f-titulo); }

	/* Resumen diferencias */
	.resumen-difs { margin-top: var(--sp-4); padding: var(--sp-3); background: #fff3e0; border-radius: var(--r-md); }
	.resumen-difs h3 { margin: 0 0 var(--sp-2); font-size: var(--fs-14); color: #e65100; }
	.dif-fila { display: flex; justify-content: space-between; padding: 2px 0; font-size: var(--fs-14); }

	/* Historial */
	.fecha-col { white-space: nowrap; }
	.detalle-revision { padding: var(--sp-3); }
	.detalle-fotos { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--sp-3); margin-bottom: var(--sp-3); }
	.detalle-fotos img { width: 100%; max-height: 200px; object-fit: cover; border-radius: var(--r-md); }
	.detalle-fotos .etiqueta { font-size: var(--fs-12); font-weight: 600; margin-bottom: var(--sp-1); text-transform: uppercase; color: var(--c-hoja); }
	.tabla-difs { width: 100%; }
	.todo-ok { color: var(--c-listo); font-weight: 600; }
	.enviando-txt { font-size: var(--fs-18); color: var(--c-hoja); }

	@media (max-width: 600px) {
		.zonas-grid { grid-template-columns: 1fr; }
		.detalle-fotos { grid-template-columns: 1fr; }
		.input-stock { width: 60px; }
		.panel { overflow-x: auto; }
		table { min-width: 400px; }
	}
</style>
