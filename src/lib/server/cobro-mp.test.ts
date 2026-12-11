import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from './env';
import { cancelarCobro, consultarCobro, iniciarCobro } from './cobro-mp';

const respuesta = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
	env.mpToken = '';
	env.mpTerminal = '';
});

describe('con credenciales (fetch simulado)', () => {
	it('crea el payment intent en la terminal con monto en centavos, referencia y token de env', async () => {
		env.mpToken = 'tok-prueba';
		env.mpTerminal = 'TERM-1';
		const f = vi.fn().mockResolvedValue(respuesta({ id: 'PI1', state: 'OPEN' }));
		vi.stubGlobal('fetch', f);
		const c = await iniciarCobro(7, 135);
		expect(c).toEqual({ ordenId: 'PI1', estado: 'pendiente', pedidoId: 7 });
		const [url, init] = f.mock.calls[0];
		expect(url).toBe('https://api.mercadopago.com/point/integration-api/devices/TERM-1/payment-intents');
		expect(init.headers.Authorization).toBe('Bearer tok-prueba');
		expect(init.headers['X-Idempotency-Key']).toMatch(/^atoyac_/);
		expect(JSON.parse(init.body)).toEqual({ amount: 13500, additional_info: { external_reference: '7' } });
	});

	it.each([
		['FINISHED', 'aprobado'],
		['CONFIRMED', 'aprobado'],
		['CANCELED', 'cancelado'],
		['EXPIRED', 'cancelado'],
		['ABANDONED', 'cancelado'],
		['ERROR', 'rechazado'],
		['OPEN', 'pendiente'],
		['ON_TERMINAL', 'pendiente']
	])('estado MP %s -> %s', async (state, esperado) => {
		env.mpToken = 'x';
		env.mpTerminal = 'y';
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta({ id: 'O', state, additional_info: { external_reference: '3' } })));
		expect(await consultarCobro('O')).toEqual({ ordenId: 'O', estado: esperado, pedidoId: 3 });
	});

	it('un error de MP es 502 sin detalles técnicos para el cliente', async () => {
		env.mpToken = 'x';
		env.mpTerminal = 'y';
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta({ message: 'boom' }, 400)));
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await expect(iniciarCobro(1, 10)).rejects.toMatchObject({ status: 502 });
	});

	it('cancelar hace DELETE del payment intent; 409 (ya en la terminal) no es error', async () => {
		env.mpToken = 'x';
		env.mpTerminal = 'y';
		const f = vi.fn().mockResolvedValue(new Response(null, { status: 409 }));
		vi.stubGlobal('fetch', f);
		await cancelarCobro('O');
		const [url, init] = f.mock.calls[0];
		expect(url).toBe('https://api.mercadopago.com/point/integration-api/devices/y/payment-intents/O');
		expect(init.method).toBe('DELETE');
	});
});

describe('sin credenciales (modo simulado)', () => {
	it('no llama a fetch y aprueba a los 4 s', async () => {
		const f = vi.fn();
		vi.stubGlobal('fetch', f);
		vi.useFakeTimers({ toFake: ['Date'] });
		const c = await iniciarCobro(9, 50);
		expect((await consultarCobro(c.ordenId)).estado).toBe('pendiente');
		vi.setSystemTime(Date.now() + 5000);
		expect(await consultarCobro(c.ordenId)).toMatchObject({ estado: 'aprobado', pedidoId: 9 });
		expect(f).not.toHaveBeenCalled();
	});

	it('cancelar marca la orden como cancelada', async () => {
		const c = await iniciarCobro(10, 50);
		await cancelarCobro(c.ordenId);
		expect((await consultarCobro(c.ordenId)).estado).toBe('cancelado');
	});
});
