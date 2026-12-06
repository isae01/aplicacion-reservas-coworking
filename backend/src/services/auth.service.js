import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";
import { createToken } from "../utils/create-token.js";

// REGISTRO DE USUARIOS
export async function registerUser({ name, email, password }) {
  // Validamos que no venga ningún campo vacío o con espacios
  if (!name?.trim() || !email?.trim() || !password) {
    const error = new Error("Todos los campos son obligatorios.");
    error.status = 400;
    throw error;
  }

  // Limpiamos el email para evitar problemas de mayúsculas o espacios
  const correo = email.trim().toLowerCase();

  // Forzamos que la contraseña sea segura (mínimo 8 caracteres)
  if (password.length < 8) {
    const error = new Error("La contraseña debe tener al menos 8 caracteres.");
    error.status = 400;
    throw error;
  }

  // Revisamos si el correo ya existe en la base de datos
  const usuarioExistente = await prisma.user.findUnique({
    where: { email: correo },
  });

  if (usuarioExistente) {
    const error = new Error("El correo ya está registrado.");
    error.status = 409;
    throw error;
  }

  // Buscamos el rol de cliente por defecto para asignárselo
  const rolCliente = await prisma.role.findUnique({
    where: { name: "CLIENT" },
  });

  // Si no encuentra el rol, es porque falta correr los datos iniciales (seed)
  if (!rolCliente) {
    const error = new Error(
      "No existen los roles iniciales. Ejecuta npm run seed.",
    );
    error.status = 500;
    throw error;
  }

  // Encriptamos la contraseña antes de guardarla
  const passwordHash = await bcrypt.hash(password, 12);

  // Creamos el nuevo usuario y jalamos la info de su rol de una vez
  const usuario = await prisma.user.create({
    data: {
      name: name.trim(),
      email: correo,
      passwordHash,
      roleId: rolCliente.id,
    },
    include: { role: true },
  });

  // Generamos su token de sesión
  const token = createToken(usuario);

  // Devolvemos el token y los datos limpios del usuario (sin la contraseña)
  return {
    token,
    user: {
      id: usuario.id,
      name: usuario.name,
      email: usuario.email,
      role: usuario.role.name,
    },
  };
}

// LOGIN DE USUARIOS
export async function loginUser({ email, password }) {
  // Validación rápida de credenciales obligatorias
  if (!email?.trim() || !password) {
    const error = new Error("Correo y contraseña son obligatorios.");
    error.status = 400;
    throw error;
  }

  // Buscamos al usuario por su email e incluimos su rol
  const usuario = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    include: { role: true },
  });

  // Si no existe el usuario o la contraseña no coincide, mandamos error genérico por seguridad
  if (!usuario || !(await bcrypt.compare(password, usuario.passwordHash))) {
    const error = new Error("Correo o contraseña incorrectos.");
    error.status = 401;
    throw error;
  }

  // Si todo está bien, creamos su token y respondemos con su perfil
  const token = createToken(usuario);

  return {
    token,
    user: {
      id: usuario.id,
      name: usuario.name,
      email: usuario.email,
      role: usuario.role.name,
    },
  };
}

// --- PERFIL DE USUARIO ---
export async function getUserProfile(userId) {
  // Buscamos los datos del usuario usando su ID de sesión
  const usuario = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });

  // Si por alguna razón el ID ya no existe, disparamos un 404
  if (!usuario) {
    const error = new Error("Usuario no encontrado.");
    error.status = 404;
    throw error;
  }

  // Retornamos la info pública del perfil
  return {
    id: usuario.id,
    name: usuario.name,
    email: usuario.email,
    role: usuario.role.name,
  };
}

// Actualiza los datos del usuario autenticado.
export async function updateUserProfile(userId, data) {
  const { name, email, currentPassword, newPassword } = data;

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    const error = new Error("Usuario no encontrado.");
    error.status = 404;
    throw error;
  }

  const changes = {};

  // ACTUALIZAR NOMBRE.
  if (name !== undefined) {
    if (!name.trim()) {
      const error = new Error("El nombre no puede estar vacío.");
      error.status = 400;
      throw error;
    }

    changes.name = name.trim();
  }

  // ACTUALIZAR CORREO.
  if (email !== undefined) {
    const correo = email.trim().toLowerCase();

    if (!correo) {
      const error = new Error("El correo no puede estar vacío.");
      error.status = 400;
      throw error;
    }

    const correoExistente = await prisma.user.findUnique({
      where: { email: correo },
    });

    if (correoExistente && correoExistente.id !== userId) {
      const error = new Error("Ese correo electrónico ya está registrado.");
      error.status = 409;
      throw error;
    }

    changes.email = correo;
  }

  // ACTUALIZAR CONTRASEÑA.
  if (newPassword) {
    // Comprobar que el usuario escribió su contraseña actual.
    if (!currentPassword) {
      const error = new Error(
        "Debes escribir tu contraseña actual para cambiarla.",
      );
      error.status = 400;
      throw error;
    }

    // Verificar la contraseña actual con bcrypt.
    const passwordCorrecta = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!passwordCorrecta) {
      const error = new Error("La contraseña actual es incorrecta.");
      error.status = 400;
      throw error;
    }

    // Validar longitud de la nueva contraseña.
    if (newPassword.length < 8) {
      const error = new Error(
        "La nueva contraseña debe tener al menos 8 caracteres.",
      );
      error.status = 400;
      throw error;
    }

    // Generar un nuevo hash seguro.
    changes.passwordHash = await bcrypt.hash(newPassword, 12);
  }

  // Guardar todos los cambios en PostgreSQL.
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: changes,
    include: { role: true },
  });

  // Devolver únicamente información pública.
  return {
    id: updatedUser.id,
    name: updatedUser.name,
    email: updatedUser.email,
    role: updatedUser.role.name,
  };
}
