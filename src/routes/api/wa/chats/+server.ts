import { exigirRol } from '$lib/server/auth';
import { manejar } from '$lib/server/http';
import { cloudActivo, listarChats } from '$lib/server/wa-cloud';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) =>
	manejar(() => {
		exigirRol(locals, 'admin', 'caja');
		return { conectado: cloudActivo(), chats: listarChats() };
	});
