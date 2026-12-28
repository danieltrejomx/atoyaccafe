UPDATE `productos` SET `nombre`='Desayuno Huevos al gusto',`descripcion`='Huevos al gusto + pan de dulce o hot cakes + café. Hasta las 12:00.',`foto`='/img/dishes/desayuno-huevos.jpg',`orden`=1 WHERE `nombre`='Desayuno Atoyac';
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) SELECT 'Desayuno Atoyac','2 quesadillas de queso sobre nopal asado sin aceite, huevos al gusto y frijoles + café. Con tortillas. Hasta las 12:00.','Paquetes',138,'/img/dishes/desayuno-atoyac.jpg',1,4 WHERE NOT EXISTS (SELECT 1 FROM `productos` WHERE `nombre`='Desayuno Atoyac');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','Revueltos',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Atoyac' AND o.grupo='Huevos' AND o.nombre='Revueltos');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','A la mexicana',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Atoyac' AND o.grupo='Huevos' AND o.nombre='A la mexicana');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Huevos','Rancheros',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Atoyac' AND o.grupo='Huevos' AND o.nombre='Rancheros');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','Americano',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Atoyac' AND o.grupo='Café' AND o.nombre='Americano');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Café','De olla',0,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Atoyac' AND o.grupo='Café' AND o.nombre='De olla');
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='3 quesadillas de queso + pan de dulce o hot cakes + café. Con pollo o bistec +$15. Hasta las 12:00.',`orden`=2 WHERE `nombre`='Desayuno Quesadillas';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Quesadillas','Solo queso',0,'unica',1 FROM `productos` WHERE `nombre`='Desayuno Quesadillas' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Quesadillas' AND o.grupo='Quesadillas' AND o.nombre='Solo queso');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Quesadillas','Con pollo',15,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Quesadillas' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Quesadillas' AND o.grupo='Quesadillas' AND o.nombre='Con pollo');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Quesadillas','Con bistec',15,'unica',0 FROM `productos` WHERE `nombre`='Desayuno Quesadillas' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Desayuno Quesadillas' AND o.grupo='Quesadillas' AND o.nombre='Con bistec');
--> statement-breakpoint
UPDATE `productos` SET `orden`=3 WHERE `nombre`='Desayuno Chilaquiles';
--> statement-breakpoint
UPDATE `productos` SET `foto`='/img/dishes/comida-sandwich.jpg',`orden`=5 WHERE `nombre`='Comida Sándwich';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='3 quesadillas de queso con ensalada al lado + agua fresca + gelatina. Con pollo o res +$15. Desde las 12:00.',`orden`=6 WHERE `nombre`='Comida Quesadillas';
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Quesadillas','Solo queso',0,'unica',1 FROM `productos` WHERE `nombre`='Comida Quesadillas' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Quesadillas' AND o.grupo='Quesadillas' AND o.nombre='Solo queso');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Quesadillas','Con pollo',15,'unica',0 FROM `productos` WHERE `nombre`='Comida Quesadillas' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Quesadillas' AND o.grupo='Quesadillas' AND o.nombre='Con pollo');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Quesadillas','Con res',15,'unica',0 FROM `productos` WHERE `nombre`='Comida Quesadillas' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Quesadillas' AND o.grupo='Quesadillas' AND o.nombre='Con res');
--> statement-breakpoint
UPDATE `productos` SET `activo`=0 WHERE `nombre`='Comida Chilaquiles';
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) SELECT 'Comida Pechuga asada','Pechuga asada con frijoles, ensalada y tortillas + agua fresca + gelatina. De res +$15. Desde las 12:00.','Paquetes',115,'/img/dishes/comida-pechuga.jpg',1,7 WHERE NOT EXISTS (SELECT 1 FROM `productos` WHERE `nombre`='Comida Pechuga asada');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Carne','Pollo',0,'unica',1 FROM `productos` WHERE `nombre`='Comida Pechuga asada' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Pechuga asada' AND o.grupo='Carne' AND o.nombre='Pollo');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Carne','Res',15,'unica',0 FROM `productos` WHERE `nombre`='Comida Pechuga asada' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Pechuga asada' AND o.grupo='Carne' AND o.nombre='Res');
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) SELECT 'Comida Atoyac','150 g de fajitas de pollo o res, nopal asado en tiras, frijoles, ensalada, papas saladas y tortillas + agua fresca + gelatina. Desde las 12:00.','Paquetes',149,'/img/dishes/comida-atoyac.jpg',1,8 WHERE NOT EXISTS (SELECT 1 FROM `productos` WHERE `nombre`='Comida Atoyac');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Fajitas','Pollo',0,'unica',1 FROM `productos` WHERE `nombre`='Comida Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Atoyac' AND o.grupo='Fajitas' AND o.nombre='Pollo');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Fajitas','Res',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Atoyac' AND o.grupo='Fajitas' AND o.nombre='Res');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Horchata',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Pechuga asada' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Pechuga asada' AND o.grupo='Agua' AND o.nombre='Horchata');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Jamaica',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Pechuga asada' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Pechuga asada' AND o.grupo='Agua' AND o.nombre='Jamaica');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Horchata',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Atoyac' AND o.grupo='Agua' AND o.nombre='Horchata');
--> statement-breakpoint
INSERT INTO `opciones` (`producto_id`,`grupo`,`nombre`,`precio_extra`,`tipo`,`por_defecto`) SELECT `id`,'Agua','Jamaica',0,'unica',0 FROM `productos` WHERE `nombre`='Comida Atoyac' AND NOT EXISTS (SELECT 1 FROM `opciones` o JOIN `productos` p ON p.id=o.producto_id WHERE p.nombre='Comida Atoyac' AND o.grupo='Agua' AND o.nombre='Jamaica');
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) SELECT 'Pechuga asada','Pollo (120 g) con frijoles, ensalada de lechuga con 3 rodajas de jitomate y tortillas.','Asados',95,'/img/dishes/asados.jpg',1,1 WHERE NOT EXISTS (SELECT 1 FROM `productos` WHERE `nombre`='Pechuga asada');
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) SELECT 'Carne asada','Res (120 g) con frijoles, ensalada de lechuga con 3 rodajas de jitomate y tortillas.','Asados',110,'/img/dishes/asados.jpg',1,2 WHERE NOT EXISTS (SELECT 1 FROM `productos` WHERE `nombre`='Carne asada');
--> statement-breakpoint
INSERT INTO `productos` (`nombre`,`descripcion`,`categoria`,`precio`,`foto`,`activo`,`orden`) SELECT 'Pan de dulce','Por pieza. ¡Pregunta por el de hoy!','Postres',25,'',1,2 WHERE NOT EXISTS (SELECT 1 FROM `productos` WHERE `nombre`='Pan de dulce');
--> statement-breakpoint
UPDATE `productos` SET `foto`=NULL WHERE `nombre`='Pan de dulce' AND `foto`='';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Por pieza. ¡Pregunta por la de hoy!' WHERE `nombre`='Galleta del día';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Por rebanada. Cheesecake, zanahoria, plátano y otros.' WHERE `nombre`='Pastel del día';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Orden de 3, tortilla de maíz y queso Oaxaca, con ensalada al lado.' WHERE `nombre`='Quesadillas de queso';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Las de queso + pollo (60 g). Orden de 3, con ensalada al lado.' WHERE `nombre`='Quesadillas de pollo';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Las de queso + bistec de res (60 g). Orden de 3, con ensalada al lado.' WHERE `nombre`='Quesadillas de bistec';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='(80 g) Con mayonesa, lechuga, pepino, jitomate, aros de cebolla, manchego, panela y aguacate. Jalapeños aparte. Con papas saladas o ensalada.',`foto`='/img/dishes/sandwich.jpg' WHERE `nombre`='Sándwich de jamón de pavo';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='(120 g) Con mayonesa, lechuga, pepino, jitomate, aros de cebolla, manchego, panela y aguacate. Jalapeños aparte. Con papas saladas o ensalada.',`foto`='/img/dishes/sandwich.jpg' WHERE `nombre`='Sándwich de pollo';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='(120 g) Con mayonesa, lechuga, pepino, jitomate, aros de cebolla, manchego, panela y aguacate. Jalapeños aparte. Con papas saladas o ensalada.',`foto`='/img/dishes/sandwich.jpg' WHERE `nombre`='Sándwich de bistec';
--> statement-breakpoint
UPDATE `opciones` SET `nombre`='Papas saladas' WHERE `nombre`='Papas fritas' AND `grupo`='Acompañamiento';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Los sencillos + pollo (120 g) y tocino. Orden de 2, con pico de gallo.' WHERE `nombre`='Molletes Atoyac';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='2 piezas, con frijoles y pico de gallo. Revueltos, a la mexicana o rancheros.' WHERE `nombre`='Huevos al gusto';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Con piloncillo y canela.' WHERE `nombre`='Café de olla';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Café americano.' WHERE `nombre`='Americano';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Espresso con leche.' WHERE `nombre`='Latte';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Matcha con leche.' WHERE `nombre`='Matcha latte';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Manzanilla o limón.' WHERE `nombre`='Té';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Espresso, leche y hielo.' WHERE `nombre`='Latte frío';
--> statement-breakpoint
UPDATE `productos` SET `descripcion`='Espresso, agua y hielo.' WHERE `nombre`='Americano frío';
--> statement-breakpoint
UPDATE `productos` SET `nombre`='Latte o matcha frío + galleta',`descripcion`='Latte frío o matcha frío, con galleta del día.' WHERE `nombre`='Bebida fría + galleta';
--> statement-breakpoint
UPDATE `opciones` SET `precio_extra`=0 WHERE `grupo`='Leche' AND `nombre`='Deslactosada';
--> statement-breakpoint
DELETE FROM `opciones` WHERE `grupo`='Leche' AND `nombre`='Soya';
--> statement-breakpoint
UPDATE `opciones` SET `por_defecto`=1 WHERE `grupo`='Leche' AND `nombre`='Entera' AND `producto_id`=(SELECT `id` FROM `productos` WHERE `nombre`='Latte frío');
