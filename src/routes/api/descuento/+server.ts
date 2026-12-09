import { env } from '$lib/server/env';
import { cuerpo, manejar } from '$lib/server/http';
import type { RequestHandler } from './$types';

/** Valida un código de descuento y devuelve el porcentaje. */
export const POST: RequestHandler = ({ request }) =>
	manejar(async () => {
		const { codigo } = (await cuerpo(request)) as { codigo?: string };
		if (!codigo || typeof codigo !== 'string') return { valido: false };
		const pct = env.codigosDescuento[codigo.toUpperCase()] ?? 0;
		if (pct > 0) return { valido: true, codigo: codigo.toUpperCase(), porcentaje: pct };
		// También acepta cupones de dueño (100% gratis)
		if (env.cuponesDueno.includes(codigo.toLowerCase())) return { valido: true, codigo, porcentaje: 100 };
		return { valido: false };
	});
