// Cliente tipado para los frontends. En `load` de SvelteKit pasa su fetch: crearApi(fetch).
import type { CrearPedidoInput, InsumoPatchInput, RecetaInput, RecetaRespuesta } from './schemas';
import type {
	Canal,
	Estado,
	Insumo,
	Mesa,
	PagoMetodo,
	Pedido,
	Producto,
	Rol,
	TurnosRespuesta
} from './types';

export interface TurnoCaja {
	id: number;
	usuarioId: number;
	fecha: string;
	cajaInicial: number;
	cajaCierre: number | null;
	tipoCierre: 'parcial' | 'total' | null;
	abiertoEn: number;
	cerradoEn: number | null;
	nombre: string;
}

export interface CajaMov {
	id: number;
	fecha: string;
	tipo: string;
	monto: number;
	concepto: string | null;
	usuarioId: number | null;
	pedidoId: number | null;
	turnoId?: number | null;
	creadoEn: number;
	usuario: string | null;
}

export interface AvisosResp {
	registros: { id: number; fecha: string; usuarioId: number; entrada: number | null; salida: number | null }[];
	faltantes: { id: number; fecha: string; nombre: string; resuelto: boolean; usuarioId: number | null; creadoEn: number }[];
	fotos: { id: number; fecha: string; zona: string; ruta: string; usuarioId: number | null; creadoEn: number }[];
	usuarios: { id: number; nombre: string }[];
}

import type { CierreTurno, ResumenTurno } from '$lib/portal/cierre';

export interface ChecklistItem {
	id: number;
	fecha: string;
	tarea: string;
	ronda: number;
	foto: string | null;
	nota: string | null;
	usuarioId: number | null;
	completadoEn: number;
	retardo?: boolean;
	/** Nombre de quien la marcó. */
	usuario?: string | null;
}

export interface HorarioCelda {
	id: number;
	semana: string;
	dia: number;
	hora: number;
	empleado: string;
	actualizadoEn: number;
}

export interface MesaAbierta extends Mesa {
	total: number;
}

export interface MesaConPedidos extends Mesa {
	pedidos: Pedido[];
}

export class ApiFallo extends Error {
	constructor(
		public status: number,
		mensaje: string,
		public detalle?: unknown
	) {
		super(mensaje);
	}
}

export function crearApi(f?: typeof fetch) {
	async function pedir<T>(url: string, metodo = 'GET', cuerpo?: unknown): Promise<T> {
		const r = await (f ?? fetch)(url, {
			method: metodo,
			headers: cuerpo === undefined ? undefined : { 'content-type': 'application/json' },
			body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
		});
		const data = await r.json().catch(() => ({}));
		if (!r.ok) throw new ApiFallo(r.status, data.error ?? 'Algo salió mal', data.detalle);
		return data as T;
	}
	const qs = (o: Record<string, string | undefined>) => {
		const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]);
		return p.size ? `?${p}` : '';
	};

	return {
		productos: (todos = false) => pedir<Producto[]>(`/api/productos${todos ? '?todos=1' : ''}`),
		marcarAgotado: (id: number, agotado: boolean) => pedir<Producto>(`/api/productos/${id}/agotado`, 'PUT', { agotado }),
		crearPedido: (p: CrearPedidoInput) => pedir<Pedido>('/api/pedidos', 'POST', p),
		pedidos: (filtro: { canal?: Canal; estado?: Estado; fecha?: string } = {}) =>
			pedir<Pedido[]>(`/api/pedidos${qs(filtro)}`),
		pedido: (id: number) => pedir<Pedido>(`/api/pedidos/${id}`),
		cambiarEstado: (id: number, estado: Estado) =>
			pedir<Pedido>(`/api/pedidos/${id}`, 'PATCH', { estado }),
		confirmarPago: (id: number, pagoMetodo?: PagoMetodo) =>
			pedir<Pedido>(`/api/pedidos/${id}`, 'PATCH', { pagado: true, pagoMetodo }),
		turnos: () => pedir<TurnosRespuesta>('/api/turnos'),
		insumos: () => pedir<Insumo[]>('/api/insumos'),
		ajustarInsumo: (p: InsumoPatchInput) => pedir<Insumo>('/api/insumos', 'PATCH', p),
		receta: (productoId: number) => pedir<RecetaRespuesta>(`/api/recetas/${productoId}`),
		guardarReceta: (productoId: number, r: RecetaInput) =>
			pedir<RecetaRespuesta>(`/api/recetas/${productoId}`, 'PUT', r),
		login: (pin: string) => pedir<{ id: number; nombre: string; rol: Rol }>('/api/login', 'POST', { pin }),
		logout: () => pedir<{ ok: true }>('/api/logout', 'POST'),
		// Turno de caja
		turnoActivo: () => pedir<{ turno: TurnoCaja | null }>('/api/turno-caja'),
		abrirTurno: (cajaInicial: number) => pedir<{ turno: TurnoCaja }>('/api/turno-caja', 'POST', { cajaInicial }),
		resumenTurnoAbierto: () => pedir<ResumenTurno>('/api/turno-caja/resumen'),
		cerrarTurno: (p: { efectivoContado: number; entregaA: string } | { olvidado: true }) =>
			pedir<{ ok: true; cierre?: CierreTurno }>('/api/turno-caja', 'PATCH', p),
		// Caja
		movimientosCaja: (fecha?: string, rango?: { desde: string; hasta: string }) =>
			pedir<CajaMov[]>(`/api/caja${rango ? `?desde=${rango.desde}&hasta=${rango.hasta}` : fecha ? `?fecha=${fecha}` : ''}`),
		crearMovCaja: (p: { tipo: string; monto: number; concepto?: string }) => pedir<CajaMov>('/api/caja', 'POST', p),
		// Avisos
		avisos: () => pedir<AvisosResp>('/api/avisos'),
		checkin: (usuarioId: number, tipo: 'entrada' | 'salida') => pedir('/api/avisos/asistencia', 'POST', { usuarioId, tipo }),
		crearFaltante: (nombre: string) => pedir('/api/avisos/faltantes', 'POST', { nombre }),
		resolverFaltante: (id: number, resuelto: boolean) => pedir('/api/avisos/faltantes', 'PATCH', { id, resuelto }),
		subirFoto: async (zona: string, archivo: File) => {
			const form = new FormData();
			form.append('zona', zona);
			form.append('foto', archivo);
			const r = await (f ?? fetch)('/api/avisos/fotos', { method: 'POST', body: form });
			const data = await r.json().catch(() => ({}));
			if (!r.ok) throw new ApiFallo(r.status, data.error ?? 'Error al subir foto', data.detalle);
			return data;
		},
		// Horarios
		horarios: (semana: string) => pedir<HorarioCelda[]>(`/api/horarios?semana=${semana}`),
		guardarCelda: (p: { semana: string; dia: number; hora: number; empleado: string }) => pedir('/api/horarios', 'PUT', p),
		copiarSemana: (desde: string, hasta: string) => pedir<{ copiados: number }>('/api/horarios', 'POST', { desde, hasta }),
		// Mesas
		mesasAbiertas: () => pedir<MesaAbierta[]>('/api/mesas'),
		mesa: (id: number) => pedir<MesaConPedidos>(`/api/mesas/${id}`),
		abrirMesa: (numero: number) => pedir<Mesa>('/api/mesas', 'POST', { numero }),
		cerrarMesa: (id: number) => pedir<Mesa>(`/api/mesas/${id}`, 'PATCH', { accion: 'cerrar' }),
		// Checklist
		checklist: (fecha?: string) => pedir<ChecklistItem[]>(`/api/checklist${fecha ? `?fecha=${fecha}` : ''}`),
		completarTarea: async (tarea: string, ronda: number, foto?: File, nota?: string) => {
			const form = new FormData();
			form.append('tarea', tarea);
			form.append('ronda', String(ronda));
			if (nota) form.append('nota', nota);
			if (foto) form.append('foto', foto);
			const r = await (f ?? fetch)('/api/checklist', { method: 'POST', body: form });
			const data = await r.json().catch(() => ({}));
			if (!r.ok) throw new ApiFallo(r.status, data.error ?? 'Error', data.detalle);
			return data;
		},

		// Revisiones
		revisiones: () => pedir<any[]>('/api/revision'),
		crearRevision: (items: { insumoId: number; stockSistema: number; stockFisico: number }[]) =>
			pedir<{ id: number }>('/api/revision', 'POST', { items }),
		enviarInsumosWA: () => pedir<{ ok: boolean }>('/api/revision/enviar', 'POST'),
		subirFotoRevision: async (revisionId: number, zona: string, archivo: File) => {
			const form = new FormData();
			form.append('revisionId', String(revisionId));
			form.append('zona', zona);
			form.append('foto', archivo);
			const r = await (f ?? fetch)('/api/revision/foto', { method: 'POST', body: form });
			const data = await r.json().catch(() => ({}));
			if (!r.ok) throw new ApiFallo(r.status, data.error ?? 'Error', data.detalle);
			return data;
		}
	};
}

export const api = crearApi();
