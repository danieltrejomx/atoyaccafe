import './testdb';
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cerrarDb, getDb, schema } from './db';
import { env } from './env';
import { obtenerPedido } from './pedidos';
import { abrirChat, contestar, enviarPlantillaTicket, firmaValida, listarChats, normalizar, procesarWebhook, ticketPorCloud } from './wa-cloud';

let n = 0;
const enviados: any[] = [];
let pedidoId = 0;
const hook = (value: object) => ({ entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'P1' }, ...value } }] }] });
const entra = (from: string, m: object, id = `in${++n}`) =>
	hook({ contacts: [{ wa_id: from, profile: { name: 'Ana' } }], messages: [{ id, from, timestamp: String(Math.floor(Date.now() / 1000)), ...m }] });
const boton = (via: string, id = pedidoId) => ({ type: 'button', button: { text: via, payload: `ticket:${via}:${id}` } });

beforeAll(() => {
	Object.assign(env, { waCloudToken: 't', waCloudPhoneId: 'P1', waCloudAppSecret: 's' });
	vi.stubGlobal('fetch', async (_u: string, o: RequestInit) => {
		enviados.push(JSON.parse(o.body as string));
		return Response.json({ messages: [{ id: `out${++n}` }] });
	});
	const db = getDb();
	pedidoId = db.insert(schema.pedidos).values({ fecha: '2026-12-16', turno: 38, canal: 'kiosco', total: 155, pagoEstado: 'pagado', creadoEn: 1, actualizadoEn: 1 }).returning().get().id;
	db.insert(schema.pedidoItems).values({ pedidoId, nombre: 'Latte', cantidad: 1, precioUnit: 55, opciones: [] }).run();
});
beforeEach(() => { enviados.length = 0; });
afterAll(() => { vi.unstubAllGlobals(); cerrarDb(); });

describe('WhatsApp oficial', () => {
	it('quita el 1 de los celulares de México', () => {
		expect(normalizar('5215512345678')).toBe('525512345678');
		expect(normalizar('525512345678')).toBe('525512345678');
	});
	it('solo usa la API oficial con los teléfonos autorizados', () => {
		expect(ticketPorCloud('5215511111111')).toBe(false);
		env.waCloudTickets = '5511111111';
		expect(ticketPorCloud('5215511111111')).toBe(true);
		expect(ticketPorCloud('5215522222222')).toBe(false);
		env.waCloudTickets = 'todos';
		expect(ticketPorCloud('5215522222222')).toBe(true);
	});
	it('rechaza firmas falsas', () => {
		expect(firmaValida('{}', 'sha256=' + createHmac('sha256', 's').update('{}').digest('hex'))).toBe(true);
		expect(firmaValida('{"a":1}', 'sha256=' + createHmac('sha256', 's').update('{}').digest('hex'))).toBe(false);
		expect(firmaValida('{}', null)).toBe(false);
	});
	it('manda la plantilla y entrega el ticket en texto al tocar "Por aquí"', async () => {
		expect(await enviarPlantillaTicket('5215511111111', obtenerPedido(pedidoId)!)).toBe(true);
		expect(enviados[0]).toMatchObject({ to: '525511111111', type: 'template' });
		await procesarWebhook(entra('5215511111111', boton('aqui')));
		expect(enviados[1].text.body).toContain('1 x Latte: $55');
		expect(listarChats()[0]).toMatchObject({ telefono: '525511111111', nombre: 'Ana', noLeidos: 0 });
	});
	it('no entrega el ticket de otra persona', async () => {
		await procesarWebhook(entra('5215522222222', boton('aqui')));
		expect(enviados[0].text.body).not.toContain('Latte');
	});
	it('pide el correo y lo deja pendiente', async () => {
		await procesarWebhook(entra('5215511111111', boton('correo')));
		await procesarWebhook(entra('5215511111111', { type: 'text', text: { body: 'es ana@correo.com' } }));
		expect(abrirChat('525511111111').correoTicket).toBe('ana@correo.com');
	});
	it('no duplica si Meta reintenta', async () => {
		const m = entra('5215533333333', { type: 'text', text: { body: 'Hola' } }, 'fijo');
		await procesarWebhook(m);
		await procesarWebhook(m);
		expect(abrirChat('525533333333').mensajes).toHaveLength(1);
		expect(enviados).toHaveLength(0);
	});
	it('un aviso atrasado no baja el estado', async () => {
		await contestar('525533333333', '¡Hola!', 'Oscar');
		const id = abrirChat('525533333333').mensajes.at(-1)!.wamid;
		for (const status of ['read', 'delivered']) await procesarWebhook(hook({ statuses: [{ id, status }] }));
		expect(abrirChat('525533333333').mensajes.at(-1)).toMatchObject({ estado: 'read', usuario: 'Oscar' });
	});
	it('no contesta después de 24 horas', async () => {
		getDb().update(schema.waChats).set({ ultimoEntrante: Date.now() - 25 * 3600_000 }).run();
		await expect(contestar('525533333333', 'tarde', 'Oscar')).rejects.toThrow('24 horas');
	});
});
