import {
  listUsers,
  changeUserRole,
  getReports,
} from "../services/admin.service.js";

// Listar usuarios.
export async function usersList(req, res) {
  try {
    const users = await listUsers();

    return res.status(200).json({
      data: users,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "No se pudieron consultar los usuarios.",
    });
  }
}

// Cambiar el rol.
export async function updateUserRole(req, res) {
  const userId = Number(req.params.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({
      message: "ID de usuario inválido.",
    });
  }

  try {
    const user = await changeUserRole(userId, req.body.role, req.user.userId);

    return res.status(200).json({
      message: "Rol actualizado.",
      user,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      message: error.status ? error.message : "No se pudo cambiar el rol.",
    });
  }
}

// Consultar reportes.
export async function reports(req, res) {
  try {
    const result = await getReports(req.query.startAt, req.query.endAt);

    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "No se pudieron generar los reportes.",
    });
  }
}
