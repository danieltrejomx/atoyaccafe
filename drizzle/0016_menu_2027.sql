UPDATE `productos` SET `nombre`='Sándwich de jamón de pavo', `categoria`='Sándwiches', `precio`=85, `descripcion`='Pan de caja tostado con manchego, panela, aguacate, verdura y jalapeños. Con papas o ensalada.' WHERE `id`=11;
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Sándwich de pollo', `categoria`='Sándwiches', `precio`=95, `descripcion`='Pan de caja tostado con manchego, panela, aguacate, verdura y jalapeños. Con papas o ensalada.' WHERE `id`=12;
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Sándwich de bistec', `categoria`='Sándwiches', `precio`=105, `descripcion`='Pan de caja tostado con manchego, panela, aguacate, verdura y jalapeños. Con papas o ensalada.' WHERE `id`=13;
--> statement-breakpoint
UPDATE `opciones` SET `nombre`='Blanco' WHERE `producto_id` IN (11,12,13) AND `grupo`='Pan' AND `nombre`='Normal';
--> statement-breakpoint
UPDATE `productos` SET `precio`=90 WHERE `id`=10;
--> statement-breakpoint
UPDATE `productos` SET `precio`=45 WHERE `id`=38;
--> statement-breakpoint
UPDATE `productos` SET `precio`=65 WHERE `id`=33;
--> statement-breakpoint
UPDATE `productos` SET `precio`=165 WHERE `id`=34;
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Galleta del día' WHERE `id`=15;
--> statement-breakpoint
UPDATE `productos` SET `activo`=0 WHERE `id` IN (1,2,3,5,19,30,31,32);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) VALUES (4,'Extra','Huevo duro (+$15)',15,'multiple',0);
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Desayuno Atoyac','2 huevos al gusto con nopal asado y frijoles, bolillo o tortillas, fruta del día y café al gusto. Hasta las 12:30.','Paquetes',119,'/img/dishes/huevos.jpg?v=2',1,1);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','Revueltos',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','Estrellados',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','A la mexicana',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Acompañar con','Bolillo',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Acompañar con','Tortillas',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Americano',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','De olla',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Latte',10,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Cappuccino',10,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Desayuno Chilaquiles','Chilaquiles verdes con pollo, pan de dulce o hot cakes, y café. Hasta las 12:30.','Paquetes',139,'/img/dishes/chilaquiles-pollo.jpg?v=2',1,2);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Para acompañar','Pan de dulce',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Chilaquiles' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Para acompañar','2 hot cakes',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Chilaquiles' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Americano',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Chilaquiles' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','De olla',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Chilaquiles' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Desayuno Quesadillas','3 quesadillas de queso, fruta del día chica y café. Hasta las 12:30.','Paquetes',105,NULL,1,3);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Americano',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Quesadillas' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','De olla',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Quesadillas' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Comida Quesadillas','3 quesadillas de pollo, agua fresca y gelatina. Desde la 1:00.','Paquetes',115,NULL,1,4);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Horchata',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Quesadillas' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Jamaica',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Quesadillas' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Comida Chilaquiles','Chilaquiles verdes con pollo, agua fresca y gelatina. Desde la 1:00.','Paquetes',115,'/img/dishes/chilaquiles-pollo.jpg?v=2',1,5);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Horchata',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Chilaquiles' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Jamaica',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Chilaquiles' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Comida Sándwich','Sándwich de jamón de pavo, agua fresca y gelatina. Desde la 1:00.','Paquetes',115,'/img/dishes/sandwiches.jpg',1,6);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Horchata',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Sándwich' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Jamaica',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Sándwich' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Comida Ensalada','Ensalada de pollo, agua fresca y gelatina. Desde la 1:00.','Paquetes',125,'/img/dishes/ensalada-pollo.jpg?v=2',1,7);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Aderezo','Ranch',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Ensalada' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Aderezo','Mil islas',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Ensalada' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Aderezo','César',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Ensalada' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Horchata',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Ensalada' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Jamaica',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Ensalada' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Quesadillas de queso','3 quesadillas con queso Oaxaca. Lechuga, crema y salsa aparte.','Quesadillas',75,NULL,1,1);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Tortilla','Maíz',0,'unica',0 FROM `productos` WHERE `nombre`='Quesadillas de queso' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Tortilla','Harina',0,'unica',0 FROM `productos` WHERE `nombre`='Quesadillas de queso' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Quesadillas de pollo','3 quesadillas con queso Oaxaca y pollo a la plancha.','Quesadillas',90,NULL,1,2);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Tortilla','Maíz',0,'unica',0 FROM `productos` WHERE `nombre`='Quesadillas de pollo' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Tortilla','Harina',0,'unica',0 FROM `productos` WHERE `nombre`='Quesadillas de pollo' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Quesadillas de bistec','3 quesadillas con queso Oaxaca y bistec.','Quesadillas',90,NULL,1,3);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Tortilla','Maíz',0,'unica',0 FROM `productos` WHERE `nombre`='Quesadillas de bistec' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Tortilla','Harina',0,'unica',0 FROM `productos` WHERE `nombre`='Quesadillas de bistec' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Latte frío','Espresso con leche fría y hielo.','Bebidas frías',60,'/img/dishes/latte.jpg?v=2',1,8);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Leche','Entera',0,'unica',0 FROM `productos` WHERE `nombre`='Latte frío' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Leche','Deslactosada',0,'unica',0 FROM `productos` WHERE `nombre`='Latte frío' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Leche','Almendra (+$10)',10,'unica',0 FROM `productos` WHERE `nombre`='Latte frío' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Americano frío','Espresso con agua fría y hielo.','Bebidas frías',50,'/img/dishes/americano.jpg?v=2',1,9);
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Té','Té caliente, con miel o azúcar.','Café caliente',35,NULL,1,9);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Sabor','Manzanilla',0,'unica',0 FROM `productos` WHERE `nombre`='Té' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Sabor','Limón',0,'unica',0 FROM `productos` WHERE `nombre`='Té' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Gelatina de sabor','Vaso de 125 ml.','Postres',20,NULL,1,5);
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Café + galleta','Café de olla, americano o ponche, con galleta del día.','Promos',55,'/img/dishes/galleta-chocolate.jpg?v=2',1,6);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Bebida','Café de olla',0,'unica',0 FROM `productos` WHERE `nombre`='Café + galleta' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Bebida','Americano',0,'unica',0 FROM `productos` WHERE `nombre`='Café + galleta' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Bebida','Ponche',0,'unica',0 FROM `productos` WHERE `nombre`='Café + galleta' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Latte o cappuccino + pastel','Con una rebanada de pastel del día.','Promos',105,'/img/dishes/promo-cappuccinos.jpg',1,7);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Bebida','Latte',0,'unica',0 FROM `productos` WHERE `nombre`='Latte o cappuccino + pastel' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Bebida','Cappuccino',0,'unica',0 FROM `productos` WHERE `nombre`='Latte o cappuccino + pastel' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) VALUES ('Bebida fría + galleta','Latte frío o matcha frío, con galleta del día.','Promos',75,NULL,1,8);
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Bebida','Latte frío',0,'unica',0 FROM `productos` WHERE `nombre`='Bebida fría + galleta' AND `activo`=1;
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Bebida','Matcha frío',0,'unica',0 FROM `productos` WHERE `nombre`='Bebida fría + galleta' AND `activo`=1;
