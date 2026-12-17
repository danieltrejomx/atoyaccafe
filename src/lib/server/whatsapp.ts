// Ticket por WhatsApp via whatsapp-multi (Baileys). Credenciales en env.
import { env } from './env';
import { ticketPorCloud, enviarPlantillaTicket } from './wa-cloud';
import type { Pedido } from '../types';

const SALUDOS = [
	'¡Hola! Aquí está tu recibo de Atoyac Café ☕',
	'¡Gracias por tu compra en Atoyac! Aquí va tu ticket 🧾',
	'Tu pedido en Atoyac Café quedó registrado ✅',
	'¡Listo! Te compartimos tu recibo de Atoyac ☕',
	'Aquí tienes el detalle de tu pedido en Atoyac 🙌',
	'¡Gracias por visitarnos! Tu recibo de Atoyac Café 📋',
	'Tu compra en Atoyac quedó lista, aquí el detalle ✨',
	'¡Buen provecho! Este es tu recibo de Atoyac ☕',
];

const DESPEDIDAS = [
	'Te avisamos en la pantalla cuando esté listo. 🙌',
	'Estamos preparando tu pedido, estate atento a la pantalla 📺',
	'En un momento te llamamos por la pantalla ✨',
	'Tu pedido está en camino, revisa la pantalla de turnos 👀',
	'Preparando tu pedido con cariño, te avisamos en pantalla 💚',
	'¡Ya casi! Pendiente de la pantalla para recoger 🔔',
	'Estamos en ello, te llamamos por la pantalla cuando esté ☕',
	'Gracias por tu paciencia, te avisamos en la pantalla 🙏',
];

function pick(arr: string[]): string {
	return arr[Math.floor(Math.random() * arr.length)];
}

export function textoTicket(p: Pedido): string {
	const folio = `ATC-${p.fecha.replace(/-/g, '')}-${String(p.id).padStart(4, '0')}`;
	const lineas = p.items.map((i) => {
		const ops = i.opciones.map((o) => o.nombre).join(', ');
		return `${i.cantidad} x ${i.nombre}${ops ? ` (${ops})` : ''}  $${i.precioUnit * i.cantidad}`;
	});
	const pago =
		p.pagoEstado === 'pagado' ? 'Pagado' : p.pagoMetodo === 'transferencia' ? 'Pendiente: pasa a caja con tu comprobante' : 'Pendiente: pasa a caja';
	return [
		pick(SALUDOS),
		'',
		`Folio: *${folio}*`,
		`Turno: *${p.turno}*`,
		'',
		...lineas,
		'',
		`*Total: $${p.total} MXN*`,
		pago,
		'',
		pick(DESPEDIDAS)
	].join('\n');
}

function generarPdfTicket(p: Pedido): Buffer {
	const items = p.items.map((i) => {
		const ops = i.opciones.map((o) => o.nombre).join(', ');
		return { texto: `${i.cantidad} x ${i.nombre}${ops ? ` (${ops})` : ''}`, precio: `$${i.precioUnit * i.cantidad}` };
	});
	const pago = p.pagoEstado === 'pagado' ? 'PAGADO' : 'PENDIENTE - Pasa a caja';
	const folio = `ATC-${p.fecha.replace(/-/g, '')}-${String(p.id).padStart(4, '0')}`;

	const W = 340;
	const H = 800;
	const CX = W / 2; // centro
	const ML = 25;
	const MR = W - 25;
	let y = 35;
	const ops: string[] = [];

	const esc = (t: string) => t.replace(/[()\\]/g, '\\$&');
	// F1 = Helvetica, F2 = Helvetica-Bold
	const txt = (x: number, yy: number, t: string, size = 10, bold = false) =>
		ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${H - yy} Td (${esc(t)}) Tj ET`);
	const txtCenter = (yy: number, t: string, size = 10, bold = false) => {
		const w = t.length * size * (bold ? 0.52 : 0.45);
		txt(CX - w / 2, yy, t, size, bold);
	};
	const txtRight = (xr: number, yy: number, t: string, size = 10, bold = false) => {
		const w = t.length * size * (bold ? 0.52 : 0.45);
		txt(xr - w, yy, t, size, bold);
	};
	// Línea horizontal decorativa
	const lineaH = (yy: number) =>
		ops.push(`0.75 0.75 0.75 RG 0.5 w ${ML} ${H - yy} m ${MR} ${H - yy} l S 0 0 0 RG`);
	// Rectángulo de fondo
	const rect = (x: number, yy: number, w: number, h: number, r: number, g: number, b: number) =>
		ops.push(`${r} ${g} ${b} rg ${x} ${H - yy} ${w} ${-h} re f 0 0 0 rg`);

	// ── Encabezado con fondo verde oscuro ──
	rect(0, 0, W, 70, 0.17, 0.26, 0.19); // #2B4230
	ops.push('1 1 1 rg'); // texto blanco
	txtCenter(25, 'ATOYAC CAFE', 20, true);
	txtCenter(45, 'Healthy Kitchen & Coffee', 9);
	ops.push('0 0 0 rg'); // texto negro

	y = 80;

	// ── Folio y turno ──
	txtCenter(y, `Folio: ${folio}`, 9); y += 16;

	// Turno grande centrado con fondo suave
	rect(CX - 55, y - 2, 110, 32, 0.95, 0.95, 0.92);
	txtCenter(y + 6, 'TURNO', 9, true);
	txtCenter(y + 20, String(p.turno), 18, true);
	y += 38;

	txt(ML, y, `Cliente: ${p.cliente || 'Sin nombre'}`, 10); y += 14;
	txt(ML, y, `Fecha: ${p.fecha}`, 9); y += 14;
	lineaH(y); y += 8;

	// ── Items ──
	txt(ML, y, 'DETALLE', 8, true);
	txtRight(MR, y, 'PRECIO', 8, true);
	y += 14;

	for (const item of items) {
		txt(ML, y, item.texto, 9);
		txtRight(MR, y, item.precio, 10, true);
		y += 16;
	}

	y += 4;
	lineaH(y); y += 10;

	// ── Total con fondo ──
	rect(ML, y - 4, MR - ML, 28, 0.17, 0.26, 0.19);
	ops.push('1 1 1 rg');
	txt(ML + 10, y + 6, 'TOTAL', 12, true);
	txtRight(MR - 10, y + 6, `$${p.total} MXN`, 14, true);
	ops.push('0 0 0 rg');
	y += 32;

	// ── Estado de pago ──
	const pagoColor = p.pagoEstado === 'pagado' ? [0.18, 0.55, 0.34] : [0.8, 0.4, 0.1];
	ops.push(`${pagoColor[0]} ${pagoColor[1]} ${pagoColor[2]} rg`);
	txtCenter(y, pago, 11, true);
	ops.push('0 0 0 rg');
	y += 20;

	lineaH(y); y += 10;

	// ── Pie ──
	txtCenter(y, 'Gracias por tu compra!', 10); y += 14;
	ops.push('0.4 0.4 0.4 rg');
	txtCenter(y, 'cafeatoyac.com.mx', 8); y += 12;
	txtCenter(y, `Folio: ${folio}`, 7);
	ops.push('0 0 0 rg');

	const stream = ops.join('\n');
	const streamLen = Buffer.byteLength(stream);

	const pageH = Math.max(y + 40, 400);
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
		form.append('file', new Blob([new Uint8Array(file)], { type: 'application/pdf' }), filename);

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
	if (ticketPorCloud(telefono)) return enviarPlantillaTicket(telefono, pedido);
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
