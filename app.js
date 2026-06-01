
const CONFIG = {
    // URL del Web App de Apps Script (GET para obtener datos, POST para reservas)
    APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxpdbx3tx_899pxWwb2B0afUVmtwcDFKOm5IpFjDZT92M5jqsqYuxXuUDPZTZA6Bu3ExA/exec",

    // Número de WhatsApp del asesor (sin +)
    WHATSAPP: "59171264106",
};

// ─── ESTADO GLOBAL ─────────────────────────────────
let todasLasPropiedades = [];
let propiedadesFiltradas = [];
let seleccionadas = [];

// ─── INICIALIZACIÓN ────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
    inicializarFlatpickr();
    cargarPropiedades();
    bindEventos();
});

// ─── FLATPICKR ─────────────────────────────────────
function inicializarFlatpickr() {
    flatpickr("#fechaVisita", {
        locale: "es",
        minDate: "today",
        dateFormat: "d/m/Y",
        disableMobile: false,
    });
}

// ─── CARGAR PROPIEDADES DESDE APPS SCRIPT ──────────
async function cargarPropiedades() {
    try {
        const res = await fetch(`${CONFIG.APPS_SCRIPT_URL}?action=getPropiedades`);

        if (!res.ok) throw new Error("Error de red");

        const json = await res.json();

        // El Apps Script debe devolver { propiedades: [...] }
        const datos = json.propiedades || json;
        todasLasPropiedades = Array.isArray(datos) ? datos : [];

        // Filtrar solo las activas
        propiedadesFiltradas = todasLasPropiedades.filter(p =>
            (p.activo || "").toString().toUpperCase() === "SI" ||
            (p.Activo || "").toString().toUpperCase() === "SI"
        );

        if (propiedadesFiltradas.length === 0) {
            // Si no hay campo activo, mostrar todas
            propiedadesFiltradas = [...todasLasPropiedades];
        }

        renderPropiedades(propiedadesFiltradas);
    } catch (err) {
        console.error("Error al cargar propiedades:", err);
        mostrarErrorCarga();
    }
}

function mostrarErrorCarga() {
    document.getElementById("contenedorCasas").innerHTML = `
        <div class="error-state">
            <i class="fas fa-exclamation-triangle"></i>
            <p>No se pudieron cargar las propiedades.<br>Por favor intente más tarde o contáctenos directamente.</p>
            <a href="https://wa.me/${CONFIG.WHATSAPP}" target="_blank" class="btn-whatsapp" style="margin-top:16px; display:inline-flex;">
                <i class="fab fa-whatsapp"></i> Contactar por WhatsApp
            </a>
        </div>`;
    document.getElementById("contadorPropiedades").textContent = "Sin conexión";
}

// ─── RENDERIZAR TARJETAS ────────────────────────────
function renderPropiedades(lista) {
    const contenedor = document.getElementById("contenedorCasas");
    const contador = document.getElementById("contadorPropiedades");

    if (!lista.length) {
        contenedor.innerHTML = `<div class="error-state"><i class="fas fa-search"></i><p>No se encontraron propiedades con esos filtros.</p></div>`;
        contador.textContent = "0 propiedades";
        return;
    }

    contador.textContent = `${lista.length} propiedad${lista.length !== 1 ? "es" : ""} disponible${lista.length !== 1 ? "s" : ""}`;

    contenedor.innerHTML = lista.map(p => crearCardHTML(p)).join("");

    // Inicializar galerías
    lista.forEach(p => inicializarGaleria(normId(p.id || p.ID)));

    // Re-marcar seleccionadas
    seleccionadas.forEach(id => {
        const card = document.getElementById(`card-${normId(id)}`);
        if (card) card.classList.add("seleccionada");
    });
}

function normId(id) {
    return String(id).replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_-]/g, "");
}

function crearCardHTML(p) {
    const id       = p.id        || p.ID        || "";
    const nombre   = p.nombre    || p.Nombre    || "Propiedad";
    const tipo     = (p.tipo     || p.Tipo      || "").toLowerCase();
    const zona     = p.zona      || p.Zona      || "";
    const precio   = p.precio    || p.Precio    || 0;
    const moneda   = p.moneda    || p.Moneda    || "BOB";
    const m2       = p.m2       || p.M2        || "";
    const hab      = p.habitaciones || p.Habitaciones || "";
    const baños    = p.baños    || p.Baños     || "";
    const pisos    = p.pisos    || p.Pisos     || "";
    const desc     = p.descripcion || p.Descripcion || "";
    const servicios = p.servicios  || p.Servicios  || "";
    const imagenes  = p.imagenes   || p.Imagenes   || "";
    const estado    = (p.estado   || p.Estado   || "disponible").toLowerCase();
    const nid      = normId(id);

    const disponible = estado === "disponible";
    const badgeClass = !disponible ? "badge-no-disponible" : tipo === "alquiler" ? "badge-alquiler" : "badge-venta";
    const badgeLabel = !disponible ? "No disponible" : tipo === "alquiler" ? "Alquiler" : "Venta";

    // Parsear imágenes (URLs separadas por coma o espacio)
    const imgs = imagenes
        ? imagenes.split(/[,\s]+/).map(u => u.trim()).filter(Boolean)
        : [];

    const imgHTML = imgs.length
        ? `<img src="${imgs[0]}" alt="${nombre}" id="img-${nid}" onerror="this.src='https://placehold.co/400x200/1a1a1a/444?text=Sin+imagen'">`
        : `<img src="https://placehold.co/400x200/1a1a1a/444?text=${encodeURIComponent(nombre)}" alt="${nombre}" id="img-${nid}">`;

    const navBtns = imgs.length > 1
        ? `<div class="img-nav">
              <button onclick="cambiarImagen('${nid}', -1, ${JSON.stringify(imgs)}, event)"><i class="fas fa-chevron-left"></i></button>
              <button onclick="cambiarImagen('${nid}', 1, ${JSON.stringify(imgs)}, event)"><i class="fas fa-chevron-right"></i></button>
           </div>`
        : "";

    const serviciosTags = servicios
        ? servicios.split(",").map(s => `<span class="servicio-tag">${s.trim()}</span>`).join("")
        : "";

    const precioFmt = Number(precio).toLocaleString("es-BO");

    return `
    <div class="propiedad-card ${seleccionadas.includes(id) ? "seleccionada" : ""} ${!disponible ? "no-disponible" : ""}"
         id="card-${nid}"
         onclick="toggleSeleccion('${id}', '${nombre}', this, ${disponible})"
         title="${desc}">
        <div class="card-images">
            <span class="card-badge ${badgeClass}">${badgeLabel}</span>
            <div class="select-check"><i class="fas fa-check"></i></div>
            ${imgHTML}
            ${navBtns}
        </div>
        <div class="card-body">
            <div class="card-nombre">${nombre}</div>
            ${zona ? `<div class="card-zona"><i class="fas fa-map-marker-alt"></i>${zona}</div>` : ""}
            <div class="card-precio">${precioFmt} <span>${moneda}${tipo === "alquiler" ? " / mes" : ""}</span></div>
            <div class="card-specs">
                ${m2   ? `<div class="spec-item"><i class="fas fa-expand"></i>${m2} m²</div>` : ""}
                ${hab  ? `<div class="spec-item"><i class="fas fa-bed"></i>${hab} hab.</div>` : ""}
                ${baños? `<div class="spec-item"><i class="fas fa-bath"></i>${baños} baños</div>` : ""}
                ${pisos? `<div class="spec-item"><i class="fas fa-layer-group"></i>Piso ${pisos}</div>` : ""}
            </div>
            ${serviciosTags ? `<div class="card-servicios">${serviciosTags}</div>` : ""}
        </div>
    </div>`;
}

// ─── GALERÍA / IMÁGENES ─────────────────────────────
const galeriaState = {}; // { nid: { idx: 0, imgs: [...] } }

function inicializarGaleria(nid) {
    galeriaState[nid] = galeriaState[nid] || { idx: 0 };
}

function cambiarImagen(nid, dir, imgs, event) {
    event.stopPropagation();
    if (!galeriaState[nid]) galeriaState[nid] = { idx: 0 };
    galeriaState[nid].idx = (galeriaState[nid].idx + dir + imgs.length) % imgs.length;
    const imgEl = document.getElementById(`img-${nid}`);
    if (imgEl) {
        imgEl.style.opacity = 0;
        setTimeout(() => {
            imgEl.src = imgs[galeriaState[nid].idx];
            imgEl.style.opacity = 1;
        }, 150);
    }
}

// ─── SELECCIÓN DE PROPIEDADES ───────────────────────
function toggleSeleccion(id, nombre, cardEl, disponible) {
    if (!disponible) {
        mostrarToast("Esta propiedad no está disponible actualmente.");
        return;
    }

    const idx = seleccionadas.indexOf(id);
    if (idx === -1) {
        seleccionadas.push(id);
        cardEl.classList.add("seleccionada");
    } else {
        seleccionadas.splice(idx, 1);
        cardEl.classList.remove("seleccionada");
    }

    actualizarPanelSeleccion();
}

function actualizarPanelSeleccion() {
    const lista = document.getElementById("listaSeleccionadas");
    const contador = document.getElementById("contadorSeleccion");
    const cantInput = document.getElementById("cantidadPagar");

    contador.textContent = seleccionadas.length;

    if (!seleccionadas.length) {
        lista.innerHTML = `<p class="empty-msg">Ninguna propiedad seleccionada</p>`;
    } else {
        lista.innerHTML = seleccionadas.map(id => {
            const p = todasLasPropiedades.find(x => (x.id || x.ID) === id);
            const nombre = p ? (p.nombre || p.Nombre || id) : id;
            return `<div class="sel-item">
                <span>${nombre}</span>
                <button class="sel-remove" onclick="deseleccionar('${id}')"><i class="fas fa-times"></i></button>
            </div>`;
        }).join("");
    }

    cantInput.value = seleccionadas.length;
    calcularTotal();
}

function deseleccionar(id) {
    const idx = seleccionadas.indexOf(id);
    if (idx !== -1) seleccionadas.splice(idx, 1);

    const nid = normId(id);
    const card = document.getElementById(`card-${nid}`);
    if (card) card.classList.remove("seleccionada");

    actualizarPanelSeleccion();
}

function calcularTotal() {
    const cant = parseInt(document.getElementById("cantidadPagar").value) || 0;
    document.getElementById("totalPagar").textContent = cant * 2;
}

// ─── FILTROS ────────────────────────────────────────
function bindEventos() {
    document.getElementById("btnFiltrar").addEventListener("click", aplicarFiltros);
    document.getElementById("cantidadPagar").addEventListener("input", calcularTotal);
    document.getElementById("formContacto").addEventListener("submit", enviarFormulario);
}

function aplicarFiltros() {
    const tipo     = document.getElementById("filtroTipo").value;
    const precioMax = parseFloat(document.getElementById("filtroPrecio").value) || Infinity;
    const habMin   = parseInt(document.getElementById("filtroHabitaciones").value) || 0;

    propiedadesFiltradas = todasLasPropiedades.filter(p => {
        const pTipo = (p.tipo || p.Tipo || "").toLowerCase();
        const pPrecio = parseFloat(p.precio || p.Precio) || 0;
        const pHab   = parseInt(p.habitaciones || p.Habitaciones) || 0;
        const pActivo = (p.activo || p.Activo || "SI").toString().toUpperCase();

        if (pActivo !== "SI") return false;
        if (tipo !== "todos" && pTipo !== tipo) return false;
        if (pPrecio > precioMax) return false;
        if (pHab < habMin) return false;
        return true;
    });

    renderPropiedades(propiedadesFiltradas);
    document.getElementById("propiedades").scrollIntoView({ behavior: "smooth" });
}

// ─── ENVIAR FORMULARIO ──────────────────────────────
async function enviarFormulario(e) {
    e.preventDefault();

    const nombre  = document.getElementById("contactoNombre").value.trim();
    const celular = document.getElementById("contactoCelular").value.trim();
    const correo  = document.getElementById("contactoCorreo").value.trim();
    const fecha   = document.getElementById("fechaVisita").value;
    const horario = document.getElementById("horarioVisita").value;
    const mensaje = document.getElementById("contactoMensaje").value.trim();

    if (!nombre || !celular || !correo) {
        mostrarToast("Por favor complete los campos obligatorios.");
        return;
    }

    const cantPagar   = parseInt(document.getElementById("cantidadPagar").value) || 0;
    const totalPagar  = cantPagar * 2;

    // Construir resumen de propiedades seleccionadas
    const casasDetalle = seleccionadas.map(id => {
        const p = todasLasPropiedades.find(x => (x.id || x.ID) === id);
        if (!p) return id;
        return `${p.nombre || p.Nombre || id} (${p.zona || p.Zona || ""})`;
    }).join(", ");

    // JSON para la columna IDs Lugares (compatible con el script)
    const casasJSON = JSON.stringify(seleccionadas.map(id => {
        const p = todasLasPropiedades.find(x => (x.id || x.ID) === id);
        return {
            id,
            nombre: p ? (p.nombre || p.Nombre || id) : id,
            zona: p ? (p.zona || p.Zona || "") : "",
        };
    }));

    // Deshabilitar botón
    const btnSubmit = document.getElementById("btnSubmit");
    btnSubmit.disabled = true;
    btnSubmit.querySelector(".btn-text").style.display = "none";
    btnSubmit.querySelector(".btn-loading").style.display = "flex";

    const params = new URLSearchParams({
        action:       "postReserva",
        nombre,
        celular,
        correo,
        solicitud:    mensaje,
        cantidadCasas: seleccionadas.length,
        cantidadPago:  totalPagar,
        casasEnviar:   casasDetalle,
        casasJSON,
        fechaVisita:   fecha,
        horario,
    });

    try {
        await fetch(CONFIG.APPS_SCRIPT_URL, {
            method: "POST",
            mode: "no-cors",  // Apps Script no devuelve CORS headers por defecto
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: params.toString(),
        });

        // Con no-cors no podemos leer la respuesta, asumimos éxito
        mostrarExito(nombre, celular, cantPagar, totalPagar, casasDetalle, fecha, horario, mensaje);

    } catch (err) {
        console.error("Error al enviar:", err);
        mostrarToast("Error al enviar la solicitud. Intente por WhatsApp directamente.");
        btnSubmit.disabled = false;
        btnSubmit.querySelector(".btn-text").style.display = "flex";
        btnSubmit.querySelector(".btn-loading").style.display = "none";
    }
}

function mostrarExito(nombre, celular, cantPagar, totalPagar, casasDetalle, fecha, horario, mensaje) {
    document.getElementById("formContacto").style.display = "none";
    const alertaDiv = document.getElementById("alertaExito");
    alertaDiv.style.display = "block";

    // Mensaje de WhatsApp prellenado
    const waMsg = encodeURIComponent(
        `Hola, soy *${nombre}* y envié una solicitud de información.\n\n` +
        `📋 *Detalles:*\n` +
        `• Celular: ${celular}\n` +
        `• Propiedades seleccionadas: ${casasDetalle || "Ninguna"}\n` +
        `• Cantidad a pagar: ${cantPagar}\n` +
        `• Total: ${totalPagar} BOB\n` +
        (fecha   ? `• Fecha de visita: ${fecha}\n` : "") +
        (horario ? `• Horario: ${horario}\n` : "") +
        (mensaje ? `\n💬 Mensaje: ${mensaje}` : "")
    );

    document.getElementById("whatsappFinalBtn").href =
        `https://wa.me/${CONFIG.WHATSAPP}?text=${waMsg}`;

    alertaDiv.scrollIntoView({ behavior: "smooth" });
}

// ─── TOAST ──────────────────────────────────────────
function mostrarToast(msg) {
    let toast = document.getElementById("app-toast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "app-toast";
        toast.style.cssText = `
            position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
            background: #1a1a1a; border: 1px solid #333; color: #f5f5f0;
            padding: 12px 24px; border-radius: 4px; font-size: 0.85rem;
            z-index: 9999; box-shadow: 0 4px 20px rgba(0,0,0,0.5);
            transition: opacity 0.3s; letter-spacing: 0.3px;`;
        document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = 1;
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => { toast.style.opacity = 0; }, 3500);
}