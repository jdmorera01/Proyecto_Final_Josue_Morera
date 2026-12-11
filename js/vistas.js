import { 
    base, 
    estado, 
    productos, 
    producto, 
    cliente, 
    precioActual, 
    resumen 
} from './tienda.js';

const moneda = (n) =>
    new Intl.NumberFormat('es-CR', {
        style: 'currency',
        currency: 'CRC',
        maximumFractionDigits: 2,
        minimumFractionDigits: 0
    }).format(n);

export const colecciones = () => [...new Set(base.map((p) => p.coleccion))];
// En #detalle?id=1, seccion() identifica la vista y ruta() permite leer el id de la pieza.
export const ruta = () => new URLSearchParams(location.hash.split('?')[1]);
export const seccion = () => location.hash.slice(1).split('?')[0] || 'inicio';

// Los hijos pueden ser nodos o texto. append trata las cadenas como texto, nunca como HTML.
function elemento(etiqueta, atributos = {}, ...hijos) {
    const nodo = document.createElement(etiqueta);

    for (const [nombre, valor] of Object.entries(atributos)) {
        if (valor !== false && valor != null) nodo.setAttribute(nombre, valor === true ? '' : valor);
    }
    nodo.append(...hijos);
    return nodo;
}

function grupo(...hijos) {
    const fragmento = document.createDocumentFragment();

    fragmento.append(...hijos);
    return fragmento;
}

const texto = (etiqueta, valor, clase) => {
    const nodo = elemento(etiqueta, { class: clase });

    nodo.textContent = valor;
    return nodo;
};

const enlace = (href, titulo, clase) => elemento('a', { href, class: clase }, titulo);

export function errorCarga(mensaje) {
    return grupo(
        texto('h1', 'No se pudo cargar la tienda'),
        texto('p', 'Compruebe el servidor local y el acceso al almacenamiento.'),
        elemento('p', { id: 'detalle-error' }, mensaje),
        elemento('button', { type: 'button', id: 'reintentar' }, 'Reintentar')
    );
}

const boton = (accion, titulo, id, atributos = {}) =>
    elemento('button', { type: 'button', 'data-accion': accion, 'data-id': id, ...atributos }, titulo);
const foto = (p) => elemento('img', { src: p.imagen, alt: p.nombre });
const detalleURL = (p) => '#detalle?id=' + encodeURIComponent(p.id);
const claveColeccion = (c) => '#catalogo?coleccion=' + encodeURIComponent(c);

function precio(p) {
    if (p.precioOferta === null) return moneda(p.precio);
    return grupo(texto('del', moneda(p.precio)), ' ', moneda(precioActual(p)));
}

function tarjetas(lista) {
    const grid = elemento('div', { class: 'grid' });

    for (const p of lista) {
        const imagen = elemento('div', { class: 'photo' }, foto(p));

        if (!p.stock) imagen.append(texto('span', 'Agotado'));
        else if (p.precioOferta !== null) imagen.append(texto('span', 'Oferta'));
        const ficha = elemento(
            'a',
            { class: 'card', href: detalleURL(p) },
            imagen,
            texto('small', p.coleccion),
            texto('h3', p.nombre),
            elemento('p', {}, precio(p))
        );

        grid.append(elemento('article', {}, ficha));
    }
    return grid;
}

function inicio() {
    const lista = productos();
    if (!lista.length)
        return grupo(texto('h1', 'Joyería Darling'), texto('p', 'Todavía no hay piezas en el catálogo.'));
    const intro = elemento(
        'div',
        { class: 'intro' },
        texto('small', 'Darling / Joyería de autor'),
        elemento('h1', {}, 'La luz en ', elemento('br'), texto('em', 'cada pieza.')),
        texto('p', 'Oro, perlas y destellos verdes. Descubra tres colecciones para llevar a su manera.'),
        elemento('a', { class: 'primary', href: '#catalogo' }, 'Explorar catálogo ', texto('span', '→'))
    );
    const portada = elemento(
        'a',
        { class: 'hero-photo', href: detalleURL(lista[0]) },
        foto(lista[0]),
        texto('span', lista[0].nombre + ' ↗')
    );

    return grupo(
        elemento('section', { class: 'hero' }, intro, portada),
        elemento(
            'div',
            { class: 'collections' },
            texto('small', 'Colecciones'),
            ...colecciones().map((c) => enlace(claveColeccion(c), c + ' ↗'))
        ),
        elemento(
            'section',
            {},
            elemento(
                'div',
                { class: 'heading' },
                texto('h2', 'Piezas destacadas'),
                enlace('#catalogo', 'Ver catálogo →')
            ),
            tarjetas([lista[1], lista[4], lista[10], lista[7]].filter(Boolean))
        )
    );
}

function selectorColeccion(inicial, valor = '') {
    const select = elemento('select', { name: 'coleccion' }, new Option(inicial, ''));

    for (const c of colecciones()) select.add(new Option(c, c));
    select.value = valor;
    return select;
}

function catalogo() {
    const filtros = ruta(),
        col = filtros.get('coleccion') || '';
    const lista = productos().filter(
        (p) =>
            (!col || p.coleccion === col) &&
            (!filtros.has('oferta') || p.precioOferta !== null) &&
            (!filtros.has('stock') || p.stock > 0)
    );
    const check = (nombre, titulo) =>
        elemento(
            'label',
            {},
            elemento('input', { type: 'checkbox', name: nombre, checked: filtros.has(nombre) }),
            titulo
        );
    const campos = elemento(
        'fieldset',
        { class: 'bar' },
        texto('legend', 'Filtrar piezas'),
        elemento('label', {}, 'Colección ', selectorColeccion('Todas', col)),
        check('oferta', ' Solo en oferta'),
        check('stock', ' Solo con stock')
    );

    return grupo(
        texto('h1', 'Catálogo'),
        elemento('form', { id: 'filtros' }, campos),
        texto('p', lista.length + ' piezas'),
        lista.length
            ? tarjetas(lista)
            : elemento('p', {}, 'No hay piezas con esta combinación. ', enlace('#catalogo', 'Quitar filtros'))
    );
}

// Cada campo mantiene el mensaje asociado incluso cuando se reconstruye el formulario.
function campo(nombre, titulo, control) {
    control.name = nombre;
    control.setAttribute('aria-describedby', 'err-' + nombre);
    return grupo(elemento('label', {}, titulo, control), elemento('span', { class: 'error', id: 'err-' + nombre }));
}

const entrada = (nombre, titulo, attrs) => campo(nombre, titulo, elemento('input', attrs));
const enviar = (titulo, clase) => elemento('button', { type: 'submit', class: clase }, titulo);
const formulario = (id, ...hijos) => elemento('form', { id, novalidate: true }, ...hijos);

function detalle() {
    const p = producto(ruta().get('id'));

    if (!p) return grupo(texto('h1', 'Pieza no encontrada'), enlace('#catalogo', 'Volver al catálogo'));
    const agregar = enviar('Agregar al carrito', 'primary');

    agregar.disabled = !p.stock;
    const informacion = elemento(
        'div',
        {},
        enlace('#coleccion?nombre=' + encodeURIComponent(p.coleccion), 'Colección ' + p.coleccion + ' ↗'),
        texto('h1', p.nombre),
        elemento('p', { class: 'price' }, precio(p)),
        texto('p', p.descripcion),
        texto('p', p.stock ? p.stock + ' unidades disponibles' : 'Agotado'),
        formulario(
            'agregar',
            entrada('cantidad', 'Cantidad ', {
                type: 'number',
                min: 1,
                max: p.stock,
                step: 1,
                required: true,
                value: 1
            }),
            agregar
        )
    );

    return grupo(
        enlace('#catalogo', '← Catálogo'),
        elemento('section', { class: 'detail' }, elemento('div', {}, foto(p)), informacion),
        elemento(
            'section',
            {},
            texto('h2', 'También le puede gustar'),
            tarjetas(productos().filter((x) => x.id !== p.id && x.coleccion === p.coleccion))
        )
    );
}

function lineaCarrito(l) {
    const controles = elemento(
        'div',
        { class: 'controls' },
        boton('menos', '−', l.id, { 'aria-label': 'Bajar cantidad', disabled: l.cantidad === 1 }),
        String(l.cantidad),
        boton('mas', '+', l.id, { 'aria-label': 'Subir cantidad' })
    );

    return elemento(
        'article',
        { class: 'line' },
        elemento('div', {}, texto('h3', l.nombre), texto('p', moneda(l.unitario) + ' por unidad')),
        controles,
        texto('strong', moneda(l.importe)),
        boton('quitar', 'Eliminar', l.id)
    );
}

function pedido(o) {
    return elemento(
        'article',
        { class: 'order' },
        texto('h3', 'Pedido ' + o.numero),
        elemento('time', { datetime: o.fecha }, new Date(o.fecha).toLocaleString('es-CR')),
        elemento(
            'ul',
            {},
            ...o.productos.map((l) => texto('li', `${l.nombre} × ${l.cantidad} · ${moneda(l.importe)}`))
        ),
        texto('strong', 'Total ' + moneda(o.total))
    );
}

function carrito() {
    const c = cliente();
    if (!c)
        return grupo(
            texto('h1', 'Carrito'),
            texto('p', 'Seleccione un perfil para ver su carrito y sus pedidos.'),
            boton('perfiles', 'Elegir perfil')
        );
    const r = resumen(c);
    const importe = (titulo, n) => elemento('p', {}, titulo, texto('b', moneda(n)));
    return grupo(
        texto('small', 'Perfil · ' + c.nombre),
        texto('h1', 'Su carrito'),
        r.lineas.length
            ? grupo(...r.lineas.map(lineaCarrito))
            : elemento('p', {}, 'Su carrito está vacío. ', enlace('#catalogo', 'Explorar el catálogo')),
        elemento(
            'section',
            { class: 'summary' },
            importe('Subtotal', r.subtotal),
            importe('Ahorro por ofertas', r.ahorro),
            importe('Total', r.total),
            boton('pagar', 'Pagar', null, { class: 'primary', disabled: !r.lineas.length })
        ),
        elemento(
            'section',
            {},
            texto('h2', 'Historial de pedidos'),
            c.pedidos.length ? grupo(...c.pedidos.map(pedido)) : texto('p', 'Todavía no hay pedidos en este perfil.')
        )
    );
}

function admin() {
    const filas = elemento('tbody');
    for (const p of productos()) {
        const acciones = elemento('td', {}, boton('editar', 'Editar', p.id));
        if (estado.nuevos.some((x) => x.id === p.id)) acciones.append(boton('borrar', 'Eliminar', p.id));
        filas.append(
            elemento(
                'tr',
                {},
                elemento('th', { scope: 'row' }, p.nombre),
                texto('td', p.coleccion),
                texto('td', moneda(p.precio)),
                texto('td', p.precioOferta === null ? '—' : moneda(p.precioOferta)),
                texto('td', p.stock),
                acciones
            )
        );
    }
    const titulos = ['Producto', 'Colección', 'Precio', 'Oferta', 'Stock', 'Acciones'];
    return grupo(
        elemento(
            'div',
            { class: 'heading' },
            texto('h1', 'Administración'),
            boton('nuevo', 'Agregar producto', null, { class: 'primary' })
        ),
        elemento(
            'div',
            { class: 'scroll' },
            elemento(
                'table',
                {},
                texto('caption', 'Inventario de piezas'),
                elemento('thead', {}, elemento('tr', {}, ...titulos.map((t) => elemento('th', { scope: 'col' }, t)))),
                filas
            )
        )
    );
}

function coleccion() {
    const nombre = ruta().get('nombre');
    if (!colecciones().includes(nombre))
        return grupo(texto('h1', 'Colección no encontrada'), enlace('#catalogo', 'Ver catálogo'));
    const historias = {
        Áurea: 'Áurea nació de observar cómo el sol dibuja sombras sobre la piedra. El medallón recoge esa luz en relieve y el anillo la fragmenta en pequeñas facetas martilladas.',
        Nácar: 'El punto de partida fue una perla irregular: en lugar de buscar piezas idénticas, la colección celebra sus diferencias. Las bandas onduladas y las gotas suspendidas retoman el ritmo de la marea.',
        Jardín: 'Jardín toma su color de las hojas después de la lluvia. El contraste entre los cristales verdes de corte recto y las cadenas doradas da unidad a las cuatro piezas originales.'
    };

    return grupo(
        enlace(claveColeccion(nombre), '← Catálogo filtrado'),
        texto('h1', 'Colección ' + nombre),
        texto('p', historias[nombre] ?? '', 'historia'),
        tarjetas(productos().filter((p) => p.coleccion === nombre))
    );
}

function contacto() {
    const form = formulario(
        'contacto',
        entrada('nombre', 'Nombre', { required: true, minlength: 2, maxlength: 60 }),
        entrada('correo', 'Correo electrónico', { type: 'email', required: true }),
        campo('mensaje', 'Consulta', elemento('textarea', { required: true, minlength: 10, maxlength: 1000, rows: 4 })),
        enviar('Validar consulta', 'primary')
    );

    form.className = 'consulta';
    return grupo(
        texto('h1', 'Contacto'),
        texto('p', 'Escriba una consulta sobre una pieza. Este formulario de demostración no envía mensajes.'),
        form
    );
}

const vistas = { inicio, catalogo, detalle, carrito, admin, coleccion, contacto };

function abrir(titulo, ...hijos) {
    const modal = document.querySelector('#modal');

    modal.querySelector('#panel').replaceChildren(elemento('h2', { id: 'modal-title' }, titulo), ...hijos);
    if (!modal.open) modal.showModal();
}

function formularioPago() {
    const c = cliente();
    if (!c || !Object.keys(c.carrito).length) return;
    const form = formulario(
        'pago',
        entrada('tarjeta', 'Número de prueba', {
            required: true,
            inputmode: 'numeric',
            maxlength: 19,
            placeholder: '0000 0000 0000 0000'
        }),
        entrada('vence', 'Vencimiento (MM/AAAA)', { required: true, maxlength: 7, placeholder: 'MM/AAAA' }),
        enviar('Confirmar pago · ' + moneda(resumen(c).total), 'primary')
    );

    form.dataset.cliente = c.id;
    form.autocomplete = 'off';
    abrir(
        'Pago simulado',
        elemento(
            'p',
            {},
            'Use solo la tarjeta de prueba ',
            texto('b', '4242 4242 4242 4242'),
            ' y un vencimiento vigente. No se realiza ningún cobro.'
        ),
        form
    );
}

function perfiles() {
    const c = cliente(),
        select = elemento('select', { id: 'selector' }, new Option('Sin perfil', ''));
    for (const p of estado.clientes) select.add(new Option(p.nombre, p.id));
    select.value = c?.id ?? '';
    const limites = { required: true, minlength: 3, maxlength: 30 };
    const panel = grupo(
        elemento('label', {}, 'Cliente activo', select),
        formulario('crear', entrada('nombreNuevo', 'Nuevo perfil', limites), enviar('Crear perfil'))
    );
    if (c)
        panel.append(
            formulario(
                'renombrar',
                entrada('nombreActual', 'Nombre del perfil activo', { ...limites, value: c.nombre }),
                enviar('Renombrar')
            ),
            boton('eliminarPerfil', 'Eliminar perfil')
        );
    abrir('Perfiles', panel);
}

function formularioProducto(p) {
    const form = formulario('producto');

    form.dataset.id = p?.id ?? '';
    const importe = { type: 'number', min: 0.01, step: 0.01 };

    form.append(
        p ? texto('p', p.nombre) : entrada('nombre', 'Nombre', { required: true }),
        entrada('precio', 'Precio (₡)', { ...importe, required: true, value: p?.precio }),
        entrada('precioOferta', 'Precio de oferta (opcional)', { ...importe, value: p?.precioOferta }),
        entrada('stock', 'Stock', { type: 'number', min: 0, step: 1, required: true, value: p?.stock })
    );
    if (!p) {
        const select = selectorColeccion('Elija una colección');

        select.required = true;
        form.append(
            campo('coleccion', 'Colección', select),
            entrada('imagen', 'Ruta de imagen', { required: true, placeholder: 'img/pieza-1.jpg' }),
            entrada('descripcion', 'Descripción', { required: true })
        );
    }
    form.append(enviar('Guardar producto', 'primary'));
    abrir(p ? 'Editar producto' : 'Agregar producto', form);
}

export { vistas, perfiles, formularioPago, formularioProducto };
