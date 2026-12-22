// Bandeja de WhatsApp heredada (herramienta interna con su propio Firebase). Solo para admin con sesión del portal.
import { redirect } from '@sveltejs/kit';
import html from '$lib/sitio/whatsapp.html?raw';
import type { RequestHandler } from './$types';

export const prerender = false;
export const GET: RequestHandler = ({ locals }) => {
	if (locals.usuario?.rol !== 'admin') redirect(303, '/portal/login?next=%2Fwhatsapp');
	return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'private, no-store' } });
};
