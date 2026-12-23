// Tipos del cierre de turno (los usa el servidor y la pantalla de cierre).

export interface ResumenTurno {
	turnoId: number;
	nombre: string;
	fecha: string;
	abiertoEn: number;
	fondoInicial: number;
	efectivo: number;
	tarjeta: number;
	ingresos: number;
	gastos: number;
	detalleGastos: { concepto: string; monto: number }[];
	/** Propinas de los pedidos que cobró este turno (bruto y menos 2.5% de terminal). */
	propinas: number;
	propinasNetas: number;
	/** Efectivo que debería haber en caja al cerrar, ya sin propinas. */
	esperado: number;
}

export interface CierreTurno extends ResumenTurno {
	cerradoEn: number;
	efectivoContado: number;
	sobrante: number;
	entregaA: string;
	montoEntrega: number;
	cajaCierre: number;
	cerroPor: string;
}

