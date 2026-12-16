import { json } from '@sveltejs/kit';
import { manejar, ErrorNegocio } from '$lib/server/http';
import { exigirRol } from '$lib/server/auth';
import { getDb, schema } from '$lib/server/db';
import { env } from '$lib/server/env';
import type { RequestHandler } from './$types';

const { insumos } = schema;

function generarPdfInsumos(lista: { departamento: string; nombre: string; minimo: number; unidad: string; tienda: string }[]): Buffer {
	const W = 400;
	const H = 2000;
	const ML = 20;
	const MR = W - 20;
	let y = 30;
	const ops: string[] = [];

	const esc = (t: string) => t.replace(/[()\\]/g, '\\$&');
	const txt = (x: number, yy: number, t: string, size = 10, bold = false) =>
		ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${H - yy} Td (${esc(t)}) Tj ET`);
	const txtRight = (xr: number, yy: number, t: string, size = 10, bold = false) => {
		const w = t.length * size * (bold ? 0.52 : 0.45);
		txt(xr - w, yy, t, size, bold);
	};
	const lineaH = (yy: number) =>
		ops.push(`0.75 0.75 0.75 RG 0.5 w ${ML} ${H - yy} m ${MR} ${H - yy} l S 0 0 0 RG`);
	const rect = (x: number, yy: number, w: number, h: number, r: number, g: number, b: number) =>
		ops.push(`${r} ${g} ${b} rg ${x} ${H - yy} ${w} ${-h} re f 0 0 0 rg`);

	// Header
	rect(0, 0, W, 50, 0.17, 0.26, 0.19);
	ops.push('1 1 1 rg');
	txt(ML, 20, 'ATOYAC CAFE - LISTA DE INSUMOS', 14, true);
	const fecha = new Date().toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: '2-digit', year: 'numeric' });
	txt(ML, 38, fecha, 10);
	ops.push('0 0 0 rg');
	y = 60;

	// Agrupar por tienda
	const porTienda = new Map<string, typeof lista>();
	for (const i of lista) {
		const t = i.tienda || 'Otro';
		if (!porTienda.has(t)) porTienda.set(t, []);
		porTienda.get(t)!.push(i);
	}

	for (const [tienda, items] of porTienda) {
		// Titulo tienda
		rect(ML, y, MR - ML, 18, 0.93, 0.91, 0.87);
		txt(ML + 5, y + 4, tienda.toUpperCase(), 10, true);
		y += 22;

		for (const item of items) {
			const u = item.unidad === 'contenedor' || item.unidad === 'topper' || item.unidad === 'salero' || item.unidad === 'botes'
				? 'completo/mediano/nada' : `${item.minimo} ${item.unidad}`;
			txt(ML + 5, y, `${item.nombre}`, 9);
			txtRight(MR - 5, y, u, 8);
			y += 14;
		}
		y += 6;
	}

	const stream = ops.join('\n');
	const streamLen = Buffer.byteLength(stream);

	const pdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents 4 0 R/Resources<</Font<</F1 5 0 R/F2 6 0 R>>>>>>endobj
4 0 obj<</Length ${streamLen}>>
stream
${stream}
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
6 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>endobj
xref
0 7
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000266 00000 n
0000000000 00000 n
0000000000 00000 n
trailer<</Size 7/Root 1 0 R>>
startxref
0
%%EOF`;

	return Buffer.from(pdf);
}

function textoInsumos(lista: { departamento: string; nombre: string; minimo: number; unidad: string; tienda: string }[]): string {
	const porTienda = new Map<string, typeof lista>();
	for (const i of lista) {
		const t = i.tienda || 'Otro';
		if (!porTienda.has(t)) porTienda.set(t, []);
		porTienda.get(t)!.push(i);
	}

	const lineas: string[] = ['*LISTA DE INSUMOS - ATOYAC CAFE*', ''];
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

/** POST /api/revision/enviar — enviar lista de insumos por WhatsApp al grupo */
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
			.all() as any[];

		if (!env.waMultiUrl || !env.waMultiToken) {
			return json({ ok: false, error: 'WhatsApp no configurado' }, { status: 500 });
		}

		// Generar PDF
		const pdf = generarPdfInsumos(lista);
		const texto = textoInsumos(lista);

		// Enviar al grupo "rest atoyac" — usar JID de grupo
		// Primero intentar con PDF, luego texto
		const groupJid = env.waGrupoInsumos || '';
		if (!groupJid) {
			// Si no hay grupo configurado, enviar como texto plano al primer admin
			return json({ ok: false, error: 'Configura WA_GRUPO_INSUMOS en .env con el JID del grupo', texto });
		}

		try {
			const form = new FormData();
			form.append('jid', groupJid);
			form.append('kind', 'document');
			form.append('caption', 'Lista de insumos - Atoyac Cafe');
			form.append('file', new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }), 'Insumos-Atoyac.pdf');

			const r = await fetch(`${env.waMultiUrl}/api/accounts/${env.waMultiAccount}/send-media`, {
				method: 'POST',
				headers: {
					'X-Service-Token': env.waMultiToken,
					'X-Act-As': env.waMultiUser
				},
				body: form,
				signal: AbortSignal.timeout(15_000)
			});

			if (!r.ok) {
				// Fallback: enviar como texto
				const r2 = await fetch(`${env.waMultiUrl}/api/accounts/${env.waMultiAccount}/send`, {
					method: 'POST',
					headers: {
						'X-Service-Token': env.waMultiToken,
						'X-Act-As': env.waMultiUser,
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({ jid: groupJid, text: texto }),
					signal: AbortSignal.timeout(10_000)
				});
				return json({ ok: r2.ok, metodo: 'texto' });
			}
			return json({ ok: true, metodo: 'pdf' });
		} catch (e) {
			return json({ ok: false, error: (e as Error).message }, { status: 500 });
		}
	});
