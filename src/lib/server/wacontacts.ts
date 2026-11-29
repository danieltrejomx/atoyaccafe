// Lista de contactos de WhatsApp para promos
// Por ahora usa un Set en memoria; después se puede persistir en SQLite

const contactos = new Set<string>();

export function saveContact(jid: string) {
	contactos.add(jid);
}

export function getContacts(): string[] {
	return [...contactos];
}
