// Ticket por WhatsApp via whatsapp-multi (Baileys). Credenciales en env.
import { env } from './env';
import type { Pedido } from '../types';

export function textoTicket(p: Pedido): string {
	const folio = `ATC-${p.fecha.replace(/-/g, '')}-${String(p.id).padStart(4, '0')}`;
	const lineas = p.items.map((i) => {
		const ops = i.opciones.map((o) => o.nombre).join(', ');
		return `${i.cantidad} x ${i.nombre}${ops ? ` (${ops})` : ''}  $${i.precioUnit * i.cantidad}`;
	});
	const pago =
		p.pagoEstado === 'pagado' ? 'Pagado' : p.pagoMetodo === 'transferencia' ? 'Pendiente: pasa a caja con tu comprobante' : 'Pendiente: pasa a caja';
	return [
		'☕ *Atoyac Café*',
		`Folio: *${folio}*`,
		'',
		`Tu turno es el *${p.turno}*`,
		'',
		...lineas,
		'',
		`*Total: $${p.total} MXN*`,
		pago,
		'',
		'Te avisamos en la pantalla cuando esté listo. 🙌'
	].join('\n');
}

function generarPdfTicket(p: Pedido): Buffer {
	const lineas = p.items.map((i) => {
		const ops = i.opciones.map((o) => o.nombre).join(', ');
		return { texto: `${i.cantidad} x ${i.nombre}${ops ? ` (${ops})` : ''}`, precio: `$${i.precioUnit * i.cantidad}` };
	});
	const pago = p.pagoEstado === 'pagado' ? 'Pagado' : 'Pendiente: pasa a caja';
	const folio = `ATC-${p.fecha.replace(/-/g, '')}-${String(p.id).padStart(4, '0')}`;

	const W = 320; // ancho de página
	const H = 800;
	const ML = 30; // margen izquierdo
	const MR = W - 30; // margen derecho
	let y = 30;
	const contenido: string[] = [];

	const esc = (t: string) => t.replace(/[()\\]/g, '\\$&');
	const texto = (x: number, yy: number, t: string, size = 10) =>
		contenido.push(`BT /F1 ${size} Tf ${x} ${H - yy} Td (${esc(t)}) Tj ET`);
	// Texto alineado a la derecha (aproximación: 0.5 * size * chars)
	const textoDer = (xr: number, yy: number, t: string, size = 10) => {
		const aproxAncho = t.length * size * 0.45;
		texto(xr - aproxAncho, yy, t, size);
	};
	const linea = () => { texto(ML, y, '- - - - - - - - - - - - - - - - - - - - - - - - - -', 7); y += 12; };

	texto(ML, y, 'Atoyac Cafe', 16); y += 20;
	texto(ML, y, 'Healthy Kitchen & Coffee', 9); y += 16;
	linea();
	texto(ML, y, `Folio: ${folio}`, 11); y += 16;
	texto(ML, y, `Turno: ${p.turno}`, 14); y += 18;
	texto(ML, y, `Cliente: ${p.cliente || 'Sin nombre'}`, 10); y += 14;
	texto(ML, y, `Fecha: ${p.fecha}`, 9); y += 14;
	linea();

	for (const l of lineas) {
		texto(ML, y, l.texto, 9);
		textoDer(MR, y, l.precio, 10);
		y += 16;
	}

	y += 4;
	linea();
	texto(ML, y, `Total: $${p.total} MXN`, 14);
	y += 18;
	texto(ML, y, pago, 10); y += 16;
	linea();
	texto(ML, y, 'Gracias por tu compra!', 10); y += 14;
	texto(ML, y, 'cafeatoyac.com.mx', 9); y += 14;
	texto(ML, y, `Folio: ${folio}`, 7);

	const stream = contenido.join('\n');
	const streamLen = Buffer.byteLength(stream);

	// Offsets calculados para xref válido
	const o1 = 9;
	const s1 = `<</Type/Catalog/Pages 2 0 R>>`;
	const o2 = o1 + `1 0 obj${s1}endobj\n`.length;
	const s2 = `<</Type/Pages/Kids[3 0 R]/Count 1>>`;
	const o3 = o2 + `2 0 obj${s2}endobj\n`.length;
	const s3 = `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>`;
	const o4 = o3 + `3 0 obj${s3}endobj\n`.length;
	const o5 = o4 + `4 0 obj<</Length ${streamLen}>>\nstream\n${stream}\nendstream\nendobj\n`.length;

	const pdf = `%PDF-1.4
1 0 obj${s1}endobj
2 0 obj${s2}endobj
3 0 obj${s3}endobj
4 0 obj<</Length ${streamLen}>>
stream
${stream}
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
xref
0 6
0000000000 65535 f
${String(o1).padStart(10, '0')} 00000 n
${String(o2).padStart(10, '0')} 00000 n
${String(o3).padStart(10, '0')} 00000 n
${String(o4).padStart(10, '0')} 00000 n
${String(o5).padStart(10, '0')} 00000 n
trailer<</Size 6/Root 1 0 R>>
startxref
${o5 + '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n'.length}
%%EOF`;

	return Buffer.from(pdf);
}

async function enviarWA(jid: string, texto: string): Promise<boolean> {
	if (!env.waMultiUrl || !env.waMultiToken) return false;
	try {
		const r = await fetch(`${env.waMultiUrl}/api/accounts/${env.waMultiAccount}/send`, {
			method: 'POST',
			headers: {
				'X-Service-Token': env.waMultiToken,
				'X-Act-As': env.waMultiUser,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ jid, text: texto }),
			signal: AbortSignal.timeout(10_000)
		});
		return r.ok;
	} catch { return false; }
}

async function enviarDocWA(jid: string, file: Buffer, filename: string, caption: string): Promise<boolean> {
	if (!env.waMultiUrl || !env.waMultiToken) return false;
	try {
		const form = new FormData();
		form.append('jid', jid);
		form.append('kind', 'document');
		form.append('caption', caption);
		form.append('file', new Blob([file], { type: 'application/pdf' }), filename);

		const r = await fetch(`${env.waMultiUrl}/api/accounts/${env.waMultiAccount}/send-media`, {
			method: 'POST',
			headers: {
				'X-Service-Token': env.waMultiToken,
				'X-Act-As': env.waMultiUser
			},
			body: form,
			signal: AbortSignal.timeout(15_000)
		});
		if (!r.ok) console.error('WhatsApp PDF', r.status, (await r.text()).slice(0, 300));
		return r.ok;
	} catch (e) {
		console.error('WhatsApp PDF', e);
		return false;
	}
}

/** Manda el ticket del pedido al teléfono via whatsapp-multi. */
export async function enviarTicket(telefono: string, pedido: Pedido): Promise<boolean> {
	if (!env.waMultiUrl || !env.waMultiToken) {
		console.log(`[whatsapp simulado] a ${telefono}:\n${textoTicket(pedido)}`);
		return true;
	}
	const jid = `${telefono}@s.whatsapp.net`;

	// Intentar enviar PDF, si falla enviar texto
	try {
		const pdf = generarPdfTicket(pedido);
		const ok = await enviarDocWA(jid, pdf, `Atoyac-Turno-${pedido.turno}.pdf`, `☕ Atoyac Café — Turno ${pedido.turno}`);
		if (ok) return true;
	} catch (e) {
		console.error('PDF fallback a texto', e);
	}

	// Fallback: texto
	return enviarWA(jid, textoTicket(pedido));
}
