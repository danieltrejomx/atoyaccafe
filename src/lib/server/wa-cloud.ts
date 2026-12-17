// WhatsApp oficial: Cloud API de Meta. Plantilla de ticket, bot de respuesta y bandeja del portal.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { desc, eq, sql } from 'drizzle-orm';
import type { Pedido } from '../types';
import { getDb, schema } from './db';
import { env } from './env';
import { ErrorNegocio } from './http';
import { obtenerPedido } from './pedidos';

const { waChats, waMensajes } = schema;
const VENTANA_MS = 24 * 60 * 60_000;

export const cloudActivo = () => !!(env.waCloudToken && env.waCloudPhoneId);

/** Los tickets pasan a la API oficial solo para quien diga WA_CLOUD_TICKETS; el resto sigue por whatsapp-multi. */
export const ticketPorCloud = (tel: string) =>
	cloudActivo() &&
	(env.waCloudTickets === 'todos' ||
		env.waCloudTickets.split(',').some((t) => /^\d{10}$/.test(t.trim()) && normalizar(tel) === `52${t.trim()}`));

/** México llega como 521XXXXXXXXXX y se envía como 52XXXXXXXXXX: se guarda siempre sin el 1. */
export const normalizar = (tel: string) => tel.replace(/\D/g, '').replace(/^521(\d{10})$/, '52$1');

/** Meta firma cada webhook con el secreto de la app. Sin secreto configurado no se acepta nada. */
export function firmaValida(crudo: string, firma: string | null): boolean {
	if (!env.waCloudAppSecret || !firma) return false;
	const esperada = Buffer.from('sha256=' + createHmac('sha256', env.waCloudAppSecret).update(crudo).digest('hex'));
	const recibida = Buffer.from(firma);
	return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

export function ticketTexto(p: Pedido): string {
	const lineas = p.items.map((i) => {
		const ops = i.opciones.map((o) => o.nombre).join(', ');
		return `${i.cantidad} x ${i.nombre}${ops ? ` (${ops})` : ''}: $${i.precioUnit * i.cantidad}`;
	});
	const folio = `ATC-${p.fecha.replace(/-/g, '')}-${String(p.id).padStart(4, '0')}`;
	return [
		'*Atoyac Café* ☕',
		`Turno ${p.turno}`,
		`Folio ${folio}`,
		'',
		...lineas,
		'',
		`*Total: $${p.total}*`,
		p.pagoEstado === 'pagado' ? 'Pagado' : 'Pendiente de pago en caja',
		'',
		'¡Gracias por tu compra!'
	].join('\n');
}

async function mandar(telefono: string, contenido: Record<string, unknown>, registro: { texto: string; pedidoId?: number; usuario?: string }) {
	let wamid: string | null = null;
	let error: string | null = null;
	try {
		const r = await fetch(`https://graph.facebook.com/${env.waCloudVersion}/${env.waCloudPhoneId}/messages`, {
			method: 'POST',
			headers: { authorization: `Bearer ${env.waCloudToken}`, 'content-type': 'application/json' },
			body: JSON.stringify({ messaging_product: 'whatsapp', to: telefono, ...contenido }),
			signal: AbortSignal.timeout(10_000)
		});
		const d = await r.json().catch(() => ({}));
		if (r.ok) wamid = d.messages?.[0]?.id ?? null;
		else error = String(d.error?.message ?? `Error ${r.status}`).slice(0, 300);
	} catch (e) {
		error = (e as Error).message;
	}
	if (error) console.error('WhatsApp Cloud', error);
	const db = getDb();
	const ahora = Date.now();
	db.insert(waChats)
		.values({ telefono, actualizadoEn: ahora })
		.onConflictDoUpdate({ target: waChats.telefono, set: { actualizadoEn: ahora } })
		.run();
	db.insert(waMensajes)
		.values({ wamid, telefono, direccion: 'sale', estado: error ? 'failed' : 'sent', error, ...registro })
		.run();
	return !error;
}

const mandarTexto = (telefono: string, texto: string, extra: { pedidoId?: number; usuario?: string } = {}) =>
	mandar(telefono, { type: 'text', text: { body: texto, preview_url: false } }, { texto, ...extra });

/** Plantilla aprobada por Meta: {{1}} turno, {{2}} total. Botones: "Por aquí" y "Por correo". */
export function enviarPlantillaTicket(tel: string, p: Pedido) {
	return mandar(
		normalizar(tel),
		{
			type: 'template',
			template: {
				name: env.waCloudPlantilla,
				language: { code: env.waCloudIdioma },
				components: [
					{ type: 'body', parameters: [{ type: 'text', text: String(p.turno) }, { type: 'text', text: String(p.total) }] },
					...['aqui', 'correo'].map((via, i) => ({
						type: 'button', sub_type: 'quick_reply', index: String(i),
						parameters: [{ type: 'payload', payload: `ticket:${via}:${p.id}` }]
					}))
				]
			}
		},
		{ texto: `¡Gracias por tu compra en Atoyac Café! Tu pedido del turno ${p.turno} fue de $${p.total}. ¿Cómo quieres tu ticket?`, pedidoId: p.id }
	);
}

type Entrante = {
	id: string; from: string; timestamp: string; type: string;
	text?: { body: string };
	button?: { text: string; payload: string };
	context?: { id?: string };
};

const ETIQUETA: Record<string, string> = {
	image: '[Foto]', audio: '[Audio]', video: '[Video]', document: '[Documento]', sticker: '[Sticker]', location: '[Ubicación]'
};

async function recibir(m: Entrante, nombre?: string) {
	const db = getDb();
	const telefono = normalizar(m.from);
	const en = Number(m.timestamp) * 1000 || Date.now();
	const texto = m.text?.body ?? m.button?.text ?? ETIQUETA[m.type] ?? '[Mensaje no compatible]';
	const nuevo = db
		.insert(waMensajes)
		.values({ wamid: m.id, telefono, direccion: 'entra', texto, creadoEn: en })
		.onConflictDoNothing()
		.run();
	if (!nuevo.changes) return; // Meta reintenta: ya lo teníamos

	const previo = db.select().from(waChats).where(eq(waChats.telefono, telefono)).get();
	const ticket = /^ticket:(aqui|correo):(\d+)$/.exec(m.button?.payload ?? '');
	const correo = previo?.esperaCorreo ? /[^\s@]+@[^\s@]+\.[^\s@]+/.exec(texto)?.[0] : undefined;
	// Lo que resuelve el bot no queda pendiente para el equipo; un correo sí (hay que mandarlo).
	const suma = ticket ? 0 : 1;
	const set = {
		...(nombre ? { nombre } : {}),
		ultimoEntrante: en,
		actualizadoEn: Date.now(),
		...(ticket ? { esperaCorreo: ticket[1] === 'correo' } : {}),
		...(correo ? { esperaCorreo: false, correoTicket: correo } : {})
	};
	db.insert(waChats)
		.values({ telefono, noLeidos: suma, ...set })
		.onConflictDoUpdate({ target: waChats.telefono, set: { ...set, noLeidos: sql`${waChats.noLeidos} + ${suma}` } })
		.run();

	if (ticket?.[1] === 'correo') {
		await mandarTexto(telefono, '¡Claro! Escríbenos aquí tu correo y te mandamos tu ticket.');
	} else if (ticket) {
		const pedidoId = Number(ticket[2]);
		// Solo se entrega a quien se le mandó la plantilla de ese pedido.
		const suyo = db.select().from(waMensajes).where(eq(waMensajes.pedidoId, pedidoId)).all().some((x) => x.telefono === telefono);
		const p = suyo ? obtenerPedido(pedidoId) : undefined;
		await mandarTexto(telefono, p ? ticketTexto(p) : 'No encontramos ese pedido. Escríbenos y te ayudamos.', p ? { pedidoId } : {});
	} else if (correo) {
		await mandarTexto(telefono, `Anotado: ${correo}. Te mandaremos ahí tu ticket.`);
	}
}

/** Procesa un webhook ya verificado: mensajes que llegan y avisos de entregado/leído/fallido. */
export async function procesarWebhook(cuerpo: any) {
	for (const entrada of cuerpo?.entry ?? []) {
		for (const cambio of entrada.changes ?? []) {
			const v = cambio.value ?? {};
			if (cambio.field !== 'messages' || v.metadata?.phone_number_id !== env.waCloudPhoneId) continue;
			for (const s of v.statuses ?? []) {
				// Los avisos pueden llegar en desorden: nunca bajar de "leído" a "entregado".
				const orden = ['sent', 'delivered', 'read', 'failed'];
				const actual = getDb().select().from(waMensajes).where(eq(waMensajes.wamid, s.id)).get();
				if (!actual || orden.indexOf(s.status) <= orden.indexOf(actual.estado ?? '')) continue;
				getDb().update(waMensajes)
					.set({ estado: s.status, error: s.errors?.[0]?.title ?? null })
					.where(eq(waMensajes.wamid, s.id)).run();
			}
			for (const m of v.messages ?? [])
				await recibir(m, v.contacts?.find((c: any) => c.wa_id === m.from)?.profile?.name);
		}
	}
}

/* ── Bandeja del portal ── */

export const listarChats = () =>
	getDb()
		.select({
			telefono: waChats.telefono, nombre: waChats.nombre, noLeidos: waChats.noLeidos,
			correoTicket: waChats.correoTicket, actualizadoEn: waChats.actualizadoEn,
			ultimo: sql<string | null>`(select texto from wa_mensajes m where m.telefono = wa_chats.telefono order by m.creado_en desc, m.id desc limit 1)`
		})
		.from(waChats).orderBy(desc(waChats.actualizadoEn)).limit(200).all();

export function abrirChat(telefono: string) {
	const db = getDb();
	const chat = db.select().from(waChats).where(eq(waChats.telefono, telefono)).get();
	if (!chat) throw new ErrorNegocio('Chat no encontrado', 404);
	if (chat.noLeidos) db.update(waChats).set({ noLeidos: 0 }).where(eq(waChats.telefono, telefono)).run();
	const mensajes = db.select().from(waMensajes).where(eq(waMensajes.telefono, telefono))
		.orderBy(desc(waMensajes.creadoEn), desc(waMensajes.id)).limit(200).all().reverse();
	return { telefono, nombre: chat.nombre, correoTicket: chat.correoTicket, cierra: (chat.ultimoEntrante ?? 0) + VENTANA_MS, mensajes };
}

export async function contestar(telefono: string, texto: string, usuario: string) {
	if (!cloudActivo()) throw new ErrorNegocio('WhatsApp oficial todavía no está conectado', 503);
	if (abrirChat(telefono).cierra < Date.now())
		throw new ErrorNegocio('Pasaron más de 24 horas desde su último mensaje. Meta ya no permite contestar con texto libre.', 409);
	if (!(await mandarTexto(telefono, texto, { usuario }))) throw new ErrorNegocio('WhatsApp no aceptó el mensaje', 502);
}

export const correoEnviado = (telefono: string) =>
	getDb().update(waChats).set({ correoTicket: null }).where(eq(waChats.telefono, telefono)).run();
