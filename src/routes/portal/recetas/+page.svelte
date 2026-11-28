<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '$lib/api';
	import { CATEGORIAS, type Insumo, type Producto } from '$lib/types';

	// Hoja tipo Excel: una fila = un insumo de la receta base o de una opción de un producto.
	type Fila = { key: number; productoId: number; opcionId: number | null; insumoId: number; cantidad: number };
	let productos = $state<Producto[]>([]);
	let insumos = $state<Insumo[]>([]);
	let filas = $state<Fila[]>([]);
	let sucios = $state(new Set<number>());
	let cargando = $state(true);
	let guardando = $state(false);
	let error = $state('');
	let aviso = $state('');
	let buscar = $state('');
	let categoria = $state('');
	let vistaCocina = $state(true);
	let seq = 0;

	const RECETAS_COCINA: Record<string, { categoria: string; pasos: string[] }> = {
		'Ensalada Tradicional': { categoria: 'Ensaladas', pasos: [
			'🥬 Lavar bien la lechuga y la espinaca con agua',
			'✂️ Picar 80g de lechuga en trozos medianos con la mano (no cuchillo)',
			'🥬 Agregar 30g de espinaca baby entera (un puño)',
			'🍅 Cortar 5 tomates cherry a la mitad con cuchillo',
			'🥕 Rallar 30g de zanahoria con el rallador grueso',
			'🥒 Cortar 40g de pepino en rodajas delgadas',
			'🥑 Cortar ¼ de aguacate en rebanadas y ponerlo encima',
			'🧀 Cortar 40g de queso panela en cubitos pequeños',
			'🫗 Poner 15g de crotones (el puñito de la bolsa) encima',
			'🫗 Espolvorear 1 cucharada de semillas de girasol',
			'🥗 Servir aparte 40ml del aderezo que pida: ranch o mil islas'
		]},
		'Ensalada Jamón de pavo': { categoria: 'Ensaladas', pasos: [
			'🥬 Preparar la base igual que la Ensalada Tradicional (pasos 1-10)',
			'🥩 Tomar 3 rebanadas de jamón de pavo (60g)',
			'✂️ Enrollar cada rebanada y cortarla en tiritas',
			'🍽️ Poner las tiritas de jamón repartidas encima de la ensalada',
			'🥗 Servir aparte 40ml del aderezo: ranch o mil islas'
		]},
		'Ensalada de atún': { categoria: 'Ensaladas', pasos: [
			'🥬 Preparar la base igual que la Ensalada Tradicional (pasos 1-10)',
			'🫗 Abrir 1 lata de atún Dolores y escurrirle todo el aceite/agua',
			'✂️ Desmenuzar el atún (100g) con un tenedor',
			'🍽️ Repartir el atún desmenuzado encima de la ensalada',
			'🥗 Servir aparte 40ml del aderezo: ranch o mil islas'
		]},
		'Ensalada de pollo': { categoria: 'Ensaladas', pasos: [
			'🥬 Preparar la base igual que la Ensalada Tradicional (pasos 1-10)',
			'🌶️ Sazonar 120g de pechuga de pollo con sal y pimienta',
			'🍳 Cocinar en la plancha a fuego medio-alto ~4 min por lado hasta dorar',
			'✂️ Dejar reposar 1 minuto y cortar en tiras gruesas',
			'🍗 Poner las tiras de pollo encima de la ensalada',
			'🥗 Servir aparte 40ml del aderezo: ranch o mil islas'
		]},
		'Ensalada de res': { categoria: 'Ensaladas', pasos: [
			'🥬 Preparar la base igual que la Ensalada Tradicional (pasos 1-10)',
			'🌶️ Sazonar 120g de fajitas de res con sal y pimienta',
			'🍳 Cocinar en la plancha a fuego alto ~3 min por lado',
			'✂️ Cortar en tiras delgadas',
			'🥩 Poner las fajitas encima de la ensalada',
			'🥗 Servir aparte 40ml del aderezo: ranch o mil islas'
		]},
		'Chilaquiles sencillos': { categoria: 'Chilaquiles', pasos: [
			'🌶️ Calentar 1 taza (250ml) de salsa verde en un sartén a fuego medio',
			'🔥 Cuando empiece a hervir, agregar 100g de totopos (se ponen de ambos lados)',
			'🫗 Mezclar bien con una cuchara de madera para que se bañen de salsa (~1 min)',
			'🍽️ Pasar los chilaquiles al plato',
			'🫗 Poner encima 2 cucharadas de crema con una cuchara',
			'🧀 Espolvorear 30g de queso fresco desmoronado',
			'✂️ Picar 15g de cebolla en rodajas delgadas y ponerla encima',
			'🥑 Cortar ¼ de aguacate en rebanadas y acomodar al lado',
			'🥬 Poner una ramita de epazote fresco como decoración',
			'🫘 Servir siempre con 100g de frijoles refritos al lado en el mismo plato'
		]},
		'Chilaquiles con pollo': { categoria: 'Chilaquiles', pasos: [
			'🌶️ Preparar los chilaquiles igual que los sencillos (pasos 1-9)',
			'🍳 Cocinar 100g de pollo en la plancha si no está listo',
			'✂️ Cortar el pollo en tiras o cubos',
			'🍗 Poner el pollo HASTA ARRIBA de los chilaquiles (lo último)',
			'🫘 Servir con 100g de frijoles refritos al lado'
		]},
		'Chilaquiles con res': { categoria: 'Chilaquiles', pasos: [
			'🌶️ Preparar los chilaquiles igual que los sencillos (pasos 1-9)',
			'🍳 Cocinar 100g de fajitas de res en la plancha a fuego alto',
			'✂️ Cortar en tiras',
			'🥩 Poner la res HASTA ARRIBA de los chilaquiles (lo último)',
			'🫘 Servir con 100g de frijoles refritos al lado'
		]},
		'Molletes sencillos': { categoria: 'Molletes', pasos: [
			'🥖 Tomar 2 bolillos y cortar cada uno a la mitad con cuchillo de sierra',
			'🍳 Poner las 4 mitades en la plancha o comal, con la parte cortada hacia abajo',
			'⏱️ Calentar 2 minutos hasta que estén crujientes',
			'🫘 Voltear y untar 40g de frijoles refritos en cada mitad con cuchara',
			'🧀 Poner encima 1 rebanada de queso manchego en cada una',
			'🔥 Meter al horno o salamandra hasta que el queso se derrita y gratine',
			'🍽️ Sacar y servir en plato',
			'🍅 Poner 60g de pico de gallo al lado como complemento'
		]},
		'Molletes Atoyac': { categoria: 'Molletes', pasos: [
			'🥖 Tomar 2 bolillos y cortar cada uno a la mitad con cuchillo de sierra',
			'🍳 Poner las 4 mitades en la plancha, parte cortada hacia abajo, 2 minutos',
			'🫘 Voltear y untar 40g de frijoles refritos en cada mitad',
			'🥩 Dorar 2 tiras de tocino en la plancha hasta que estén crujientes',
			'🍗 Poner 60g de pollo desmenuzado sobre los frijoles',
			'🥩 Poner las tiras de tocino dorado encima del pollo',
			'🧀 Cubrir con 1 rebanada de queso manchego en cada mitad',
			'🔥 Meter al horno hasta que gratine el queso',
			'🍅 Servir con 60g de pico de gallo al lado'
		]},
		'Chapata jamón de pavo': { categoria: 'Chapatas', pasos: [
			'❓ PREGUNTAR al cliente: ¿pan normal o integral? ¿quiere mayonesa?',
			'🥖 Tomar el pan chapata y abrirlo por la mitad con cuchillo de sierra',
			'🍳 Poner ambas mitades en la plancha para calentar ~1 min',
			'🧈 Si pidió mayonesa: untar 1 cucharada en la parte de abajo del pan',
			'🥩 Poner 4 rebanadas de jamón de pavo (80g) dobladas sobre el pan',
			'✂️ Cortar cebolla en aros delgados y poner encima del jamón',
			'🧀 Poner 1 rebanada de panela (40g) y 1 de manchego',
			'🥬 Colocar 2 hojas de lechuga lavadas',
			'🍅 Cortar 3 rodajas de tomate y ponerlas',
			'🥖 Cerrar el pan con la otra mitad',
			'🥔 Freír 120g de papas fritas y servir al lado'
		]},
		'Chapata de pollo': { categoria: 'Chapatas', pasos: [
			'❓ PREGUNTAR al cliente: ¿pan normal o integral? ¿quiere mayonesa?',
			'🥖 Abrir el pan chapata y calentarlo en la plancha ~1 min',
			'🧈 Si pidió mayonesa: untar 1 cucharada en la parte de abajo',
			'✂️ Cortar pimiento verde y rojo en tiritas, cebolla en aros',
			'🍗 Cocinar 120g de pollo a la plancha con los pimientos y cebolla',
			'🔥 Caramelizar la cebolla (dejar que se dore bien, ~3 min)',
			'🍽️ Poner el pollo con verduras sobre el pan',
			'🧀 Agregar 1 rebanada de panela (40g) y 1 de manchego',
			'🥬 Colocar 2 hojas de lechuga y 3 rodajas de tomate',
			'🥖 Cerrar el pan',
			'🥔 Freír 120g de papas fritas y servir al lado'
		]},
		'Chapata fajitas de res': { categoria: 'Chapatas', pasos: [
			'❓ PREGUNTAR al cliente: ¿pan normal o integral? ¿quiere mayonesa?',
			'🥖 Abrir el pan chapata y calentarlo en la plancha ~1 min',
			'🧈 Si pidió mayonesa: untar 1 cucharada en la parte de abajo',
			'✂️ Cortar pimiento verde y rojo en tiritas, cebolla en aros',
			'🥩 Cocinar 120g de fajitas de res en la plancha a fuego alto con los pimientos y cebolla',
			'🔥 Caramelizar la cebolla (dejar que se dore bien, ~3 min)',
			'🍽️ Poner las fajitas con verduras sobre el pan',
			'🧀 Agregar 1 rebanada de panela (40g) y 1 de manchego',
			'🥬 Colocar 2 hojas de lechuga y 3 rodajas de tomate',
			'🥖 Cerrar el pan',
			'🥔 Freír 120g de papas fritas y servir al lado'
		]},
		'Plato de fruta': { categoria: 'Fruta', pasos: [
			'🍎 Lavar bien 1 manzana chica con agua',
			'✂️ Cortar la manzana en cubitos pequeños (quitar el corazón con semillas)',
			'🍌 Pelar 1 plátano y cortarlo en rodajas redondas',
			'⏱️ Total entre manzana y plátano debe ser 200g',
			'🥣 Poner la fruta en un plato hondo o bowl',
			'🥣 Agregar 100g de yogurt natural encima de la fruta',
			'🫗 Poner 2 cucharadas de granola sobre el yogurt',
			'🍯 Terminar con 1 cucharadita de miel de abeja por encima'
		]},
	};

	const recetasCocina = $derived(
		Object.entries(RECETAS_COCINA).filter(([nombre, r]) => {
			if (categoria && r.categoria !== categoria) return false;
			const q = buscar.trim().toLowerCase();
			return !q || nombre.toLowerCase().includes(q);
		})
	);

	const prodPor = $derived(new Map(productos.map((p) => [p.id, p])));
	const insPor = $derived(new Map(insumos.map((i) => [i.id, i])));
	const parte = (f: Fila) => (f.opcionId === null ? 'Base' : (prodPor.get(f.productoId)?.opciones.find((o) => o.id === f.opcionId)?.nombre ?? '?'));
	const visibles = $derived(
		filas.filter((f) => {
			const p = prodPor.get(f.productoId);
			if (!p || (categoria && p.categoria !== categoria)) return false;
			const q = buscar.trim().toLowerCase();
			return !q || `${p.nombre} ${parte(f)} ${insPor.get(f.insumoId)?.nombre ?? ''}`.toLowerCase().includes(q);
		})
	);

	onMount(cargar);
	async function cargar() {
		cargando = true; error = '';
		try {
			[productos, insumos] = await Promise.all([api.productos(true), api.insumos()]);
			const recetas = await Promise.all(productos.map((p) => api.receta(p.id)));
			filas = recetas.flatMap((r) => [
				...r.base.map((l) => ({ key: seq++, productoId: r.productoId, opcionId: null, ...l })),
				...r.opciones.flatMap((o) => o.lineas.map((l) => ({ key: seq++, productoId: r.productoId, opcionId: o.opcionId, ...l })))
			]);
			sucios = new Set();
		} catch (e) { error = (e as Error).message; }
		cargando = false;
	}

	const marcar = (productoId: number) => { sucios = new Set(sucios).add(productoId); aviso = ''; };
	function quitar(f: Fila) { filas = filas.filter((x) => x.key !== f.key); marcar(f.productoId); }
	function duplicar(f: Fila) {
		const i = filas.findIndex((x) => x.key === f.key);
		filas.splice(i + 1, 0, { ...f, key: seq++, insumoId: insumos[0]?.id ?? f.insumoId, cantidad: 0 });
		marcar(f.productoId);
	}

	// Fila nueva
	let nProd = $state<number | null>(null);
	let nOpcion = $state<number | null>(null);
	let nInsumo = $state<number | null>(null);
	let nCant = $state<number | null>(null);
	function agregar() {
		if (nProd === null || nInsumo === null || !nCant) return;
		filas.push({ key: seq++, productoId: nProd, opcionId: nOpcion, insumoId: nInsumo, cantidad: nCant });
		marcar(nProd);
		nInsumo = null; nCant = null;
	}

	async function guardar() {
		guardando = true; error = '';
		try {
			for (const id of sucios) {
				const mias = filas.filter((f) => f.productoId === id && f.cantidad > 0);
				const linea = (f: Fila) => ({ insumoId: f.insumoId, cantidad: f.cantidad });
				const ops = new Map<number, ReturnType<typeof linea>[]>();
				for (const f of mias) if (f.opcionId !== null) ops.set(f.opcionId, [...(ops.get(f.opcionId) ?? []), linea(f)]);
				await api.guardarReceta(id, {
					base: mias.filter((f) => f.opcionId === null).map(linea),
					opciones: [...ops].map(([opcionId, lineas]) => ({ opcionId, lineas }))
				});
			}
			aviso = `${sucios.size} receta(s) guardada(s).`;
			sucios = new Set();
		} catch (e) { error = (e as Error).message; }
		guardando = false;
	}

	function csv() {
		const q = (v: unknown) => `"${String(v).replaceAll('"', '""')}"`;
		const txt = [['Categoría', 'Producto', 'Parte', 'Insumo', 'Cantidad', 'Unidad'], ...filas.map((f) => {
			const p = prodPor.get(f.productoId)!, i = insPor.get(f.insumoId);
			return [p.categoria, p.nombre, parte(f), i?.nombre, f.cantidad, i?.unidad];
		})].map((r) => r.map(q).join(',')).join('\n');
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv' }));
		a.download = 'recetas-atoyac.csv';
		a.click();
	}
	const nuevaProd = $derived(nProd === null ? undefined : prodPor.get(nProd));
</script>

<div class="pagina hoja">
	<div class="cabeza">
		<h1>Recetas</h1>
		<div class="vista-toggle">
			<button class:activo={!vistaCocina} onclick={() => (vistaCocina = false)}>Insumos</button>
			<button class:activo={vistaCocina} onclick={() => (vistaCocina = true)}>Cocina</button>
		</div>
		<input type="search" placeholder="Buscar producto o insumo" bind:value={buscar} aria-label="Buscar" />
		<select bind:value={categoria} aria-label="Categoría">
			<option value="">Todas las categorías</option>
			{#each CATEGORIAS as c}<option value={c}>{c}</option>{/each}
		</select>
		<button class="btn sec" onclick={csv} disabled={cargando}>Descargar CSV</button>
		<button class="btn" onclick={guardar} disabled={!sucios.size || guardando}>
			{guardando ? 'Guardando…' : sucios.size ? `Guardar cambios (${sucios.size})` : 'Sin cambios'}
		</button>
	</div>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	{#if aviso}<p role="status" class="ok">{aviso}</p>{/if}

	{#if vistaCocina}
		<div class="cocina-grid">
			{#each recetasCocina as [nombre, receta] (nombre)}
				<div class="receta-card">
					<h2>{nombre}</h2>
					<span class="cat-badge">{receta.categoria}</span>
					<ol>
						{#each receta.pasos as paso}
							<li>{paso}</li>
						{/each}
					</ol>
				</div>
			{:else}
				<p class="suave">No hay recetas para este filtro.</p>
			{/each}
		</div>
	{:else if cargando}
		<p>Cargando recetas…</p>
	{:else}
		<div class="tabla">
			<table>
				<thead>
					<tr><th>Categoría</th><th>Producto</th><th>Parte</th><th>Insumo</th><th class="num">Cantidad</th><th>Unidad</th><th></th></tr>
				</thead>
				<tbody>
					{#each visibles as f, i (f.key)}
						{@const p = prodPor.get(f.productoId)!}
						{@const primera = i === 0 || visibles[i - 1].productoId !== f.productoId}
						<tr class:primera class:sucio={sucios.has(f.productoId)}>
							<td class="suave">{primera ? p.categoria : ''}</td>
							<td class="prod">{primera ? p.nombre : ''}</td>
							<td class="suave">{parte(f)}</td>
							<td>
								<select bind:value={f.insumoId} onchange={() => marcar(f.productoId)} aria-label="Insumo">
									{#each insumos as ins}<option value={ins.id}>{ins.nombre}</option>{/each}
								</select>
							</td>
							<td class="num"><input type="number" min="0" step="any" bind:value={f.cantidad} oninput={() => marcar(f.productoId)} aria-label="Cantidad" /></td>
							<td class="suave">{insPor.get(f.insumoId)?.unidad}</td>
							<td class="acciones">
								<button class="mini" onclick={() => duplicar(f)} title="Agregar insumo debajo" aria-label="Agregar insumo debajo">+</button>
								<button class="mini rojo" onclick={() => quitar(f)} title="Quitar" aria-label="Quitar">×</button>
							</td>
						</tr>
					{:else}
						<tr><td colspan="7" class="suave">Sin filas para este filtro.</td></tr>
					{/each}
				</tbody>
				<tfoot>
					<tr>
						<td colspan="2">
							<select bind:value={nProd} onchange={() => (nOpcion = null)} aria-label="Producto nuevo">
								<option value={null}>+ Producto…</option>
								{#each productos as p}<option value={p.id}>{p.nombre}</option>{/each}
							</select>
						</td>
						<td>
							<select bind:value={nOpcion} aria-label="Parte" disabled={!nuevaProd}>
								<option value={null}>Base</option>
								{#each nuevaProd?.opciones ?? [] as o}<option value={o.id}>{o.nombre}</option>{/each}
							</select>
						</td>
						<td>
							<select bind:value={nInsumo} aria-label="Insumo nuevo">
								<option value={null}>Insumo…</option>
								{#each insumos as ins}<option value={ins.id}>{ins.nombre}</option>{/each}
							</select>
						</td>
						<td class="num"><input type="number" min="0" step="any" placeholder="0" bind:value={nCant} aria-label="Cantidad nueva" /></td>
						<td class="suave">{nInsumo === null ? '' : insPor.get(nInsumo)?.unidad}</td>
						<td><button class="btn chico" onclick={agregar} disabled={nProd === null || nInsumo === null || !nCant}>Agregar</button></td>
					</tr>
				</tfoot>
			</table>
		</div>
		<p class="suave nota">Cantidades por pieza vendida, en unidades que se cuentan (rebanadas, rodajas, piezas, cucharadas; 0.5 = medio). "Base" se descuenta siempre; una opción solo si el cliente la elige. Las filas en amarillo tienen cambios sin guardar.</p>
	{/if}
</div>

<style>
	.hoja { display: grid; gap: var(--sp-3); }
	.cabeza { display: flex; flex-wrap: wrap; gap: var(--sp-3); align-items: center; }
	.cabeza h1 { margin: 0 auto 0 0; }
	.cabeza input, .cabeza select { min-height: 44px; }
	.tabla { overflow: auto; max-height: calc(100dvh - 220px); border: 1px solid var(--c-linea); border-radius: var(--r-md); background: var(--c-blanco); }
	table { border-collapse: collapse; width: 100%; font-size: var(--fs-14); }
	th { position: sticky; top: 0; z-index: 1; background: var(--c-arena, #efe9df); text-align: left; padding: 8px 10px; font: 600 var(--fs-12) var(--f-titulo); text-transform: uppercase; letter-spacing: var(--ls-etiqueta); border-bottom: 1px solid var(--c-linea-fuerte); }
	td { padding: 2px 10px; border-bottom: 1px solid var(--c-linea); height: 40px; }
	tr.primera td { border-top: 2px solid var(--c-linea-fuerte); }
	tr.sucio { background: #fff7dc; }
	tbody tr:hover { background: color-mix(in srgb, var(--c-salvia-claro) 40%, transparent); }
	.prod { font-weight: 600; }
	.suave { color: var(--c-texto-suave); }
	.num { text-align: right; width: 120px; }
	td select, td input { width: 100%; min-height: 34px; border: 1px solid transparent; background: transparent; font: inherit; padding: 0 6px; border-radius: 6px; }
	td select:hover, td input:hover, td select:focus, td input:focus { border-color: var(--c-linea-fuerte); background: var(--c-blanco); }
	td input[type='number'] { text-align: right; font-variant-numeric: tabular-nums; }
	tfoot td { position: sticky; bottom: 0; background: var(--c-papel, #f6f3ee); border-top: 2px solid var(--c-linea-fuerte); padding: 8px 10px; }
	tfoot select, tfoot input { border-color: var(--c-linea-fuerte); background: var(--c-blanco); }
	.acciones { white-space: nowrap; width: 80px; }
	.mini { width: 30px; height: 30px; border-radius: 6px; border: 1px solid var(--c-linea-fuerte); background: var(--c-blanco); cursor: pointer; font-size: 18px; line-height: 1; }
	.mini.rojo { color: var(--c-cancelado); }
	.ok { color: var(--c-hoja); font-weight: 600; }
	.nota { font-size: var(--fs-14); margin: 0; }

	/* Vista toggle */
	.vista-toggle { display: flex; border: 1.5px solid var(--c-linea-fuerte); border-radius: var(--r-pill); overflow: hidden; }
	.vista-toggle button { padding: 8px 20px; border: 0; background: var(--c-blanco); font: 600 var(--fs-14) var(--f-titulo); cursor: pointer; }
	.vista-toggle button.activo { background: var(--c-bosque); color: #fff; }

	/* Vista cocina */
	.cocina-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: var(--sp-4); }
	.receta-card { background: var(--c-blanco); border: 1px solid var(--c-linea); border-radius: var(--r-lg); padding: var(--sp-4); }
	.receta-card h2 { margin: 0 0 var(--sp-2); font: 600 var(--fs-20) var(--f-titulo); color: var(--c-bosque); }
	.cat-badge { display: inline-block; padding: 2px 10px; border-radius: var(--r-pill); background: var(--c-salvia-claro); color: var(--c-bosque); font: 600 var(--fs-12) var(--f-titulo); text-transform: uppercase; letter-spacing: var(--ls-etiqueta); margin-bottom: var(--sp-3); }
	.receta-card ol { margin: 0; padding: 0 0 0 var(--sp-4); display: grid; gap: var(--sp-1); }
	.receta-card li { font-size: var(--fs-14); line-height: 1.5; }
</style>
