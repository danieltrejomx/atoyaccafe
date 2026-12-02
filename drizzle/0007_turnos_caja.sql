CREATE TABLE IF NOT EXISTS `turnos_caja` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`usuario_id` integer NOT NULL,
	`fecha` text NOT NULL,
	`caja_inicial` integer NOT NULL,
	`caja_cierre` integer,
	`abierto_en` integer NOT NULL,
	`cerrado_en` integer,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `turnos_caja_fecha` ON `turnos_caja` (`fecha`);
--> statement-breakpoint
ALTER TABLE `movimientos_caja` ADD COLUMN `turno_id` integer REFERENCES `turnos_caja`(`id`) ON DELETE set null;
