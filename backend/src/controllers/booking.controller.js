import {
  createBooking,
  getUserBookings,
  cancelUserBooking,
  getAdminDashboard,
  confirmBooking,
  getAdminBookingHistory,
} from "../services/booking.service.js";

// CREAR RESERVA
export async function postBooking(req, res) {
  try {
    const userId = req.user.userId;
    const booking = await createBooking(userId, req.body);

    return res.status(201).json({
      message: "Reserva creada correctamente.",
      booking,
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      message: error.message || "No se pudo crear la reserva.",
    });
  }
}

// CONSULTAR RESERVAS DEL USUARIO
export async function myBookings(req, res) {
  try {
    const bookings = await getUserBookings(req.user.userId);

    return res.status(200).json({
      data: bookings,
    });
  } catch (error) {
    console.error("Error al consultar reservas:", error);

    return res.status(500).json({
      message: "No se pudieron consultar tus reservas.",
    });
  }
}

// CANCELAR RESERVA
export async function cancelBooking(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({
      message: "ID de reserva inválido.",
    });
  }

  try {
    const booking = await cancelUserBooking(req.user.userId, id);

    return res.status(200).json({
      message: "Reserva cancelada. El horario quedó liberado.",
      booking,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "No se pudo cancelar la reserva.",
    });
  }
}

// DASHBOARD ADMINISTRATIVO
export async function adminDashboard(req, res) {
  try {
    const dashboard = await getAdminDashboard();

    return res.status(200).json(dashboard);
  } catch (error) {
    console.error("Error dashboard:", error);

    return res.status(500).json({
      message: "No se pudieron obtener las estadísticas.",
    });
  }
}

// CONFIRMAR RESERVA: SOLO ADMIN
export async function confirmAdminBooking(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "ID de reserva inválido.",
    });
  }

  try {
    const booking = await confirmBooking(id);

    return res.status(200).json({
      message: "Reserva confirmada correctamente.",
      booking,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "No se pudo confirmar la reserva.",
    });
  }
}

// HISTORIAL GENERAL DE RESERVAS: SOLO ADMIN
export async function adminBookingHistory(req, res) {
  try {
    const bookings = await getAdminBookingHistory();

    return res.status(200).json({
      data: bookings,
    });
  } catch (error) {
    console.error("Error al consultar historial administrativo:", error);

    return res.status(500).json({
      message: "No se pudo consultar el historial de reservas.",
    });
  }
}
