import { json } from '@sveltejs/kit';
import { readFileSync, existsSync } from 'node:fs';
import { desc } from 'drizzle-orm';
import { manejar } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { env } from '$lib/server/env';
import type { RequestHandler } from './$types';

const { insumos, revisiones } = schema;

type Insumo = { departamento: string; nombre: string; minimo: number; unidad: string; tienda: string };

function textoInsumos(lista: Insumo[], titulo: string): string {
	const porTienda = new Map<string, Insumo[]>();
	for (const i of lista) {
		const t = i.tienda || 'Otro';
		if (!porTienda.has(t)) porTienda.set(t, []);
		porTienda.get(t)!.push(i);
	}
	const lineas: string[] = [`*${titulo}*`, ''];
	for (const [tienda, items] of porTienda) {
		lineas.push(`*${tienda.toUpperCase()}*`);
		for (const item of items) {
			const u = item.unidad === 'contenedor' || item.unidad === 'topper' || item.unidad === 'salero' || item.unidad === 'botes'
				? '' : ` (${item.minimo} ${item.unidad})`;
			lineas.push(`- ${item.nombre}${u}`);
		}
		lineas.push('');
	}
	return lineas.join('\n');
}

function textoPorTienda(lista: Insumo[], tienda: string): string {
	const items = lista.filter(i => (i.tienda || 'Otro') === tienda);
	const lineas: string[] = [`*LISTA ${tienda.toUpperCase()}*`, ''];
	for (const item of items) {
		const u = item.unidad === 'contenedor' || item.unidad === 'topper' || item.unidad === 'salero' || item.unidad === 'botes'
			? '' : ` (${item.minimo} ${item.unidad})`;
		lineas.push(`- ${item.nombre}${u}`);
	}
	return lineas.join('\n');
}

async function enviarTexto(jid: string, text: string) {
	return fetch(`${env.waMultiUrl}/api/accounts/${env.waMultiAccount}/send`, {
		method: 'POST',
		headers: {
			'X-Service-Token': env.waMultiToken,
			'X-Act-As': env.waMultiUser,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ jid, text }),
		signal: AbortSignal.timeout(10_000)
	});
}

async function enviarFoto(jid: string, filePath: string, caption: string) {
	if (!existsSync(filePath)) return;
	const buf = readFileSync(filePath);
	const form = new FormData();
	form.append('jid', jid);
	form.append('kind', 'image');
	form.append('caption', caption);
	form.append('file', new Blob([buf], { type: 'image/jpeg' }), 'foto.jpg');
	await fetch(`${env.waMultiUrl}/api/accounts/${env.waMultiAccount}/send-media`, {
		method: 'POST',
		headers: {
			'X-Service-Token': env.waMultiToken,
			'X-Act-As': env.waMultiUser
		},
		body: form,
		signal: AbortSignal.timeout(15_000)
	});
}

/** POST /api/revision/enviar — enviar lista de insumos + fotos por WhatsApp */
export const POST: RequestHandler = ({ locals }) =>
	manejar(async () => {
		exigirRol(locals, 'admin', 'caja');

		const db = getDb();
		const lista = db
			.select({
				nombre: insumos.nombre,
				departamento: insumos.departamento,
				minimo: insumos.minimo,
				unidad: insumos.unidad,
				tienda: insumos.tienda
			})
			.from(insumos)
			.orderBy(insumos.tienda, insumos.nombre)
			.all() as Insumo[];

		if (!env.waMultiUrl || !env.waMultiToken) {
			return json({ ok: false, error: 'WhatsApp no configurado' }, { status: 500 });
		}

		const groupJid = env.waGrupoInsumos || '';
		if (!groupJid) {
			return json({ ok: false, error: 'Configura WA_GRUPO_INSUMOS en .env' }, { status: 500 });
		}

		try {
			// 1. Enviar lista general
			const textoGeneral = textoInsumos(lista, 'LISTA DE INSUMOS - ATOYAC CAFE');
			await enviarTexto(groupJid, textoGeneral);

			// 2. Enviar lista por cada tienda
			const tiendas = [...new Set(lista.map(i => i.tienda || 'Otro'))];
			for (const tienda of tiendas) {
				const texto = textoPorTienda(lista, tienda);
				await enviarTexto(groupJid, texto);
			}

			// 3. Enviar fotos de la última revisión que tenga fotos
			const ultimaRev = db
				.select()
				.from(revisiones)
				.orderBy(desc(revisiones.creadoEn))
				.limit(5)
				.all()
				.find(r => r.fotoRefrigerador || r.fotoCharola || r.fotoCafetera);

			if (ultimaRev) {
				const fotosDir = './data/fotos';
				if (ultimaRev.fotoRefrigerador)
					await enviarFoto(groupJid, `${fotosDir}/${ultimaRev.fotoRefrigerador}`, 'Refrigerador');
				if (ultimaRev.fotoCharola)
					await enviarFoto(groupJid, `${fotosDir}/${ultimaRev.fotoCharola}`, 'Charola de servicio');
				if (ultimaRev.fotoCafetera)
					await enviarFoto(groupJid, `${fotosDir}/${ultimaRev.fotoCafetera}`, 'Área de cafetera');
			}

			return json({ ok: true, metodo: 'texto', tiendas: tiendas.length });
		} catch (e) {
			return json({ ok: false, error: (e as Error).message }, { status: 500 });
		}
	});
