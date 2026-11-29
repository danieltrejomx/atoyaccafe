import { json } from '@sveltejs/kit';
import { getContacts, countContacts } from '$lib/server/wacontacts';
import { exigirRol } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	exigirRol(locals, 'admin');
	return json({ contactos: getContacts(), total: countContacts() });
};
