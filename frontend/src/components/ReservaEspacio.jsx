import { useState } from "react";
import "./ReservaEspacio.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

// Convierte la fecha local del formulario a UTC.
function convertirAUTC(fechaLocal) {
  if (!fechaLocal) return "";

  return new Date(fechaLocal).toISOString();
}

// Obtiene la hora y el día de Guatemala a partir de una fecha UTC.
function obtenerHorarioGuatemala(fecha) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Guatemala",
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);

  const dia = partes.find((parte) => parte.type === "weekday").value;
  const hora = Number(partes.find((parte) => parte.type === "hour").value);

  return {
    dia,
    hora,
  };
}

// Calcula una estimación con las mismas reglas del backend.
function calcularPrecio(inicio, fin, space) {
  if (!inicio || !fin) return null;

  const fechaInicio = new Date(inicio);
  const fechaFin = new Date(fin);

  if (
    Number.isNaN(fechaInicio.getTime()) ||
    Number.isNaN(fechaFin.getTime()) ||
    fechaFin <= fechaInicio
  ) {
    return null;
  }

  const precioHora = Number(space.hourlyPrice);
  const precioDia = Number(space.dailyPrice);

  const diferencia = fechaFin.getTime() - fechaInicio.getTime();

  // Cada hora iniciada cuenta como una hora completa.
  const horas = Math.ceil(diferencia / 3600000);

  const diasCompletos = Math.floor(horas / 24);
  const horasRestantes = horas % 24;

  const precioBase = diasCompletos * precioDia + horasRestantes * precioHora;

  let recargoFinSemana = 0;
  let recargoNocturno = 0;

  // Evaluamos cada hora según el horario de Guatemala.
  for (let i = 0; i < horas; i++) {
    const fechaHora = new Date(fechaInicio.getTime() + i * 60 * 60 * 1000);

    const { dia, hora } = obtenerHorarioGuatemala(fechaHora);

    // Recargo de sábado y domingo: 20%.
    if (dia === "Sat" || dia === "Sun") {
      recargoFinSemana += precioHora * 0.2;
    }

    // Recargo nocturno de 22:00 a 06:00 de Guatemala: 15%.
    if (hora >= 22 || hora < 6) {
      recargoNocturno += precioHora * 0.15;
    }
  }

  const total = precioBase + recargoFinSemana + recargoNocturno;

  return {
    horas,
    diasCompletos,
    horasRestantes,
    precioBase,
    recargoFinSemana,
    recargoNocturno,
    total: Number(total.toFixed(2)),
  };
}

// Componente para reservar un espacio.
function ReservaEspacio({ space, token }) {
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(false);

  const resumen = calcularPrecio(inicio, fin, space);

  // Envía la reserva al backend.
  async function confirmarReserva(event) {
    event.preventDefault();
    setMensaje("");

    if (!token) {
      setMensaje("Debes iniciar sesión para reservar.");
      return;
    }

    if (!resumen) {
      setMensaje("Selecciona un horario válido.");
      return;
    }

    try {
      setCargando(true);

      const response = await fetch(`${API_URL}/api/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          spaceId: space.id,
          startAt: convertirAUTC(inicio),
          endAt: convertirAUTC(fin),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "No se pudo crear la reserva.");
      }

      // El total definitivo viene del backend.
      setMensaje(
        `¡Reserva creada correctamente! Total confirmado: Q${Number(
          data.booking.totalPrice,
        ).toFixed(2)}. Revisá Mis reservas para ver su estado.`,
      );

      setInicio("");
      setFin("");
    } catch (err) {
      setMensaje(err.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <section className="reserva-contenedor">
      <h3>Reservar este espacio</h3>

      <p>Precio por hora: Q{Number(space.hourlyPrice).toFixed(2)}</p>

      <p>Precio por día: Q{Number(space.dailyPrice).toFixed(2)}</p>

      <form onSubmit={confirmarReserva}>
        <label htmlFor={`inicio-${space.id}`}>Fecha y hora de inicio</label>

        <input
          id={`inicio-${space.id}`}
          type="datetime-local"
          value={inicio}
          onChange={(event) => setInicio(event.target.value)}
          required
        />

        <label htmlFor={`fin-${space.id}`}>Fecha y hora de finalización</label>

        <input
          id={`fin-${space.id}`}
          type="datetime-local"
          value={fin}
          onChange={(event) => setFin(event.target.value)}
          required
        />

        {inicio && fin && !resumen && (
          <p className="reserva-error">
            La fecha final debe ser posterior a la fecha inicial.
          </p>
        )}

        {resumen && (
          <div className="reserva-resumen">
            <p>Duración: {resumen.horas} hora(s)</p>

            <p>Tarifa base: Q{resumen.precioBase.toFixed(2)}</p>

            {resumen.recargoFinSemana > 0 && (
              <p>
                Recargo de fin de semana: Q{resumen.recargoFinSemana.toFixed(2)}
              </p>
            )}

            {resumen.recargoNocturno > 0 && (
              <p>Recargo nocturno: Q{resumen.recargoNocturno.toFixed(2)}</p>
            )}

            <strong>Total estimado: Q{resumen.total.toFixed(2)}</strong>

            <small>
              El precio definitivo se calcula y valida en el servidor.
            </small>
          </div>
        )}

        <button type="submit" disabled={cargando || !resumen}>
          {cargando ? "Procesando..." : "Confirmar reserva"}
        </button>
      </form>

      {mensaje && (
        <p className="reserva-mensaje" role="status">
          {mensaje}
        </p>
      )}
    </section>
  );
}

export default ReservaEspacio;
