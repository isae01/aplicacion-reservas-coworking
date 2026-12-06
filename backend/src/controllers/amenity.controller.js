import { prisma } from "../config/prisma.js";

// Crear amenidad
export async function createAmenity(req, res) {
  try {
    const { name, description } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        message: "El nombre es obligatorio.",
      });
    }

    const amenity = await prisma.amenity.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
      },
    });

    return res.status(201).json({
      message: "Amenidad creada.",
      amenity,
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Ya existe una amenidad con ese nombre.",
      });
    }

    return res.status(500).json({
      message: "No se pudo crear la amenidad.",
    });
  }
}

// Actualizar amenidad
export async function updateAmenity(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "ID inválido.",
    });
  }

  try {
    const { name, description } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        message: "El nombre es obligatorio.",
      });
    }

    const amenity = await prisma.amenity.update({
      where: { id },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
      },
    });

    return res.status(200).json({
      message: "Amenidad actualizada.",
      amenity,
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({
        message: "Amenidad no encontrada.",
      });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Ya existe una amenidad con ese nombre.",
      });
    }

    return res.status(500).json({
      message: "No se pudo actualizar.",
    });
  }
}

// Eliminar amenidad
export async function deleteAmenity(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "ID inválido.",
    });
  }

  try {
    await prisma.amenity.delete({
      where: { id },
    });

    return res.status(200).json({
      message: "Amenidad eliminada.",
    });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({
        message: "Amenidad no encontrada.",
      });
    }

    return res.status(500).json({
      message: "No se pudo eliminar.",
    });
  }
}
