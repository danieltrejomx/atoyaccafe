CREATE TABLE IF NOT EXISTS `contactos_wa` (
	`jid` text PRIMARY KEY NOT NULL,
	`nombre` text,
	`creado_en` integer NOT NULL,
	`ultimo_mensaje` integer NOT NULL
);
