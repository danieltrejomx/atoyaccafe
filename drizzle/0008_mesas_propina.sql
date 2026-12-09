CREATE TABLE IF NOT EXISTS `mesas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`numero` integer NOT NULL,
	`estado` text DEFAULT 'abierta' NOT NULL,
	`empleado_id` integer,
	`abierta_en` integer NOT NULL,
	`cerrada_en` integer,
	FOREIGN KEY (`empleado_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
ALTER TABLE `pedidos` ADD `propina` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `pedidos` ADD `mesa_id` integer REFERENCES mesas(id);
