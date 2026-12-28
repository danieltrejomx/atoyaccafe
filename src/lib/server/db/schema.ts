import { sql } from 'drizzle-orm';
import {
	check,
	index,
	integer,
	real,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';
import {
	CANALES,
	CATEGORIAS,
	ESTADOS,
	MOVIMIENTO_TIPOS,
	ORIGENES,
	PAGO_ESTADOS,
	PAGO_METODOS,
	ROLES
} from '../../types';

const ahora = () => Date.now();

export const productos = sqliteTable('productos', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	nombre: text('nombre').notNull(),
	descripcion: text('descripcion').notNull().default(''),
	categoria: text('categoria', { enum: CATEGORIAS }).notNull(),
	precio: integer('precio').notNull(),
	foto: text('foto'),
	activo: integer('activo', { mode: 'boolean' }).notNull().default(true),
	/** Se acabó por hoy: sigue en el menú pero no se puede pedir (lo marca el personal). */
	agotado: integer('agotado', { mode: 'boolean' }).notNull().default(false),
	orden: integer('orden').notNull().default(0),
	skuDidi: text('sku_didi'),
	skuRappi: text('sku_rappi'),
	skuUber: text('sku_uber')
});

export const opciones = sqliteTable(
	'opciones',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		productoId: integer('producto_id')
			.notNull()
			.references(() => productos.id, { onDelete: 'cascade' }),
		grupo: text('grupo').notNull(),
		nombre: text('nombre').notNull(),
		precioExtra: integer('precio_extra').notNull().default(0),
		tipo: text('tipo', { enum: ['unica', 'multiple'] }).notNull().default('unica'),
		porDefecto: integer('por_defecto', { mode: 'boolean' }).notNull().default(false)
	},
	(t) => [index('opciones_producto').on(t.productoId)]
);

export const insumos = sqliteTable('insumos', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	nombre: text('nombre').notNull().unique(),
	unidad: text('unidad').notNull(),
	stock: real('stock').notNull().default(0),
	minimo: real('minimo').notNull().default(0),
	frecuencia: text('frecuencia'),
	tienda: text('tienda'),
	departamento: text('departamento')
});

/** Una fila = un insumo que consume un producto O una opción (exactamente uno de los dos). */
export const recetas = sqliteTable(
	'recetas',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		productoId: integer('producto_id').references(() => productos.id, { onDelete: 'cascade' }),
		opcionId: integer('opcion_id').references(() => opciones.id, { onDelete: 'cascade' }),
		insumoId: integer('insumo_id')
			.notNull()
			.references(() => insumos.id, { onDelete: 'cascade' }),
		cantidad: real('cantidad').notNull()
	},
	(t) => [
		check('recetas_un_dueno', sql`(${t.productoId} IS NULL) <> (${t.opcionId} IS NULL)`),
		index('recetas_producto').on(t.productoId),
		index('recetas_opcion').on(t.opcionId)
	]
);

export const mesas = sqliteTable('mesas', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	numero: integer('numero').notNull(),
	estado: text('estado', { enum: ['abierta', 'cerrada'] }).notNull().default('abierta'),
	empleadoId: integer('empleado_id').references(() => usuarios.id, { onDelete: 'set null' }),
	abiertaEn: integer('abierta_en').notNull().$defaultFn(() => Date.now()),
	cerradaEn: integer('cerrada_en')
});

export const pedidos = sqliteTable(
	'pedidos',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		fecha: text('fecha').notNull(),
		turno: integer('turno').notNull(),
		canal: text('canal', { enum: CANALES }).notNull(),
		externoId: text('externo_id').unique(),
		cliente: text('cliente'),
		telefono: text('telefono'),
		pagoMetodo: text('pago_metodo', { enum: PAGO_METODOS }),
		pagoEstado: text('pago_estado', { enum: PAGO_ESTADOS }).notNull().default('pendiente'),
		estado: text('estado', { enum: ESTADOS }).notNull().default('nuevo'),
		total: integer('total').notNull(),
		propina: integer('propina').notNull().default(0),
		mesaId: integer('mesa_id').references(() => mesas.id, { onDelete: 'set null' }),
		notas: text('notas'),
		origen: text('origen', { enum: ORIGENES }),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora),
		actualizadoEn: integer('actualizado_en').notNull().$defaultFn(ahora)
	},
	(t) => [
		uniqueIndex('pedidos_fecha_turno').on(t.fecha, t.turno),
		index('pedidos_canal_estado').on(t.canal, t.estado)
	]
);

export const pedidoItems = sqliteTable(
	'pedido_items',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		pedidoId: integer('pedido_id')
			.notNull()
			.references(() => pedidos.id, { onDelete: 'cascade' }),
		productoId: integer('producto_id').references(() => productos.id, { onDelete: 'set null' }),
		nombre: text('nombre').notNull(),
		cantidad: integer('cantidad').notNull(),
		precioUnit: integer('precio_unit').notNull(),
		opciones: text('opciones', { mode: 'json' })
			.$type<{ id: number; nombre: string; precioExtra: number }[]>()
			.notNull()
			.default(sql`'[]'`),
		notas: text('notas')
	},
	(t) => [index('items_pedido').on(t.pedidoId)]
);

/** Bitácora. `cantidad` lleva signo: consumo negativo, reversa/compra positivo, ajuste/merma según el caso. */
export const movimientosInsumo = sqliteTable(
	'movimientos_insumo',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		insumoId: integer('insumo_id')
			.notNull()
			.references(() => insumos.id, { onDelete: 'cascade' }),
		tipo: text('tipo', { enum: MOVIMIENTO_TIPOS }).notNull(),
		cantidad: real('cantidad').notNull(),
		pedidoId: integer('pedido_id').references(() => pedidos.id, { onDelete: 'set null' }),
		nota: text('nota'),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [index('mov_insumo').on(t.insumoId), index('mov_pedido').on(t.pedidoId)]
);

export const usuarios = sqliteTable('usuarios', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	nombre: text('nombre').notNull(),
	rol: text('rol', { enum: ROLES }).notNull(),
	/** scrypt: "salt_hex:hash_hex" */
	pinHash: text('pin_hash').notNull()
});

/* ── Turnos de caja ── */

export const turnosCaja = sqliteTable(
	'turnos_caja',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		usuarioId: integer('usuario_id')
			.notNull()
			.references(() => usuarios.id, { onDelete: 'cascade' }),
		fecha: text('fecha').notNull(),
		cajaInicial: integer('caja_inicial').notNull(),
		cajaCierre: integer('caja_cierre'),
		tipoCierre: text('tipo_cierre', { enum: ['parcial', 'total'] }),
		/** Cierre: efectivo que contó quien cerró, lo que debía haber y la diferencia (+ sobra, − falta). */
		efectivoContado: integer('efectivo_contado'),
		esperado: integer('esperado'),
		sobrante: integer('sobrante'),
		/** A quién se entregó lo que pasa de $400: Aldo, Oscar, Jen o Bolsa. */
		entregaA: text('entrega_a'),
		montoEntrega: integer('monto_entrega'),
		propinas: integer('propinas'),
		abiertoEn: integer('abierto_en').notNull().$defaultFn(ahora),
		cerradoEn: integer('cerrado_en')
	},
	(t) => [index('turnos_caja_fecha').on(t.fecha)]
);

/* ── Caja: movimientos de efectivo ── */

export const CAJA_TIPOS = ['fondo_inicial', 'venta_efectivo', 'venta_tarjeta', 'retiro', 'gasto', 'gasto_mp', 'retiro_mp', 'gasto_personal', 'ingreso', 'ajuste'] as const;

export const movimientosCaja = sqliteTable(
	'movimientos_caja',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		fecha: text('fecha').notNull(),
		tipo: text('tipo', { enum: CAJA_TIPOS }).notNull(),
		monto: integer('monto').notNull(),
		concepto: text('concepto'),
		usuarioId: integer('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
		pedidoId: integer('pedido_id').references(() => pedidos.id, { onDelete: 'set null' }),
		turnoId: integer('turno_id').references(() => turnosCaja.id, { onDelete: 'set null' }),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [index('caja_fecha').on(t.fecha)]
);

export const bitacoraCaja = sqliteTable(
	'bitacora_caja',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		accion: text('accion').notNull(), // 'eliminar' | 'editar'
		movimientoId: integer('movimiento_id').notNull(),
		fecha: text('fecha').notNull(),
		tipo: text('tipo').notNull(),
		monto: integer('monto').notNull(),
		concepto: text('concepto'),
		usuarioOriginal: text('usuario_original'),
		eliminadoPor: integer('eliminado_por').references(() => usuarios.id, { onDelete: 'set null' }),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [index('bitacora_fecha').on(t.fecha)]
);

/* ── Avisos: asistencia del personal ── */

export const asistencia = sqliteTable(
	'asistencia',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		fecha: text('fecha').notNull(),
		usuarioId: integer('usuario_id')
			.notNull()
			.references(() => usuarios.id, { onDelete: 'cascade' }),
		entrada: integer('entrada'),
		salida: integer('salida'),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [uniqueIndex('asistencia_fecha_usuario').on(t.fecha, t.usuarioId)]
);

/* ── Avisos: fotos de limpieza ── */

export const ZONAS_LIMPIEZA = ['cocina', 'bano', 'mesas', 'general'] as const;

export const fotosLimpieza = sqliteTable(
	'fotos_limpieza',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		fecha: text('fecha').notNull(),
		zona: text('zona', { enum: ZONAS_LIMPIEZA }).notNull(),
		/** Ruta relativa al directorio de uploads */
		ruta: text('ruta').notNull(),
		usuarioId: integer('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [index('fotos_fecha').on(t.fecha)]
);

/* ── Avisos: ingredientes faltantes ── */

export const faltantes = sqliteTable(
	'faltantes',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		fecha: text('fecha').notNull(),
		nombre: text('nombre').notNull(),
		resuelto: integer('resuelto', { mode: 'boolean' }).notNull().default(false),
		usuarioId: integer('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [index('faltantes_fecha').on(t.fecha)]
);

/* ── Horarios semanales ── */

export const horarios = sqliteTable(
	'horarios',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		/** ISO week: "2026-W48" */
		semana: text('semana').notNull(),
		/** 0=Lunes … 5=Sábado */
		dia: integer('dia').notNull(),
		/** Hora de inicio del bloque: 8–18 */
		hora: integer('hora').notNull(),
		/** Nombre del empleado asignado (vacío = libre) */
		empleado: text('empleado').notNull().default(''),
		actualizadoEn: integer('actualizado_en').notNull().$defaultFn(ahora)
	},
	(t) => [
		uniqueIndex('horarios_semana_dia_hora').on(t.semana, t.dia, t.hora),
		index('horarios_semana').on(t.semana)
	]
);

/* ── Contactos WhatsApp (para promos) ── */

export const contactosWa = sqliteTable('contactos_wa', {
	jid: text('jid').primaryKey(),
	nombre: text('nombre'),
	creadoEn: integer('creado_en').notNull().$defaultFn(ahora),
	ultimoMensaje: integer('ultimo_mensaje').notNull().$defaultFn(ahora)
});

/* ── WhatsApp oficial (Cloud API de Meta) ── */

export const waChats = sqliteTable('wa_chats', {
	telefono: text('telefono').primaryKey(), // con lada, sin el "1" de México: 52XXXXXXXXXX
	nombre: text('nombre'),
	noLeidos: integer('no_leidos').notNull().default(0),
	esperaCorreo: integer('espera_correo', { mode: 'boolean' }).notNull().default(false),
	correoTicket: text('correo_ticket'), // pidió su ticket por correo y falta mandarlo
	ultimoEntrante: integer('ultimo_entrante'),
	actualizadoEn: integer('actualizado_en').notNull().$defaultFn(ahora)
});

export const waMensajes = sqliteTable(
	'wa_mensajes',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		wamid: text('wamid').unique(), // id de Meta: evita duplicados si reintenta
		telefono: text('telefono').notNull(),
		direccion: text('direccion', { enum: ['entra', 'sale'] }).notNull(),
		texto: text('texto').notNull(),
		estado: text('estado'), // sent | delivered | read | failed
		error: text('error'),
		pedidoId: integer('pedido_id').references(() => pedidos.id, { onDelete: 'set null' }),
		usuario: text('usuario'), // quién contestó desde el portal
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [index('wa_mensajes_telefono').on(t.telefono, t.creadoEn)]
);

/* ── Checklist diario de empleados ── */

export const checklist = sqliteTable(
	'checklist',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		fecha: text('fecha').notNull(),
		tarea: text('tarea').notNull(),
		ronda: integer('ronda').notNull().default(1),
		foto: text('foto'),
		nota: text('nota'),
		usuarioId: integer('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
		completadoEn: integer('completado_en').notNull().$defaultFn(() => Date.now())
	},
	(t) => [
		index('checklist_fecha').on(t.fecha),
		uniqueIndex('checklist_fecha_tarea_ronda').on(t.fecha, t.tarea, t.ronda)
	]
);

/* ── Revisiones de insumos ── */

export const revisiones = sqliteTable(
	'revisiones',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		fecha: text('fecha').notNull(),
		usuarioId: integer('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
		fotoRefrigerador: text('foto_refrigerador'),
		fotoCharola: text('foto_charola'),
		fotoCafetera: text('foto_cafetera'),
		creadoEn: integer('creado_en').notNull().$defaultFn(ahora)
	},
	(t) => [index('revisiones_fecha').on(t.fecha)]
);

export const revisionItems = sqliteTable(
	'revision_items',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		revisionId: integer('revision_id')
			.notNull()
			.references(() => revisiones.id, { onDelete: 'cascade' }),
		insumoId: integer('insumo_id')
			.notNull()
			.references(() => insumos.id, { onDelete: 'cascade' }),
		stockSistema: real('stock_sistema').notNull(),
		stockFisico: real('stock_fisico').notNull()
	}
);
