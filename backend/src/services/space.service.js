import { prisma } from "../config/prisma.js";

// Configuración común para incluir imágenes
// y amenidades al consultar espacios.
const includeSpace = {
  images: {
    orderBy: [{ isCover: "desc" }, { id: "asc" }],
  },

  spaceAmenities: {
    include: {
      amenity: true,
    },
  },
};

// Convierte amenidades recibidas en nombres
// para que puedan guardarse en la base de datos.
function parseAmenityNames(value) {
  if (value === undefined || value === null || value === "") {
    return [];
  }

  let names = value;

  // Si vienen como texto JSON, intentamos convertirlos.
  if (typeof value === "string") {
    try {
      names = JSON.parse(value);
    } catch {
      names = value.split(",");
    }
  }

  // Nos aseguramos de que sea un arreglo.
  if (!Array.isArray(names)) {
    names = [names];
  }

  // Eliminamos espacios y duplicados.
  return [...new Set(names.map((name) => String(name).trim()).filter(Boolean))];
}

// LISTAR ESPACIOS CON FILTROS
export async function listSpaces(page, limit, filters = {}) {
  const skip = (page - 1) * limit;

  // El catálogo público solamente muestra espacios aprobados.
  const where = { approvalStatus: "APPROVED" };

  // Convertimos filtros numéricos.
  const capacityMin = filters.capacityMin
    ? Number(filters.capacityMin)
    : undefined;

  const capacityMax = filters.capacityMax
    ? Number(filters.capacityMax)
    : undefined;

  const priceMin =
    filters.priceMin !== undefined && filters.priceMin !== ""
      ? Number(filters.priceMin)
      : undefined;

  const priceMax =
    filters.priceMax !== undefined && filters.priceMax !== ""
      ? Number(filters.priceMax)
      : undefined;

  // Validamos los filtros numéricos.
  const filtrosNumericos = {
    capacityMin,
    capacityMax,
    priceMin,
    priceMax,
  };

  for (const [campo, valor] of Object.entries(filtrosNumericos)) {
    if (valor === undefined) {
      continue;
    }

    if (
      !Number.isFinite(valor) ||
      valor < 0 ||
      (campo.startsWith("capacity") && !Number.isInteger(valor))
    ) {
      const error = new Error(`Filtro inválido: ${campo}.`);

      error.status = 400;
      throw error;
    }
  }

  // Validar capacidad mínima y máxima.
  if (
    capacityMin !== undefined &&
    capacityMax !== undefined &&
    capacityMin > capacityMax
  ) {
    const error = new Error("La capacidad mínima no puede superar la máxima.");

    error.status = 400;
    throw error;
  }

  // Validar precio mínimo y máximo.
  if (priceMin !== undefined && priceMax !== undefined && priceMin > priceMax) {
    const error = new Error("El precio mínimo no puede superar el máximo.");

    error.status = 400;
    throw error;
  }

  // Filtro de capacidad.
  if (capacityMin !== undefined || capacityMax !== undefined) {
    where.capacity = {};

    if (capacityMin !== undefined) {
      where.capacity.gte = capacityMin;
    }

    if (capacityMax !== undefined) {
      where.capacity.lte = capacityMax;
    }
  }

  // Filtro de precio por hora.
  if (priceMin !== undefined || priceMax !== undefined) {
    where.hourlyPrice = {};

    if (priceMin !== undefined) {
      where.hourlyPrice.gte = priceMin;
    }

    if (priceMax !== undefined) {
      where.hourlyPrice.lte = priceMax;
    }
  }

  // Filtro de amenidades.
  // Se exige que el espacio tenga TODAS las amenidades
  // seleccionadas por el usuario.
  const amenityQuery = Array.isArray(filters.amenityIds)
    ? filters.amenityIds.join(",")
    : filters.amenityIds || "";

  const amenityIds = amenityQuery
    .split(",")
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);

  if (amenityIds.length > 0) {
    where.AND = amenityIds.map((amenityId) => ({
      spaceAmenities: {
        some: {
          amenityId,
        },
      },
    }));
  }

  // Filtro de disponibilidad temporal.
  const hasDates = Boolean(filters.startAt && filters.endAt);

  // Si solamente llega una fecha, devolvemos error.
  if (Boolean(filters.startAt) !== Boolean(filters.endAt)) {
    const error = new Error(
      "Debes indicar fecha inicial y final para filtrar disponibilidad.",
    );

    error.status = 400;
    throw error;
  }

  if (hasDates) {
    const startAt = new Date(filters.startAt);
    const endAt = new Date(filters.endAt);

    // Validamos que las fechas sean válidas.
    if (
      Number.isNaN(startAt.getTime()) ||
      Number.isNaN(endAt.getTime()) ||
      endAt <= startAt
    ) {
      const error = new Error("El rango de fechas no es válido.");

      error.status = 400;
      throw error;
    }

    // Excluimos espacios que tengan reservas activas
    // que se superpongan con el rango solicitado.
    where.bookings = {
      none: {
        status: {
          in: ["PENDING", "CONFIRMED"],
        },

        startAt: {
          lt: endAt,
        },

        endAt: {
          gt: startAt,
        },
      },
    };
  }

  // Ejecutamos consulta y conteo en paralelo.
  const [spaces, total] = await prisma.$transaction([
    prisma.space.findMany({
      where,

      include: includeSpace,

      orderBy: {
        id: "desc",
      },

      skip,
      take: limit,
    }),

    prisma.space.count({
      where,
    }),
  ]);

  // Respuesta con paginación.
  return {
    data: spaces,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// Lista amenidades
export async function listAmenities() {
  return prisma.amenity.findMany({
    orderBy: {
      name: "asc",
    },
  });
}

// Crear o reutilizar amenidades.
// Luego devuelve las relaciones que se utilizarán
// para asociarlas al espacio.
async function connectAmenities(tx, names) {
  const amenities = await Promise.all(
    names.map((name) =>
      tx.amenity.upsert({
        where: {
          name,
        },

        update: {},

        create: {
          name,
        },
      }),
    ),
  );

  return amenities.map((amenity) => ({
    amenityId: amenity.id,
  }));
}

// Crear espacio
export async function createSpace(data, files) {
  const { name, description, type, capacity, hourlyPrice, dailyPrice } = data;

  // Validación básica.
  if (
    !name?.trim() ||
    !description?.trim() ||
    !["DESK", "ROOM"].includes(type)
  ) {
    const error = new Error(
      "Nombre, descripción y tipo DESK o ROOM son obligatorios.",
    );

    error.status = 400;
    throw error;
  }

  // Convertimos datos numéricos.
  const capacidad = Number(capacity);
  const precioHora = Number(hourlyPrice);
  const precioDia = Number(dailyPrice);

  // Validamos capacidad y precios.
  if (
    !Number.isInteger(capacidad) ||
    capacidad < 1 ||
    !Number.isFinite(precioHora) ||
    precioHora < 0 ||
    !Number.isFinite(precioDia) ||
    precioDia < 0
  ) {
    const error = new Error(
      "La capacidad debe ser positiva y los precios no pueden ser negativos.",
    );

    error.status = 400;
    throw error;
  }

  // Convertimos las amenidades.
  const amenityNames = parseAmenityNames(data.amenities);

  // Guardamos espacio, imágenes y amenidades
  // dentro de una transacción.
  return prisma.$transaction(async (tx) => {
    const space = await tx.space.create({
      data: {
        name: name.trim(),
        description: description.trim(),
        type,
        capacity: capacidad,
        hourlyPrice: precioHora,
        dailyPrice: precioDia,

        // Un espacio nuevo queda pendiente hasta que el administrador
        // lo revise y lo apruebe.
        approvalStatus: "PENDING",
        isFeatured: data.isFeatured === true || data.isFeatured === "true",

        images: {
          create: (files || []).map((file, index) => ({
            url: `/uploads/${file.filename}`,
            isCover: index === 0,
          })),
        },
      },
    });

    const connections = await connectAmenities(tx, amenityNames);

    if (connections.length > 0) {
      await tx.spaceAmenity.createMany({
        data: connections.map((entry) => ({
          spaceId: space.id,
          ...entry,
        })),
      });
    }

    // Devolvemos el espacio incluyendo sus relaciones.
    return tx.space.findUnique({
      where: {
        id: space.id,
      },

      include: includeSpace,
    });
  });
}

// Actualizar espacio, amenidades e imágenes.
export async function updateSpace(id, data, files = [], cover = null) {
  const changes = {};

  // Validar nombre.
  if (data.name !== undefined) {
    if (!data.name.trim()) {
      const error = new Error("El nombre no puede estar vacío.");
      error.status = 400;
      throw error;
    }

    changes.name = data.name.trim();
  }

  // Validar descripción.
  if (data.description !== undefined) {
    if (!data.description.trim()) {
      const error = new Error("La descripción no puede estar vacía.");
      error.status = 400;
      throw error;
    }

    changes.description = data.description.trim();
  }

  // Validar tipo.
  if (data.type !== undefined) {
    if (!["DESK", "ROOM"].includes(data.type)) {
      const error = new Error("Tipo de espacio inválido.");
      error.status = 400;
      throw error;
    }

    changes.type = data.type;
  }

  // Validar campos numéricos.
  for (const field of ["capacity", "hourlyPrice", "dailyPrice"]) {
    if (data[field] !== undefined) {
      const value = Number(data[field]);

      if (
        !Number.isFinite(value) ||
        value < 0 ||
        (field === "capacity" && (!Number.isInteger(value) || value < 1))
      ) {
        const error = new Error(`Valor inválido para ${field}.`);
        error.status = 400;
        throw error;
      }

      changes[field] = value;
    }
  }

  // Permitir que el administrador marque o desmarque un espacio destacado.
  if (data.isFeatured !== undefined) {
    if (![true, false, "true", "false"].includes(data.isFeatured)) {
      const error = new Error(
        "El valor de isFeatured debe ser verdadero o falso.",
      );
      error.status = 400;
      throw error;
    }

    changes.isFeatured = data.isFeatured === true || data.isFeatured === "true";
  }

  // Preparar imágenes adicionales
  if (files.length > 0) {
    changes.images = {
      create: files.map((file) => ({
        url: `/uploads/${file.filename}`,
        isCover: false,
      })),
    };
  }

  // Actualizar todo dentro de una transacción.
  return prisma.$transaction(async (tx) => {
    await tx.space.update({
      where: { id },
      data: changes,
    });

    // Si se recibió una nueva portada, quitar la marca
    // de portada a la imagen anterior y guardar la nueva.
    if (cover) {
      await tx.image.updateMany({
        where: {
          spaceId: id,
          isCover: true,
        },
        data: {
          isCover: false,
        },
      });

      await tx.image.create({
        data: {
          spaceId: id,
          url: `/uploads/${cover.filename}`,
          isCover: true,
        },
      });
    }
    // Reemplazar amenidades si se enviaron.
    if (data.amenities !== undefined) {
      const names = parseAmenityNames(data.amenities);

      await tx.spaceAmenity.deleteMany({
        where: { spaceId: id },
      });

      const connections = await connectAmenities(tx, names);

      if (connections.length > 0) {
        await tx.spaceAmenity.createMany({
          data: connections.map((entry) => ({
            spaceId: id,
            ...entry,
          })),
        });
      }
    }

    return tx.space.findUnique({
      where: { id },
      include: includeSpace,
    });
  });
}

// Eliminar espacio
export async function deleteSpace(id) {
  return prisma.space.delete({
    where: {
      id,
    },
  });
}

// Obtener espacios destacados aprobados para la página de inicio.
export async function listFeaturedSpaces() {
  return prisma.space.findMany({
    where: { approvalStatus: "APPROVED", isFeatured: true },
    include: includeSpace,
    orderBy: { id: "desc" },
    take: 6,
  });
}

// Obtener espacios pendientes para la bandeja de revisión del administrador.
export async function listPendingSpaces() {
  return prisma.space.findMany({
    where: { approvalStatus: "PENDING" },
    include: includeSpace,
    orderBy: { id: "asc" },
  });
}

// Aprobar o rechazar un espacio. Solamente la ruta ADMIN puede invocar esta función.
export async function setSpaceApprovalStatus(id, status) {
  if (!["APPROVED", "REJECTED"].includes(status)) {
    const error = new Error("El estado debe ser APPROVED o REJECTED.");
    error.status = 400;
    throw error;
  }

  return prisma.space.update({
    where: { id },
    data: { approvalStatus: status },
    include: includeSpace,
  });
}
