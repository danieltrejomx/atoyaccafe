<script lang="ts">
	import { onMount } from 'svelte';
	import { api, type ChecklistItem } from '$lib/api';

	interface Tarea {
		id: string;
		nombre: string;
		rondas: number;
		requiereFoto?: boolean;
		esInsumos?: boolean;
	}

	const TAREAS_APERTURA: Tarea[] = [
		{ id: 'apertura_candado_control', nombre: 'Guardar candados y control de TV', rondas: 1 },
		{ id: 'apertura_caja_400', nombre: 'Revisar que tengamos $400 de inicio', rondas: 1 },
		{ id: 'apertura_pico_gallo', nombre: 'Hacer pico de gallo', rondas: 1 },
		{ id: 'apertura_jitomate', nombre: 'Cortar jitomate', rondas: 1 },
		{ id: 'apertura_cebolla_rodaja', nombre: 'Cortar cebolla en rodajas', rondas: 1 },
		{ id: 'apertura_limon_cubitos', nombre: 'Cortar limón en cubitos', rondas: 1 },
		{ id: 'apertura_queso_rayado', nombre: 'Rayar queso', rondas: 1 },
		{ id: 'apertura_limones', nombre: 'Cortar limones', rondas: 1 },
		{ id: 'apertura_pollo', nombre: 'Hacer pollo', rondas: 1 },
		{ id: 'apertura_tocino', nombre: 'Hacer tocino', rondas: 1 },
		{ id: 'apertura_bisteck', nombre: 'Hacer bisteck', rondas: 1 },
		{ id: 'apertura_calentar_salsa', nombre: 'Calentar salsa', rondas: 1 },
		{ id: 'apertura_calentar_plancha', nombre: 'Calentar plancha panini', rondas: 1 },
		{ id: 'apertura_sacar_calle', nombre: 'Sacar cosas a la calle (plantas, tapete, platos perro, foco)', rondas: 1 },
		{ id: 'apertura_musica', nombre: 'Poner música', rondas: 1 },
		{ id: 'apertura_tv_tablet', nombre: 'Poner TV y tablet (revisar pila)', rondas: 1 },
		{ id: 'apertura_mesas', nombre: 'Limpiar mesas de adentro y de afuera', rondas: 1 },
		{ id: 'apertura_barrer', nombre: 'Barrer en general', rondas: 1 },
		{ id: 'apertura_bano', nombre: 'Revisar baño limpio y poner papel', rondas: 1 },
		{ id: 'apertura_insumos', nombre: 'Enviar listado de insumos faltantes', rondas: 1, esInsumos: true },
		{ id: 'apertura_apps_delivery', nombre: 'Activar Rappi, Uber Eats y DiDi', rondas: 1 },
	];

	const TAREAS_RUTINA: Tarea[] = [
		{ id: 'rutina_revisar_bano', nombre: 'Revisar baño', rondas: 2 },
		{ id: 'rutina_revisar_mesas', nombre: 'Revisar mesas', rondas: 2 },
		{ id: 'rutina_foto_refrigerador', nombre: 'Foto de refrigerador ordenado', rondas: 2, requiereFoto: true },
		{ id: 'rutina_foto_parrilla', nombre: 'Foto de parrilla limpia', rondas: 2, requiereFoto: true },
		{ id: 'rutina_foto_fregadero', nombre: 'Foto de fregadero y mesa de trabajo', rondas: 2, requiereFoto: true }
	];

	const TAREAS_CIERRE: Tarea[] = [
		{ id: 'cierre_salsa_ponche', nombre: 'Salsa y ponche listos para mañana', rondas: 1, requiereFoto: true },
		{ id: 'cierre_parrilla_limpia', nombre: 'Parrilla limpia y alrededores sin grasa', rondas: 1, requiereFoto: true },
		{ id: 'cierre_parrilla_panini', nombre: 'Parrilla panini limpia', rondas: 1, requiereFoto: true },
		{ id: 'cierre_cafetera', nombre: 'Cafetera limpia y con agua para mañana', rondas: 1, requiereFoto: true },
		{ id: 'cierre_sin_basura', nombre: 'Sin basura (bote vacío)', rondas: 1, requiereFoto: true },
		{ id: 'cierre_contenedores', nombre: 'Sección de contenedores refilada', rondas: 1, requiereFoto: true },
		{ id: 'cierre_trapos', nombre: 'Trapos limpios', rondas: 1, requiereFoto: true },
		{ id: 'cierre_tarja', nombre: 'Tarja sin trastes mojados', rondas: 1, requiereFoto: true },
		{ id: 'cierre_utensilios', nombre: 'Utensilios acomodados al lado derecho', rondas: 1, requiereFoto: true },
		{ id: 'cierre_platos', nombre: 'Platos ordenados y secos', rondas: 1, requiereFoto: true },
		{ id: 'cierre_lista_insumos', nombre: 'Hacer lista de insumos faltantes', rondas: 1, esInsumos: true },
		{ id: 'cierre_aguas_refri', nombre: '3 aguas horchata y 3 jamaica listas en refri', rondas: 1, requiereFoto: true },
		{ id: 'cierre_refri_ordenado', nombre: 'Refrigerador acomodado (aguas arriba, topers, ensalada, lácteos, verdura)', rondas: 1, requiereFoto: true },
		{ id: 'cierre_enchufes', nombre: 'Desconectar enchufes (solo dejar refri e internet)', rondas: 1 },
		{ id: 'cierre_cocina_piso', nombre: 'Cocina: barrido y trapeado, tapetes sacudidos', rondas: 1, requiereFoto: true },
		{ id: 'cierre_mesas_piso', nombre: 'Mesas interior: barrido y trapeado', rondas: 1, requiereFoto: true },
		{ id: 'cierre_terraza', nombre: 'Terraza: barrido', rondas: 1, requiereFoto: true },
		{ id: 'cierre_bano', nombre: 'Baño: lavabo, taza, barrido y trapeado', rondas: 1, requiereFoto: true },
		{ id: 'cierre_tv_tablet', nombre: 'TV y tablet apagadas', rondas: 1 },
		{ id: 'cierre_horno', nombre: 'Horno lavado', rondas: 1, requiereFoto: true },
		{ id: 'cierre_meter_calle', nombre: 'Meter cosas de la calle (plantas, tapete, platos perro, foco)', rondas: 1 },
		{ id: 'cierre_entregar_control', nombre: 'Entregar control de TV', rondas: 1 },
		{ id: 'cierre_cortina_candado', nombre: 'Cortina cerrada con candado', rondas: 1 },
		{ id: 'cierre_puerta_candado', nombre: 'Puerta trasera cerrada con candado', rondas: 1 },
		{ id: 'cierre_corte_caja', nombre: 'Hacer corte de cobrado', rondas: 1 }
	];

	const TAREAS_SEMANALES: Tarea[] = [
		{ id: 'semanal_regar_plantas', nombre: 'Regar plantas', rondas: 1 },
		{ id: 'semanal_limpiar_logo', nombre: 'Limpiar logo de la pared', rondas: 1 }
	];

	let items = $state<ChecklistItem[]>([]);
	let error = $state('');
	let cargando = $state(true);
	let enviando = $state<string | null>(null);

	// Insumos inputs
	let insumosNormal = $state('');
	let insumosUrgente = $state('');

	// Reactive hour that updates every minute
	function horaActual(): number {
		return parseInt(new Date().toLocaleTimeString('en-US', { timeZone: 'America/Mexico_City', hour12: false, hour: '2-digit' }), 10);
	}

	let horaAhora = $state(horaActual());

	let intervaloHora: ReturnType<typeof setInterval>;

	// Shift selector: 'matutino' | 'vespertino' | 'ambos'
	type Turno = 'matutino' | 'vespertino' | 'ambos';
	function turnoDefault(): Turno {
		const h = horaActual();
		if (h < 13) return 'matutino';
		return 'vespertino';
	}
	let turnoSeleccionado = $state<Turno>(turnoDefault());

	const mostrarApertura = $derived(turnoSeleccionado === 'matutino' || turnoSeleccionado === 'ambos');
	const mostrarCierre = $derived(turnoSeleccionado === 'vespertino' || turnoSeleccionado === 'ambos');

	// Late detection helpers (for UI badge only)
	function esRetardoApertura(): boolean {
		const h = horaActual();
		const m = new Date().getMinutes();
		return h > 8 || (h === 8 && m > 0);
	}
	function esRetardoCierre(): boolean {
		const h = horaActual();
		const m = new Date().getMinutes();
		const total = h * 60 + m;
		return total < 18 * 60 || total > 19 * 60 + 30;
	}

	function completado(tareaId: string, ronda: number): ChecklistItem | undefined {
		return items.find((i) => i.tarea === tareaId && i.ronda === ronda);
	}

	function hora(ts: number) {
		return new Date(ts).toLocaleTimeString('es-MX', {
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'America/Mexico_City'
		});
	}

	async function cargar() {
		try {
			items = await api.checklist();
		} catch (e) {
			error = (e as Error).message;
		}
		cargando = false;
	}

	async function marcar(tareaId: string, ronda: number, foto?: File, nota?: string) {
		const key = `${tareaId}_${ronda}`;
		if (enviando) return;
		enviando = key;
		error = '';
		try {
			await api.completarTarea(tareaId, ronda, foto, nota);
			await cargar();
		} catch (e) {
			error = (e as Error).message;
		}
		enviando = null;
	}

	function marcarConFoto(tareaId: string, ronda: number) {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = 'image/*';
		input.setAttribute('capture', 'environment');
		input.onchange = () => {
			const archivo = input.files?.[0];
			if (archivo) marcar(tareaId, ronda, archivo);
		};
		input.click();
	}

	function marcarInsumos() {
		const partes: string[] = [];
		if (insumosNormal.trim()) partes.push(`Normal: ${insumosNormal.trim()}`);
		if (insumosUrgente.trim()) partes.push(`Urgente: ${insumosUrgente.trim()}`);
		if (partes.length === 0) {
			error = 'Escribe al menos un insumo faltante';
			return;
		}
		marcar('cierre_lista_insumos', 1, undefined, partes.join(' | '));
	}

	function subirFotoTarea(tareaId: string, ronda: number, e: Event) {
		const input = e.target as HTMLInputElement;
		const archivo = input.files?.[0];
		if (!archivo) return;
		marcar(tareaId, ronda, archivo);
		input.value = '';
	}

	onMount(() => {
		cargar();
		intervaloHora = setInterval(() => {
			horaAhora = horaActual();
		}, 60000);
		return () => clearInterval(intervaloHora);
	});
</script>

<svelte:head><title>Tareas | Atoyac Café</title></svelte:head>

<div class="pagina">
	<h1>Tareas del día</h1>
	{#if error}<p class="error">{error}</p>{/if}

	{#if cargando}
		<p>Cargando...</p>
	{:else}
		<!-- TURNO SELECTOR -->
		<div class="turno-selector">
			<button
				class="turno-pill"
				class:activo={turnoSeleccionado === 'matutino'}
				onclick={() => turnoSeleccionado = 'matutino'}
			>
				Matutino (7am-1pm)
			</button>
			<button
				class="turno-pill"
				class:activo={turnoSeleccionado === 'vespertino'}
				onclick={() => turnoSeleccionado = 'vespertino'}
			>
				Vespertino (1pm-7pm)
			</button>
			<button
				class="turno-pill"
				class:activo={turnoSeleccionado === 'ambos'}
				onclick={() => turnoSeleccionado = 'ambos'}
			>
				Ambos (todo el día)
			</button>
		</div>

		<!-- APERTURA -->
		{#if mostrarApertura}
		<div class="panel">
			<div class="seccion-header apertura">
				<h2>Apertura</h2>
				<span class="ventana-nota">Ventana normal: 7:00 a 8:00</span>
			</div>
			<ul class="lista-tareas">
				{#each TAREAS_APERTURA as t (t.id)}
					{@const hecho = completado(t.id, 1)}
					<li class="tarea-item" class:hecho>
						<div class="tarea-info">
							{#if hecho}
								<span class="check">&#10003;</span>
							{/if}
							<span class="tarea-nombre" class:tachado={!!hecho}>{t.nombre}</span>
						</div>

						{#if hecho}
							<div class="tarea-meta">
								<small class="hora-done">{hora(hecho.completadoEn)}</small>
								{#if hecho.retardo}
									<span class="badge-retardo">⏰ Retardo</span>
								{/if}
								{#if hecho.foto}
									<a href="/api/avisos/fotos/{hecho.foto}" target="_blank" class="foto-link">Ver foto</a>
								{:else}
									<label class="btn chico sec foto-btn">
										📷
										<input type="file" accept="image/*" capture="environment" onchange={(e) => subirFotoTarea(t.id, 1, e)} hidden />
									</label>
								{/if}
								{#if hecho.nota}
									<small class="nota-text">{hecho.nota}</small>
								{/if}
							</div>
						{:else}
							<div class="tarea-acciones">
								<button
									class="btn chico"
									class:btn-retardo={esRetardoApertura()}
									disabled={enviando === `${t.id}_1`}
									onclick={() => marcar(t.id, 1)}
								>
									Completar
								</button>
								<label class="btn chico sec foto-btn">
									&#128247;
									<input
										type="file"
										accept="image/*"
										capture="environment"
										onchange={(e) => subirFotoTarea(t.id, 1, e)}
										hidden
									/>
								</label>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		</div>
		{/if}

		<!-- RUTINA -->
		<div class="panel">
			<div class="seccion-header rutina">
				<h2>Rutina</h2>
				<span class="ventana-nota">2 rondas durante el día</span>
			</div>
			<ul class="lista-tareas">
				{#each TAREAS_RUTINA as t (t.id)}
					<li class="tarea-item tarea-3x">
						<div class="tarea-info">
							<span class="tarea-nombre">{t.nombre}</span>
						</div>
						<div class="rondas">
							{#each [1, 2] as r (r)}
								{@const hecho = completado(t.id, r)}
								{#if hecho}
									<div class="ronda-done">
										<span class="ronda-circulo done">&#10003;</span>
										<small>R{r} - {hora(hecho.completadoEn)}</small>
										{#if hecho.foto}
											<a href="/api/avisos/fotos/{hecho.foto}" target="_blank" class="foto-link-sm">foto</a>
										{/if}
									</div>
								{:else}
									<div class="ronda-pendiente">
										{#if t.requiereFoto}
											<button
												class="ronda-circulo pendiente"
												disabled={enviando === `${t.id}_${r}`}
												onclick={() => marcarConFoto(t.id, r)}
											>
												{r}
											</button>
										{:else}
											<button
												class="ronda-circulo pendiente"
												disabled={enviando === `${t.id}_${r}`}
												onclick={() => marcar(t.id, r)}
											>
												{r}
											</button>
											<label class="foto-mini-btn">
												&#128247;
												<input
													type="file"
													accept="image/*"
													capture="environment"
													onchange={(e) => subirFotoTarea(t.id, r, e)}
													hidden
												/>
											</label>
										{/if}
									</div>
								{/if}
							{/each}
						</div>
					</li>
				{/each}
			</ul>
		</div>

		<!-- CIERRE -->
		{#if mostrarCierre}
		<div class="panel">
			<div class="seccion-header cierre">
				<h2>Cierre</h2>
				<span class="ventana-nota">Ventana normal: 18:00 a 19:30</span>
			</div>
			<ul class="lista-tareas">
				{#each TAREAS_CIERRE as t (t.id)}
					{@const hecho = completado(t.id, 1)}
					<li class="tarea-item" class:hecho>
						<div class="tarea-info">
							{#if hecho}
								<span class="check">&#10003;</span>
							{/if}
							<span class="tarea-nombre" class:tachado={!!hecho}>{t.nombre}</span>
						</div>

						{#if hecho}
							<div class="tarea-meta">
								<small class="hora-done">{hora(hecho.completadoEn)}</small>
								{#if hecho.retardo}
									<span class="badge-retardo">⏰ Retardo</span>
								{/if}
								{#if hecho.foto}
									<a href="/api/avisos/fotos/{hecho.foto}" target="_blank" class="foto-link">Ver foto</a>
								{:else}
									<label class="btn chico sec foto-btn">
										📷
										<input type="file" accept="image/*" capture="environment" onchange={(e) => subirFotoTarea(t.id, 1, e)} hidden />
									</label>
								{/if}
								{#if hecho.nota}
									<small class="nota-text">{hecho.nota}</small>
								{/if}
							</div>
						{:else if t.esInsumos}
							<div class="compras-form">
								<div class="compras-row">
									<label>
										<span class="etiqueta">Normal</span>
										<input type="text" bind:value={insumosNormal} placeholder="Ej: Aguacate, Tomate..." />
									</label>
									<label>
										<span class="etiqueta">Urgente</span>
										<input type="text" bind:value={insumosUrgente} placeholder="Ej: Crema..." />
									</label>
								</div>
								<button
									class="btn chico"
									class:btn-retardo={esRetardoCierre()}
									disabled={enviando === `${t.id}_1`}
									onclick={marcarInsumos}
								>
									Guardar lista
								</button>
							</div>
						{:else}
							<div class="tarea-acciones">
								<button
									class="btn chico"
									class:btn-retardo={esRetardoCierre()}
									disabled={enviando === `${t.id}_1`}
									onclick={() => marcar(t.id, 1)}
								>
									Completar
								</button>
								<label class="btn chico sec foto-btn">
									&#128247;
									<input
										type="file"
										accept="image/*"
										capture="environment"
										onchange={(e) => subirFotoTarea(t.id, 1, e)}
										hidden
									/>
								</label>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		</div>
		{/if}

		<!-- SEMANALES -->
		<div class="panel">
			<div class="seccion-header semanales">
				<h2>Semanales</h2>
				<span class="ventana-nota">1 vez por semana</span>
			</div>
			<ul class="lista-tareas">
				{#each TAREAS_SEMANALES as t (t.id)}
					{@const hecho = completado(t.id, 1)}
					<li class="tarea-item" class:hecho>
						<div class="tarea-info">
							{#if hecho}
								<span class="check">&#10003;</span>
							{/if}
							<span class="tarea-nombre" class:tachado={!!hecho}>{t.nombre}</span>
						</div>

						{#if hecho}
							<div class="tarea-meta">
								<small class="hora-done">{hora(hecho.completadoEn)}</small>
								{#if hecho.foto}
									<a href="/api/avisos/fotos/{hecho.foto}" target="_blank" class="foto-link">Ver foto</a>
								{/if}
							</div>
						{:else}
							<div class="tarea-acciones">
								<button
									class="btn chico"
									disabled={enviando === `${t.id}_1`}
									onclick={() => marcar(t.id, 1)}
								>
									Completar
								</button>
								<label class="btn chico sec foto-btn">
									&#128247;
									<input
										type="file"
										accept="image/*"
										capture="environment"
										onchange={(e) => subirFotoTarea(t.id, 1, e)}
										hidden
									/>
								</label>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<style>
	/* Turno / shift selector */
	.turno-selector {
		display: flex;
		gap: var(--sp-2);
		flex-wrap: wrap;
		margin-bottom: var(--sp-4);
	}
	.turno-pill {
		padding: var(--sp-2) var(--sp-4);
		border-radius: 999px;
		border: 2px solid var(--c-linea-fuerte);
		background: var(--c-blanco);
		color: var(--c-texto);
		font: 600 var(--fs-14) var(--f-titulo);
		cursor: pointer;
		transition: background var(--dur-1), color var(--dur-1), border-color var(--dur-1);
	}
	.turno-pill:hover {
		background: var(--c-arena);
	}
	.turno-pill.activo {
		background: var(--c-hoja-fuerte, #2e7d32);
		color: #fff;
		border-color: var(--c-hoja-fuerte, #2e7d32);
	}

	/* Late / retardo badge */
	.badge-retardo {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		background: #fff3e0;
		color: #e65100;
		border: 1px solid #ffcc80;
		border-radius: 999px;
		font-size: var(--fs-12, 12px);
		font-weight: 700;
		padding: 1px 8px;
		white-space: nowrap;
	}

	/* Retardo-aware complete button (subtle orange tint when outside window) */
	.btn-retardo {
		border-color: #ff8f00 !important;
		color: #e65100 !important;
	}

	/* Section headers */
	.seccion-header {
		display: flex;
		align-items: baseline;
		gap: var(--sp-3);
		margin-bottom: var(--sp-3);
		padding: var(--sp-2) var(--sp-3);
		border-radius: var(--r-md);
	}
	.seccion-header h2 {
		margin: 0;
		color: #fff;
		font-size: var(--fs-18);
	}
	.seccion-header.apertura {
		background: #2e7d32;
	}
	.seccion-header.rutina {
		background: #1565c0;
	}
	.seccion-header.cierre {
		background: #e65100;
	}
	.seccion-header.semanales {
		background: #6a1b9a;
	}
	.ventana-nota {
		color: rgba(255, 255, 255, 0.85);
		font-size: var(--fs-13, 13px);
		font-weight: 500;
	}

	/* Blocked/greyed sections */
	.bloqueada {
		opacity: 0.45;
		pointer-events: none;
	}
	.disabled-label {
		opacity: 0.4;
		pointer-events: none;
		cursor: not-allowed;
	}

	.lista-tareas {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--sp-3);
	}
	.tarea-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-3);
		padding: var(--sp-3);
		border-radius: var(--r-md);
		background: var(--c-arena);
		flex-wrap: wrap;
	}
	.tarea-item.hecho {
		background: var(--c-listo-bg, #e8f5e9);
	}
	.tarea-info {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		flex: 1;
		min-width: 200px;
	}
	.check {
		color: var(--c-listo, #2e7d32);
		font-size: var(--fs-20, 20px);
		font-weight: 700;
	}
	.tarea-nombre {
		font-weight: 600;
		font-size: var(--fs-16);
	}
	.tachado {
		text-decoration: line-through;
		color: var(--c-texto-suave);
	}
	.tarea-meta {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		flex-wrap: wrap;
	}
	.hora-done {
		color: var(--c-listo, #2e7d32);
		font-weight: 600;
		font-size: var(--fs-14);
	}
	.nota-text {
		color: var(--c-texto-suave);
		font-size: var(--fs-14);
		max-width: 300px;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.foto-link,
	.foto-link-sm {
		color: var(--c-hoja-fuerte);
		font-size: var(--fs-14);
		text-decoration: underline;
	}
	.tarea-acciones {
		display: flex;
		gap: var(--sp-2);
		align-items: center;
	}
	.foto-btn {
		cursor: pointer;
		min-width: 40px;
		padding: 0 var(--sp-2);
	}

	/* Insumos form */
	.compras-form {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		flex: 1;
		max-width: 500px;
	}
	.compras-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-2);
	}
	.compras-row label {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.compras-row input {
		font-size: var(--fs-14);
	}

	/* 3x rondas */
	.tarea-3x {
		flex-direction: column;
		align-items: stretch;
	}
	.rondas {
		display: flex;
		gap: var(--sp-3);
		flex-wrap: wrap;
	}
	.ronda-done,
	.ronda-pendiente {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
	}
	.ronda-circulo {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font: 700 var(--fs-18) var(--f-titulo);
		border: 2px solid var(--c-linea-fuerte);
		background: var(--c-blanco);
		cursor: pointer;
		transition: transform var(--dur-1);
	}
	.ronda-circulo:active {
		transform: scale(0.93);
	}
	.ronda-circulo.done {
		background: var(--c-listo, #2e7d32);
		color: #fff;
		border-color: var(--c-listo, #2e7d32);
		cursor: default;
	}
	.ronda-circulo.pendiente:hover {
		background: var(--c-arena);
	}
	.ronda-circulo.pendiente:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.foto-mini-btn {
		cursor: pointer;
		font-size: var(--fs-14);
		opacity: 0.6;
	}
	.foto-mini-btn:hover {
		opacity: 1;
	}
	.ronda-done small {
		color: var(--c-listo, #2e7d32);
		font-weight: 600;
		font-size: var(--fs-12);
	}

	@media (max-width: 600px) {
		.compras-row {
			grid-template-columns: 1fr;
		}
		.tarea-item {
			flex-direction: column;
			align-items: flex-start;
		}
		.tarea-info {
			min-width: 0;
			width: 100%;
		}
		.tarea-nombre {
			font-size: var(--fs-14, 14px);
		}
		.tarea-acciones {
			width: 100%;
			justify-content: flex-end;
		}
		.compras-form {
			max-width: 100%;
			width: 100%;
		}
		.rondas {
			gap: var(--sp-2);
		}
		.ronda-circulo {
			width: 40px;
			height: 40px;
		}
		.seccion-header h2 {
			font-size: var(--fs-16, 16px);
		}
	}
</style>
