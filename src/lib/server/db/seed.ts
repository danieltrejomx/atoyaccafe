// npm run seed [-- --reset]. Catálogo = menú oficial Café Atoyac (dic 2026).
import { env } from '../env';
import { hashPin } from '../auth';
import { getDb, schema } from './index';
import type { Categoria, Rol } from '../../types';

const { productos, opciones, insumos, recetas, usuarios, pedidos } = schema;

type Rec = [insumo: string, cantidad: number][];
type Op = { g: string; n: string; x?: number; multi?: true; def?: true; rec?: Rec };
type Prod = { n: string; d: string; c: Categoria; p: number; f?: string; rec?: Rec; ops?: Op[] };

// Unidades de cocina: todo se cuenta, nada se pesa (rebanadas, rodajas, piezas, cucharadas).
// nombre, unidad, stock, mínimo, frecuencia
const INSUMOS: [string, string, number, number, string][] = [
	// Bases y panes
	['Pan bolillo/telera', 'piezas', 20, 8, 'Diario'],
	['Pan chapata', 'piezas', 20, 8, 'Diario'],
	['Pan integral de caja', 'rebanadas', 40, 15, 'Diario'],
	// Proteínas
	['Jamón de pavo', 'porciones (80g)', 30, 10, '2 veces por semana'],
	['Pechuga de pollo', 'porciones (120g)', 25, 10, '2 veces por semana'],
	['Pollo desmenuzado', 'porciones (60g)', 20, 8, '2 veces por semana'],
	['Pollo (100g)', 'porciones', 20, 8, '2 veces por semana'],
	['Fajitas de res', 'porciones (120g)', 15, 6, '2 veces por semana'],
	['Res (100g)', 'porciones', 15, 6, '2 veces por semana'],
	['Atún Dolores', 'latas (100g)', 15, 5, 'Semanal'],
	['Tocino', 'tiras', 30, 10, 'Semanal'],
	// Quesos y lácteos
	['Queso panela', 'rebanadas', 60, 20, '2 veces por semana'],
	['Queso manchego', 'rebanadas', 60, 20, '2 veces por semana'],
	['Crema', 'cucharadas', 40, 15, '2 veces por semana'],
	['Yogur', 'porciones', 15, 5, '2 veces por semana'],
	// Verduras y frutas
	['Lechuga', 'hojas', 60, 20, 'Central de Abastos (2x sem)'],
	['Espinaca', 'puños', 30, 10, 'Central de Abastos (2x sem)'],
	['Tomate cherry', 'porciones', 30, 10, 'Central de Abastos (2x sem)'],
	['Jitomate', 'rodajas', 80, 30, 'Central de Abastos (2x sem)'],
	['Zanahoria', 'porciones', 30, 10, 'Central de Abastos (2x sem)'],
	['Pepino', 'rodajas', 80, 30, 'Central de Abastos (2x sem)'],
	['Aguacate Hass', 'piezas', 15, 6, 'Central de Abastos (2x sem)'],
	['Cebolla', 'porciones', 30, 10, 'Central de Abastos (2x sem)'],
	['Manzana', 'piezas', 10, 4, 'Central de Abastos (2x sem)'],
	['Plátano', 'piezas', 15, 5, 'Central de Abastos (2x sem)'],
	['Limón', 'piezas', 20, 8, 'Central de Abastos (2x sem)'],
	// Otros ingredientes
	['Totopos', 'porciones', 30, 10, 'Diario'],
	['Salsa verde', 'porciones', 30, 10, 'Diario'],
	['Frijoles refritos', 'porciones', 30, 10, 'Diario'],
	['Pico de gallo', 'porciones', 15, 5, 'Diario'],
	['Mayonesa', 'cucharadas', 40, 15, 'Quincenal'],
	['Crotones', 'porciones', 20, 8, 'Semanal'],
	['Semilla de girasol', 'porciones', 20, 8, 'Mensual'],
	['Granola', 'porciones', 15, 5, 'Semanal'],
	['Miel', 'cucharadas', 30, 10, 'Mensual'],
	['Aderezo ranch', 'porciones', 20, 8, 'Semanal'],
	['Aderezo mil islas', 'porciones', 20, 8, 'Semanal'],
	['Huevo', 'piezas', 30, 10, 'Semanal'],
	['Arándanos', 'porciones', 15, 5, 'Semanal'],
	['Elote', 'porciones', 15, 5, 'Semanal'],
	['Nuez molida', 'porciones', 15, 5, 'Mensual'],
	['Papas fritas', 'porciones', 20, 8, 'Semanal'],
	// Postres (Costco)
	['Galleta chispas chocolate', 'piezas', 20, 5, 'Semanal (Costco)'],
	['Mini donas', 'paquetes de 5', 10, 3, 'Semanal (Costco)'],
	['Pastel de zanahoria', 'rebanadas', 10, 3, 'Semanal (Costco)'],
	['Cheesecake', 'rebanadas', 10, 3, 'Semanal (Costco)'],
	// Café e infusiones
	['Café de olla', 'tazas', 30, 10, 'Diario'],
	['Café de grano', 'shots', 80, 30, 'Quincenal'],
	['Leche', 'tazas', 30, 10, '2 veces por semana'],
	['Tizana', 'sobres', 20, 8, 'Mensual'],
	// Bebidas frías
	['Botella de agua 500ml', 'piezas', 24, 8, 'Semanal'],
	['Coca-Cola 355ml', 'piezas', 24, 8, 'Semanal'],
	['Coca-Cola Light 355ml', 'piezas', 12, 4, 'Semanal'],
	['Agua de horchata 500ml', 'vasos', 15, 5, 'Diario'],
	['Agua de jamaica 500ml', 'vasos', 15, 5, 'Diario'],
	// Empaque
	['Empaque para llevar', 'kits', 200, 60, 'Mensual']
];

const empaque: Rec = [['Empaque para llevar', 1]];

// ── Recetas base ──

const R_ENSALADA_BASE: Rec = [
	['Lechuga', 2], ['Espinaca', 1], ['Tomate cherry', 1], ['Zanahoria', 1],
	['Pepino', 2], ['Aguacate Hass', 0.5], ['Queso panela', 2], ['Crotones', 1], ['Semilla de girasol', 1]
];
const R_CHILAQUILES_BASE: Rec = [
	['Totopos', 1], ['Salsa verde', 1], ['Crema', 1], ['Queso panela', 1],
	['Cebolla', 1], ['Aguacate Hass', 0.5], ['Frijoles refritos', 1]
];
const R_CHAPATA_BASE: Rec = [
	['Pan chapata', 1], ['Queso panela', 1], ['Queso manchego', 1],
	['Lechuga', 1], ['Jitomate', 2], ['Mayonesa', 1]
];
const R_MOLLETE_BASE: Rec = [['Pan bolillo/telera', 1], ['Frijoles refritos', 1], ['Queso manchego', 1]];

// ── Extras ensaladas ──
const extrasEnsalada: Op[] = [
	{ g: 'Extras', n: 'Huevo cocido', x: 17, multi: true, rec: [['Huevo', 1]] },
	{ g: 'Extras', n: 'Arándanos', x: 10, multi: true, rec: [['Arándanos', 1]] },
	{ g: 'Extras', n: 'Elote', x: 10, multi: true, rec: [['Elote', 1]] },
	{ g: 'Extras', n: 'Nuez molida', x: 15, multi: true, rec: [['Nuez molida', 1]] }
];
const aderezos: Op[] = [
	{ g: 'Aderezo', n: 'Ranch', def: true, rec: [['Aderezo ranch', 1]] },
	{ g: 'Aderezo', n: 'Mil islas', rec: [['Aderezo mil islas', 1]] }
];

// ── Extras chapatas ──
const acompChapata: Op[] = [
	{ g: 'Acompañamiento', n: 'Papas fritas', def: true, rec: [['Papas fritas', 1]] },
	{ g: 'Acompañamiento', n: 'Ensalada', rec: [['Lechuga', 1], ['Jitomate', 1], ['Zanahoria', 1], ['Pepino', 1], ['Aguacate Hass', 0.25]] }
];
const panChapata: Op[] = [
	{ g: 'Pan', n: 'Normal', def: true },
	{ g: 'Pan', n: 'Integral' }
];

// Menú oficial Café Atoyac – diciembre 2026
const PRODUCTOS: Prod[] = [
	// ── ENSALADAS ──
	{
		n: 'Ensalada Tradicional', d: 'Lechuga, espinaca, tomate cherry, zanahoria, pepino, aguacate, panela, crotones y semilla de girasol.',
		c: 'Ensaladas', p: 70, f: '/img/dishes/ensalada-tradicional.jpg',
		rec: [...R_ENSALADA_BASE, ...empaque], ops: [...aderezos, ...extrasEnsalada]
	},
	{
		n: 'Ensalada Jamón de pavo', d: 'La tradicional + jamón de pavo (60 g).',
		c: 'Ensaladas', p: 90, f: '/img/dishes/ensalada-jamon.jpg',
		rec: [...R_ENSALADA_BASE, ['Jamón de pavo', 1], ...empaque], ops: [...aderezos, ...extrasEnsalada]
	},
	{
		n: 'Ensalada de atún', d: 'La tradicional + atún (100 g).',
		c: 'Ensaladas', p: 95, f: '/img/dishes/ensalada-atun.jpg',
		rec: [...R_ENSALADA_BASE, ['Atún Dolores', 1], ...empaque], ops: [...aderezos, ...extrasEnsalada]
	},
	{
		n: 'Ensalada de pollo', d: 'La tradicional + pollo a la plancha (120 g).',
		c: 'Ensaladas', p: 100, f: '/img/dishes/ensalada-pollo.jpg',
		rec: [...R_ENSALADA_BASE, ['Pechuga de pollo', 1], ...empaque], ops: [...aderezos, ...extrasEnsalada]
	},
	{
		n: 'Ensalada de res', d: 'La tradicional + fajitas de res (120 g).',
		c: 'Ensaladas', p: 110, f: '/img/dishes/ensalada-res.jpg',
		rec: [...R_ENSALADA_BASE, ['Fajitas de res', 1], ...empaque], ops: [...aderezos, ...extrasEnsalada]
	},

	// ── CHILAQUILES VERDES ──
	{
		n: 'Chilaquiles Sencillos', d: 'Totopos, salsa verde, crema, queso, cebolla, aguacate y frijoles.',
		c: 'Chilaquiles', p: 65, f: '/img/dishes/chilaquiles-sencillos.jpg',
		rec: [...R_CHILAQUILES_BASE, ...empaque]
	},
	{
		n: 'Chilaquiles con pollo', d: 'Chilaquiles verdes con pollo (100 g), aguacate y frijoles.',
		c: 'Chilaquiles', p: 90, f: '/img/dishes/chilaquiles-pollo.jpg',
		rec: [...R_CHILAQUILES_BASE, ['Pollo (100g)', 1], ...empaque]
	},
	{
		n: 'Chilaquiles con res', d: 'Chilaquiles verdes con res (100 g), aguacate y frijoles.',
		c: 'Chilaquiles', p: 100, f: '/img/dishes/chilaquiles-res.jpg',
		rec: [...R_CHILAQUILES_BASE, ['Res (100g)', 1], ...empaque]
	},

	// ── MOLLETES ──
	{
		n: 'Molletes Sencillos', d: 'Pan, frijoles refritos y manchego gratinado.',
		c: 'Molletes', p: 50, f: '/img/dishes/molletes-sencillos.jpg',
		rec: [...R_MOLLETE_BASE, ...R_MOLLETE_BASE, ...empaque]
	},
	{
		n: 'Molletes Atoyac', d: 'Frijoles, manchego, tocino y pollo (60 g). Orden de 2 molletes con pico de gallo.',
		c: 'Molletes', p: 80, f: '/img/dishes/molletes-atoyac.jpg',
		rec: [...R_MOLLETE_BASE, ...R_MOLLETE_BASE, ['Tocino', 2], ['Pollo desmenuzado', 1], ['Pico de gallo', 1], ...empaque]
	},

	// ── CHAPATAS ──
	{
		n: 'Chapata Jamón de pavo', d: 'Jamón de pavo (80 g), panela, queso manchego, lechuga, jitomate, cebolla y mayonesa.',
		c: 'Sándwiches', p: 80, f: '/img/dishes/chapata-jamon.jpg',
		rec: [...R_CHAPATA_BASE, ['Jamón de pavo', 1], ['Cebolla', 1], ...empaque], ops: [...acompChapata, ...panChapata]
	},
	{
		n: 'Chapata de Pollo', d: 'Pollo a la plancha (120 g), panela, queso manchego, lechuga, jitomate y mayonesa.',
		c: 'Sándwiches', p: 95, f: '/img/dishes/chapata-pollo.jpg',
		rec: [...R_CHAPATA_BASE, ['Pechuga de pollo', 1], ...empaque], ops: [...acompChapata, ...panChapata]
	},
	{
		n: 'Chapata Fajitas de res', d: 'Fajitas de res (120 g), panela, queso manchego, lechuga, jitomate y mayonesa.',
		c: 'Sándwiches', p: 105, f: '/img/dishes/chapata-res.jpg',
		rec: [...R_CHAPATA_BASE, ['Fajitas de res', 1], ...empaque], ops: [...acompChapata, ...panChapata]
	},

	// ── FRUTA ──
	{
		n: 'Plato de fruta', d: 'Manzana y plátano (200 g) con yogur, granola y miel.',
		c: 'Fruta', p: 50, f: '/img/dishes/fruta.jpg',
		rec: [['Manzana', 1], ['Plátano', 1], ['Yogur', 1], ['Granola', 1], ['Miel', 1], ...empaque]
	},

	// ── POSTRES (Costco) ──
	{
		n: 'Galleta con chispas de chocolate', d: 'Galleta por pieza.',
		c: 'Postres', p: 25, f: '/img/dishes/galleta-chocolate.jpg',
		rec: [['Galleta chispas chocolate', 1], ...empaque]
	},
	{
		n: '5 mini donas', d: 'Paquete de 5 mini donas.',
		c: 'Postres', p: 35, f: '/img/dishes/mini-donas.jpg',
		rec: [['Mini donas', 1], ...empaque]
	},
	{
		n: 'Pastel de zanahoria', d: 'Por rebanada.',
		c: 'Postres', p: 65, f: '/img/dishes/pastel-zanahoria.jpg',
		rec: [['Pastel de zanahoria', 1], ...empaque]
	},
	{
		n: 'Cheesecake', d: 'Por rebanada.',
		c: 'Postres', p: 65, f: '/img/dishes/cheesecake.jpg',
		rec: [['Cheesecake', 1], ...empaque]
	},

	// ── CAFÉ CALIENTE ──
	{
		n: 'Café de olla', d: 'Café de olla tradicional.',
		c: 'Café caliente', p: 35, f: '/img/dishes/cafe-olla.jpg',
		rec: [['Café de olla', 1]]
	},
	{
		n: 'Americano', d: 'Café americano.',
		c: 'Café caliente', p: 45, f: '/img/dishes/americano.jpg',
		rec: [['Café de grano', 2]]
	},
	{
		n: 'Espresso', d: 'Shot de espresso.',
		c: 'Café caliente', p: 50, f: '/img/dishes/espresso.jpg',
		rec: [['Café de grano', 1]]
	},
	{
		n: 'Latte', d: 'Espresso con leche.',
		c: 'Café caliente', p: 55, f: '/img/dishes/latte.jpg',
		rec: [['Café de grano', 1], ['Leche', 1]]
	},
	{
		n: 'Cappuccino', d: 'Espresso, leche y espuma.',
		c: 'Café caliente', p: 60, f: '/img/dishes/cappuccino.jpg',
		rec: [['Café de grano', 1], ['Leche', 1]]
	},
	{
		n: 'Tizana', d: 'Infusión caliente.',
		c: 'Café caliente', p: 65, f: '/img/dishes/tisana.jpg',
		rec: [['Tizana', 1]]
	},

	// ── BEBIDAS FRÍAS ──
	{
		n: 'Botella de agua · 500 ml', d: '',
		c: 'Bebidas frías', p: 30, f: undefined,
		rec: [['Botella de agua 500ml', 1]]
	},
	{
		n: 'Coca-Cola · 355 ml', d: 'Regular.',
		c: 'Bebidas frías', p: 35, f: '/img/dishes/coca-cola.png',
		rec: [['Coca-Cola 355ml', 1]]
	},
	{
		n: 'Coca-Cola Light · 355 ml', d: '',
		c: 'Bebidas frías', p: 35, f: '/img/dishes/coca-light.png',
		rec: [['Coca-Cola Light 355ml', 1]]
	},
	{
		n: 'Agua de horchata · 500 ml', d: '',
		c: 'Bebidas frías', p: 35, f: '/img/dishes/horchata.jpg',
		rec: [['Agua de horchata 500ml', 1]]
	},
	{
		n: 'Agua de jamaica · 500 ml', d: 'Light.',
		c: 'Bebidas frías', p: 35, f: '/img/dishes/jamaica.jpg',
		rec: [['Agua de jamaica 500ml', 1]]
	},

	// ── PROMOS ──
	// Promo de Comida: Platillo + bebida a precio especial
	{
		n: 'Chilaquiles con pollo + Café americano', d: 'Promo de comida: platillo + bebida a precio especial.',
		c: 'Promos', p: 100, f: '/img/dishes/chilaquiles-pollo.jpg',
		rec: [...R_CHILAQUILES_BASE, ['Pollo (100g)', 1], ['Café de grano', 2], ...empaque]
	},
	{
		n: 'Ensalada de pollo o atún + Agua', d: 'Promo de comida: platillo + bebida a precio especial.',
		c: 'Promos', p: 100, f: '/img/dishes/ensalada-pollo.jpg',
		rec: [...R_ENSALADA_BASE, ['Botella de agua 500ml', 1], ...empaque],
		ops: [
			{ g: 'Proteína', n: 'Pollo', def: true, rec: [['Pechuga de pollo', 1]] },
			{ g: 'Proteína', n: 'Atún', rec: [['Atún Dolores', 1]] }
		]
	},
	{
		n: 'Panini de jamón + Agua', d: 'Promo de comida: panini de jamón (pan integral o blanco) + agua.',
		c: 'Promos', p: 100, f: '/img/dishes/chapata-jamon.jpg',
		rec: [['Pan chapata', 1], ['Jamón de pavo', 1], ['Queso manchego', 1], ['Botella de agua 500ml', 1], ...empaque],
		ops: [
			{ g: 'Pan', n: 'Blanco', def: true },
			{ g: 'Pan', n: 'Integral' }
		]
	},
	// Promo Cafetera: Café + postre para consentirte
	{
		n: 'Café de olla + 5 mini donas', d: 'Promo cafetera: café + postre para consentirte.',
		c: 'Promos', p: 60, f: '/img/dishes/cafe-olla.jpg',
		rec: [['Café de olla', 1], ['Mini donas', 1]]
	},
	{
		n: '2 Cappuccinos + Postre', d: 'Promo cafetera: 2 cappuccinos + pastel de zanahoria o cheesecake.',
		c: 'Promos', p: 150, f: '/img/dishes/cappuccino.jpg',
		rec: [['Café de grano', 2], ['Leche', 2]],
		ops: [
			{ g: 'Postre', n: 'Pastel de zanahoria', def: true, rec: [['Pastel de zanahoria', 1]] },
			{ g: 'Postre', n: 'Cheesecake', rec: [['Cheesecake', 1]] }
		]
	}
];

const slug = (s: string) =>
	s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const db = getDb();
const reset = process.argv.includes('--reset');

if (reset) {
	for (const t of [pedidos, recetas, opciones, productos, insumos, usuarios]) db.delete(t).run();
}

db.transaction((tx) => {
	if (!tx.select().from(productos).limit(1).all().length) {
		const idInsumo = new Map(
			INSUMOS.map(([nombre, unidad, stock, minimo, frecuencia]) => [
				nombre,
				tx.insert(insumos).values({ nombre, unidad, stock, minimo, frecuencia }).returning().get().id
			])
		);
		const lineas = (r: Rec = []) =>
			r.map(([n, cantidad]) => {
				const insumoId = idInsumo.get(n);
				if (!insumoId) throw new Error(`Insumo desconocido: ${n}`);
				return { insumoId, cantidad };
			});
		PRODUCTOS.forEach((p, orden) => {
			const sku = `atoyac-${slug(p.n)}`;
			const { id } = tx
				.insert(productos)
				.values({ nombre: p.n, descripcion: p.d, categoria: p.c, precio: p.p, foto: p.f, orden, skuDidi: sku, skuRappi: sku, skuUber: sku })
				.returning()
				.get();
			if (p.rec) tx.insert(recetas).values(lineas(p.rec).map((l) => ({ productoId: id, ...l }))).run();
			for (const o of p.ops ?? []) {
				const op = tx
					.insert(opciones)
					.values({ productoId: id, grupo: o.g, nombre: o.n, precioExtra: o.x ?? 0, tipo: o.multi ? 'multiple' : 'unica', porDefecto: !!o.def })
					.returning()
					.get();
				if (o.rec) tx.insert(recetas).values(lineas(o.rec).map((l) => ({ opcionId: op.id, ...l }))).run();
			}
		});
		console.log(`Catálogo: ${PRODUCTOS.length} productos, ${INSUMOS.length} insumos.`);
	} else console.log('Catálogo ya existe (usa --reset para borrarlo).');

	if (!tx.select().from(usuarios).limit(1).all().length) {
		const roles: [Rol, string, string][] = [
			['admin', 'Administración', env.pins.admin],
			['caja', 'Caja', env.pins.caja],
			['cocina', 'Cocina', env.pins.cocina]
		];
		for (const [rol, nombre, pin] of roles) {
			if (!pin) throw new Error(`Falta PIN_${rol.toUpperCase()} en producción`);
			tx.insert(usuarios).values({ nombre, rol, pinHash: hashPin(pin) }).run();
		}
		console.log('Usuarios creados: admin, caja, cocina.');
	}
});
