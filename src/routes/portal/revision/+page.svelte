<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { api } from '$lib/api';
	import { pesos } from '$lib/portal/acceso';
	import type { Insumo, Producto } from '$lib/types';
	import type { RecetaRespuesta } from '$lib/schemas';

	const esAdmin = $derived((page.data as any)?.usuario?.rol === 'admin');

	let paso = $state<'inicio' | 'insumos' | 'fotos' | 'enviando' | 'listo'>('inicio');
	let insumos = $state<Insumo[]>([]);
	let estado = $state<Record<number, 'verde' | 'amarillo' | 'rojo'>>({});
	let error = $state('');
	let revisionId = $state<number | null>(null);
	let productos = $state<Producto[]>([]);
	let recetasPorProducto = $state<Map<number, { insumoId: number; nombre: string }[]>>(new Map());

	// Fotos
	const ZONAS = [
		{ id: 'refrigerador', nombre: 'Refrigerador' },
		{ id: 'charola', nombre: 'Charola de servicio' },
		{ id: 'cafetera', nombre: 'Area de cafetera' }
	] as const;
	let fotos = $state<Record<string, { archivo: File; preview: string } | null>>({
		refrigerador: null, charola: null, cafetera: null
	});
	let subiendoFoto = $state('');

	// Historial
	let historial = $state<any[]>([]);
	let verDetalle = $state<number | null>(null);

	const SECCIONES = ['Refrigerados', 'Bebidas', 'Panaderia', 'Abarrotes', 'Desechables', 'Limpieza'];
	const insumosPorSeccion = $derived(() => {
		const m = new Map<string, Insumo[]>();
		for (const s of SECCIONES) m.set(s, []);
		for (const i of insumos) {
			const depto = i.departamento || 'Otros';
			if (!m.has(depto)) m.set(depto, []);
			m.get(depto)!.push(i);
		}
		for (const [, lista] of m) lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
		return [...m.entries()].filter(([, v]) => v.length > 0);
	});

	const todosRevisados = $derived(insumos.length > 0 && insumos.every(i => estado[i.id]));
	const algunoRevisado = $derived(insumos.some(i => estado[i.id]));
	const puedeEnviar = $derived(algunoRevisado);
	const sinRevisar = $derived(insumos.filter(i => !estado[i.id]).length);
	const numRojos = $derived(insumos.filter(i => estado[i.id] === 'rojo').length);
	const numAmarillos = $derived(insumos.filter(i => estado[i.id] === 'amarillo').length);

	const STORAGE_KEY = 'atoyac_revision_avance';

	function guardarAvance() {
		try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ estado, paso })); } catch {}
	}

	function restaurarAvance() {
		try {
			const guardado = localStorage.getItem(STORAGE_KEY);
			if (guardado) {
				const data = JSON.parse(guardado);
				if (data.estado && Object.keys(data.estado).length > 0) {
					estado = data.estado;
					if (data.paso === 'insumos' || data.paso === 'fotos') paso = data.paso;
				}
			}
		} catch {}
	}

	function limpiarAvance() {
		try { localStorage.removeItem(STORAGE_KEY); } catch {}
	}

	function marcar(id: number, color: 'verde' | 'amarillo' | 'rojo') {
		estado[id] = estado[id] === color ? undefined as any : color;
		guardarAvance();
	}

	// Convertir semaforo a stockFisico para guardar
	function estadoAStock(i: Insumo): number {
		const e = estado[i.id];
		if (e === 'verde') return Math.max(i.stock, i.minimo + 1);
		if (e === 'amarillo') return Math.max(0, Math.round(i.minimo * 0.5 * 10) / 10);
		if (e === 'rojo') return 0;
		return -999; // sin revisar
	}

	async function iniciarRevision() {
		error = '';
		try {
			insumos = await api.insumos();
			productos = (await api.productos(true)).filter(p => p.activo);
			// Cargar recetas de cada producto
			const mapa = new Map<number, { insumoId: number; nombre: string }[]>();
			const insMap = new Map(insumos.map(i => [i.id, i.nombre]));
			for (const p of productos) {
				try {
					const r = await api.receta(p.id);
					const items = r.base.map(l => ({ insumoId: l.insumoId, nombre: insMap.get(l.insumoId) || '?' }));
					if (items.length > 0) mapa.set(p.id, items);
				} catch {}
			}
			recetasPorProducto = mapa;
			estado = {};
			paso = 'insumos';
			restaurarAvance();
			guardarAvance();
		} catch (e) { error = (e as Error).message; }
	}

	let fotoIdx = $state(0);
	const zonaActual = $derived(ZONAS[fotoIdx]);

	function irAFotos() {
		if (!todosRevisados) { error = 'Marca el estado de todos los insumos'; return; }
		error = '';
		fotoIdx = 0;
		paso = 'fotos';
		guardarAvance();
	}

	function seleccionarFoto(zona: string, e: Event) {
		const input = e.target as HTMLInputElement;
		const archivo = input.files?.[0];
		if (!archivo) return;
		const preview = URL.createObjectURL(archivo);
		fotos[zona] = { archivo, preview };
	}

	function siguienteFoto() {
		if (fotoIdx < ZONAS.length - 1) {
			fotoIdx++;
		} else {
			enviarRevision();
		}
	}

	function omitirFoto() {
		fotos[zonaActual.id] = null;
		siguienteFoto();
	}

	async function enviarRevision() {
		if (!puedeEnviar) return;
		paso = 'enviando';
		error = '';
		try {
			const items = insumos.map(i => ({
				insumoId: i.id,
				stockSistema: i.stock,
				stockFisico: estadoAStock(i)
			}));
			const { id } = await api.crearRevision(items);
			revisionId = id;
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

	let filtroVista = $state<'seccion' | 'tienda' | 'platillo'>('seccion');
	let enviandoWA = $state(false);

	const TIENDAS = ['Sams Club', 'Soriana', 'Central de Abastos', 'Chimalhuacan', 'Proveedor cafe', 'Otro'];
	const insumosPorTienda = $derived(() => {
		const m = new Map<string, Insumo[]>();
		for (const t of TIENDAS) m.set(t, []);
		for (const i of insumos) {
			const t = i.tienda || 'Otro';
			if (!m.has(t)) m.set(t, []);
			m.get(t)!.push(i);
		}
		for (const [, lista] of m) lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
		return [...m.entries()].filter(([, v]) => v.length > 0);
	});

	async function enviarPorWhatsApp() {
		enviandoWA = true;
		error = '';
		try {
			await api.enviarInsumosWA();
			alert('Lista enviada por WhatsApp');
		} catch (e) { error = (e as Error).message; }
		enviandoWA = false;
	}

	async function cargarHistorial() {
		try { historial = await api.revisiones(); } catch (e) { error = (e as Error).message; }
	}

	function hora(ts: number) {
		return new Date(ts).toLocaleString('es-MX', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'America/Mexico_City' });
	}

	function resetear() {
		paso = 'inicio';
		estado = {};
		fotos = { refrigerador: null, charola: null, cafetera: null };
		revisionId = null;
		error = '';
		limpiarAvance();
		cargarHistorial();
	}

	function aprox(i: Insumo): string {
		const u = i.unidad;
		if (u === 'contenedor' || u === 'topper' || u === 'salero' || u === 'botes') {
			return 'completo / mediano / nada';
		}
		return `${i.minimo} ${u}`;
	}

	onMount(() => {
		cargarHistorial();
		// Si hay avance guardado, retomar automáticamente
		try {
			const guardado = localStorage.getItem(STORAGE_KEY);
			if (guardado) {
				const data = JSON.parse(guardado);
				if (data.estado && Object.keys(data.estado).length > 0) {
					iniciarRevision();
				}
			}
		} catch {}
	});
</script>

<div class="pagina">
	<h1>Revision de insumos</h1>
	{#if error}<p class="error" role="alert">{error}</p>{/if}

	{#if paso === 'inicio'}
		<div class="panel inicio-panel">
			<p>Revisa los insumos y sube fotos de que todo esta ordenado.</p>
			<div class="inicio-btns">
				<button class="btn btn-grande" onclick={iniciarRevision}>Realizar revision</button>
				<button class="btn sec" onclick={enviarPorWhatsApp} disabled={enviandoWA}>
					{enviandoWA ? 'Enviando...' : 'Enviar lista por WhatsApp'}
				</button>
			</div>
		</div>

		{#if historial.length > 0}
			<div class="panel">
				<h2>Revisiones anteriores</h2>
				<table>
					<thead><tr><th>Fecha</th><th>Quien</th><th>Estado</th><th>Fotos</th><th></th></tr></thead>
					<tbody>
						{#each historial as r (r.id)}
							{@const rojos = r.items.filter((i: any) => i.stockFisico === 0).length}
							{@const amarillos = r.items.filter((i: any) => i.stockFisico > 0 && i.stockFisico < i.stockSistema).length}
							{@const numFotos = [r.fotoRefrigerador, r.fotoCharola, r.fotoCafetera].filter(Boolean).length}
							<tr>
								<td class="fecha-col">{hora(r.creadoEn)}</td>
								<td><strong>{r.usuario || '-'}</strong></td>
								<td>
									{#if rojos > 0}<span class="sem sem-rojo">{rojos}</span>{/if}
									{#if amarillos > 0}<span class="sem sem-amarillo">{amarillos}</span>{/if}
									{#if rojos === 0 && amarillos === 0}<span class="sem sem-verde">OK</span>{/if}
								</td>
								<td>{numFotos}/3</td>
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
										{#each r.items.filter((i: any) => i.stockFisico === 0) as item}
											<div class="det-item det-rojo"><span class="dot dot-rojo"></span> {item.insumo} <span class="det-aprox">({item.stockSistema} {item.unidad} en sistema)</span></div>
										{/each}
										{#each r.items.filter((i: any) => i.stockFisico > 0 && i.stockFisico < i.stockSistema) as item}
											<div class="det-item det-amarillo"><span class="dot dot-amarillo"></span> {item.insumo} <span class="det-aprox">({item.stockSistema} {item.unidad} en sistema)</span></div>
										{/each}
										{#if rojos === 0 && amarillos === 0}
											<p class="todo-ok">Todo bien</p>
										{/if}
									</div>
								</td></tr>
							{/if}
						{/each}
					</tbody>
				</table>
			</div>
		{/if}

	{:else if paso === 'insumos'}
		<div class="panel">
			<div class="paso-header">
				<h2>Paso 1 de 2</h2>
				<span class="progreso">{insumos.filter(i => estado[i.id]).length} / {insumos.length}</span>
			</div>
			<p class="sub">Toca el color que corresponde a cada insumo.</p>
			<div class="filtros-revision">
				<div class="leyenda">
					<span><span class="dot dot-verde"></span> Bien</span>
					<span><span class="dot dot-amarillo"></span> Poco</span>
					<span><span class="dot dot-rojo"></span> Se acabo</span>
				</div>
				<div class="vista-toggle">
					<button class:activo={filtroVista === 'seccion'} onclick={() => (filtroVista = 'seccion')}>Por sección</button>
					<button class:activo={filtroVista === 'tienda'} onclick={() => (filtroVista = 'tienda')}>Por tienda</button>
					<button class:activo={filtroVista === 'platillo'} onclick={() => (filtroVista = 'platillo')}>Por platillo</button>
				</div>
			</div>

			{#if filtroVista === 'platillo'}
				<div class="platillo-lista">
					{#each productos.filter(p => recetasPorProducto.has(p.id)) as prod (prod.id)}
						<div class="platillo-card">
							<div class="platillo-foto">
								{#if prod.foto}
									<img src={prod.foto} alt={prod.nombre} />
								{:else}
									<div class="platillo-sin-foto">{prod.nombre.charAt(0)}</div>
								{/if}
								<strong>{prod.nombre}</strong>
								<span class="platillo-precio">{pesos(prod.precio)}</span>
							</div>
							<div class="platillo-ingredientes">
								{#each recetasPorProducto.get(prod.id) || [] as ing}
									{@const insObj = insumos.find(i => i.id === ing.insumoId)}
									{@const sel = insObj ? estado[insObj.id] : undefined}
									<div class="platillo-ing" class:fila-marcada={!!sel}>
										<span>{ing.nombre}</span>
										{#if insObj}
											<div class="semaforo-mini">
												<button class="sm-btn sm-verde" class:sm-on={sel === 'verde'} onclick={() => insObj && marcar(insObj.id, 'verde')}></button>
												<button class="sm-btn sm-amarillo" class:sm-on={sel === 'amarillo'} onclick={() => insObj && marcar(insObj.id, 'amarillo')}></button>
												<button class="sm-btn sm-rojo" class:sm-on={sel === 'rojo'} onclick={() => insObj && marcar(insObj.id, 'rojo')}></button>
											</div>
										{/if}
									</div>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			{:else}
				{#each (filtroVista === 'tienda' ? insumosPorTienda() : insumosPorSeccion()) as [seccion, lista]}
				{@const hechos = lista.filter(i => estado[i.id]).length}
				<div class="seccion-grupo">
					<h3 class="seccion-titulo">{seccion} <span class="seccion-count">({hechos}/{lista.length})</span></h3>
					<div class="lista-insumos">
						{#each lista as i (i.id)}
							{@const sel = estado[i.id]}
							<div class="insumo-fila" class:fila-marcada={!!sel}>
								<div class="insumo-info">
									<span class="insumo-nombre">{i.nombre}</span>
									<span class="insumo-aprox">{aprox(i)}</span>
								</div>
								<div class="semaforo">
									<button class="sem-btn sem-btn-verde" class:sem-activo={sel === 'verde'} onclick={() => marcar(i.id, 'verde')} aria-label="Bien"></button>
									<button class="sem-btn sem-btn-amarillo" class:sem-activo={sel === 'amarillo'} onclick={() => marcar(i.id, 'amarillo')} aria-label="Poco"></button>
									<button class="sem-btn sem-btn-rojo" class:sem-activo={sel === 'rojo'} onclick={() => marcar(i.id, 'rojo')} aria-label="Se acabo"></button>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/each}
			{/if}

			{#if numRojos > 0 || numAmarillos > 0}
				<div class="resumen-semaforo">
					{#if numRojos > 0}<p class="rs-rojo"><span class="dot dot-rojo"></span> <strong>{numRojos}</strong> se acabaron</p>{/if}
					{#if numAmarillos > 0}<p class="rs-amarillo"><span class="dot dot-amarillo"></span> <strong>{numAmarillos}</strong> quedan pocos</p>{/if}
				</div>
			{/if}

			<div class="paso-acciones">
				<button class="btn sec" onclick={resetear}>Cancelar</button>
				<button class="btn sec" disabled={!algunoRevisado} onclick={irAFotos}>Agregar fotos</button>
				<button class="btn" disabled={!algunoRevisado} onclick={enviarRevision}>
					{todosRevisados ? 'Enviar revision' : `Enviar (${sinRevisar} por confirmar)`}
				</button>
			</div>
		</div>

	{:else if paso === 'fotos'}
		<div class="panel inicio-panel">
			<div class="paso-header" style="justify-content:center">
				<h2>Foto: {zonaActual.nombre}</h2>
			</div>
			<p class="sub">Foto {fotoIdx + 1} de {ZONAS.length}</p>

			<div class="foto-unica">
				{#if fotos[zonaActual.id]}
					<img src={fotos[zonaActual.id]!.preview} alt={zonaActual.nombre} class="foto-preview-grande" />
					<div class="foto-btns">
						<button class="btn sec" onclick={() => fotos[zonaActual.id] = null}>Cambiar</button>
						<button class="btn" onclick={siguienteFoto}>{fotoIdx < ZONAS.length - 1 ? 'Siguiente' : 'Enviar revision'}</button>
					</div>
				{:else}
					<div class="foto-placeholder">
						<span style="font-size:64px">📷</span>
						<p>{zonaActual.nombre}</p>
					</div>
					<div class="foto-btns">
						<button class="btn sec" onclick={omitirFoto}>Omitir</button>
						<label class="btn btn-foto-label">
							Tomar foto
							<input type="file" accept="image/*" capture="environment" onchange={(e) => { seleccionarFoto(zonaActual.id, e); }} hidden />
						</label>
					</div>
				{/if}
			</div>

			<button class="btn sec chico" style="margin-top:var(--sp-3)" onclick={() => { paso = 'insumos'; fotoIdx = 0; }}>Regresar a insumos</button>
		</div>

	{:else if paso === 'enviando'}
		<div class="panel inicio-panel">
			<p class="enviando-txt">Enviando revision...{#if subiendoFoto} subiendo foto: {subiendoFoto}{/if}</p>
		</div>

	{:else if paso === 'listo'}
		<div class="panel inicio-panel">
			<h2 class="verde">Revision enviada</h2>
			<p>La revision #{revisionId} se guardo correctamente.</p>
			{#if numRojos > 0 || numAmarillos > 0}
				<div class="resumen-semaforo" style="text-align:left;margin:var(--sp-3) auto;max-width:300px">
					{#if numRojos > 0}<p class="rs-rojo"><span class="dot dot-rojo"></span> <strong>{numRojos}</strong> se acabaron</p>{/if}
					{#if numAmarillos > 0}<p class="rs-amarillo"><span class="dot dot-amarillo"></span> <strong>{numAmarillos}</strong> quedan pocos</p>{/if}
				</div>
			{:else}
				<p class="verde"><strong>Todo bien</strong></p>
			{/if}
			<div class="listo-btns">
				<button class="btn" onclick={enviarPorWhatsApp} disabled={enviandoWA}>
					{enviandoWA ? 'Enviando...' : 'Enviar lista por WhatsApp'}
				</button>
				<button class="btn sec" onclick={resetear}>Volver al inicio</button>
			</div>
		</div>
	{/if}
</div>

<style>
	h2 { margin-bottom: var(--sp-2); }
	.sub { margin: 0 0 var(--sp-3); font-size: var(--fs-14); color: var(--c-texto-suave); }
	.verde { color: var(--c-listo); }
	.rojo { color: var(--c-cancelado); }
	.inicio-panel { text-align: center; padding: var(--sp-6) !important; }
	.btn-grande { font-size: var(--fs-18); padding: var(--sp-4) var(--sp-6); }
	.inicio-btns { display: flex; flex-direction: column; gap: var(--sp-3); align-items: center; }
	.listo-btns { display: flex; flex-direction: column; gap: var(--sp-3); align-items: center; margin-top: var(--sp-4); }
	.filtros-revision { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--sp-4); flex-wrap: wrap; gap: var(--sp-2); }
	.vista-toggle { display: flex; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-pill); overflow: hidden; }
	.vista-toggle button { padding: 6px 16px; border: 0; background: var(--c-blanco); font: 600 var(--fs-12) var(--f-titulo); cursor: pointer; }
	.vista-toggle button.activo { background: var(--c-bosque); color: #fff; }
	.paso-header { display: flex; justify-content: space-between; align-items: center; }
	.progreso { font: 700 var(--fs-14) var(--f-titulo); color: var(--c-hoja); background: var(--c-arena); padding: 4px 12px; border-radius: var(--r-pill); }

	/* Leyenda */
	.leyenda { display: flex; gap: var(--sp-4); margin-bottom: var(--sp-4); font-size: var(--fs-14); font-weight: 600; }
	.dot { display: inline-block; width: 14px; height: 14px; border-radius: 50%; vertical-align: middle; margin-right: 4px; }
	.dot-verde { background: #4caf50; }
	.dot-amarillo { background: #ff9800; }
	.dot-rojo { background: #e53935; }

	/* Secciones */
	.seccion-grupo { margin-bottom: var(--sp-4); }
	.seccion-titulo { font: 700 var(--fs-18) var(--f-titulo); color: var(--c-bosque); margin: 0 0 var(--sp-2); padding: var(--sp-2) var(--sp-3); background: var(--c-arena); border-radius: var(--r-md); }
	.seccion-count { font-weight: 400; font-size: var(--fs-14); color: var(--c-hoja); }

	/* Lista insumos semaforo */
	.lista-insumos { display: flex; flex-direction: column; gap: 2px; }
	.insumo-fila { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-2) var(--sp-3); border-radius: var(--r-md); border: 1px solid var(--c-linea); }
	.fila-marcada { background: var(--c-arena); border-color: transparent; }
	.insumo-info { display: flex; flex-direction: column; }
	.insumo-nombre { font-weight: 600; font-size: var(--fs-14); }
	.insumo-aprox { font-size: var(--fs-12); color: var(--c-texto-suave); }

	/* Semaforo botones */
	.semaforo { display: flex; gap: 8px; }
	.sem-btn { width: 40px; height: 40px; border-radius: 50%; border: 3px solid transparent; cursor: pointer; opacity: 0.3; transition: all 0.15s; }
	.sem-btn:hover { opacity: 0.6; transform: scale(1.1); }
	.sem-activo { opacity: 1 !important; transform: scale(1.15); box-shadow: 0 2px 8px rgba(0,0,0,0.2); }
	.sem-btn-verde { background: #4caf50; }
	.sem-btn-amarillo { background: #ff9800; }
	.sem-btn-rojo { background: #e53935; }
	.sem-activo.sem-btn-verde { border-color: #2e7d32; }
	.sem-activo.sem-btn-amarillo { border-color: #e65100; }
	.sem-activo.sem-btn-rojo { border-color: #b71c1c; }

	/* Semaforo chips en historial */
	.sem { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); font-size: var(--fs-12); font-weight: 700; margin-right: 4px; }
	.sem-rojo { background: #ffebee; color: #e53935; }
	.sem-amarillo { background: #fff3e0; color: #e65100; }
	.sem-verde { background: var(--c-listo-bg); color: var(--c-listo); }

	/* Resumen */
	.resumen-semaforo { margin-top: var(--sp-3); padding: var(--sp-3); background: var(--c-arena); border-radius: var(--r-md); }
	.rs-rojo, .rs-amarillo { margin: var(--sp-1) 0; font-size: var(--fs-14); }

	/* Acciones */
	.paso-acciones { display: flex; gap: var(--sp-3); justify-content: flex-end; margin-top: var(--sp-4); padding-top: var(--sp-3); border-top: 1px solid var(--c-linea); }

	/* Fotos */
	.zonas-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--sp-4); margin-bottom: var(--sp-4); }
	.zona-card { background: var(--c-arena); border-radius: var(--r-lg); padding: var(--sp-4); display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); border: 2px dashed var(--c-linea-fuerte); }
	.zona-lista { border-color: var(--c-listo); border-style: solid; }
	.zona-card h3 { margin: 0; font-size: var(--fs-16); }
	.foto-preview { width: 100%; max-height: 200px; object-fit: cover; border-radius: var(--r-md); }
	.btn-foto { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); background: var(--c-bosque); color: #fff; border-radius: var(--r-md); cursor: pointer; font: 600 var(--fs-14) var(--f-titulo); }
	.foto-unica { display: flex; flex-direction: column; align-items: center; gap: var(--sp-3); }
	.foto-preview-grande { width: 100%; max-width: 350px; max-height: 300px; object-fit: cover; border-radius: var(--r-lg); border: 2px solid var(--c-listo); }
	.foto-placeholder { display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); padding: var(--sp-6); background: var(--c-arena); border-radius: var(--r-lg); border: 2px dashed var(--c-linea-fuerte); min-width: 250px; }
	.foto-placeholder p { margin: 0; font: 600 var(--fs-18) var(--f-titulo); color: var(--c-texto-suave); }
	.foto-btns { display: flex; gap: var(--sp-3); }
	.btn-foto-label { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-3) var(--sp-4); background: var(--c-bosque); color: #fff; border-radius: var(--r-md); cursor: pointer; font: 600 var(--fs-14) var(--f-titulo); }

	/* Vista platillo */
	.platillo-lista { display: flex; flex-direction: column; gap: var(--sp-3); }
	.platillo-card { display: grid; grid-template-columns: 140px 1fr; border: 1px solid var(--c-linea); border-radius: var(--r-lg); overflow: hidden; }
	.platillo-foto { display: flex; flex-direction: column; align-items: center; gap: var(--sp-1); padding: var(--sp-3); background: var(--c-arena); }
	.platillo-foto img { width: 100px; height: 100px; object-fit: cover; border-radius: var(--r-md); }
	.platillo-sin-foto { width: 100px; height: 100px; background: var(--c-linea); border-radius: var(--r-md); display: grid; place-items: center; font: 700 var(--fs-32) var(--f-titulo); color: var(--c-texto-suave); }
	.platillo-foto strong { font-size: var(--fs-14); text-align: center; }
	.platillo-precio { font-size: var(--fs-12); color: var(--c-hoja); }
	.platillo-ingredientes { padding: var(--sp-2); display: flex; flex-direction: column; gap: 2px; }
	.platillo-ing { display: flex; justify-content: space-between; align-items: center; padding: 4px 8px; border-radius: var(--r-sm); font-size: var(--fs-14); }
	.semaforo-mini { display: flex; gap: 4px; }
	.sm-btn { width: 24px; height: 24px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; opacity: 0.25; }
	.sm-btn:hover { opacity: 0.5; }
	.sm-on { opacity: 1 !important; }
	.sm-verde { background: #4caf50; }
	.sm-amarillo { background: #ff9800; }
	.sm-rojo { background: #e53935; }
	.sm-on.sm-verde { border-color: #2e7d32; }
	.sm-on.sm-amarillo { border-color: #e65100; }
	.sm-on.sm-rojo { border-color: #b71c1c; }

	/* Historial detalle */
	.fecha-col { white-space: nowrap; }
	.detalle-revision { padding: var(--sp-3); }
	.detalle-fotos { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--sp-3); margin-bottom: var(--sp-3); }
	.detalle-fotos img { width: 100%; max-height: 200px; object-fit: cover; border-radius: var(--r-md); }
	.detalle-fotos .etiqueta { font-size: var(--fs-12); font-weight: 600; margin-bottom: var(--sp-1); text-transform: uppercase; color: var(--c-hoja); }
	.det-item { padding: 4px 8px; font-size: var(--fs-14); display: flex; align-items: center; gap: 8px; }
	.det-aprox { font-size: var(--fs-12); color: var(--c-texto-suave); }
	.todo-ok { color: var(--c-listo); font-weight: 600; }
	.enviando-txt { font-size: var(--fs-18); color: var(--c-hoja); }

	@media (max-width: 600px) {
		.zonas-grid { grid-template-columns: 1fr; }
		.detalle-fotos { grid-template-columns: 1fr; }
		.sem-btn { width: 36px; height: 36px; }
		.leyenda { gap: var(--sp-3); }
	}
</style>
