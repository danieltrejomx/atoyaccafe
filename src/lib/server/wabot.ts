// Bot de WhatsApp para Atoyac Café — escucha mensajes via polling
import { env } from './env';
import { saveContact } from './wacontacts';

const WA_URL = env.waMultiUrl;
const WA_TOKEN = env.waMultiToken;
const WA_ACCOUNT = env.waMultiAccount;
const WA_USER = env.waMultiUser;

const INFO = {
	horarios: '🕐 *Horarios*\nLunes a Sábado: 8:00 AM a 7:00 PM\nDomingo: Cerrado',
	ubicacion: '📍 *Ubicación*\nAv. Popocatépetl 289, Sta Cruz Atoyac,\nBenito Juárez, 03310 Ciudad de México\n\n🗺️ Google Maps: https://maps.app.goo.gl/atoyaccafe',
	menu: '🍽️ *Nuestro Menú*\n\n🥗 *Ensaladas* desde $70\nTradicional, jamón de pavo, atún, pollo o res\n\n🌶️ *Chilaquiles* desde $65\nSencillos, con pollo o con res\n\n🥖 *Molletes* desde $50\nSencillos o Molletes Atoyac\n\n🥪 *Chapatas* desde $80\nJamón de pavo, pollo o fajitas de res\n\n🍎 *Plato de fruta* $50\n\n🍰 *Postres* desde $35\nGalleta, mini donas, pastel de zanahoria, cheesecake\n\n☕ *Café* desde $30\nDel día, americano, de olla, espresso, latte, cappuccino\n\n🥤 *Bebidas frías* desde $35\nTisana, horchata, jamaica, Coca-Cola',
	redes: '📱 *Síguenos*\n\n📸 Instagram: @atoyaccafe\n📘 Facebook: Atoyac Café\n🌐 Sitio web: https://cafeatoyac.com.mx',
	pedir: '🛵 *Pide a domicilio*\n\n📱 También puedes ordenar desde nuestra tablet en el local o escaneando el QR en nuestra pantalla.\n\n🏃 Ven a comer aquí o para llevar:\n📍 Av. Popocatépetl 289, Sta Cruz Atoyac',
	promos: '🔥 *Promos del día*\n\n🌶️ Chilaquiles con pollo + café — $100\n🥗 Ensalada de pollo o atún + agua — $100\n🥪 Pastel de jamón + agua — $100\n☕ Café del día + 5 mini donas — $60\n💑 2 cappuccinos + pastel — $160',
};

const MENU_PRINCIPAL = `¡Hola! 👋 Bienvenido a *Atoyac Café* ☕🌿\n*Healthy Kitchen & Coffee*\n\nEscribe el número de lo que necesitas:\n\n1️⃣ Ver el menú\n2️⃣ Promos del día\n3️⃣ Horarios\n4️⃣ Ubicación\n5️⃣ Redes sociales\n6️⃣ Quiero pedir`;

function respuestaBot(texto: string): string | null {
	const t = texto.trim().toLowerCase();

	if (t === '1' || t.includes('menú') || t.includes('menu') || t.includes('carta')) return INFO.menu;
	if (t === '2' || t.includes('promo')) return INFO.promos;
	if (t === '3' || t.includes('horario') || t.includes('hora') || t.includes('abren') || t.includes('cierran')) return INFO.horarios;
	if (t === '4' || t.includes('ubicación') || t.includes('ubicacion') || t.includes('dirección') || t.includes('direccion') || t.includes('donde') || t.includes('dónde') || t.includes('mapa')) return INFO.ubicacion;
	if (t === '5' || t.includes('red') || t.includes('instagram') || t.includes('facebook') || t.includes('insta') || t.includes('face')) return INFO.redes;
	if (t === '6' || t.includes('pedir') || t.includes('ordenar') || t.includes('domicilio') || t.includes('delivery') || t.includes('envío') || t.includes('envio')) return INFO.pedir;

	if (t.includes('hola') || t.includes('buenas') || t.includes('buenos') || t.includes('hi') || t.includes('hey') || t.includes('ola') || t === 'menu' || t === '0') return MENU_PRINCIPAL;

	if (t.includes('gracias') || t.includes('thanks')) return '¡Con gusto! 😊 Si necesitas algo más, escribe *hola* para ver las opciones.';

	// Si no reconoce, manda el menú
	return MENU_PRINCIPAL;
}

async function enviarWA(jid: string, texto: string): Promise<boolean> {
	if (!WA_URL || !WA_TOKEN) return false;
	try {
		const r = await fetch(`${WA_URL}/api/accounts/${WA_ACCOUNT}/send`, {
			method: 'POST',
			headers: {
				'X-Service-Token': WA_TOKEN,
				'X-Act-As': WA_USER,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ jid, text: texto }),
			signal: AbortSignal.timeout(10_000)
		});
		return r.ok;
	} catch {
		return false;
	}
}

/** Guarda contacto y responde automáticamente */
export async function procesarMensaje(account: string, jid: string, texto: string, fromMe: boolean): Promise<void> {
	// No responder a mensajes propios ni grupos
	if (fromMe || jid.endsWith('@g.us') || jid === 'status@broadcast') return;

	// Guardar contacto
	saveContact(jid);

	const respuesta = respuestaBot(texto);
	if (respuesta) {
		await enviarWA(jid, respuesta);
	}
}

/** Enviar promo a todos los contactos guardados */
export async function enviarPromo(texto: string): Promise<number> {
	const { getContacts } = await import('./wacontacts');
	const contactos = getContacts();
	let enviados = 0;
	for (const c of contactos) {
		const ok = await enviarWA(c.jid, texto);
		if (ok) enviados++;
		// Esperar 2 segundos entre mensajes para no ser bloqueado
		await new Promise(r => setTimeout(r, 2000));
	}
	return enviados;
}
