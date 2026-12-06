import { prisma } from "../config/prisma.js";

// Comprueba que la fecha venga en formato ISO UTC.
function validarFechaUTC(fecha) {
  if (typeof fecha !== "string") {
    return false;
  }

  // Exigimos una fecha ISO que termine en Z.
  const formatoUTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

  if (!formatoUTC.test(fecha)) {
    return false;
  }

  const fechaConvertida = new Date(fecha);

  return (
    !Number.isNaN(fechaConvertida.getTime()) &&
    fechaConvertida.toISOString() === fecha
  );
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

// Calcula el precio por hora, día, fin de semana y noche.
function calcularPrecioReserva(inicio, fin, espacio) {
  const precioHora = Number(espacio.hourlyPrice);
  const precioDia = Number(espacio.dailyPrice);

  const milisegundos = fin.getTime() - inicio.getTime();

  // Cada hora iniciada cuenta como una hora completa.
  const horasTotales = Math.ceil(milisegundos / (1000 * 60 * 60));

  const diasCompletos = Math.floor(horasTotales / 24);
  const horasRestantes = horasTotales % 24;

  // Tarifa base.
  let total = diasCompletos * precioDia + horasRestantes * precioHora;

  // Recargos.
  for (let i = 0; i < horasTotales; i++) {
    const fechaHora = new Date(inicio.getTime() + i * 60 * 60 * 1000);

    const { dia, hora } = obtenerHorarioGuatemala(fechaHora);

    // Recargo de sábado y domingo: 20%.
    if (dia === "Sat" || dia === "Sun") {
      total += precioHora * 0.2;
    }

    // Recargo nocturno de 22:00 a 06:00 de Guatemala: 15%.
    if (hora >= 22 || hora < 6) {
      total += precioHora * 0.15;
    }
  }

  return Number(total.toFixed(2));
}

// CREAR RESERVA
export async function createBooking(userId, datos) {
  const { spaceId, startAt, endAt } = datos;

  const idEspacio = Number(spaceId);

  // Validar ID del espacio
  if (!Number.isInteger(idEspacio) || idEspacio <= 0) {
    throw new Error("El ID del espacio no es válido.");
  }

  // Validar formato de fechas
  if (!validarFechaUTC(startAt) || !validarFechaUTC(endAt)) {
    throw new Error(
      "Las fechas deben tener formato UTC ISO, por ejemplo 2026-11-10T16:00:00.000Z.",
    );
  }

  const inicio = new Date(startAt);
  const fin = new Date(endAt);

  // La reserva debe ser futura.
  if (inicio <= new Date()) {
    throw new Error("La reserva debe comenzar en una fecha futura.");
  }

  // Validar rango
  if (fin <= inicio) {
    throw new Error("La fecha final debe ser posterior a la inicial.");
  }

  // Ejecutar la operación dentro de una transacción
  return await prisma.$transaction(async (tx) => {
    // Bloqueo para evitar que dos usuarios reserven simultáneamente el mismo espacio
    await tx.$queryRaw`
      SELECT 1 AS locked
      FROM (
        SELECT pg_advisory_xact_lock(${idEspacio})
      ) AS bloqueo
    `;

    // Consultar espacio
    const espacio = await tx.space.findUnique({
      where: {
        id: idEspacio,
      },
    });

    if (!espacio || espacio.approvalStatus !== "APPROVED") {
      throw new Error("El espacio no está disponible para reservas.");
    }

    // Buscar reservas que se crucen
    const reservaExistente = await tx.booking.findFirst({
      where: {
        spaceId: idEspacio,

        status: {
          in: ["PENDING", "CONFIRMED"],
        },

        startAt: {
          lt: fin,
        },

        endAt: {
          gt: inicio,
        },
      },
    });

    // Si existe una reserva que se cruza no permitimos crear otra
    if (reservaExistente) {
      const error = new Error(
        "El espacio ya tiene una reserva en ese horario.",
      );

      error.statusCode = 409;
      throw error;
    }

    // El backend calcula el precio definitivo
    const totalPrice = calcularPrecioReserva(inicio, fin, espacio);

    // Crear la reserva.
    return await tx.booking.create({
      data: {
        userId,
        spaceId: idEspacio,
        startAt: inicio,
        endAt: fin,
        status: "PENDING",
        totalPrice,
      },

      include: {
        space: true,
      },
    });
  });
}

// CONSULTAR RESERVAS DEL USUARIO
export async function getUserBookings(userId) {
  return prisma.booking.findMany({
    where: {
      userId,
    },

    include: {
      space: {
        include: {
          images: true,
        },
      },
    },

    orderBy: {
      startAt: "desc",
    },
  });
}

// CANCELAR RESERVA
export async function cancelUserBooking(userId, bookingId) {
  // Buscar la reserva.
  const booking = await prisma.booking.findUnique({
    where: {
      id: bookingId,
    },
  });

  if (!booking) {
    const error = new Error("Reserva no encontrada.");

    error.statusCode = 404;
    throw error;
  }

  // Verificar que la reserva pertenezca al usuario.
  if (booking.userId !== userId) {
    const error = new Error(
      "No puedes cancelar una reserva que pertenece a otro usuario.",
    );

    error.statusCode = 403;
    throw error;
  }

  // Solo permitimos cancelar reservas activas.
  if (!["PENDING", "CONFIRMED"].includes(booking.status)) {
    const error = new Error("Esta reserva ya no se puede cancelar.");

    error.statusCode = 409;
    throw error;
  }

  // Cambiar estado.
  return prisma.booking.update({
    where: {
      id: bookingId,
    },

    data: {
      status: "CANCELLED",
    },

    include: {
      space: true,
    },
  });
}

// DASHBOARD ADMINISTRATIVO
export async function getAdminDashboard() {
  const now = new Date();

  // Período de análisis: próximos 30 días.
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const activeStatuses = ["PENDING", "CONFIRMED"];

  // Consultamos estadísticas.
  const [
    spacesCount,
    totalBookings,
    activeBookingsCount,
    cancelledBookingsCount,
    usersCount,
    activeBookings,
    confirmedRevenue,
  ] = await Promise.all([
    // Espacios aprobados.
    prisma.space.count({
      where: {
        approvalStatus: "APPROVED",
      },
    }),

    // Total de reservas.
    prisma.booking.count(),

    // Reservas activas.
    prisma.booking.count({
      where: {
        status: {
          in: activeStatuses,
        },
      },
    }),

    // Reservas canceladas.
    prisma.booking.count({
      where: {
        status: "CANCELLED",
      },
    }),

    // Usuarios registrados.
    prisma.user.count(),

    // Reservas que se cruzan con los próximos 30 días.
    prisma.booking.findMany({
      where: {
        status: {
          in: activeStatuses,
        },

        startAt: {
          lt: periodEnd,
        },

        endAt: {
          gt: now,
        },
      },

      select: {
        startAt: true,
        endAt: true,
      },
    }),

    // Ingresos de reservas confirmadas.
    prisma.booking.aggregate({
      where: {
        status: "CONFIRMED",
      },

      _sum: {
        totalPrice: true,
      },
    }),
  ]);

  // Calculamos las horas ocupadas.
  // Se recortan las reservas a los límites
  // del período analizado.
  const hoursBooked = activeBookings.reduce((sum, booking) => {
    const start = Math.max(now.getTime(), booking.startAt.getTime());

    const end = Math.min(periodEnd.getTime(), booking.endAt.getTime());

    const hours = Math.max(0, (end - start) / 3600000);

    return sum + hours;
  }, 0);

  // Horas potenciales disponibles.
  const hoursAvailable = spacesCount * 30 * 24;

  // Porcentaje de ocupación.
  const occupancy = hoursAvailable
    ? Math.min(100, (hoursBooked / hoursAvailable) * 100)
    : 0;

  // Consultar reservas por estado.
  const pending = await prisma.booking.count({
    where: {
      status: "PENDING",
    },
  });

  const confirmed = await prisma.booking.count({
    where: {
      status: "CONFIRMED",
    },
  });

  // Respuesta final del dashboard.
  return {
    period: {
      startAt: now.toISOString(),
      endAt: periodEnd.toISOString(),
      days: 30,
    },

    metrics: {
      approvedSpaces: spacesCount,
      totalBookings,
      activeBookings: activeBookingsCount,
      cancelledBookings: cancelledBookingsCount,
      users: usersCount,

      occupancyPercent: Number(occupancy.toFixed(2)),

      bookedHoursNext30Days: Number(hoursBooked.toFixed(2)),

      availableHoursNext30Days: hoursAvailable,

      confirmedRevenue: Number(confirmedRevenue._sum.totalPrice || 0),
    },

    bookingStatus: {
      pending,
      confirmed,
      cancelled: cancelledBookingsCount,
    },
  };
}

// El administrador confirma una reserva pendiente
export async function confirmBooking(bookingId) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
  });

  if (!booking) {
    const error = new Error("Reserva no encontrada.");
    error.statusCode = 404;
    throw error;
  }

  if (booking.status !== "PENDING") {
    const error = new Error("Solo se pueden confirmar reservas pendientes.");

    error.statusCode = 409;
    throw error;
  }

  return prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: "CONFIRMED",
    },
    include: {
      space: true,
      user: true,
    },
  });
}

// HISTORIAL GENERAL DE RESERVAS: SOLO ADMIN
export async function getAdminBookingHistory() {
  return prisma.booking.findMany({
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      space: {
        include: {
          images: true,
        },
      },
    },
    orderBy: {
      startAt: "desc",
    },
  });
}
