UPDATE `productos` SET `activo`=1, `nombre`='Ensalada sencilla', `precio`=70, `descripcion`='Lechuga y espinaca, zanahoria, pepino, jitomate cherry, arándanos, nuez, crutones, parmesano y semillas de girasol.' WHERE `id`=1;
--> statement-breakpoint
UPDATE `productos` SET `activo`=1, `precio`=95, `descripcion`='La sencilla + una lata de atún.' WHERE `id`=3;
--> statement-breakpoint
UPDATE `productos` SET `activo`=1, `nombre`='Ensalada de bistec', `precio`=110, `descripcion`='La sencilla + bistec de res (120 g).' WHERE `id`=5;
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='La sencilla + pollo (120 g).' WHERE `id`=4;
--> statement-breakpoint
DELETE FROM `opciones` WHERE `producto_id`=(SELECT `id` FROM `productos` WHERE `nombre`='Huevos al gusto');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Preparación','Revueltos',0,'unica',1 FROM `productos` WHERE `nombre`='Huevos al gusto';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Preparación','A la mexicana',0,'unica',0 FROM `productos` WHERE `nombre`='Huevos al gusto';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Preparación','Rancheros',0,'unica',0 FROM `productos` WHERE `nombre`='Huevos al gusto';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Extra','Jamón',15,'multiple',0 FROM `productos` WHERE `nombre`='Huevos al gusto';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Extra','Tocino',15,'multiple',0 FROM `productos` WHERE `nombre`='Huevos al gusto';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='2 piezas, con frijoles y pico de gallo.' WHERE `nombre`='Huevos al gusto';
--> statement-breakpoint
DELETE FROM `opciones` WHERE `grupo`='Tortilla' AND `producto_id` IN (SELECT `id` FROM `productos` WHERE `categoria`='Quesadillas');
--> statement-breakpoint
DELETE FROM `opciones` WHERE `producto_id` IN (SELECT `id` FROM `productos` WHERE `nombre` IN ('Desayuno Atoyac','Desayuno Quesadillas'));
--> statement-breakpoint
UPDATE `productos` SET `precio`=109, `descripcion`='Huevos al gusto + pan de dulce o hot cakes + café. Hasta las 12:00.' WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
UPDATE `productos` SET `precio`=109, `descripcion`='3 quesadillas de queso + pan de dulce o hot cakes + café. Hasta las 12:00.' WHERE `nombre`='Desayuno Quesadillas';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','Revueltos',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','A la mexicana',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','Rancheros',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Para acompañar','Pan de dulce',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Para acompañar','2 hot cakes',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Americano',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','De olla',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Para acompañar','Pan de dulce',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Quesadillas';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Para acompañar','2 hot cakes',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Quesadillas';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Americano',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Quesadillas';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','De olla',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Quesadillas';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Chilaquiles con pollo + pan de dulce o hot cakes + café. Hasta las 12:00.' WHERE `nombre`='Desayuno Chilaquiles';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='3 quesadillas de pollo + agua fresca + gelatina. Desde las 12:00.' WHERE `nombre`='Comida Quesadillas';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Chilaquiles con pollo + agua fresca + gelatina. Desde las 12:00.' WHERE `nombre`='Comida Chilaquiles';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Sándwich de pavo + agua fresca + gelatina. Desde las 12:00.' WHERE `nombre`='Comida Sándwich';
--> statement-breakpoint
UPDATE `productos` SET `activo`=0 WHERE `nombre`='Comida Ensalada';
--> statement-breakpoint
UPDATE `productos` SET `precio`=35, `descripcion`='De temporada.' WHERE `nombre`='Ponche';
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Coca-Cola', `precio`=35, `descripcion`='355 ml. Regular.' WHERE `nombre`='Coca-Cola 235ml';
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Matcha frío', `descripcion`='Matcha, leche y hielo.' WHERE `nombre`='Matcha latte frío';
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Tizana fría','Infusión con hielo.','Bebidas frías',60,'/img/dishes/tizana.png?v=3',1,10);
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Agua de horchata', `descripcion`='500 ml.' WHERE `nombre`='Agua de horchata 500 ml';
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Agua de jamaica', `descripcion`='500 ml. Light.' WHERE `nombre`='Agua de jamaica 500 ml';
--> statement-breakpoint
UPDATE `productos` SET `activo`=0 WHERE `nombre` IN ('5 mini donas de canela','Cheesecake','Tisana 500 ml','Café + 5 mini donas','Botella de agua 500 ml','Cerveza 355 ml');
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Por rebanada. Cheesecake, zanahoria, plátano y otros: ¡pregunta por el de hoy!' WHERE `id`=17;
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Orden de 2, con pollo (120 g) y tocino, con pico de gallo.' WHERE `id`=10;
