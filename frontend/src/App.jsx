import { useCallback, useEffect, useState } from "react";
import "./App.css";
import ReservaEspacio from "./components/ReservaEspacio.jsx";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

// Filtros iniciales
const FILTERS_EMPTY = {
  capacityMin: "",
  capacityMax: "",
  priceMin: "",
  priceMax: "",
  startAt: "",
  endAt: "",
  amenityIds: [],
};

// Formulario inicial para espacios
const FORM_EMPTY = {
  name: "",
  description: "",
  type: "ROOM",
  capacity: "1",
  hourlyPrice: "0",
  dailyPrice: "0",
  amenityIds: [],
  isFeatured: false,
};

// Formatear fechas para mostrar
function fechaTexto(value) {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleString("es-GT", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function App() {
  // Token de autenticación
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");

  // Datos del usuario
  const [usuario, setUsuario] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("usuario")) || null;
    } catch {
      return null;
    }
  });

  // Control de vistas
  const [vista, setVista] = useState("catalogo");

  const [modoAuth, setModoAuth] = useState("login");

  // Datos del formulario de perfil
  const [perfilFormulario, setPerfilFormulario] = useState({
    name: "",
    email: "",
    currentPassword: "",
    newPassword: "",
  });

  // Datos de autenticación
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Catálogo
  const [espacios, setEspacios] = useState([]);
  // Permite forzar una nueva consulta del catálogo.
  const [versionCatalogo, setVersionCatalogo] = useState(0);

  const [espaciosDestacados, setEspaciosDestacados] = useState([]);
  const [espaciosPendientes, setEspaciosPendientes] = useState([]);

  // Amenidades disponibles
  const [amenidades, setAmenidades] = useState([]);

  // Paginación
  const [pagina, setPagina] = useState(1);

  const [paginacion, setPaginacion] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  /// Filtros que el usuario está escribiendo
  const [filtros, setFiltros] = useState(FILTERS_EMPTY);

  // Filtros que ya se aplicaron al catálogo
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTERS_EMPTY);

  // Formulario de espacios
  const [formulario, setFormulario] = useState(FORM_EMPTY);

  const [imagenes, setImagenes] = useState([]);
  const [imagenPortada, setImagenPortada] = useState(null);

  const [espacioEditando, setEspacioEditando] = useState(null);

  // Reservas personales
  const [reservas, setReservas] = useState([]);

  // Estadísticas administrativas
  const [dashboard, setDashboard] = useState(null);
  // Historial general de reservas para administración
  const [historialAdmin, setHistorialAdmin] = useState([]);

  // Mensajes
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const [cargando, setCargando] = useState(false);

  // Datos de administración
  const [usuariosAdmin, setUsuariosAdmin] = useState([]);
  const [reportes, setReportes] = useState(null);

  // Formularios de administración
  const [amenidadesAdmin, setAmenidadesAdmin] = useState([]);
  const [amenidadNombre, setAmenidadNombre] = useState("");
  const [amenidadDescripcion, setAmenidadDescripcion] = useState("");
  const [amenidadEditando, setAmenidadEditando] = useState(null);

  const [reporteInicio, setReporteInicio] = useState("");
  const [reporteFin, setReporteFin] = useState("");

  const [espacioDetalle, setEspacioDetalle] = useState(null);

  // Determinar si es administrador
  const esAdmin = usuario?.role === "ADMIN";

  // FUNCIÓN GENERAL PARA PETICIONES
  async function solicitar(url, opciones = {}) {
    const headers = {
      ...opciones.headers,
    };

    // Agregar JWT cuando exista.
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    // JSON, excepto cuando se envía FormData.
    if (opciones.body && !(opciones.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${API_URL}${url}`, {
      ...opciones,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    // Manejar errores HTTP.
    if (!response.ok) {
      if (response.status === 401 && token) {
        cerrarSesion();
      }

      throw new Error(
        data.message || `Error en la petición (${response.status}).`,
      );
    }

    return data;
  }

  // VALIDAR SESIÓN.
  useEffect(() => {
    if (!token) {
      return;
    }

    solicitar("/api/auth/me")
      .then((data) => {
        setUsuario(data.user);

        localStorage.setItem("usuario", JSON.stringify(data.user));
      })
      .catch(() => {});

    // Se ejecuta cuando cambia el token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // CARGAR AMENIDADES.
  useEffect(() => {
    solicitar("/api/spaces/amenities")
      .then((data) => {
        setAmenidades(data.data || []);
      })
      .catch(() => {});

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // CONSTRUIR URL DE FILTROS APLICADOS.
  const queryFiltros = useCallback(() => {
    const params = new URLSearchParams({
      page: String(pagina),
      limit: "6",
    });

    // Filtros numéricos.
    for (const key of ["capacityMin", "capacityMax", "priceMin", "priceMax"]) {
      if (filtrosAplicados[key] !== "") {
        params.set(key, filtrosAplicados[key]);
      }
    }

    // Fechas.
    for (const key of ["startAt", "endAt"]) {
      if (filtrosAplicados[key]) {
        params.set(key, new Date(filtrosAplicados[key]).toISOString());
      }
    }

    // Amenidades.
    if (filtrosAplicados.amenityIds.length > 0) {
      params.set("amenityIds", filtrosAplicados.amenityIds.join(","));
    }

    return params.toString();
  }, [pagina, filtrosAplicados]);

  // CARGAR CATÁLOGO.
  const cargarCatalogo = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const data = await solicitar(`/api/spaces?${queryFiltros()}`);

      setEspacios(data.data || []);

      setPaginacion(
        data.pagination || {
          page: pagina,
          totalPages: 1,
          total: (data.data || []).length,
        },
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, [queryFiltros, pagina]);

  // Actualizar catálogo cuando cambien los filtros la página o se solicite una actualización manual.
  useEffect(() => {
    cargarCatalogo();
  }, [cargarCatalogo, versionCatalogo]);

  // CARGAR ESPACIOS DESTACADOS PARA LA PÁGINA DE INICIO.
  async function cargarEspaciosDestacados() {
    try {
      const data = await solicitar("/api/spaces/featured");
      setEspaciosDestacados(data.data || []);
    } catch (err) {
      console.error("No se pudieron cargar los espacios destacados:", err);
    }
  }

  // CARGAR ESPACIOS PENDIENTES (SOLO ADMIN).
  async function cargarEspaciosPendientes() {
    if (!esAdmin) return;
    try {
      const data = await solicitar("/api/spaces/admin/pending");
      setEspaciosPendientes(data.data || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function revisarEspacio(space, status) {
    const accion = status === "APPROVED" ? "aprobar" : "rechazar";

    if (
      !window.confirm(`¿Estás seguro de que deseas ${accion} "${space.name}"?`)
    ) {
      return;
    }

    setCargando(true);
    setError("");
    setMensaje("");

    try {
      const data = await solicitar(`/api/spaces/${space.id}/approval`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });

      setMensaje(data.message || `Espacio ${accion}do correctamente.`);

      // Limpiar filtros y regresar a la primera página.
      setFiltros(FILTERS_EMPTY);
      setFiltrosAplicados(FILTERS_EMPTY);
      setPagina(1);

      // Actualizar la bandeja de revisión y los destacados.
      await Promise.all([
        cargarEspaciosPendientes(),
        cargarEspaciosDestacados(),
      ]);

      // FORZAR una nueva consulta del catálogo, esto funciona incluso si ya estábamos en página 1 y los filtros ya estaban vacíos
      setVersionCatalogo((actual) => actual + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarEspaciosDestacados();
    if (esAdmin) cargarEspaciosPendientes();
    else setEspaciosPendientes([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, esAdmin]);

  // REGISTRO E INICIO DE SESIÓN.
  async function manejarAutenticacion(event) {
    event.preventDefault();

    setMensaje("");
    setError("");
    setCargando(true);

    try {
      const registration = modoAuth === "registro";

      const data = await solicitar(
        registration ? "/api/auth/register" : "/api/auth/login",
        {
          method: "POST",

          body: JSON.stringify(
            registration
              ? {
                  name: nombre,
                  email,
                  password,
                }
              : {
                  email,
                  password,
                },
          ),
        },
      );

      setToken(data.token);
      setUsuario(data.user);

      localStorage.setItem("token", data.token);

      localStorage.setItem("usuario", JSON.stringify(data.user));

      setNombre("");
      setEmail("");
      setPassword("");

      setVista("catalogo");

      setMensaje("Sesión iniciada correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // CERRAR SESIÓN.
  function cerrarSesion() {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");

    setToken("");
    setUsuario(null);

    setVista("catalogo");
    setEspacioEditando(null);

    setMensaje("Has cerrado sesión.");
    setError("");
  }

  // ACTUALIZAR CAMPOS DEL FORMULARIO.
  function cambiarFormulario(event) {
    const { name, value } = event.target;

    setFormulario((current) => ({
      ...current,
      [name]: value,
    }));
  }

  // SELECCIONAR AMENIDADES.
  function cambiarAmenidades(id, checked, destino = "formulario") {
    const setter = destino === "formulario" ? setFormulario : setFiltros;

    setter((current) => ({
      ...current,

      amenityIds: checked
        ? [...current.amenityIds, id]
        : current.amenityIds.filter((item) => item !== id),
    }));
  }

  // PREPARAR CREACIÓN.
  function prepararCreacion() {
    setFormulario(FORM_EMPTY);
    setImagenes([]);
    setEspacioEditando(null);

    setMensaje("");
    setError("");

    setVista("crear");
  }

  // PREPARAR EDICIÓN.
  function prepararEdicion(space) {
    setFormulario({
      name: space.name || "",
      description: space.description || "",
      type: space.type || "ROOM",

      capacity: String(space.capacity || 1),

      hourlyPrice: String(space.hourlyPrice ?? 0),

      dailyPrice: String(space.dailyPrice ?? 0),

      amenityIds: (space.spaceAmenities || []).map((item) => item.amenityId),
      isFeatured: Boolean(space.isFeatured),
    });

    setImagenes([]);
    setImagenPortada(null);
    setEspacioEditando(space);

    setMensaje("");
    setError("");

    setVista("editar");
  }

  // GUARDAR ESPACIO.
  async function guardarEspacio(event) {
    event.preventDefault();

    setMensaje("");
    setError("");

    if (!esAdmin) {
      setError("Solo un administrador puede administrar espacios.");

      return;
    }

    const capacity = Number(formulario.capacity);

    const hourlyPrice = Number(formulario.hourlyPrice);

    const dailyPrice = Number(formulario.dailyPrice);

    // Validaciones
    if (
      !formulario.name.trim() ||
      !formulario.description.trim() ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      !Number.isFinite(hourlyPrice) ||
      hourlyPrice < 0 ||
      !Number.isFinite(dailyPrice) ||
      dailyPrice < 0
    ) {
      setError(
        "Revisa los datos: capacidad entera positiva y precios no negativos.",
      );

      return;
    }

    setCargando(true);

    try {
      // Convertir IDs de amenidades a nombres
      const amenitiesNames = formulario.amenityIds
        .map((id) => amenidades.find((amenity) => amenity.id === id)?.name)
        .filter(Boolean);

      // Crear un formulario que también puede enviar imágenes
      const body = new FormData();

      body.append("name", formulario.name.trim());
      body.append("description", formulario.description.trim());
      body.append("type", formulario.type);
      body.append("capacity", String(capacity));
      body.append("hourlyPrice", String(hourlyPrice));
      body.append("dailyPrice", String(dailyPrice));
      body.append("amenities", JSON.stringify(amenitiesNames));
      body.append("isFeatured", String(formulario.isFeatured));

      // Agregar la nueva portada, si se seleccionó.
      if (imagenPortada) {
        body.append("cover", imagenPortada);
      }

      // Agregar imágenes adicionales.
      imagenes.forEach((file) => {
        body.append("images", file);
      });

      if (espacioEditando) {
        await solicitar(`/api/spaces/${espacioEditando.id}`, {
          method: "PUT",
          body,
        });

        setMensaje("Espacio actualizado correctamente.");
      } else {
        await solicitar("/api/spaces", {
          method: "POST",
          body,
        });

        setMensaje("Espacio creado correctamente.");
      }

      // Limpiar formulario.
      setFormulario(FORM_EMPTY);
      setImagenes([]);
      setImagenPortada(null);
      setEspacioEditando(null);
      setPagina(1);
      setVista("catalogo");

      await Promise.all([
        cargarCatalogo(),
        cargarEspaciosDestacados(),
        cargarEspaciosPendientes(),
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // ELIMINAR ESPACIO
  async function eliminarEspacio(space) {
    if (!esAdmin) {
      return;
    }

    const confirmado = window.confirm(
      `¿Eliminar "${space.name}"? Esta acción no se puede deshacer.`,
    );

    if (!confirmado) {
      return;
    }

    setCargando(true);
    setError("");
    setMensaje("");

    try {
      await solicitar(`/api/spaces/${space.id}`, {
        method: "DELETE",
      });

      setMensaje("Espacio eliminado.");

      // Actualizar catálogo y destacados después de eliminar.
      await cargarEspaciosDestacados();

      // Forzar una nueva consulta del catálogo.
      setVersionCatalogo((actual) => actual + 1);

      await cargarCatalogo();
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // Consultar las amenidades registradas.
  async function cargarAmenidadesAdmin() {
    try {
      const data = await solicitar("/api/spaces/amenities");
      setAmenidadesAdmin(data.data || []);
    } catch (err) {
      setError(err.message);
    }
  }

  // Guardar una amenidad nueva o actualizar una existente.
  async function guardarAmenidad(event) {
    event.preventDefault();

    setError("");
    setMensaje("");

    try {
      const datos = {
        name: amenidadNombre.trim(),
        description: amenidadDescripcion.trim(),
      };

      if (!datos.name) {
        setError("Escribí el nombre de la amenidad.");
        return;
      }

      let respuesta;

      if (amenidadEditando) {
        // Si hay un ID, actualizamos.
        respuesta = await solicitar(`/api/amenities/${amenidadEditando}`, {
          method: "PUT",
          body: JSON.stringify(datos),
        });

        setMensaje("Amenidad actualizada correctamente.");
      } else {
        // Si no hay ID, creamos.
        respuesta = await solicitar("/api/amenities", {
          method: "POST",
          body: JSON.stringify(datos),
        });

        setMensaje("Amenidad creada correctamente.");
      }

      // Limpiar el formulario.
      setAmenidadNombre("");
      setAmenidadDescripcion("");
      setAmenidadEditando(null);

      await cargarAmenidadesAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  // Cargar una amenidad en el formulario para editarla.
  function prepararEdicionAmenidad(amenity) {
    setAmenidadEditando(amenity.id);
    setAmenidadNombre(amenity.name);
    setAmenidadDescripcion(amenity.description || "");
  }

  // Cancelar la edición.
  function cancelarEdicionAmenidad() {
    setAmenidadEditando(null);
    setAmenidadNombre("");
    setAmenidadDescripcion("");
  }

  // Eliminar una amenidad.
  async function eliminarAmenidad(id) {
    const confirmado = window.confirm(
      "¿Seguro que deseas eliminar esta amenidad?",
    );

    if (!confirmado) return;

    try {
      const data = await solicitar(`/api/amenities/${id}`, {
        method: "DELETE",
      });

      setMensaje(data.message || "Amenidad eliminada.");

      await cargarAmenidadesAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  // APLICAR FILTROS
  function aplicarFiltros(event) {
    event.preventDefault();

    // Copiar los filtros escritos a los filtros aplicados
    setFiltrosAplicados({
      ...filtros,
      amenityIds: [...filtros.amenityIds],
    });

    // Volver a la primera página.
    setPagina(1);
  }

  // LIMPIAR FILTROS
  function limpiarFiltros() {
    setFiltros(FILTERS_EMPTY);
    setFiltrosAplicados(FILTERS_EMPTY);
    setPagina(1);
  }

  // CARGAR RESERVAS DEL USUARIO.
  async function cargarMisReservas() {
    setCargando(true);
    setError("");

    try {
      const data = await solicitar("/api/bookings/my");

      setReservas(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // ABRIR MIS RESERVAS.
  async function abrirReservas() {
    setVista("reservas");

    await cargarMisReservas();
  }

  // CANCELAR RESERVA.
  async function cancelarReserva(booking) {
    const confirmado = window.confirm(
      `¿Cancelar la reserva #${booking.id} de ${booking.space.name}?`,
    );

    if (!confirmado) {
      return;
    }

    setCargando(true);
    setError("");
    setMensaje("");

    try {
      const result = await solicitar(`/api/bookings/${booking.id}/cancel`, {
        method: "PATCH",
      });

      setMensaje(result.message);

      await cargarMisReservas();
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // Abrir detalle de un espacio.
  function abrirDetalle(space) {
    setEspacioDetalle(space);
    setVista("detalle");
    setError("");
  }

  // ABRIR PERFIL.
  function abrirPerfil() {
    // Se rellenan nombre y correo con los datos de la sesión.
    // La contraseña siempre inicia vacía por seguridad.
    setPerfilFormulario({
      name: usuario?.name || "",
      email: usuario?.email || "",
      currentPassword: "",
      newPassword: "",
    });
    setMensaje("");
    setError("");
    setVista("perfil");
  }

  // ACTUALIZAR PERFIL.
  async function guardarPerfil(event) {
    event.preventDefault();
    setMensaje("");
    setError("");

    if (!perfilFormulario.name.trim() || !perfilFormulario.email.trim()) {
      setError("El nombre y el correo electrónico son obligatorios.");
      return;
    }

    if (
      perfilFormulario.newPassword &&
      perfilFormulario.newPassword.length < 8
    ) {
      setError("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setCargando(true);

    try {
      // Si newPassword está vacío, el backend debe conservar la contraseña actual.
      const data = await solicitar("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          name: perfilFormulario.name.trim(),
          email: perfilFormulario.email.trim(),
          currentPassword: perfilFormulario.currentPassword,
          newPassword: perfilFormulario.newPassword,
        }),
      });

      // La API devuelve el usuario actualizado dentro de data.user.
      const usuarioActualizado = data.user || data;
      setUsuario(usuarioActualizado);
      localStorage.setItem("usuario", JSON.stringify(usuarioActualizado));

      setPerfilFormulario((actual) => ({ ...actual, newPassword: "" }));
      setMensaje(data.message || "Perfil actualizado correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }
  // Consultar usuarios.
  async function cargarUsuariosAdmin() {
    try {
      setCargando(true);

      const data = await solicitar("/api/admin/users");

      setUsuariosAdmin(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // Cambiar el rol de un usuario.
  async function cambiarRolUsuario(id, role) {
    try {
      const data = await solicitar(`/api/admin/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });

      setMensaje(data.message);

      await cargarUsuariosAdmin();
    } catch (err) {
      setError(err.message);
    }
  }

  // Consultar reportes por período.
  async function cargarReportes(event) {
    event.preventDefault();

    if (!reporteInicio || !reporteFin) {
      setError("Selecciona las dos fechas.");
      return;
    }

    try {
      setCargando(true);

      const inicio = new Date(`${reporteInicio}T00:00:00.000Z`);
      const fin = new Date(`${reporteFin}T23:59:59.999Z`);

      const params = new URLSearchParams({
        startAt: inicio.toISOString(),
        endAt: fin.toISOString(),
      });

      const data = await solicitar(`/api/admin/reports?${params.toString()}`);

      setReportes(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // Confirmar una reserva como administrador
  async function confirmarReservaAdmin(bookingId) {
    try {
      const data = await solicitar(`/api/bookings/${bookingId}/confirm`, {
        method: "PATCH",
      });

      setMensaje(data.message || "Reserva confirmada.");

      // Actualizar las estadísticas
      await abrirDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  // CARGAR DASHBOARD
  async function abrirDashboard() {
    setVista("dashboard");
    setCargando(true);
    setError("");

    try {
      const data = await solicitar("/api/bookings/admin/dashboard");

      setDashboard(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // CARGAR HISTORIAL GENERAL DE RESERVAS: ADMIN
  async function cargarHistorialAdmin() {
    if (!esAdmin) {
      setError("No tienes permisos para consultar este historial.");
      return;
    }

    setCargando(true);
    setError("");
    setMensaje("");

    try {
      const data = await solicitar("/api/bookings/admin/history");

      setHistorialAdmin(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  // ABRIR HISTORIAL ADMINISTRATIVO
  async function abrirHistorialAdmin() {
    setVista("historialAdmin");
    await cargarHistorialAdmin();
  }

  // OBTENER URL DE IMAGEN.
  function obtenerImagen(space) {
    const image = space.images?.[0];

    if (!image?.url) {
      return "";
    }

    return image.url.startsWith("http") ? image.url : `${API_URL}${image.url}`;
  }

  // Reservas que todavía están activas.
  const reservasActivas = reservas.filter(
    (booking) =>
      ["PENDING", "CONFIRMED"].includes(booking.status) &&
      new Date(booking.endAt) >= new Date(),
  );

  // Reservas canceladas o que ya terminaron.
  const historialReservas = reservas.filter(
    (booking) =>
      booking.status === "CANCELLED" || new Date(booking.endAt) < new Date(),
  );
  return (
    <div className="app">
      {/* BARRA DE NAVEGACIÓN */}
      <header className="barra-superior">
        <button className="marca" onClick={() => setVista("catalogo")}>
          Coworking
        </button>

        <nav className="navegacion">
          <button
            className="boton-secundario"
            onClick={() => {
              setVista("catalogo");
              setError("");
            }}
          >
            Catálogo
          </button>

          {token && (
            <>
              <button className="boton-secundario" onClick={abrirReservas}>
                Mis reservas
              </button>

              <button className="boton-secundario" onClick={abrirPerfil}>
                Mi perfil
              </button>
            </>
          )}

          {token && esAdmin && (
            <>
              <button className="boton-secundario" onClick={abrirDashboard}>
                Dashboard
              </button>

              <button className="boton-principal" onClick={prepararCreacion}>
                + Crear espacio
              </button>
              <button
                className="boton-secundario"
                onClick={() => {
                  setVista("amenidadesAdmin");
                  cargarAmenidadesAdmin();
                  setError("");
                  setMensaje("");
                }}
              >
                Amenidades
              </button>
              <button
                className="boton-secundario"
                onClick={() => {
                  setVista("usuariosAdmin");
                  cargarUsuariosAdmin();
                }}
              >
                Usuarios
              </button>

              <button
                className="boton-secundario"
                onClick={() => setVista("reportesAdmin")}
              >
                Reportes
              </button>
              <button
                className="boton-secundario"
                onClick={abrirHistorialAdmin}
              >
                Historial de reservas
              </button>
            </>
          )}

          {token ? (
            <>
              <span className="usuario-sesion">
                {usuario?.name || "Usuario"}
                {" · "}
                {usuario?.role || ""}
              </span>

              <button className="boton-secundario" onClick={cerrarSesion}>
                Cerrar sesión
              </button>
            </>
          ) : (
            <button
              className="boton-secundario"
              onClick={() => {
                setModoAuth("login");
                setVista("auth");
              }}
            >
              Iniciar sesión
            </button>
          )}
        </nav>
      </header>

      <main className="contenido">
        {/* MENSAJES */}
        {mensaje && (
          <div className="mensaje mensaje-exito" role="status">
            {mensaje}
          </div>
        )}

        {error && (
          <div className="mensaje mensaje-error" role="alert">
            {error}
          </div>
        )}

        {/* AUTENTICACIÓN */}
        {vista === "auth" && (
          <section className="panel-formulario">
            <h1>
              {modoAuth === "registro" ? "Crear cuenta" : "Iniciar sesión"}
            </h1>

            <form onSubmit={manejarAutenticacion}>
              {modoAuth === "registro" && (
                <label>
                  Nombre completo
                  <input
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    required
                  />
                </label>
              )}

              <label>
                Correo electrónico
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>

              <label>
                Contraseña
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </label>

              <button
                className="boton-principal"
                type="submit"
                disabled={cargando}
              >
                {cargando
                  ? "Procesando..."
                  : modoAuth === "registro"
                    ? "Registrarme"
                    : "Entrar"}
              </button>
            </form>

            <p className="cambiar-modo">
              {modoAuth === "registro"
                ? "¿Ya tienes cuenta?"
                : "¿Todavía no tienes cuenta?"}

              <button
                className="enlace"
                onClick={() =>
                  setModoAuth(modoAuth === "registro" ? "login" : "registro")
                }
              >
                {modoAuth === "registro" ? " Inicia sesión" : " Regístrate"}
              </button>
            </p>
          </section>
        )}

        {/* CREAR / EDITAR ESPACIO */}
        {(vista === "crear" || vista === "editar") && (
          <section className="panel-formulario formulario-espacio">
            <h1>{vista === "editar" ? "Editar espacio" : "Crear espacio"}</h1>

            {!esAdmin ? (
              <p>Necesitas una sesión de administrador.</p>
            ) : (
              <form onSubmit={guardarEspacio}>
                <label>
                  Nombre del espacio
                  <input
                    name="name"
                    value={formulario.name}
                    onChange={cambiarFormulario}
                    required
                  />
                </label>

                <label>
                  Descripción
                  <textarea
                    name="description"
                    value={formulario.description}
                    onChange={cambiarFormulario}
                    rows={4}
                    required
                  />
                </label>

                <label>
                  Tipo
                  <select
                    name="type"
                    value={formulario.type}
                    onChange={cambiarFormulario}
                  >
                    <option value="ROOM">Sala</option>

                    <option value="DESK">Escritorio</option>
                  </select>
                </label>

                <label>
                  Capacidad
                  <input
                    name="capacity"
                    type="number"
                    min="1"
                    step="1"
                    value={formulario.capacity}
                    onChange={cambiarFormulario}
                    required
                  />
                </label>

                <label>
                  Precio por hora (Q)
                  <input
                    name="hourlyPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formulario.hourlyPrice}
                    onChange={cambiarFormulario}
                    required
                  />
                </label>

                <label>
                  Precio por día (Q)
                  <input
                    name="dailyPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formulario.dailyPrice}
                    onChange={cambiarFormulario}
                    required
                  />
                </label>

                {/* AMENIDADES DEL ESPACIO */}
                <fieldset className="amenidades-check">
                  <legend>Amenidades</legend>

                  {amenidades.length > 0 ? (
                    amenidades.map((amenity) => (
                      <label key={amenity.id}>
                        <input
                          type="checkbox"
                          checked={formulario.amenityIds.includes(amenity.id)}
                          onChange={(e) =>
                            cambiarAmenidades(amenity.id, e.target.checked)
                          }
                        />

                        {amenity.name}
                      </label>
                    ))
                  ) : (
                    <small>Ejecuta el seed para cargar amenidades.</small>
                  )}
                </fieldset>

                <label className="check-destacado">
                  <input
                    type="checkbox"
                    checked={Boolean(formulario.isFeatured)}
                    onChange={(e) =>
                      setFormulario((current) => ({
                        ...current,
                        isFeatured: e.target.checked,
                      }))
                    }
                  />
                  Mostrar en la sección de espacios destacados (cuando esté
                  aprobado)
                </label>

                {/* IMAGEN DE PORTADA */}
                {(vista === "crear" || vista === "editar") && (
                  <>
                    <label>
                      Imagen de portada
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          setImagenPortada(e.target.files?.[0] || null)
                        }
                      />
                      <small>
                        {vista === "editar"
                          ? "Seleccioná una imagen solamente si querés reemplazar la portada actual."
                          : "Esta será la imagen principal del espacio."}
                      </small>
                    </label>

                    {/* IMÁGENES ADICIONALES */}
                    <label>
                      Agregar imágenes a la galería
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(e) =>
                          setImagenes(Array.from(e.target.files || []))
                        }
                      />
                      <small>
                        Hasta 5 imágenes adicionales de 5 MB cada una.
                      </small>
                    </label>
                  </>
                )}
                {vista === "editar" && (
                  <p className="nota">
                    Se actualizan los datos y amenidades. Se conservan las
                    imágenes existentes.
                  </p>
                )}

                <div className="acciones-formulario">
                  <button className="boton-principal" disabled={cargando}>
                    {cargando
                      ? "Guardando..."
                      : vista === "editar"
                        ? "Guardar cambios"
                        : "Crear espacio"}
                  </button>

                  <button
                    className="boton-secundario"
                    type="button"
                    onClick={() => {
                      setVista("catalogo");
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* CATÁLOGO Y BUSCADOR */}
        {vista === "catalogo" && (
          <>
            <section className="encabezado-catalogo">
              <div>
                <p className="texto-superior">ENCUENTRA TU LUGAR</p>

                <h1>Espacios de coworking</h1>

                <p>
                  Filtra por capacidad, amenidades, precio y disponibilidad.
                </p>
              </div>
            </section>

            {/* ESPACIOS DESTACADOS */}
            {espaciosDestacados.length > 0 && (
              <section className="seccion-destacados">
                <div className="encabezado-seccion">
                  <p className="texto-superior">SELECCIÓN ESPECIAL</p>
                  <h2>Espacios destacados</h2>
                  <p>Conoce algunos de nuestros espacios recomendados.</p>
                </div>
                <div className="catalogo-grid">
                  {espaciosDestacados.map((space) => (
                    <article
                      className="tarjeta-espacio tarjeta-destacada"
                      key={`destacado-${space.id}`}
                    >
                      <div className="contenedor-imagen">
                        {obtenerImagen(space) ? (
                          <img
                            src={obtenerImagen(space)}
                            alt={space.name}
                            className="imagen-espacio"
                          />
                        ) : (
                          <div className="imagen-sin-foto">
                            Sin imagen disponible
                          </div>
                        )}
                      </div>
                      <div className="datos-espacio">
                        <span className="etiqueta-destacado">★ Destacado</span>
                        <h2>{space.name}</h2>
                        <p className="descripcion">{space.description}</p>
                        <p className="detalle">
                          <strong>Capacidad:</strong> {space.capacity} personas
                        </p>
                        <div className="precios">
                          <span>
                            Q{Number(space.hourlyPrice).toFixed(2)}
                            <small> / hora</small>
                          </span>
                          <span>
                            Q{Number(space.dailyPrice).toFixed(2)}
                            <small> / día</small>
                          </span>
                        </div>
                        <button
                          className="boton-secundario"
                          onClick={() => abrirDetalle(space)}
                        >
                          Ver detalle
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* BANDEJA DE APROBACIÓN PARA ADMIN */}
            {esAdmin && (
              <section className="panel-revision">
                <div className="encabezado-seccion">
                  <p className="texto-superior">ADMINISTRACIÓN</p>
                  <h2>Revisión de espacios pendientes</h2>
                  <p>
                    Los espacios nuevos no aparecen en el catálogo hasta ser
                    aprobados.
                  </p>
                </div>
                {espaciosPendientes.length === 0 ? (
                  <p>No hay espacios pendientes de revisión.</p>
                ) : (
                  <div className="lista-pendientes">
                    {espaciosPendientes.map((space) => (
                      <article
                        className="pendiente-item"
                        key={`pendiente-${space.id}`}
                      >
                        <div>
                          <strong>{space.name}</strong>
                          <p>{space.description}</p>
                          <small>
                            Capacidad: {space.capacity} · Q
                            {Number(space.hourlyPrice).toFixed(2)} por hora
                          </small>
                        </div>
                        <div className="acciones-revision">
                          <button
                            className="boton-principal"
                            disabled={cargando}
                            onClick={() => revisarEspacio(space, "APPROVED")}
                          >
                            Aprobar
                          </button>
                          <button
                            className="boton-eliminar"
                            disabled={cargando}
                            onClick={() => revisarEspacio(space, "REJECTED")}
                          >
                            Rechazar
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* FORMULARIO DE FILTROS */}
            <form className="filtros-busqueda" onSubmit={aplicarFiltros}>
              <h2>Buscador cruzado</h2>

              <div className="filtros-grid">
                <label>
                  Capacidad mínima
                  <input
                    type="number"
                    min="1"
                    value={filtros.capacityMin}
                    onChange={(e) =>
                      setFiltros({
                        ...filtros,
                        capacityMin: e.target.value,
                      })
                    }
                    placeholder="Personas"
                  />
                </label>

                <label>
                  Capacidad máxima
                  <input
                    type="number"
                    min="1"
                    value={filtros.capacityMax}
                    onChange={(e) =>
                      setFiltros({
                        ...filtros,
                        capacityMax: e.target.value,
                      })
                    }
                    placeholder="Personas"
                  />
                </label>

                <label>
                  Precio/hora mínimo (Q)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={filtros.priceMin}
                    onChange={(e) =>
                      setFiltros({
                        ...filtros,
                        priceMin: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Precio/hora máximo (Q)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={filtros.priceMax}
                    onChange={(e) =>
                      setFiltros({
                        ...filtros,
                        priceMax: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Disponible desde
                  <input
                    type="datetime-local"
                    value={filtros.startAt}
                    onChange={(e) =>
                      setFiltros({
                        ...filtros,
                        startAt: e.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Disponible hasta
                  <input
                    type="datetime-local"
                    value={filtros.endAt}
                    onChange={(e) =>
                      setFiltros({
                        ...filtros,
                        endAt: e.target.value,
                      })
                    }
                  />
                </label>
              </div>

              {/* FILTRO DE AMENIDADES */}
              <fieldset className="amenidades-check">
                <legend>
                  Amenidades (se requieren todas las seleccionadas)
                </legend>

                {amenidades.map((amenity) => (
                  <label key={amenity.id}>
                    <input
                      type="checkbox"
                      checked={filtros.amenityIds.includes(amenity.id)}
                      onChange={(e) =>
                        cambiarAmenidades(
                          amenity.id,
                          e.target.checked,
                          "filtros",
                        )
                      }
                    />

                    {amenity.name}
                  </label>
                ))}
              </fieldset>

              <div className="acciones-formulario">
                <button className="boton-principal" type="submit">
                  Buscar espacios
                </button>

                <button
                  className="boton-secundario"
                  type="button"
                  onClick={limpiarFiltros}
                >
                  Limpiar filtros
                </button>
              </div>
            </form>

            {cargando && <p>Cargando información...</p>}

            {!cargando && espacios.length === 0 && !error && (
              <div className="estado-vacio">
                <h2>No hay espacios que coincidan</h2>

                <p>Modifica los filtros o limpia la búsqueda.</p>
              </div>
            )}

            {/* TARJETAS DE ESPACIOS */}
            <section className="catalogo-grid">
              {espacios.map((space) => (
                <article className="tarjeta-espacio" key={space.id}>
                  <div className="contenedor-imagen">
                    {obtenerImagen(space) ? (
                      <img
                        src={obtenerImagen(space)}
                        alt={space.name}
                        className="imagen-espacio"
                      />
                    ) : (
                      <div className="imagen-sin-foto">
                        Sin imagen disponible
                      </div>
                    )}
                  </div>

                  <div className="datos-espacio">
                    <span className="etiqueta-tipo">
                      {space.type === "ROOM" ? "Sala" : "Escritorio"}
                    </span>

                    <h2>{space.name}</h2>

                    <p className="descripcion">{space.description}</p>

                    <p className="detalle">
                      <strong>Capacidad:</strong> {space.capacity} personas
                    </p>

                    {/* MOSTRAR AMENIDADES */}
                    {space.spaceAmenities?.length > 0 && (
                      <div className="amenity-chips">
                        {space.spaceAmenities.map((item) => (
                          <span key={item.amenityId}>{item.amenity.name}</span>
                        ))}
                      </div>
                    )}

                    <div className="precios">
                      <span>
                        Q{Number(space.hourlyPrice).toFixed(2)}
                        <small> / hora</small>
                      </span>

                      <span>
                        Q{Number(space.dailyPrice).toFixed(2)}
                        <small> / día</small>
                      </span>
                    </div>

                    {/* VER DETALLE: DISPONIBLE PARA TODOS */}
                    <div className="acciones-tarjeta">
                      <button
                        className="boton-secundario"
                        onClick={() => abrirDetalle(space)}
                      >
                        Ver detalle
                      </button>
                    </div>

                    {/* ACCIONES ADMINISTRATIVAS */}
                    {esAdmin && (
                      <div className="acciones-tarjeta">
                        <button
                          className="boton-editar"
                          onClick={() => prepararEdicion(space)}
                        >
                          Editar
                        </button>

                        <button
                          className="boton-eliminar"
                          onClick={() => eliminarEspacio(space)}
                          disabled={cargando}
                        >
                          Eliminar
                        </button>
                      </div>
                    )}

                    {/* COMPONENTE DE RESERVAS ORIGINAL */}
                    <ReservaEspacio space={space} token={token} />
                  </div>
                </article>
              ))}
            </section>

            {/* PAGINACIÓN */}
            {paginacion.totalPages > 1 && (
              <nav className="paginacion">
                <button
                  className="boton-secundario"
                  disabled={pagina <= 1 || cargando}
                  onClick={() => setPagina((n) => n - 1)}
                >
                  Anterior
                </button>

                <span>
                  Página {pagina} de {paginacion.totalPages}
                </span>

                <button
                  className="boton-secundario"
                  disabled={pagina >= paginacion.totalPages || cargando}
                  onClick={() => setPagina((n) => n + 1)}
                >
                  Siguiente
                </button>
              </nav>
            )}

            <p className="total-resultados">
              Espacios encontrados: {paginacion.total ?? espacios.length}
            </p>

            {!token && (
              <p className="aviso-cuenta">
                ¿Tienes una cuenta?{" "}
                <button
                  className="enlace"
                  onClick={() => {
                    setModoAuth("login");
                    setVista("auth");
                  }}
                >
                  Inicia sesión
                </button>{" "}
                o{" "}
                <button
                  className="enlace"
                  onClick={() => {
                    setModoAuth("registro");
                    setVista("auth");
                  }}
                >
                  regístrate
                </button>
                .
              </p>
            )}
          </>
        )}

        {/* DETALLE DE ESPACIO */}
        {vista === "detalle" && espacioDetalle && (
          <section className="panel-formulario">
            <button
              className="boton-secundario"
              onClick={() => setVista("catalogo")}
            >
              Volver al catálogo
            </button>

            <h1>{espacioDetalle.name}</h1>

            <p>{espacioDetalle.description}</p>

            <p>Capacidad: {espacioDetalle.capacity} personas</p>

            <p>
              Precio por hora: Q{Number(espacioDetalle.hourlyPrice).toFixed(2)}
            </p>

            <p>
              Precio por día: Q{Number(espacioDetalle.dailyPrice).toFixed(2)}
            </p>

            <div className="galeria-espacio">
              {espacioDetalle.images?.map((image) => (
                <img
                  key={image.id}
                  src={
                    image.url.startsWith("http")
                      ? image.url
                      : `${API_URL}${image.url}`
                  }
                  alt={espacioDetalle.name}
                />
              ))}
            </div>

            <h2>Facilidades disponibles</h2>

            <ul>
              {espacioDetalle.spaceAmenities?.map((item) => (
                <li key={item.amenityId}>{item.amenity.name}</li>
              ))}
            </ul>

            <h2>Reservar este espacio</h2>

            <ReservaEspacio space={espacioDetalle} token={token} />
          </section>
        )}

        {/* MIS RESERVAS */}
        {vista === "reservas" && (
          <section className="seccion-reservas">
            <div className="encabezado-catalogo">
              <div>
                <p className="texto-superior">CUENTA</p>

                <h1>Mis reservas</h1>

                <p>
                  Consulta tus reservaciones y cancela las que sigan activas.
                </p>
              </div>
            </div>

            {cargando && <p>Cargando reservas...</p>}

            {!cargando && reservas.length === 0 && (
              <div className="estado-vacio">
                <h2>No tienes reservas</h2>

                <p>Cuando reserves un espacio aparecerá aquí.</p>
              </div>
            )}

            <h2>Reservas activas</h2>

            <div className="reservas-grid">
              {reservasActivas.map((booking) => (
                <article className="reserva-card" key={booking.id}>
                  <span
                    className={`status status-${booking.status.toLowerCase()}`}
                  >
                    {booking.status}
                  </span>

                  <h2>{booking.space.name}</h2>

                  <p>Inicio: {fechaTexto(booking.startAt)}</p>
                  <p>Fin: {fechaTexto(booking.endAt)}</p>

                  <p>Total: Q{Number(booking.totalPrice).toFixed(2)}</p>

                  <button
                    className="boton-eliminar"
                    disabled={cargando}
                    onClick={() => cancelarReserva(booking)}
                  >
                    Cancelar reserva
                  </button>
                </article>
              ))}
            </div>
            <h2>Historial de reservas</h2>

            <div className="reservas-grid">
              {historialReservas.map((booking) => (
                <article className="reserva-card" key={booking.id}>
                  <span
                    className={`status status-${booking.status.toLowerCase()}`}
                  >
                    {booking.status === "CANCELLED"
                      ? "CANCELADA"
                      : "FINALIZADA"}
                  </span>

                  <h2>{booking.space.name}</h2>

                  <p>Inicio: {fechaTexto(booking.startAt)}</p>
                  <p>Fin: {fechaTexto(booking.endAt)}</p>

                  <p>Total: Q{Number(booking.totalPrice).toFixed(2)}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* PERFIL DEL USUARIO */}
        {vista === "perfil" && (
          <section className="panel-formulario">
            <h1>Mi perfil</h1>
            <p>
              Actualiza tus datos personales y, si lo deseas, tu contraseña.
            </p>

            <form onSubmit={guardarPerfil}>
              <label>
                Nombre completo
                <input
                  type="text"
                  value={perfilFormulario.name}
                  onChange={(event) =>
                    setPerfilFormulario({
                      ...perfilFormulario,
                      name: event.target.value,
                    })
                  }
                  required
                />
              </label>

              <label>
                Correo electrónico
                <input
                  type="email"
                  value={perfilFormulario.email}
                  onChange={(event) =>
                    setPerfilFormulario({
                      ...perfilFormulario,
                      email: event.target.value,
                    })
                  }
                  required
                />
              </label>

              <label>
                Contraseña actual
                <input
                  type="password"
                  value={perfilFormulario.currentPassword}
                  onChange={(event) =>
                    setPerfilFormulario({
                      ...perfilFormulario,
                      currentPassword: event.target.value,
                    })
                  }
                  autoComplete="current-password"
                  placeholder="Escribe tu contraseña actual"
                />
              </label>

              <label>
                Nueva contraseña (opcional)
                <input
                  type="password"
                  value={perfilFormulario.newPassword}
                  onChange={(event) =>
                    setPerfilFormulario({
                      ...perfilFormulario,
                      newPassword: event.target.value,
                    })
                  }
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Déjala vacía para conservar la actual"
                />
                <small>
                  Para cambiar tu contraseña, escribe primero tu contraseña
                  actual. La nueva contraseña debe tener al menos 8 caracteres.
                  Si dejas ambos campos vacíos, conservarás tu contraseña
                  actual.
                </small>
              </label>

              <div className="acciones-formulario">
                <button className="boton-principal" disabled={cargando}>
                  {cargando ? "Guardando..." : "Guardar perfil"}
                </button>

                <button
                  className="boton-secundario"
                  type="button"
                  onClick={() => setVista("catalogo")}
                >
                  Volver al catálogo
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ADMINISTRACIÓN DE USUARIOS */}
        {vista === "usuariosAdmin" && esAdmin && (
          <section className="panel-formulario">
            <h1>Gestión de usuarios</h1>

            <button className="boton-secundario" onClick={cargarUsuariosAdmin}>
              Actualizar
            </button>

            <div className="reservas-grid">
              {usuariosAdmin.map((user) => (
                <article className="reserva-card" key={user.id}>
                  <h2>{user.name}</h2>

                  <p>{user.email}</p>

                  <p>
                    Rol actual: <strong>{user.role.name}</strong>
                  </p>

                  <label>
                    Cambiar rol
                    <select
                      value={user.role.name}
                      disabled={user.id === usuario.id}
                      onChange={(e) =>
                        cambiarRolUsuario(user.id, e.target.value)
                      }
                    >
                      <option value="CLIENT">Cliente</option>
                      <option value="ADMIN">Administrador</option>
                    </select>
                  </label>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* HISTORIAL GENERAL DE RESERVAS: ADMIN */}
        {vista === "historialAdmin" && esAdmin && (
          <section className="panel-formulario">
            <div className="encabezado-catalogo">
              <div>
                <p className="texto-superior">ADMINISTRACIÓN</p>

                <h1>Historial general de reservas</h1>

                <p>
                  Consulta las reservas realizadas por todos los usuarios del
                  sistema, incluyendo las pendientes, confirmadas, canceladas y
                  finalizadas.
                </p>
              </div>

              <button
                className="boton-secundario"
                onClick={cargarHistorialAdmin}
                disabled={cargando}
              >
                Actualizar historial
              </button>
            </div>

            {cargando && <p>Cargando historial de reservas...</p>}

            {!cargando && historialAdmin.length === 0 && (
              <div className="estado-vacio">
                <h2>No hay reservas registradas</h2>
                <p>Cuando los usuarios realicen reservas aparecerán aquí.</p>
              </div>
            )}

            {!cargando && historialAdmin.length > 0 && (
              <>
                <div className="metricas-grid">
                  <article className="metrica">
                    <span>Total de reservas</span>
                    <strong>{historialAdmin.length}</strong>
                  </article>

                  <article className="metrica">
                    <span>Pendientes</span>
                    <strong>
                      {
                        historialAdmin.filter(
                          (booking) => booking.status === "PENDING",
                        ).length
                      }
                    </strong>
                  </article>

                  <article className="metrica">
                    <span>Confirmadas</span>
                    <strong>
                      {
                        historialAdmin.filter(
                          (booking) => booking.status === "CONFIRMED",
                        ).length
                      }
                    </strong>
                  </article>

                  <article className="metrica">
                    <span>Canceladas</span>
                    <strong>
                      {
                        historialAdmin.filter(
                          (booking) => booking.status === "CANCELLED",
                        ).length
                      }
                    </strong>
                  </article>
                </div>

                <h2>Reservas registradas</h2>

                <div className="reservas-grid">
                  {historialAdmin.map((booking) => (
                    <article className="reserva-card" key={booking.id}>
                      <span
                        className={`status status-${booking.status.toLowerCase()}`}
                      >
                        {booking.status === "PENDING"
                          ? "PENDIENTE"
                          : booking.status === "CONFIRMED"
                            ? "CONFIRMADA"
                            : "CANCELADA"}
                      </span>

                      <h2>Reserva #{booking.id}</h2>

                      <p>
                        <strong>Cliente:</strong>{" "}
                        {booking.user?.name || "Usuario no disponible"}
                      </p>

                      <p>
                        <strong>Correo:</strong>{" "}
                        {booking.user?.email || "No disponible"}
                      </p>

                      <p>
                        <strong>Espacio:</strong>{" "}
                        {booking.space?.name || "Espacio no disponible"}
                      </p>

                      <p>
                        <strong>Inicio:</strong> {fechaTexto(booking.startAt)}
                      </p>

                      <p>
                        <strong>Fin:</strong> {fechaTexto(booking.endAt)}
                      </p>

                      <p>
                        <strong>Total:</strong> Q
                        {Number(booking.totalPrice).toFixed(2)}
                      </p>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
        {/* REPORTES ADMINISTRATIVOS */}
        {vista === "reportesAdmin" && esAdmin && (
          <section className="panel-formulario">
            <h1>Reportes de reservas</h1>

            <form onSubmit={cargarReportes}>
              <label>
                Fecha inicial
                <input
                  type="date"
                  value={reporteInicio}
                  onChange={(e) => setReporteInicio(e.target.value)}
                  required
                />
              </label>

              <label>
                Fecha final
                <input
                  type="date"
                  value={reporteFin}
                  onChange={(e) => setReporteFin(e.target.value)}
                  required
                />
              </label>

              <button className="boton-principal" type="submit">
                Generar reporte
              </button>
            </form>

            {reportes && (
              <>
                <div className="metricas-grid">
                  <article className="metrica">
                    <span>Reservas totales</span>
                    <strong>{reportes.totalBookings}</strong>
                  </article>

                  <article className="metrica">
                    <span>Confirmadas</span>
                    <strong>{reportes.confirmedBookings}</strong>
                  </article>

                  <article className="metrica">
                    <span>Canceladas</span>
                    <strong>{reportes.cancelledBookings}</strong>
                  </article>

                  <article className="metrica">
                    <span>Ingresos confirmados</span>
                    <strong>Q{Number(reportes.revenue).toFixed(2)}</strong>
                  </article>
                </div>

                <h2>Espacios más populares</h2>

                {reportes.popularSpaces.map((space) => (
                  <article className="reserva-card" key={space.spaceId}>
                    <strong>{space.name}</strong>
                    <p>Reservas: {space.bookings}</p>
                  </article>
                ))}

                <h2>Reservas del período</h2>

                {reportes.bookings.map((booking) => (
                  <article className="reserva-card" key={booking.id}>
                    <h3>{booking.space.name}</h3>
                    <p>Cliente: {booking.user.name}</p>
                    <p>Estado: {booking.status}</p>
                    <p>Inicio: {fechaTexto(booking.startAt)}</p>
                    <p>Fin: {fechaTexto(booking.endAt)}</p>
                    <p>Total: Q{Number(booking.totalPrice).toFixed(2)}</p>

                    {booking.status === "PENDING" && (
                      <button
                        className="boton-principal"
                        onClick={() => confirmarReservaAdmin(booking.id)}
                      >
                        Confirmar reserva
                      </button>
                    )}
                  </article>
                ))}
              </>
            )}
          </section>
        )}

        {/* ADMINISTRACIÓN DE AMENIDADES */}
        {vista === "amenidadesAdmin" && esAdmin && (
          <section className="panel-formulario">
            <h1>Gestión de amenidades</h1>

            <form onSubmit={guardarAmenidad}>
              <label>
                Nombre
                <input
                  value={amenidadNombre}
                  onChange={(e) => setAmenidadNombre(e.target.value)}
                  required
                />
              </label>

              <label>
                Descripción
                <textarea
                  value={amenidadDescripcion}
                  onChange={(e) => setAmenidadDescripcion(e.target.value)}
                />
              </label>

              <button className="boton-principal" type="submit">
                Crear amenidad
              </button>
            </form>

            <h2>Amenidades existentes</h2>

            {amenidadesAdmin.map((item) => (
              <article className="reserva-card" key={item.id}>
                <h3>{item.name}</h3>

                <p>{item.description || "Sin descripción"}</p>

                <button
                  className="boton-eliminar"
                  onClick={() => eliminarAmenidad(item.id)}
                >
                  Eliminar
                </button>
              </article>
            ))}
          </section>
        )}

        {/* DASHBOARD ADMINISTRATIVO */}
        {vista === "dashboard" && (
          <section className="dashboard-admin">
            <div className="encabezado-catalogo">
              <div>
                <p className="texto-superior">ADMINISTRACIÓN</p>

                <h1>Dashboard de ocupación</h1>

                <p>
                  Indicadores generales y ocupación estimada para los próximos
                  30 días.
                </p>
              </div>

              <button className="boton-secundario" onClick={abrirDashboard}>
                Actualizar
              </button>
            </div>

            {cargando && <p>Cargando estadísticas...</p>}

            {dashboard && (
              <>
                {/* MÉTRICAS */}
                <div className="metricas-grid">
                  <article className="metrica">
                    <span>Espacios aprobados</span>

                    <strong>{dashboard.metrics.approvedSpaces}</strong>
                  </article>

                  <article className="metrica">
                    <span>Reservas totales</span>

                    <strong>{dashboard.metrics.totalBookings}</strong>
                  </article>

                  <article className="metrica">
                    <span>Reservas activas</span>

                    <strong>{dashboard.metrics.activeBookings}</strong>
                  </article>

                  <article className="metrica">
                    <span>Reservas canceladas</span>

                    <strong>{dashboard.metrics.cancelledBookings}</strong>
                  </article>

                  <article className="metrica">
                    <span>Usuarios registrados</span>

                    <strong>{dashboard.metrics.users}</strong>
                  </article>

                  <article className="metrica">
                    <span>Ingresos confirmados</span>

                    <strong>
                      Q{dashboard.metrics.confirmedRevenue.toFixed(2)}
                    </strong>
                  </article>
                </div>

                {/* OCUPACIÓN */}
                <article className="ocupacion-panel">
                  <h2>Ocupación de los próximos 30 días</h2>

                  <div className="barra-ocupacion">
                    <div
                      style={{
                        width: `${dashboard.metrics.occupancyPercent}%`,
                      }}
                    />
                  </div>

                  <strong>{dashboard.metrics.occupancyPercent}%</strong>

                  <p>
                    {dashboard.metrics.bookedHoursNext30Days} horas reservadas
                    de {dashboard.metrics.availableHoursNext30Days} horas
                    potenciales.
                  </p>

                  <small>
                    Período: {fechaTexto(dashboard.period.startAt)}
                    {" – "}
                    {fechaTexto(dashboard.period.endAt)}
                  </small>
                </article>

                {/* ESTADOS */}
                <article className="ocupacion-panel">
                  <h2>Reservas por estado</h2>

                  <div className="estado-metricas">
                    <span>
                      Pendientes:{" "}
                      <strong>{dashboard.bookingStatus.pending}</strong>
                    </span>

                    <span>
                      Confirmadas:{" "}
                      <strong>{dashboard.bookingStatus.confirmed}</strong>
                    </span>

                    <span>
                      Canceladas:{" "}
                      <strong>{dashboard.bookingStatus.cancelled}</strong>
                    </span>
                  </div>
                </article>
              </>
            )}
          </section>
        )}
      </main>

      <footer className="pie-pagina">
        Sistema de espacios de coworking · Fase 4
      </footer>
    </div>
  );
}

export default App;
