// Ticket por WhatsApp via whatsapp-multi (Baileys). Credenciales en env.
import { env } from './env';
import type { Pedido } from '../types';

export function textoTicket(p: Pedido): string {
	const lineas = p.items.map((i) => {
		const ops = i.opciones.map((o) => o.nombre).join(', ');
		return `${i.cantidad} x ${i.nombre}${ops ? ` (${ops})` : ''}  $${i.precioUnit * i.cantidad}`;
	});
	const pago =
		p.pagoEstado === 'pagado' ? 'Pagado' : p.pagoMetodo === 'transferencia' ? 'Pendiente: pasa a caja con tu comprobante' : 'Pendiente: pasa a caja';
	return [
		'☕ *Atoyac Café*',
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

	// Generar PDF simple con texto
	const ancho = 220;
	let y = 30;
	const contenido: string[] = [];

	const texto = (x: number, yy: number, t: string, size = 10) =>
		contenido.push(`BT /F1 ${size} Tf ${x} ${yy} Td (${t.replace(/[()\\]/g, '\\$&')}) Tj ET`);

	texto(50, 800 - y, 'Atoyac Cafe', 16); y += 25;
	texto(50, 800 - y, 'Healthy Kitchen & Coffee', 10); y += 20;
	texto(50, 800 - y, '-------------------------------------------', 8); y += 15;
	texto(50, 800 - y, `Turno: ${p.turno}`, 14); y += 20;
	texto(50, 800 - y, `Cliente: ${p.cliente || 'Sin nombre'}`, 10); y += 15;
	texto(50, 800 - y, `Fecha: ${p.fecha}`, 9); y += 15;
	texto(50, 800 - y, '-------------------------------------------', 8); y += 15;

	for (const l of lineas) {
		texto(50, 800 - y, l.texto, 10); y += 14;
		texto(200, 800 - y + 14, l.precio, 10);
	}
	y += 10;
	texto(50, 800 - y, '-------------------------------------------', 8); y += 15;
	texto(50, 800 - y, `Total: $${p.total} MXN`, 14); y += 18;
	texto(50, 800 - y, pago, 10); y += 20;
	texto(50, 800 - y, '-------------------------------------------', 8); y += 15;
	texto(50, 800 - y, 'Gracias por tu compra!', 10); y += 14;
	texto(50, 800 - y, 'cafeatoyac.com.mx', 9);

	const stream = contenido.join('\n');
	const streamLen = Buffer.byteLength(stream);

	const pdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 ${800}]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${streamLen}>>
stream
${stream}
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
xref
0 6
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000266 00000 n
0000000${(317 + streamLen).toString().padStart(3, '0')} 00000 n
trailer<</Size 6/Root 1 0 R>>
startxref
0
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
