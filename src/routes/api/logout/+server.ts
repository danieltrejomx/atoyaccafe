import { json } from '@sveltejs/kit';
import { COOKIE } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ cookies }) => {
	cookies.set(COOKIE, '', { path: '/', httpOnly: true, sameSite: 'lax', secure: true, maxAge: 0 });
	return json({ ok: true });
};

export const GET: RequestHandler = ({ cookies }) => {
	cookies.set(COOKIE, '', { path: '/', httpOnly: true, sameSite: 'lax', secure: true, maxAge: 0 });
	return new Response(
		'<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0;url=/portal/login"></head><body>Cerrando sesión...</body></html>',
		{ status: 200, headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' } }
	);
};
