// Estado vivo de los pedidos del día: carga inicial, SSE y acciones de la tarjeta.
import { api } from '$lib/api';
import { crearStream } from '$lib/stream.svelte';
import type { Pedido } from '$lib/types';
import { SIGUIENTE } from './acceso';

export function pedidosVivos(alNuevo?: (p: Pedido) => void) {
	let lista = $state<Pedido[]>([]);
	let error = $state('');
	let ahora = $state(Date.now());
	let primera = true;

	/** Solo esconder pedidos de tarjeta pendientes de terminal (esperando que pasen la tarjeta). */
	const visible = (p: Pedido) => {
		if (p.pagoEstado === 'pagado') return true;
		// Tarjeta en tablet esperando terminal: no mostrar hasta que confirme
		if (p.pagoMetodo === 'tarjeta' && p.pagoEstado === 'pendiente' && (p as any).origen === 'sucursal') return false;
		return true;
	};
	const poner = (p: Pedido) => (lista = [p, ...lista.filter((x) => x.id !== p.id)].filter(visible));
	const recargar = () =>
		api.pedidos().then((r) => ((lista = r.filter(visible)), (primera = false)), (e) => (error = e.message));
	const stream = crearStream(
		{
			'pedido.creado': (p) => {
				poner(p);
				if (!primera) alNuevo?.(p);
			},
			'pedido.actualizado': poner
		},
		{ alAbrir: recargar }
	);

	async function accion(tipo: 'avanzar' | 'cancelar' | 'cobrar', p: Pedido, metodo?: 'efectivo' | 'tarjeta') {
		error = '';
		try {
			if (tipo === 'cancelar') {
				if (!confirm(`¿Cancelar el turno ${p.turno}?`)) return;
				poner(await api.cambiarEstado(p.id, 'cancelado'));
			} else if (tipo === 'cobrar') poner(await api.confirmarPago(p.id, metodo));
			else poner(await api.cambiarEstado(p.id, SIGUIENTE[p.estado]!.estado));
		} catch (e) {
			error = (e as Error).message;
		}
	}

	return {
		get lista() { return lista; },
		get error() { return error; },
		set error(v: string) { error = v; },
		get ahora() { return ahora; },
		get conectado() { return stream.conectado; },
		accion,
		recargar,
		/** Abre SSE y el reloj; devolver desde onMount. */
		iniciar() {
			stream.abrir();
			const t = setInterval(() => (ahora = Date.now()), 1000);
			return () => (stream.cerrar(), clearInterval(t));
		}
	};
}
