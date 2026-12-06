import { prisma } from "../config/prisma.js";

// Consultar usuarios registrados
export async function listUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      role: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

// Cambiar el rol de un usuario
export async function changeUserRole(userId, roleName, adminId) {
  if (!["CLIENT", "ADMIN"].includes(roleName)) {
    const error = new Error("El rol debe ser CLIENT o ADMIN.");
    error.status = 400;
    throw error;
  }

  if (userId === adminId) {
    const error = new Error(
      "No puedes cambiar tu propio rol desde esta pantalla.",
    );
    error.status = 400;
    throw error;
  }

  const role = await prisma.role.findUnique({
    where: { name: roleName },
  });

  if (!role) {
    const error = new Error("El rol solicitado no existe.");
    error.status = 404;
    throw error;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    const error = new Error("Usuario no encontrado.");
    error.status = 404;
    throw error;
  }

  return prisma.user.update({
    where: { id: userId },
    data: {
      roleId: role.id,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: {
        select: {
          name: true,
        },
      },
    },
  });
}

// Reportes por período
export async function getReports(startAt, endAt) {
  const inicio = new Date(startAt);
  const fin = new Date(endAt);

  if (
    Number.isNaN(inicio.getTime()) ||
    Number.isNaN(fin.getTime()) ||
    fin <= inicio
  ) {
    const error = new Error("El período seleccionado no es válido.");
    error.status = 400;
    throw error;
  }

  const bookings = await prisma.booking.findMany({
    where: {
      startAt: {
        gte: inicio,
        lt: fin,
      },
    },
    include: {
      space: {
        select: {
          id: true,
          name: true,
        },
      },
      user: {
        select: {
          name: true,
          email: true,
        },
      },
    },
    orderBy: {
      startAt: "desc",
    },
  });

  const popularSpaces = await prisma.booking.groupBy({
    by: ["spaceId"],
    where: {
      startAt: {
        gte: inicio,
        lt: fin,
      },
      status: {
        in: ["PENDING", "CONFIRMED"],
      },
    },
    _count: {
      id: true,
    },
    orderBy: {
      _count: {
        id: "desc",
      },
    },
    take: 5,
  });

  const spaces = await prisma.space.findMany({
    where: {
      id: {
        in: popularSpaces.map((item) => item.spaceId),
      },
    },
    select: {
      id: true,
      name: true,
    },
  });

  const popular = popularSpaces.map((item) => ({
    spaceId: item.spaceId,
    name: spaces.find((space) => space.id === item.spaceId)?.name || "Espacio",
    bookings: item._count.id,
  }));

  const confirmed = bookings.filter(
    (booking) => booking.status === "CONFIRMED",
  );

  const revenue = confirmed.reduce(
    (total, booking) => total + Number(booking.totalPrice),
    0,
  );

  return {
    period: {
      startAt: inicio.toISOString(),
      endAt: fin.toISOString(),
    },
    totalBookings: bookings.length,
    confirmedBookings: confirmed.length,
    cancelledBookings: bookings.filter(
      (booking) => booking.status === "CANCELLED",
    ).length,
    revenue: Number(revenue.toFixed(2)),
    popularSpaces: popular,
    bookings,
  };
}
