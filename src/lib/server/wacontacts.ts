import { eq } from 'drizzle-orm';
import { getDb, schema } from './db';

export function saveContact(jid: string, nombre?: string) {
	const db = getDb();
	const ahora = Date.now();
	db.insert(schema.contactosWa)
		.values({ jid, nombre: nombre || null, creadoEn: ahora, ultimoMensaje: ahora })
		.onConflictDoUpdate({
			target: schema.contactosWa.jid,
			set: { ultimoMensaje: ahora, ...(nombre ? { nombre } : {}) }
		})
		.run();
}

export function getContacts(): { jid: string; nombre: string | null; creadoEn: number; ultimoMensaje: number }[] {
	const db = getDb();
	return db.select().from(schema.contactosWa).orderBy(schema.contactosWa.ultimoMensaje).all();
}

export function countContacts(): number {
	const db = getDb();
	return db.select().from(schema.contactosWa).all().length;
}
