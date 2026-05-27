import { firebaseConfig, cloudinaryConfig } from "./config.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

// ================================
// INICIALIZAR FIREBASE
// ================================

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ================================
// REFERENCIAS HTML
// ================================

const productoForm = document.getElementById("productoForm");

const tituloFormulario = document.getElementById("tituloFormulario");
const btnGuardarProducto = document.getElementById("btnGuardarProducto");

const codigoInput = document.getElementById("codigo");
const nombreInput = document.getElementById("nombre");
const categoriaInput = document.getElementById("categoria");
const cantidadInput = document.getElementById("cantidad");
const stockMinimoInput = document.getElementById("stockMinimo");
const precioCompraInput = document.getElementById("precioCompra");
const precioVentaInput = document.getElementById("precioVenta");
const proveedorInput = document.getElementById("proveedor");
const estadoProductoInput = document.getElementById("estadoProducto");
const descripcionInput = document.getElementById("descripcion");
const imagenInput = document.getElementById("imagen");

const previewImagen = document.getElementById("previewImagen");
const previewTexto = document.getElementById("previewTexto");
const mensajeInventario = document.getElementById("mensajeInventario");

const tablaProductos = document.getElementById("tablaProductos");
const contadorProductos = document.getElementById("contadorProductos");
const alertaStock = document.getElementById("alertaStock");

const filtroTexto = document.getElementById("filtroTexto");
const filtroStock = document.getElementById("filtroStock");
const filtroEstado = document.getElementById("filtroEstado");

const resumenTotalProductos = document.getElementById("resumenTotalProductos");
const resumenStockBajo = document.getElementById("resumenStockBajo");
const resumenAgotados = document.getElementById("resumenAgotados");
const resumenValorInventario = document.getElementById("resumenValorInventario");

const panelRegistro = document.getElementById("registroProductoPanel");
const btnMostrarRegistro = document.getElementById("btnMostrarRegistro");

// ================================
// VARIABLES GENERALES
// ================================

let productos = [];
let archivoImagenSeleccionado = null;
let productoEditandoId = null;
let imagenActualEditando = "";

// ================================
// PROTECCIÓN BÁSICA DE SESIÓN
// ================================

const usuarioGuardado = localStorage.getItem("usuario");

if (!usuarioGuardado) {
  window.location.href = "index.html";
}

// ================================
// CARGA INICIAL
// ================================

document.addEventListener("DOMContentLoaded", async () => {
  await cargarProductosDesdeFirebase();
});

// ================================
// MOSTRAR / OCULTAR REGISTRO DE PRODUCTO
// ================================

window.alternarRegistroProducto = function () {
  if (!panelRegistro || !btnMostrarRegistro) {
    console.error("No se encontró el panel de registro o el botón de registro.");
    return;
  }

  const estaOculto = panelRegistro.classList.contains("registro-oculto");

  if (estaOculto) {
    panelRegistro.classList.remove("registro-oculto");
    btnMostrarRegistro.textContent = "Ocultar registro";

    panelRegistro.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  } else {
    panelRegistro.classList.add("registro-oculto");
    btnMostrarRegistro.textContent = "+ Registrar producto";
  }
};

// ================================
// VISTA PREVIA DE IMAGEN
// ================================

if (imagenInput) {
  imagenInput.addEventListener("change", function () {
    const archivo = this.files[0];

    if (!archivo) {
      archivoImagenSeleccionado = null;
      previewImagen.src = "";
      previewImagen.classList.add("hidden");
      previewTexto.textContent = "No se ha seleccionado imagen.";
      return;
    }

    archivoImagenSeleccionado = archivo;

    const lector = new FileReader();

    lector.onload = function (event) {
      previewImagen.src = event.target.result;
      previewImagen.classList.remove("hidden");
      previewTexto.textContent = "Imagen seleccionada correctamente.";
    };

    lector.readAsDataURL(archivo);
  });
}

// ================================
// GUARDAR O ACTUALIZAR PRODUCTO
// ================================

productoForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const codigo = codigoInput.value.trim();
  const nombre = nombreInput.value.trim();
  const categoria = categoriaInput.value;
  const cantidad = Number(cantidadInput.value);
  const stockMinimo = Number(stockMinimoInput.value);
  const precioCompra = Number(precioCompraInput.value);
  const precioVenta = Number(precioVentaInput.value);
  const proveedor = proveedorInput.value.trim();
  const estado = estadoProductoInput.value;
  const descripcion = descripcionInput.value.trim();

  limpiarMensaje();

  if (!codigo || !nombre || !categoria) {
    mostrarMensaje("Completa el código, nombre y categoría del producto.", "error");
    return;
  }

  if (
    Number.isNaN(cantidad) ||
    Number.isNaN(stockMinimo) ||
    Number.isNaN(precioCompra) ||
    Number.isNaN(precioVenta)
  ) {
    mostrarMensaje("Los campos numéricos deben tener valores válidos.", "error");
    return;
  }

  if (cantidad < 0 || stockMinimo < 0 || precioCompra < 0 || precioVenta < 0) {
    mostrarMensaje("Los valores numéricos no pueden ser negativos.", "error");
    return;
  }

  if (precioVenta < precioCompra) {
    const confirmar = confirm(
      "El precio de venta es menor que el precio de compra. Esto generaría pérdida. ¿Deseas continuar?"
    );

    if (!confirmar) {
      return;
    }
  }

  try {
    mostrarMensaje("Guardando producto, espera un momento...", "success");

    let imagenUrl = imagenActualEditando || "";

    if (archivoImagenSeleccionado) {
      imagenUrl = await subirImagenACloudinary(archivoImagenSeleccionado);
    }

    const gananciaUnitaria = precioVenta - precioCompra;
    const valorInventario = cantidad * precioCompra;

    const productoData = {
      codigo,
      nombre,
      categoria,
      cantidad,
      stockMinimo,
      precioCompra,
      precioVenta,
      gananciaUnitaria,
      valorInventario,
      proveedor,
      estado,
      descripcion,
      imagenUrl,
      actualizadoEn: serverTimestamp()
    };

    if (productoEditandoId) {
      const productoRef = doc(db, "productos", productoEditandoId);

      await updateDoc(productoRef, productoData);

      mostrarMensaje("Producto actualizado correctamente.", "success");
    } else {
      const codigoExiste = productos.some(
        (producto) => producto.codigo === codigo
      );

      if (codigoExiste) {
        mostrarMensaje("Ya existe un producto con ese código.", "error");
        return;
      }

      await addDoc(collection(db, "productos"), {
        ...productoData,
        creadoEn: serverTimestamp()
      });

      mostrarMensaje("Producto guardado correctamente.", "success");
    }

    limpiarFormulario();

    if (panelRegistro && btnMostrarRegistro) {
      panelRegistro.classList.add("registro-oculto");
      btnMostrarRegistro.textContent = "+ Registrar producto";
    }

    await cargarProductosDesdeFirebase();

  } catch (error) {
    console.error("Error guardando producto:", error);

    mostrarMensaje(
      "Error al guardar el producto. Revisa Firebase, Cloudinary o la consola del navegador.",
      "error"
    );
  }
});

// ================================
// SUBIR IMAGEN A CLOUDINARY
// ================================

async function subirImagenACloudinary(archivo) {
  const formData = new FormData();

  formData.append("file", archivo);
  formData.append("upload_preset", cloudinaryConfig.uploadPreset);
  formData.append("folder", "sistema_contable/productos");

  const url = `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`;

  const respuesta = await fetch(url, {
    method: "POST",
    body: formData
  });

  if (!respuesta.ok) {
    const errorCloudinary = await respuesta.json();
    console.error("Error Cloudinary:", errorCloudinary);
    throw new Error("No se pudo subir la imagen a Cloudinary.");
  }

  const data = await respuesta.json();

  return data.secure_url;
}

// ================================
// CARGAR PRODUCTOS DESDE FIREBASE
// ================================

async function cargarProductosDesdeFirebase() {
  try {
    tablaProductos.innerHTML = `
      <tr>
        <td colspan="9" class="empty-table">
          Cargando productos...
        </td>
      </tr>
    `;

    const productosRef = collection(db, "productos");
    const snapshot = await getDocs(productosRef);

    productos = [];

    snapshot.forEach((documento) => {
      productos.push({
        id: documento.id,
        ...documento.data()
      });
    });

    productos.sort((a, b) => {
      const fechaA = a.actualizadoEn?.seconds || 0;
      const fechaB = b.actualizadoEn?.seconds || 0;
      return fechaB - fechaA;
    });

    renderizarProductos(productos);
    verificarStockBajo();
    actualizarResumenInventario();

  } catch (error) {
    console.error("Error cargando productos desde Firebase:", error);

    tablaProductos.innerHTML = `
      <tr>
        <td colspan="9" class="empty-table">
          Error al cargar productos. Revisa Firebase o la consola del navegador.
        </td>
      </tr>
    `;
  }
}

// ================================
// ESCÁNER
// ================================

window.activarEscaner = function () {
  codigoInput.focus();
  codigoInput.select();

  mostrarMensaje(
    "Escáner activado. Usa la pistola láser o escribe el código.",
    "success"
  );
};

// ================================
// MOSTRAR PRODUCTOS EN TABLA
// ================================

function renderizarProductos(lista) {
  tablaProductos.innerHTML = "";
  contadorProductos.textContent = lista.length;

  if (lista.length === 0) {
    tablaProductos.innerHTML = `
      <tr>
        <td colspan="9" class="empty-table">
          No hay productos registrados todavía.
        </td>
      </tr>
    `;
    return;
  }

  lista.forEach((producto) => {
    const cantidad = Number(producto.cantidad || 0);
    const stockMinimo = Number(producto.stockMinimo || 0);
    const precioVenta = Number(producto.precioVenta || 0);

    const estadoStock = obtenerEstadoStock(cantidad, stockMinimo);
    const estadoProducto = producto.estado || "activo";

    const fila = document.createElement("tr");

    fila.innerHTML = `
      <td>
        ${
          producto.imagenUrl
            ? `<img src="${producto.imagenUrl}" class="product-thumb" alt="${escaparHTML(producto.nombre || "")}" />`
            : `<div class="no-image">Sin imagen</div>`
        }
      </td>

      <td>${escaparHTML(producto.codigo || "")}</td>

      <td>
        <strong>${escaparHTML(producto.nombre || "")}</strong>
        <small>${escaparHTML(producto.descripcion || "Sin descripción")}</small>
        ${
          producto.proveedor
            ? `<small>Proveedor: ${escaparHTML(producto.proveedor)}</small>`
            : ""
        }
      </td>

      <td>${formatearCategoria(producto.categoria || "")}</td>

      <td>${cantidad}</td>

      <td>$${formatearNumero(precioVenta)}</td>

      <td>
        <span class="stock-badge ${estadoStock.clase}">
          ${estadoStock.texto}
        </span>
      </td>

      <td>
        <span class="status-badge ${estadoProducto}">
          ${formatearEstadoProducto(estadoProducto)}
        </span>
      </td>

      <td>
        <button class="btn-table edit" onclick="editarProducto('${producto.id}')">
          Editar
        </button>

        ${
          estadoProducto === "activo"
            ? `<button class="btn-table delete" onclick="desactivarProducto('${producto.id}')">
                Desactivar
              </button>`
            : `<button class="btn-table restore" onclick="activarProducto('${producto.id}')">
                Activar
              </button>`
        }
      </td>
    `;

    tablaProductos.appendChild(fila);
  });
}

// ================================
// ESTADO DE STOCK
// ================================

function obtenerEstadoStock(cantidad, stockMinimo) {
  if (cantidad === 0) {
    return {
      texto: "Agotado",
      clase: "agotado"
    };
  }

  if (cantidad <= stockMinimo) {
    return {
      texto: "Stock bajo",
      clase: "bajo"
    };
  }

  return {
    texto: "Disponible",
    clase: "disponible"
  };
}

// ================================
// ALERTA DE STOCK BAJO
// ================================

function verificarStockBajo() {
  const productosStockBajo = productos.filter((producto) => {
    const cantidad = Number(producto.cantidad || 0);
    const stockMinimo = Number(producto.stockMinimo || 0);
    const estado = producto.estado || "activo";

    return estado === "activo" && cantidad <= stockMinimo;
  });

  if (productosStockBajo.length === 0) {
    alertaStock.classList.add("hidden");
    alertaStock.innerHTML = "";
    return;
  }

  alertaStock.classList.remove("hidden");

  alertaStock.innerHTML = `
    <strong>Alerta de inventario:</strong>
    ${productosStockBajo.length} producto(s) activos tienen stock bajo o están agotados.
  `;
}

// ================================
// RESUMEN DE INVENTARIO
// ================================

function actualizarResumenInventario() {
  const productosActivos = productos.filter(
    (producto) => (producto.estado || "activo") === "activo"
  );

  const totalProductos = productosActivos.length;

  const totalStockBajo = productosActivos.filter((producto) => {
    const cantidad = Number(producto.cantidad || 0);
    const stockMinimo = Number(producto.stockMinimo || 0);

    return cantidad > 0 && cantidad <= stockMinimo;
  }).length;

  const totalAgotados = productosActivos.filter((producto) => {
    return Number(producto.cantidad || 0) === 0;
  }).length;

  const valorInventario = productosActivos.reduce((total, producto) => {
    const cantidad = Number(producto.cantidad || 0);
    const precioCompra = Number(producto.precioCompra || 0);

    return total + cantidad * precioCompra;
  }, 0);

  resumenTotalProductos.textContent = totalProductos;
  resumenStockBajo.textContent = totalStockBajo;
  resumenAgotados.textContent = totalAgotados;
  resumenValorInventario.textContent = `$${formatearNumero(valorInventario)}`;
}

// ================================
// FILTROS
// ================================

window.aplicarFiltros = function () {
  const texto = filtroTexto.value.trim().toLowerCase();
  const stock = filtroStock.value;
  const estadoFiltro = filtroEstado.value;

  const resultado = productos.filter((producto) => {
    const nombre = producto.nombre || "";
    const codigo = producto.codigo || "";
    const descripcion = producto.descripcion || "";
    const categoria = producto.categoria || "";
    const proveedor = producto.proveedor || "";
    const estadoProducto = producto.estado || "activo";

    const cantidad = Number(producto.cantidad || 0);
    const stockMinimo = Number(producto.stockMinimo || 0);

    const coincideTexto =
      nombre.toLowerCase().includes(texto) ||
      codigo.toLowerCase().includes(texto) ||
      descripcion.toLowerCase().includes(texto) ||
      categoria.toLowerCase().includes(texto) ||
      proveedor.toLowerCase().includes(texto);

    let coincideStock = true;

    if (stock === "bajo") {
      coincideStock = cantidad > 0 && cantidad <= stockMinimo;
    }

    if (stock === "disponible") {
      coincideStock = cantidad > stockMinimo;
    }

    if (stock === "agotado") {
      coincideStock = cantidad === 0;
    }

    let coincideEstado = true;

    if (estadoFiltro !== "todos") {
      coincideEstado = estadoProducto === estadoFiltro;
    }

    return coincideTexto && coincideStock && coincideEstado;
  });

  renderizarProductos(resultado);
};

window.limpiarFiltros = function () {
  filtroTexto.value = "";
  filtroStock.value = "todos";
  filtroEstado.value = "todos";
  renderizarProductos(productos);
};

// ================================
// EDITAR PRODUCTO
// ================================

window.editarProducto = function (id) {
  const producto = productos.find((item) => item.id === id);

  if (!producto) {
    mostrarMensaje("No se encontró el producto seleccionado.", "error");
    return;
  }

  productoEditandoId = id;
  imagenActualEditando = producto.imagenUrl || "";

  tituloFormulario.textContent = "Editar producto";
  btnGuardarProducto.textContent = "Actualizar producto";

  codigoInput.value = producto.codigo || "";
  nombreInput.value = producto.nombre || "";
  categoriaInput.value = producto.categoria || "";
  cantidadInput.value = producto.cantidad || 0;
  stockMinimoInput.value = producto.stockMinimo || 0;
  precioCompraInput.value = producto.precioCompra || 0;
  precioVentaInput.value = producto.precioVenta || 0;
  proveedorInput.value = producto.proveedor || "";
  estadoProductoInput.value = producto.estado || "activo";
  descripcionInput.value = producto.descripcion || "";

  if (imagenActualEditando) {
    previewImagen.src = imagenActualEditando;
    previewImagen.classList.remove("hidden");
    previewTexto.textContent = "Imagen actual del producto.";
  } else {
    previewImagen.src = "";
    previewImagen.classList.add("hidden");
    previewTexto.textContent = "No se ha seleccionado imagen.";
  }

  if (panelRegistro && btnMostrarRegistro) {
    panelRegistro.classList.remove("registro-oculto");
    btnMostrarRegistro.textContent = "Ocultar registro";

    panelRegistro.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  mostrarMensaje("Edita los datos y guarda los cambios.", "success");
};

// ================================
// DESACTIVAR PRODUCTO
// ================================

window.desactivarProducto = async function (id) {
  const confirmar = confirm(
    "¿Seguro que deseas desactivar este producto? No se eliminará de Firebase, solo quedará inactivo."
  );

  if (!confirmar) {
    return;
  }

  try {
    await updateDoc(doc(db, "productos", id), {
      estado: "inactivo",
      actualizadoEn: serverTimestamp()
    });

    mostrarMensaje("Producto desactivado correctamente.", "success");

    await cargarProductosDesdeFirebase();

  } catch (error) {
    console.error("Error desactivando producto:", error);
    mostrarMensaje("Error al desactivar el producto.", "error");
  }
};

// ================================
// ACTIVAR PRODUCTO
// ================================

window.activarProducto = async function (id) {
  const confirmar = confirm("¿Deseas activar nuevamente este producto?");

  if (!confirmar) {
    return;
  }

  try {
    await updateDoc(doc(db, "productos", id), {
      estado: "activo",
      actualizadoEn: serverTimestamp()
    });

    mostrarMensaje("Producto activado correctamente.", "success");

    await cargarProductosDesdeFirebase();

  } catch (error) {
    console.error("Error activando producto:", error);
    mostrarMensaje("Error al activar el producto.", "error");
  }
};

// ================================
// LIMPIAR FORMULARIO
// ================================

window.limpiarFormulario = function () {
  productoForm.reset();

  productoEditandoId = null;
  archivoImagenSeleccionado = null;
  imagenActualEditando = "";

  tituloFormulario.textContent = "Registrar producto";
  btnGuardarProducto.textContent = "Guardar producto";

  previewImagen.src = "";
  previewImagen.classList.add("hidden");
  previewTexto.textContent = "No se ha seleccionado imagen.";

  limpiarMensaje();
};

// ================================
// NAVEGACIÓN
// ================================

window.volverDashboard = function () {
  window.location.href = "dashboard.html";
};

window.cerrarSesion = function () {
  localStorage.removeItem("usuario");
  window.location.href = "index.html";
};

// ================================
// UTILIDADES
// ================================

function mostrarMensaje(texto, tipo) {
  mensajeInventario.textContent = texto;
  mensajeInventario.className = "mensaje";
  mensajeInventario.classList.add(tipo);
}

function limpiarMensaje() {
  mensajeInventario.textContent = "";
  mensajeInventario.className = "mensaje";
}

function formatearNumero(numero) {
  return Number(numero || 0).toLocaleString("es-CO");
}

function formatearCategoria(categoria) {
  const categorias = {
    alimentos: "Alimentos",
    bebidas: "Bebidas",
    aseo: "Aseo",
    papeleria: "Papelería",
    tecnologia: "Tecnología",
    ropa: "Ropa",
    mascotas: "Mascotas",
    hogar: "Hogar",
    otros: "Otros"
  };

  return categorias[categoria] || "Sin categoría";
}

function formatearEstadoProducto(estado) {
  if (estado === "activo") {
    return "Activo";
  }

  if (estado === "inactivo") {
    return "Inactivo";
  }

  return "Sin estado";
}

function escaparHTML(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}