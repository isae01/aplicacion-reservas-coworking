import {
  listSpaces,
  listAmenities,
  createSpace,
  updateSpace,
  deleteSpace,
  listFeaturedSpaces,
  listPendingSpaces,
  setSpaceApprovalStatus,
} from "../services/space.service.js";

// OBTENER ESPACIOS
export async function getSpaces(req, res) {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 6);

  // Validamos la paginación.
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 20
  ) {
    return res.status(400).json({
      message: "Página o límite inválido. El límite máximo es 20.",
    });
  }

  try {
    // Enviamos los filtros que vienen de la URL.
    const result = await listSpaces(page, limit, req.query);

    return res.status(200).json(result);
  } catch (error) {
    console.error("Error al listar espacios:", error);

    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "No se pudieron consultar los espacios.",
    });
  }
}

// OBTENER AMENIDADES
export async function getAmenities(req, res) {
  try {
    const amenities = await listAmenities();

    return res.status(200).json({
      data: amenities,
    });
  } catch (error) {
    console.error("Error al consultar amenidades:", error);

    return res.status(500).json({
      message: "No se pudieron consultar las amenidades.",
    });
  }
}

//Crear espacio
export async function postSpace(req, res) {
  try {
    const cover = req.files?.cover?.[0];
    const images = req.files?.images || [];

    const files = [...(cover ? [cover] : []), ...images];

    const space = await createSpace(req.body, files);

    return res.status(201).json({
      message: "Espacio creado correctamente.",
      space,
    });
  } catch (error) {
    console.error("Error al crear espacio:", error);

    return res.status(error.status || 500).json({
      message: error.status ? error.message : "No se pudo crear el espacio.",
    });
  }
}

// ACTUALIZAR ESPACIO
export async function putSpace(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({
      message: "ID inválido.",
    });
  }

  try {
    const cover = req.files?.cover?.[0];
    const images = req.files?.images || [];

    const space = await updateSpace(id, req.body, images, cover);

    return res.status(200).json({
      message: "Espacio actualizado.",
      space,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({
        message: "Espacio no encontrado.",
      });
    }

    return res.status(error.status || 500).json({
      message: error.status ? error.message : "No se pudo actualizar.",
    });
  }
}

// ELIMINAR ESPACIO
export async function removeSpace(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({
      message: "ID inválido.",
    });
  }

  try {
    await deleteSpace(id);

    return res.status(204).send();
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({
        message: "Espacio no encontrado.",
      });
    }

    if (error.code === "P2003") {
      return res.status(409).json({
        message:
          "No se puede eliminar: el espacio tiene reservas relacionadas.",
      });
    }

    return res.status(500).json({
      message: "No se pudo eliminar el espacio.",
    });
  }
}

// ESPACIOS DESTACADOS (solo aprobados).
export async function getFeaturedSpaces(req, res) {
  try {
    const spaces = await listFeaturedSpaces();
    return res.status(200).json({ data: spaces });
  } catch (error) {
    console.error("Error al consultar espacios destacados:", error);
    return res
      .status(500)
      .json({ message: "No se pudieron consultar los espacios destacados." });
  }
}

// ESPACIOS PENDIENTES DE REVISIÓN (ADMIN).
export async function getPendingSpaces(req, res) {
  try {
    const spaces = await listPendingSpaces();
    return res.status(200).json({ data: spaces });
  } catch (error) {
    console.error("Error al consultar espacios pendientes:", error);
    return res
      .status(500)
      .json({ message: "No se pudieron consultar los espacios pendientes." });
  }
}

// APROBAR O RECHAZAR ESPACIO (ADMIN).
export async function reviewSpace(req, res) {
  const id = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "ID inválido." });
  }

  try {
    const space = await setSpaceApprovalStatus(id, status);
    return res.status(200).json({
      message:
        status === "APPROVED"
          ? "Espacio aprobado correctamente."
          : "Espacio rechazado correctamente.",
      space,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Espacio no encontrado." });
    }
    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "No se pudo actualizar la aprobación del espacio.",
    });
  }
}
