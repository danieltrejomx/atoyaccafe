import { COOKIE } from '$lib/server/auth';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ cookies }) => {
	cookies.set(COOKIE, '', { path: '/', httpOnly: true, sameSite: 'lax', secure: true, maxAge: 0 });
	return new Response(null, {
		status: 302,
		headers: {
			'Location': '/portal/login',
			'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`
		}
	});
};
