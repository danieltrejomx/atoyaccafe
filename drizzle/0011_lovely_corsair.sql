CREATE TABLE `revisiones` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fecha` text NOT NULL,
	`usuario_id` integer,
	`foto_refrigerador` text,
	`foto_charola` text,
	`foto_cafetera` text,
	`creado_en` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `revision_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`revision_id` integer NOT NULL,
	`insumo_id` integer NOT NULL,
	`stock_sistema` real NOT NULL,
	`stock_fisico` real NOT NULL,
	FOREIGN KEY (`revision_id`) REFERENCES `revisiones`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`insumo_id`) REFERENCES `insumos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `revisiones_fecha` ON `revisiones` (`fecha`);
