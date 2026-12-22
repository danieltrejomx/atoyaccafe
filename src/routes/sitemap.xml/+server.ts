import type { RequestHandler } from './$types';

/** Páginas públicas que Google debe conocer. */
const PAGINAS = ['/', '/menu', '/kiosco', '/delivery', '/facturacion', '/nosotros'];

export const GET: RequestHandler = ({ url }) =>
	new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGINAS.map((p) => `  <url><loc>${url.origin}${p}</loc></url>`).join('\n')}\n</urlset>\n`,
		{ headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } }
	);
