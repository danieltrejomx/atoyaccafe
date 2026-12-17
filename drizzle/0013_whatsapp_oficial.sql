CREATE TABLE IF NOT EXISTS `wa_chats` (
	`telefono` text PRIMARY KEY NOT NULL,
	`nombre` text,
	`no_leidos` integer DEFAULT 0 NOT NULL,
	`espera_correo` integer DEFAULT false NOT NULL,
	`correo_ticket` text,
	`ultimo_entrante` integer,
	`actualizado_en` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `wa_mensajes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`wamid` text,
	`telefono` text NOT NULL,
	`direccion` text NOT NULL,
	`texto` text NOT NULL,
	`estado` text,
	`error` text,
	`pedido_id` integer,
	`usuario` text,
	`creado_en` integer NOT NULL,
	FOREIGN KEY (`pedido_id`) REFERENCES `pedidos`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `wa_mensajes_wamid_unique` ON `wa_mensajes` (`wamid`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `wa_mensajes_telefono` ON `wa_mensajes` (`telefono`,`creado_en`);
