# Opción B: Joyería Darling

Diseño y Programación Web · Entrega: viernes 11 de diciembre de 2026. Tienda de joyería en colones costarricenses, sin backend, dependencias de ejecución ni pagos reales.

**Repositorio público de GitHub:** https://github.com/jdmorera01/Proyecto_Final_Josue_Morera

## Ejecutar

Descomprima el ZIP y abra la carpeta en VS Code. Con la extensión Live Server, abra [index.html](./index.html) con **Open with Live Server**. Alternativamente, con Python 3 instalado, ejecute desde esa carpeta:

```console
py -m http.server 8000 --bind 127.0.0.1
```

Abra http://127.0.0.1:8000/ en un navegador moderno. En macOS/Linux use `python3` en vez de `py`. No abra el HTML con doble clic: los módulos y el catálogo necesitan HTTP. Use siempre el mismo navegador, dirección y puerto para recuperar los datos locales.

## Estructura

- [index.html](./index.html): documento único, encabezado, navegación y diálogo.
- [css/estilos.css](./css/estilos.css): paleta, tipografía, tarjetas y diseño mobile-first con tres cortes (560, 900 y 1200 px).
- [js/app.js](./js/app.js): navegación, validación de formularios, mensajes y eventos.
- [js/vistas.js](./js/vistas.js): construcción de tarjetas, vistas y diálogos con nodos del DOM.
- [js/tienda.js](./js/tienda.js): carga, perfiles activos, inventario, carrito, pedidos y almacenamiento.
- [data/productos.json](./data/productos.json): catálogo inicial de 12 piezas en Áurea, Nácar y Jardín.
- [img/](./img/): imágenes locales de las piezas; no dependen de servicios externos.

## Agregar o modificar productos

En **Administración → Agregar producto**, ingrese nombre, precio, stock entero, colección, descripción y ruta de imagen (por ejemplo, `img/pieza-2.jpg`). Deje la oferta vacía o use un importe positivo inferior al precio habitual. Para una foto propia, primero cópiela a la carpeta de imágenes. **Editar** cambia precio, oferta o stock. Solo los productos agregados desde el panel se pueden eliminar.

Para distribuir una pieza inicial a todos los navegadores, añada un objeto al JSON con identificador único y los mismos ocho campos de las demás filas. Use un número para el stock y `null` para una pieza sin oferta. Los cambios del panel son locales y prevalecen sobre los valores iniciales; no reescriben el JSON.

## Prueba sugerida para validar la página web desarrollada

1. Cree dos perfiles desde **Mi perfil**. Con el primero, añada tres Medallones Sol; cambie al segundo para mostrar que su carrito está vacío.
2. Reduzca el stock del medallón a dos desde Administración. Vuelva al primer perfil y abra Carrito: aparece el aviso y quedan dos unidades.
3. Con los precios iniciales, el subtotal es ₡84 000, el ahorro ₡12 000 y el total ₡72 000. Pague, recargue y compare el historial de ambos perfiles. El pedido conserva sus propios precios y cantidades.
4. Para una modificación en vivo, cambie la oferta de otra pieza en Administración y compruebe el nuevo ahorro en Carrito. Para mostrar el código, abra [la lógica de tienda](./js/tienda.js):
   - `cambiarCantidad` bloquea incrementos sobre el stock; `ajustarCarrito` reduce o retira líneas cuando baja.
   - `resumen` calcula el ahorro como (precio habitual − precio efectivo) × cantidad por línea.
   - `pagar` comprueba stock, guarda número, fecha, líneas y total, descuenta inventario y vacía el carrito. `guardar` persiste el cambio completo bajo la clave `darling.tienda.v1`.

## Verificación manual y con ayuda de IA

Se ejecutaron pruebas automatizadas con Edge y Playwright contra un servidor HTTP local: compra, stock insuficiente, agotados, ahorro, carritos e historiales separados, recarga, altas/ediciones/bajas, validaciones, filtros simultáneos y recuperación ante fallo de carga. 
Se comprobaron las siete vistas a 400, 700, 1000 y 1440 px sin desbordamiento horizontal de página. El catálogo presenta una, dos, tres y cuatro columnas respectivamente. 
También se verificaron el foco en el primer error de perfil y cantidad, el catálogo vacío y el reintento tras un HTTP 503. Se revisó visualmente Inicio en los cuatro anchos.

## Extras

- **Detalle de colección (+7):** desde cualquier pieza, abra el enlace de su colección para leer la historia y ver sus productos actuales. Los accesos de Inicio siguen abriendo el catálogo filtrado.
- **Método de pago (+5):** Pagar abre una simulación. Use solo 4242 4242 4242 4242 y un vencimiento vigente en MM/AAAA. Un error no modifica el carrito ni el stock. No se guardan los campos de tarjeta.
- **Contacto (+3):** desde el pie de página, valide nombre, correo y consulta. Es una demostración local: no se envía ni almacena el mensaje.

**Declaración de uso de IA:** Utilicé IA como apoyo en la implementación de la tienda, la documentación y las pruebas. Las imágenes del catálogo también se generaron con IA para evitar posibles reclamos de derechos de autor, y aprovechando que se trata en este caso de un ejercicio académico.
Optimicé las estructuras condicionales a una línea gracias a una revisión de optimización de código que hice con codex.
También me permitió definir bien los try-catch utilizados en los js files.


