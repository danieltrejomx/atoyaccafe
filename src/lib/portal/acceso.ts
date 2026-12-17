import type { Canal, Rol } from '$lib/types';

export const NAV: { href: string; texto: string; roles: Rol[] }[] = [
	{ href: '/portal', texto: 'Monitor', roles: ['admin', 'caja', 'cocina'] },
	{ href: '/portal/mesas', texto: 'Mesas', roles: ['admin', 'caja'] },
	{ href: '/portal/caja', texto: 'Caja', roles: ['admin', 'caja'] },
	{ href: '/portal/horarios', texto: 'Horarios', roles: ['admin', 'caja', 'cocina'] },
	{ href: '/portal/tareas', texto: 'Tareas', roles: ['admin', 'caja', 'cocina'] },
	// { href: '/portal/avisos', texto: 'Avisos', roles: ['admin', 'caja', 'cocina'] },
	{ href: '/portal/revision', texto: 'Insumos', roles: ['admin', 'caja'] },
	{ href: '/portal/whatsapp', texto: 'WhatsApp', roles: ['admin', 'caja'] },
	{ href: '/portal/resumen', texto: 'Resumen', roles: ['admin'] },
	{ href: '/portal/proyeccion', texto: 'Proyección', roles: ['admin'] }
];

/** Páginas que no salen en el menú pero siguen existiendo. */
const OCULTAS: { href: string; roles: Rol[] }[] = [
	{ href: '/portal/insumos', roles: ['admin', 'caja', 'cocina'] },
	{ href: '/portal/login', roles: ['admin', 'caja', 'cocina'] }
];

/** Cerrado por defecto: una ruta del portal que no esté declarada es solo de admin. */
export const permitido = (rol: Rol, ruta: string) => {
	const r = ruta.replace(/\/$/, '');
	const item = [...NAV, ...OCULTAS].find((n) => n.href === r || (n.href !== '/portal' && r.startsWith(n.href + '/')));
	return item ? item.roles.includes(rol) : rol === 'admin';
};

export const ETIQUETA_CANAL: Record<Canal, string> = {
	didi: 'DIDI', rappi: 'RAPPI', uber: 'UBER', interno: 'INTERNO', kiosco: 'KIOSCO', mesa: 'MESA', online: 'ONLINE'
};
/** Canales visibles en el monitor de pedidos */
export const TABS: Canal[] = ['interno', 'kiosco'];
/** Todos los canales, para captura manual en caja */
export const CANALES_CAPTURA: Canal[] = ['interno', 'kiosco', 'didi', 'rappi', 'uber'];
export const NOMBRE_CANAL: Record<Canal, string> = {
	didi: 'DiDi', rappi: 'Rappi', uber: 'Uber Eats', interno: 'Mostrador', kiosco: 'Kiosco', mesa: 'Mesa', online: 'Online'
};
export const SIGUIENTE: Partial<Record<string, { estado: 'preparando' | 'listo' | 'entregado'; texto: string }>> = {
	preparando: { estado: 'listo', texto: 'Marcar listo' },
	listo: { estado: 'entregado', texto: 'Entregar' }
};
export const pesos = (n: number) => `$${n.toLocaleString('es-MX')}`;

/** Minutos transcurridos y tono: ámbar a los 8 min, rojo a los 12. */
export function tiempo(creadoEn: number, ahora: number) {
	const min = Math.max(0, Math.floor((ahora - creadoEn) / 60000));
	const horas = Math.floor(min / 60);
	const resto = min % 60;
	const texto = min < 1 ? 'hace menos de 1 min' : horas > 0 ? `hace ${horas}h ${resto > 0 ? `${resto} min` : ''}` : `hace ${min} min`;
	return { min, texto, tono: min >= 12 ? 'rojo' : min >= 8 ? 'ambar' : '' };
}
