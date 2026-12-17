import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { CONFIG_INICIAL, type ConfigProyeccion } from '$lib/proyeccion';
import { env } from './env';

const monto = z.number().int().min(0).max(10_000_000);
export const configSchema = z.object({
	insumosPct: z.number().min(0).max(95),
	diasMes: z.number().int().min(1).max(31),
	gastos: z.array(z.object({ nombre: z.string().trim().min(1).max(60), monto, tipo: z.enum(['fijo', 'sueldo']) })).max(40),
	escenarios: z.array(z.object({ nombre: z.string().trim().min(1).max(30), diaria: monto })).min(1).max(6)
});

/** Vive junto a la DB (no en el repo): contiene sueldos. */
const ruta = () => join(dirname(env.databasePath), 'proyeccion.json');

export function leerConfig(): ConfigProyeccion {
	if (!existsSync(ruta())) return CONFIG_INICIAL;
	return configSchema.parse(JSON.parse(readFileSync(ruta(), 'utf8')));
}

export function guardarConfig(c: ConfigProyeccion) {
	const tmp = ruta() + '.tmp';
	writeFileSync(tmp, JSON.stringify(c, null, 2), { mode: 0o600 });
	renameSync(tmp, ruta());
}
