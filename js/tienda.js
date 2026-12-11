// El catálogo base nunca se sobrescribe: solo persistimos altas y cambios.
const clave = 'darling.tienda.v1';
export let base = [];
export let estado;

// activo contiene el id del cliente seleccionado. Cada cliente guarda su carrito { idProducto: cantidad } y sus pedidos.
function estadoInicial() {
    return { activo: '', clientes: [], cambios: {}, nuevos: [] };
}

function esRegistro(valor) {
    return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

// Valida la estructura y los tipos de datos del estado de la tienda.
// Devuelve true si todas las condiciones se cumplen; de lo contrario, false.
function estadoValido(datos) {
    return (
        esRegistro(datos) &&
        typeof datos.activo === 'string' &&
        esRegistro(datos.cambios) &&
        Object.values(datos.cambios).every(esRegistro) &&
        Array.isArray(datos.nuevos) &&
        datos.nuevos.every(
            (p) =>
                esRegistro(p) && typeof p.nombre === 'string' && Number.isFinite(p.precio) && Number.isInteger(p.stock)
        ) &&
        Array.isArray(datos.clientes) &&
        datos.clientes.every(
            (c) =>
                esRegistro(c) &&
                typeof c.nombre === 'string' &&
                typeof c.id === 'string' &&
                esRegistro(c.carrito) &&
                Object.values(c.carrito).every((n) => Number.isSafeInteger(n) && n > 0) &&
                Array.isArray(c.pedidos) &&
                c.pedidos.every((o) => esRegistro(o) && Array.isArray(o.productos) && o.productos.every(esRegistro))
        )
    );
}

// Una clave ausente indica la primera visita. Una copia ilegible se conserva aparte antes de reiniciar solo Darling.
export function restaurar() {
    const copia = localStorage.getItem(clave);

    if (copia === null) {
        estado = estadoInicial();
        return '';
    }
    try {
        const datos = JSON.parse(copia);

        if (!estadoValido(datos)) throw new Error('Formato de estado no reconocido');
        estado = datos;
        return '';
    } catch {
        localStorage.setItem(clave + '.respaldo', copia);
        localStorage.removeItem(clave);
        estado = estadoInicial();
        return 'No se pudieron leer los datos guardados. Se conservó una copia y se inició la tienda con los datos iniciales.';
    }
}

// Cada ficha de productos.json tiene id, nombre, descripcion, imagen y coleccion; los precios están en colones,
// precioOferta es null sin descuento y stock es el número de unidades disponibles.
export async function cargar() {
    const respuesta = await fetch('data/productos.json');
    if (!respuesta.ok) throw new Error('Catálogo no disponible (HTTP ' + respuesta.status + ').');
    base = await respuesta.json();
    return restaurar();
}

// Las altas se añaden al catálogo base. Para cada id, los cambios locales prevalecen sobre la ficha original.
export const productos = () => [...base, ...estado.nuevos].map((p) => ({ ...p, ...estado.cambios[p.id] }));
export const producto = (id) => productos().find((p) => String(p.id) === String(id));
export const cliente = () => estado.clientes.find((c) => c.id === estado.activo);
export const precioActual = (p) => p.precioOferta ?? p.precio;

// En localhost, Web Locks serializa las escrituras incluso entre pestañas.
export async function guardar(operacion) {
    // Se relee el estado antes de aplicar la operación para no partir de una copia anterior de otra pestaña.
    const escribir = () => {
        restaurar();
        const mensaje = operacion();

        localStorage.setItem(clave, JSON.stringify(estado));
        return mensaje;
    };
    return navigator.locks ? navigator.locks.request(clave, escribir) : escribir();
}

// Recorta las cantidades al stock actual; una pieza agotada o eliminada sale del carrito. Devuelve true si hubo ajuste.
export function ajustarCarrito(c) {
    let cambio = false;
    for (const [id, cantidad] of Object.entries(c.carrito)) {
        const stock = producto(id)?.stock ?? 0;

        if (cantidad <= stock) continue;
        if (stock) c.carrito[id] = stock;
        else delete c.carrito[id];
        cambio = true;
    }
    return cambio;
}

// diferencia es el cambio solicitado, no la cantidad final: añadir dos unidades suma 2; el botón de bajar resta 1.
export function cambiarCantidad(id, diferencia) {
    const c = cliente();
    if (!c) return 'Seleccione un perfil para comprar.';
    const p = producto(id);
    const cantidad = (c.carrito[id] ?? 0) + diferencia;

    if (!p || cantidad > p.stock) return 'La cantidad supera el stock disponible.';
    if (!Number.isSafeInteger(cantidad) || cantidad < 1) return 'Elija una cantidad positiva.';
    c.carrito[id] = cantidad;
    return 'Carrito actualizado.';
}

// Calcula sin modificar el carrito. Cada línea usa el precio vigente; el ahorro es la rebaja unitaria por la cantidad.
export function resumen(c) {
    const lineas = Object.entries(c.carrito).map(([id, cantidad]) => {
        const p = producto(id);
        const unitario = precioActual(p);

        return {
            id,
            nombre: p.nombre,
            cantidad,
            unitario,
            importe: unitario * cantidad,
            ahorro: (p.precio - unitario) * cantidad
        };
    });
    const total = lineas.reduce((s, l) => s + l.importe, 0);
    const ahorro = lineas.reduce((s, l) => s + l.ahorro, 0);

    // El subtotal representa lo que costarían las piezas sin ofertas: total cobrado más ahorro.
    return { lineas, total, ahorro, subtotal: total + ahorro };
}

export function pagar() {
    const c = cliente();
    if (!c) return 'Seleccione un perfil para pagar.';
    // Si cambió alguna cantidad, se devuelve un aviso y no se crea el pedido hasta que el cliente revise el ajuste.
    if (ajustarCarrito(c)) return 'Ajustamos su carrito al stock disponible. Revíselo antes de pagar.';
    const { lineas, total } = resumen(c);

    if (!lineas.length) return 'El carrito está vacío.';
    const numero = crypto.randomUUID().toUpperCase();

    for (const l of lineas) {
        estado.cambios[l.id] = { ...estado.cambios[l.id], stock: producto(l.id).stock - l.cantidad };
    }
    // El pedido guarda las líneas con sus precios de compra, por lo que una edición posterior no altera el historial.
    c.pedidos.unshift({ numero, fecha: new Date().toISOString(), productos: lineas, total });
    c.carrito = {};
    return 'Compra confirmada · Pedido ' + numero;
}
