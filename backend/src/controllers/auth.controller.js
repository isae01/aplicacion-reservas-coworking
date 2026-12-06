import {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
} from "../services/auth.service.js";

// CONTROLADOR DE REGISTRO
export async function register(req, res) {
  try {
    // Mandamos los datos del body al servicio para registrar al usuario
    const result = await registerUser(req.body);
    // Si sale bien, respondemos con un 201 (Creado) y la info del usuario + token
    return res.status(201).json(result);
  } catch (error) {
    // Dejamos el rastro del error real en la consola de Node para revisarlo nosotros
    console.error("Error en registro:", error.message);

    // Si el servicio nos mandó un status específico (ej. 400 o 409), lo usamos; si no, va un 500 genérico
    return res.status(error.status || 500).json({
      message: error.status ? error.message : "Error interno del servidor.",
    });
  }
}

// CONTROLADOR DE LOGIN
export async function login(req, res) {
  try {
    // Mandamos el correo y contraseña al servicio para validarlos
    const result = await loginUser(req.body);
    // Si las credenciales son correctas, respondemos con status 200 y su sesión
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error en login:", error.message);

    // Manejo de errores dinámico: muestra el error del servicio o el 500 por defecto
    return res.status(error.status || 500).json({
      message: error.status ? error.message : "Error interno del servidor.",
    });
  }
}

// CONTROLADOR DEL PERFIL
export async function profile(req, res) {
  try {
    // El ID viene del middleware de autenticación que inyectó 'req.user'
    const user = await getUserProfile(req.user.userId);
    // Devolvemos los datos limpios del perfil con un status 200
    return res.status(200).json({ user });
  } catch (error) {
    console.error("Error al consultar perfil:", error.message);

    // Si el usuario ya no existe o pasa algo raro, atrapamos el error aquí
    return res.status(error.status || 500).json({
      message: error.status ? error.message : "Error interno del servidor.",
    });
  }
}

// Actualizar el perfil del usuario autenticado.
export async function updateProfile(req, res) {
  try {
    const user = await updateUserProfile(req.user.userId, req.body);

    return res.status(200).json({
      message: "Perfil actualizado correctamente.",
      user,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "No se pudo actualizar el perfil.",
    });
  }
}
