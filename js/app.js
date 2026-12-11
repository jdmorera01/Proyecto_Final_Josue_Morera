/*
    Pasos de la lógica:
    1. Al iniciar, cargar el catálogo base desde el JSON y recuperar de localStorage
       los cambios de inventario, el perfil activo y los carritos y pedidos de cada cliente.
    2. Leer la ruta de la URL (por ejemplo, #detalle?id=1) y dibujar esa vista en <main>.
       Los filtros cambian las piezas visibles sin modificar el catálogo.
    3. Atender los clics y envíos de formularios con eventos delegados. Si un campo no cumple
       su regla, mostrar el error junto al campo y detener la operación antes de guardar.
    4. Al agregar una pieza al carrito del perfil activo, comprobar la cantidad disponible.
       Si el stock bajó, ajustar las unidades al abrir el carrito y avisar del cambio.
    5. Al confirmar el pago simulado, volver a comprobar el stock. Si alcanza, guardar el pedido
       con los precios de compra, descontar las unidades y vaciar solo el carrito de ese perfil.
*/

import { 
    vistas, 
    perfiles, 
    formularioPago, 
    formularioProducto, 
    colecciones, 
    seccion, 
    ruta, 
    errorCarga 
} from './vistas.js';

import {
    estado,
    cargar,
    restaurar,
    guardar,
    producto,
    cliente,
    cambiarCantidad,
    ajustarCarrito,
    pagar
} from './tienda.js';

// querySelector devuelve el primer elemento que coincide con el selector CSS recibido.
const seleccionar = (selector) => document.querySelector(selector);
const contenido = seleccionar('#contenido'), modal = seleccionar('#modal');

// Escribe un mensaje general como texto; una cadena vacía limpia el aviso anterior.
const aviso = (texto) => {
    seleccionar('#aviso').textContent = texto || '';
};

// Recorre todos los errores, enfoca el primer campo inválido y devuelve true si se puede continuar.
// Object.entries convierte el objeto de errores en pares [nombre del campo, mensaje].
function validarCampos(form, errores) {
    for (const [nombre, mensaje] of Object.entries(errores)) mostrarError(form, nombre, mensaje);
    const invalido = form.querySelector('[aria-invalid=true]');
    invalido?.focus();
    return !invalido;
}

// Actualiza el encabezado y reemplaza solo el contenido de main. El contador suma unidades, no productos distintos.
function render() {
    const key = seccion();

    // Object.values obtiene las cantidades y reduce las suma desde cero; sin cliente se usa un objeto vacío.
    seleccionar('#contador').textContent = Object.values(cliente()?.carrito ?? {}).reduce((a, b) => a + b, 0);
    seleccionar('#perfil').textContent = cliente()?.nombre || 'Mi perfil';
    document
        .querySelectorAll('nav a')
        .forEach((a) => a.setAttribute('aria-current', a.hash === '#' + key ? 'page' : 'false'));
    // replaceChildren instala los nodos de la vista. Una ruta desconocida muestra Inicio.
    contenido.replaceChildren(Object.hasOwn(vistas, key) ? vistas[key]() : vistas.inicio());
}

// Antes de dibujar el carrito, compara sus cantidades con el inventario actual: otro pedido pudo reducir el stock.
async function navegar() {
    aviso('');
    if (
        seccion() === 'carrito' &&
        cliente() &&
        Object.entries(cliente().carrito).some(([id, n]) => n > (producto(id)?.stock ?? 0))
    )
        aviso(
            await guardar(() =>
                cliente() && ajustarCarrito(cliente()) ? 'Ajustamos las cantidades al stock disponible.' : ''
            )
        );
    render();
}

// Asocia el estado accesible del campo con su mensaje visible; un mensaje vacío retira el error.
function mostrarError(formulario, nombre, mensaje) {
    const campo = formulario.elements[nombre];

    campo.setAttribute('aria-invalid', String(Boolean(mensaje)));
    formulario.querySelector('#err-' + nombre).textContent = mensaje;
}

// f es el formulario y d contiene sus valores. Cada regla devuelve un mensaje o '' si el dato es válido.
// trim elimina espacios en los extremos; validity.valid consulta las restricciones HTML del correo.
function erroresContacto(f, d) {
    return {
        nombre: d.nombre.trim().length >= 2 ? '' : 'Ingrese al menos dos caracteres.',
        correo: f.elements.correo.validity.valid ? '' : 'Ingrese un correo válido.',
        mensaje: d.mensaje.trim().length >= 10 ? '' : 'Escriba al menos diez caracteres.'
    };
}

// Acepta únicamente la tarjeta de prueba y un vencimiento en el mes actual o posterior.
// exec extrae mes y año; convertir ambos a meses permite comparar fechas sin depender del día.
function erroresPago(f, d) {
    const fecha = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(d.vence);
    const hoy = new Date();
    const vigente = fecha && Number(fecha[2]) * 12 + Number(fecha[1]) >= hoy.getFullYear() * 12 + hoy.getMonth() + 1;

    return {
        tarjeta: /^(4242 ){3}4242$|^4242424242424242$/.test(d.tarjeta) ? '' : 'Use el número de prueba indicado.',
        vence: vigente ? '' : 'Ingrese un mes vigente con formato MM/AAAA.'
    };
}

// Valida importes y stock tanto al crear como al editar; una oferta vacía se representa con null.
// Al crear, Object.assign agrega las reglas de los campos que no aparecen en la edición.
function erroresProducto(f, d) {
    const id = f.dataset.id,
        precio = Number(d.precio),
        oferta = d.precioOferta === '' ? null : Number(d.precioOferta),
        stock = Number(d.stock);
    const errores = {
        precio: !(precio > 0) || !f.elements.precio.validity.valid ? 'Ingrese un precio positivo en colones.' : '',
        precioOferta:
            !f.elements.precioOferta.validity.valid || (oferta !== null && !(oferta > 0 && oferta < precio))
                ? 'La oferta debe ser positiva y menor al precio.'
                : '',
        stock:
            d.stock === '' || !Number.isSafeInteger(stock) || stock < 0 ? 'Ingrese un entero de cero en adelante.' : ''
    };

    if (!id)
        Object.assign(errores, {
            nombre: d.nombre.trim() ? '' : 'Ingrese el nombre.',
            descripcion: d.descripcion.trim() ? '' : 'Describa la pieza.',
            coleccion: colecciones().includes(d.coleccion) ? '' : 'Elija una colección.',
            imagen: /^(https?:\/\/[^\s]+|(?:\.\/)?[\w/-]+[\w.-]*\.(?:jpe?g|png|webp|avif|gif))$/i.test(d.imagen.trim())
                ? ''
                : 'Ingrese una ruta de imagen local o una URL HTTP(S).'
        });
    return errores;
}

// Lee el producto de la ruta y exige una cantidad entera entre uno y su stock actual.
// El límite acumulado del carrito se comprueba nuevamente al ejecutar cambiarCantidad.
function erroresCantidad(f, d) {
    const p = producto(ruta().get('id')),
        cantidad = Number(d.cantidad);

    return {
        cantidad:
            Number.isSafeInteger(cantidad) && cantidad >= 1 && cantidad <= p.stock
                ? ''
                : 'Elija entre 1 y ' + p.stock + ' unidades.'
    };
}

// Valida el nombre al crear o renombrar. some detecta duplicados sin distinguir mayúsculas.
// Al renombrar se excluye el propio perfil para permitir conservar su nombre.
function erroresPerfil(f, d) {
    const nuevo = f.id === 'crear',
        clave = nuevo ? 'nombreNuevo' : 'nombreActual',
        nombre = d[clave].trim();
    let mensaje = '';

    if (nombre.length < 3 || nombre.length > 30) mensaje = 'Use entre 3 y 30 caracteres.';
    else if (
        estado.clientes.some(
            (c) => (nuevo || c.id !== estado.activo) && c.nombre.toLocaleLowerCase() === nombre.toLocaleLowerCase()
        )
    )
        mensaje = 'Ya existe un perfil con ese nombre.';
    return { [clave]: mensaje };
}

// Relaciona el id de cada formulario con su función de validación, sin ejecutarla todavía.
const reglas = {
    crear: erroresPerfil,
    renombrar: erroresPerfil,
    producto: erroresProducto,
    contacto: erroresContacto,
    pago: erroresPago,
    agregar: erroresCantidad
};

// Al salir se valida el campo; al escribir solo se actualizan errores ya visibles.
function revisarCampo(evento) {
    const campo = evento.target,
        f = campo.form;

    if (!f || !reglas[f.id] || !campo.name) return;
    // FormData recoge los campos con name; fromEntries los convierte en un objeto de valores.
    const errores = reglas[f.id](f, Object.fromEntries(new FormData(f)));

    for (const [nombre, mensaje] of Object.entries(errores)) {
        const control = f.elements[nombre];

        if ((evento.type === 'focusout' && control === campo) || control.getAttribute('aria-invalid') === 'true')
            mostrarError(f, nombre, mensaje);
    }
}

// Confirma solo la validación local: reset limpia los valores y removeAttribute retira los estados accesibles.
function confirmarConsulta(f) {
    aviso('Consulta validada. No se envió ningún mensaje.');
    f.reset();
    f.querySelectorAll('[aria-invalid]').forEach((c) => c.removeAttribute('aria-invalid'));
}

// Guarda el pago solo si sigue activo el perfil que abrió el diálogo; después muestra el resultado.
// guardar relee el estado persistido antes de ejecutar la operación; await espera a que termine.
async function confirmarPago(f) {
    const mensaje = await guardar(() =>
        estado.activo === f.dataset.cliente ? pagar() : 'El perfil cambió. Revise el carrito.'
    );

    modal.close();
    aviso(mensaje);
    render();
}

// Solicita un perfil si falta; de lo contrario convierte la cantidad y delega los límites de stock en la tienda.
// Conserva el id activo para detectar si otra pestaña cambió de perfil antes del guardado.
async function agregarPieza(f, d) {
    if (!cliente()) {
        perfiles();
        return;
    }
    const id = ruta().get('id'),
        activo = estado.activo;

    aviso(
        await guardar(() =>
            estado.activo === activo ? cambiarCantidad(id, Number(d.cantidad)) : 'El perfil cambió. Revise el carrito.'
        )
    );
    render();
}

// Crea un cliente con carrito e historial vacíos o cambia el nombre del cliente existente.
// Revalida dentro del guardado para detectar duplicados o cambios de perfil ocurridos en otra pestaña.
async function guardarPerfil(f, d) {
    const nuevo = f.id === 'crear',
        key = nuevo ? 'nombreNuevo' : 'nombreActual',
        nombre = d[key].trim(),
        id = estado.activo;
    const m = await guardar(() => {
        if (!nuevo && id !== estado.activo) return 'El perfil cambió. Revise la selección.';
        const error = erroresPerfil(f, d)[key];

        if (error) return error;
        if (nuevo) {
            estado.activo = crypto.randomUUID();
            estado.clientes.push({ id: estado.activo, nombre, carrito: {}, pedidos: [] });
        } else {
            const c = estado.clientes.find((x) => x.id === id);

            if (!c) return 'El perfil ya no existe.';
            c.nombre = nombre;
        }
    });

    if (m) {
        validarCampos(f, { [key]: m });
        return;
    }
    modal.close();
    await navegar();
    return;
}

// Edita precio, oferta y stock mediante cambios locales, o agrega una pieza con un UUID único.
// La expansión ... conserva propiedades previas; el archivo JSON original no se modifica.
async function guardarProducto(f, d) {
    const id = f.dataset.id,
        precio = Number(d.precio),
        oferta = d.precioOferta === '' ? null : Number(d.precioOferta),
        stock = Number(d.stock);
    const msg = await guardar(() => {
        const cambios = { precio, precioOferta: oferta, stock };

        if (id) {
            if (!producto(id)) return 'La pieza ya no existe.';
            estado.cambios[id] = { ...estado.cambios[id], ...cambios };
        } else
            estado.nuevos.push({
                id: crypto.randomUUID(),
                nombre: d.nombre.trim(),
                descripcion: d.descripcion.trim(),
                coleccion: d.coleccion,
                imagen: d.imagen.trim(),
                ...cambios
            });
        return 'Producto guardado.';
    });

    modal.close();
    aviso(msg);
    render();
}

// Asocia cada formulario con la operación que se ejecuta únicamente después de validar sus campos.
const accionesFormulario = {
    crear: guardarPerfil,
    renombrar: guardarPerfil,
    producto: guardarProducto,
    contacto: confirmarConsulta,
    pago: confirmarPago,
    agregar: agregarPieza
};

// Intercepta el submit para evitar recargar la página; lee, valida y ejecuta la acción correspondiente.
async function enviar(evento) {
    evento.preventDefault();
    const form = evento.target;

    if (!reglas[form.id]) return;
    const datos = Object.fromEntries(new FormData(form));

    if (validarCampos(form, reglas[form.id](form, datos))) await accionesFormulario[form.id](form, datos);
}

// Delegación: data-accion indica qué hacer y data-id sobre qué pieza. Así funcionan también los botones recién dibujados.
async function click(e) {
    // closest encuentra el botón incluso si se hizo clic sobre un elemento dentro de él.
    const b = e.target.closest('[data-accion]');

    if (!b) return;
    const { accion, id } = b.dataset;

    if (accion === 'pagar') {
        formularioPago();
        return;
    }
    if (accion === 'perfiles') {
        perfiles();
        return;
    }
    if (accion === 'nuevo' || accion === 'editar') {
        formularioProducto(producto(id));
        return;
    }
    if (accion === 'eliminarPerfil' && !confirm('¿Eliminar este perfil, su carrito y sus pedidos?')) return;
    if (accion === 'borrar' && !confirm('¿Eliminar esta pieza del catálogo?')) return;
    const activo = estado.activo;
    const mensaje = await guardar(() => {
        if (accion === 'borrar' && estado.nuevos.some((p) => p.id === id)) {
            // filter construye un arreglo sin la pieza eliminada; delete quita sus modificaciones locales.
            estado.nuevos = estado.nuevos.filter((p) => p.id !== id);
            delete estado.cambios[id];
            return 'Producto eliminado.';
        }
        if (activo !== estado.activo) return 'El perfil cambió. Revise la selección.';
        if (accion === 'eliminarPerfil') {
            estado.clientes = estado.clientes.filter((c) => c.id !== activo);
            estado.activo = '';
            return 'Perfil eliminado.';
        }

        if (accion === 'quitar' && cliente()) {
            delete cliente().carrito[id];
            return 'Pieza eliminada del carrito.';
        }
        if (accion === 'mas' || accion === 'menos') return cambiarCantidad(id, accion === 'mas' ? 1 : -1);
    });
    if (modal.open) modal.close();
    aviso(mensaje);
    render();
}

// Arranca la aplicación: carga datos, dibuja la vista inicial y registra los eventos una sola vez.
// Si la carga falla, catch muestra el error con un botón para recargar e intentar de nuevo.
async function iniciar() {
    try {
        const mensaje = await cargar();

        await navegar();
        if (mensaje) aviso(mensaje);
    } catch (error) {
        contenido.replaceChildren(errorCarga(error.message));
        seleccionar('#reintentar').addEventListener('click', () => location.reload());
        return;
    }
    seleccionar('#perfil').addEventListener('click', perfiles);
    seleccionar('#cerrar').addEventListener('click', () => modal.close());
    // Al cerrar se retiran los controles del diálogo para no dejar formularios inactivos en el DOM.
    modal.addEventListener('close', () => {
        if (!modal.open) seleccionar('#panel').replaceChildren();
    });
    document.addEventListener('focusout', revisarCampo);
    document.addEventListener('input', revisarCampo);
    document.addEventListener('submit', enviar);
    document.addEventListener('click', click);
    seleccionar('.skip').addEventListener('click', (e) => {
        e.preventDefault();
        contenido.focus();
    });
    // Serializa los filtros en la URL o guarda el perfil seleccionado y actualiza su vista.
    document.addEventListener('change', async (e) => {
        if (e.target.closest('#filtros'))
            location.hash = 'catalogo?' + new URLSearchParams(new FormData(seleccionar('#filtros')));
        if (e.target.id === 'selector') {
            const id = e.target.value;

            await guardar(() => {
                estado.activo = id;
            });
            modal.close();
            await navegar();
        }
    });
    // Responde a enlaces internos y al historial del navegador; vuelve al inicio de la vista.
    window.addEventListener('hashchange', async () => {
        await navegar();
        window.scrollTo(0, 0);
    });
    // Si otra pestaña guarda cambios, releemos el estado y cerramos cualquier formulario que haya quedado desactualizado.
    window.addEventListener('storage', async (e) => {
        if (e.key === 'darling.tienda.v1') {
            restaurar();
            if (modal.open) modal.close();
            await navegar();
        }
    });
}

iniciar();
