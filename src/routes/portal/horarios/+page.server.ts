import { redirect } from '@sveltejs/kit';

// El horario ahora vive en Tareas.
export const load = () => redirect(301, '/portal/tareas');
