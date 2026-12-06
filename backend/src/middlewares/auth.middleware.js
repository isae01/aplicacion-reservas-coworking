import jwt from "jsonwebtoken";

// MIDDLEWARE PARA AUTENTICAR EL TOKEN
export function authenticateToken(req, res, next) {
  // Extraemos el encabezado de autorización de la petición
  const authorization = req.headers.authorization;

  // Validamos que el header exista y que empiece con el formato correcto "Bearer "
  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Debes iniciar sesión para acceder a este recurso.",
    });
  }

  // Cortamos el string para quitar la palabra "Bearer " y quedarnos solo con el token puro
  const token = authorization.slice(7);

  try {
    // Verificamos si el token es válido usando nuestra clave secreta
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // Validamos que el contenido del token contenga un ID numérico y un rol permitido
    if (
      !Number.isInteger(payload.userId) ||
      !["CLIENT", "ADMIN"].includes(payload.role)
    ) {
      return res.status(401).json({
        message: "Token inválido.",
      });
    }

    // Inyectamos los datos del usuario en el objeto de la petición (req) para usarlo en los controladores
    req.user = {
      userId: payload.userId,
      role: payload.role,
    };

    // Damos paso a la siguiente función o controlador
    next();
  } catch {
    // Si la firma no coincide o el token ya caducó, cae directamente aquí
    return res.status(401).json({
      message: "Token inválido o vencido.",
    });
  }
}

// MIDDLEWARE PARA AUTORIZAR ROLES ESPECÍFICOS
export function authorizeRoles(...rolesPermitidos) {
  return (req, res, next) => {
    // Verificamos que exista el usuario en la petición (que haya pasado por authenticateToken primero)
    if (!req.user) {
      return res.status(401).json({
        message: "Debes iniciar sesión.",
      });
    }

    // Comprobamos si el rol del usuario está dentro de la lista de roles permitidos para esta ruta
    if (!rolesPermitidos.includes(req.user.role)) {
      return res.status(403).json({
        message: "No tienes permiso para realizar esta acción.",
      });
    }

    // Si tiene el rol adecuado, se le permite continuar
    next();
  };
}
