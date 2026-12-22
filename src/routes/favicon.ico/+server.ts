import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Los navegadores piden /favicon.ico aunque la página declare otro ícono.
export const GET: RequestHandler = () => redirect(301, '/img/logo.svg');
