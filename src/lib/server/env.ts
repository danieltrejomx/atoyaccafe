import { existsSync } from 'node:fs';

// Dev y scripts: carga .env si existe (no pisa variables ya definidas). En el VPS lo da systemd.
if (existsSync('.env')) process.loadEnvFile('.env');

const prod = process.env.NODE_ENV === 'production';

export const env = {
	prod,
	databasePath: process.env.DATABASE_PATH || './data/atoyac.db',
	migrationsDir: process.env.MIGRATIONS_DIR || './drizzle',
	tz: process.env.TZ_NEGOCIO || 'America/Mexico_City',
	/** Obligatorio en producción; en dev hay un valor fijo para no estorbar. */
	sessionSecret:
		process.env.SESSION_SECRET ||
		(prod ? '' : 'dev-secret-no-usar-en-produccion-0123456789'),
	pins: {
		admin: process.env.PIN_ADMIN || (prod ? '' : '1111'),
		caja: process.env.PIN_CAJA || (prod ? '' : '2222'),
		cocina: process.env.PIN_COCINA || (prod ? '' : '3333')
	},
	// Integraciones: solo se leen aquí, nunca se escriben en código.
	mpToken: process.env.MP_TOKEN ?? '',
	mpTerminal: process.env.MP_TERMINAL ?? '',
	waMultiUrl: process.env.WA_MULTI_URL ?? '',
	waMultiToken: process.env.WA_MULTI_TOKEN ?? '',
	waMultiAccount: process.env.WA_MULTI_ACCOUNT ?? '1',
	waMultiUser: process.env.WA_MULTI_USER ?? 'admin',
	// WhatsApp oficial (Cloud API). Sin token e id de número, los tickets siguen saliendo por whatsapp-multi.
	waCloudToken: process.env.WA_CLOUD_TOKEN ?? '',
	waCloudPhoneId: process.env.WA_CLOUD_PHONE_ID ?? '',
	// A quién le llega el ticket por la API oficial: 'todos', o teléfonos de prueba de 10 dígitos separados por coma. Vacío = a nadie.
	waCloudTickets: process.env.WA_CLOUD_TICKETS ?? '',
	waCloudAppSecret: process.env.WA_CLOUD_APP_SECRET ?? '',
	waCloudVerify: process.env.WA_CLOUD_VERIFY ?? '',
	waCloudVersion: process.env.WA_CLOUD_VERSION || 'v23.0',
	waCloudPlantilla: process.env.WA_CLOUD_PLANTILLA || 'ticket_compra',
	waCloudIdioma: process.env.WA_CLOUD_IDIOMA || 'es_MX',
	waGrupoInsumos: process.env.WA_GRUPO_INSUMOS ?? '',
	cuponesDueno: (process.env.CUPONES_DUENO || (prod ? '' : 'aldo,fer')).split(',').filter(Boolean),
	/** Códigos de descuento: "CODIGO:porcentaje" separados por coma. */
	codigosDescuento: Object.fromEntries(
		(process.env.CODIGOS_DESCUENTO || 'OSCAR40:40,ALDO40:40')
			.split(',')
			.filter(Boolean)
			.map((e) => {
				const [codigo, pct] = e.split(':');
				return [codigo.toUpperCase(), parseInt(pct, 10)];
			})
	) as Record<string, number>
};

/** Se llama al arrancar el servidor (no al importar: el build de SvelteKit importa los módulos). */
export function validarEnv() {
	if (prod && !env.sessionSecret) throw new Error('Falta SESSION_SECRET en producción');
}
