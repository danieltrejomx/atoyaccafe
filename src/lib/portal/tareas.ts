// Tareas del checklist y horario fijo del equipo. Lo usan la página de Tareas y /api/checklist.

export interface Tarea {
	id: string;
	nombre: string;
	rondas: number;
	requiereFoto?: boolean;
	esInsumos?: boolean;
}

export const TAREAS_APERTURA: Tarea[] = [
	// ── URGENTE (lo primero) ──
	{ id: 'apertura_ponche_salsa', nombre: '🔥 Poner ponche y salsa a calentar', rondas: 1 },
	// ── Exterior ──
	{ id: 'apertura_mesas_sillas', nombre: 'Sacar mesas y sillas', rondas: 1 },
	{ id: 'apertura_plantas', nombre: 'Colgar plantas', rondas: 1 },
	{ id: 'apertura_tapete', nombre: 'Sacar tapete al escaloncito', rondas: 1 },
	{ id: 'apertura_foco', nombre: 'Poner el foco', rondas: 1 },
	{ id: 'apertura_qr_menu', nombre: 'Poner QR de menú en mesas', rondas: 1 },
	{ id: 'apertura_agua_plantas', nombre: 'Poner agua a plantas (lunes y jueves)', rondas: 1 },
	// ── Limpieza ──
	{ id: 'apertura_barrer_trapear', nombre: 'Barrer y trapear interior', rondas: 1 },
	{ id: 'apertura_barrer_banqueta', nombre: 'Barrer banqueta y patio trasero', rondas: 1 },
	{ id: 'apertura_bano', nombre: 'Limpiar baño', rondas: 1 },
	{ id: 'apertura_basura', nombre: 'Botes limpios de basura con bolsa', rondas: 1 },
	{ id: 'apertura_aromatizante', nombre: 'Prender aromatizante', rondas: 1 },
	{ id: 'apertura_horno', nombre: 'Horno limpio', rondas: 1 },
	// ── Estación de trabajo ──
	{ id: 'apertura_pico_gallo', nombre: 'Hacer pico de gallo', rondas: 1 },
	{ id: 'apertura_cebolla', nombre: 'Cortar cebolla en rodajas', rondas: 1 },
	{ id: 'apertura_jitomate', nombre: 'Cortar jitomate', rondas: 1 },
	{ id: 'apertura_aguacate_limones', nombre: 'Preparar aguacate y limones', rondas: 1 },
	{ id: 'apertura_queso_rayado', nombre: 'Rayar queso', rondas: 1 },
	{ id: 'apertura_frijoles', nombre: 'Preparar frijoles', rondas: 1 },
	{ id: 'apertura_tocino', nombre: 'Poner listo en recipiente: tocino', rondas: 1 },
	{ id: 'apertura_pollo', nombre: 'Poner listo en recipiente: pollo', rondas: 1 },
	{ id: 'apertura_ensalada', nombre: 'Estación ensalada: espinaca, lechuga, jitomate, zanahoria, aguacate, pepino en rebanadas, tomate cherry', rondas: 1 },
	{ id: 'apertura_refilar', nombre: 'Refilado de estación de trabajo y desechables', rondas: 1 },
	// ── Bebidas ──
	{ id: 'apertura_bebidas', nombre: 'Revisar: 3 aguas, 5 Cocas, 5 Cocas Light, 3 horchatas, 3 jamaicas', rondas: 1 },
	{ id: 'apertura_cafetera', nombre: 'Tener la guarda completa de la cafetera', rondas: 1 },
	// ── Caja y tecnología ──
	{ id: 'apertura_cambio', nombre: 'Revisar que tengamos cambio ($400 inicio)', rondas: 1 },
	{ id: 'apertura_tv_tablet', nombre: 'Prender TV, tablet y monitor', rondas: 1 },
	{ id: 'apertura_compu', nombre: 'Computadora prendida y conectada', rondas: 1 },
	{ id: 'apertura_enchufes', nombre: 'Conectar enchufes: abajo de ventanilla, de trastes y de monitor', rondas: 1 },
	{ id: 'apertura_alexa', nombre: 'Poner Alexa con música', rondas: 1 },
	{ id: 'apertura_apps_delivery', nombre: 'Revisar que tengamos DiDi, Rappi y Uber Eats prendido', rondas: 1 },
	{ id: 'apertura_insumos', nombre: 'Enviar listado de insumos faltantes', rondas: 1, esInsumos: true },
];

export const TAREAS_CIERRE: Tarea[] = [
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

export const TAREAS_SEMANALES: Tarea[] = [
	{ id: 'semanal_regar_plantas', nombre: 'Regar plantas', rondas: 1 },
	{ id: 'semanal_limpiar_logo', nombre: 'Limpiar logo de la pared', rondas: 1 }
];


export type Bloque = 'apertura' | 'cierre' | 'semanal';

/** Todas las tareas válidas, con su bloque. El servidor rechaza cualquier otra. */
export const TAREAS: Record<string, Tarea & { bloque: Bloque }> = Object.fromEntries([
	...TAREAS_APERTURA.map((t) => [t.id, { ...t, bloque: 'apertura' as const }]),
	...TAREAS_CIERRE.map((t) => [t.id, { ...t, bloque: 'cierre' as const }]),
	...TAREAS_SEMANALES.map((t) => [t.id, { ...t, bloque: 'semanal' as const }])
]);

// ── Horario ──────────────────────────────────────────────────────────────────

/** [entrada, salida] en "HH:MM", o null si descansa. */
export type Turno = [string, string] | null;

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** Índice 0 = lunes … 6 = domingo. Acordado el 22 de diciembre de 2026. */
export const HORARIO: { nombre: string; dias: Turno[] }[] = [
	{ nombre: 'Daniel', dias: [null, ['07:00', '15:15'], ['07:00', '15:15'], ['11:45', '20:00'], ['11:45', '20:00'], ['07:00', '20:00'], null] },
	{ nombre: 'Claudia', dias: [['07:00', '15:00'], ['12:00', '20:00'], ['12:00', '20:00'], ['07:00', '15:00'], ['07:00', '15:00'], null, null] }
];

const min = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

export const horasTurno = (t: Turno) => (t ? (min(t[1]) - min(t[0])) / 60 : 0);
export const horasSemana = (dias: Turno[]) => dias.reduce((s, t) => s + horasTurno(t), 0);

/** "07:00" → "7:00 am" */
export function hora12(h: string): string {
	const [a, b] = h.split(':').map(Number);
	return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'am' : 'pm'}`;
}

/** Día de la semana (0 = lunes) de una fecha "YYYY-MM-DD". */
export function diaSemana(fecha: string): number {
	const [y, m, d] = fecha.split('-').map(Number);
	return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** Quién abre (entra más temprano) y quién cierra (sale más tarde) ese día. */
export function responsables(dia: number): { abre: string | null; cierra: string | null } {
	const hoy = HORARIO.filter((p) => p.dias[dia]).map((p) => ({ nombre: p.nombre, t: p.dias[dia]! }));
	if (!hoy.length) return { abre: null, cierra: null };
	const abre = hoy.reduce((a, b) => (min(b.t[0]) < min(a.t[0]) ? b : a)).nombre;
	const cierra = hoy.reduce((a, b) => (min(b.t[1]) > min(a.t[1]) ? b : a)).nombre;
	return { abre, cierra };
}
