// import "dotenv/config";
// import bcrypt from "bcryptjs";
// import { PrismaClient } from "@prisma/client";

// const prisma = new PrismaClient();

// async function main() {
//   // Crear los dos roles si todavía no existen.
//   const rolCliente = await prisma.role.upsert({
//     where: { name: "CLIENT" },
//     update: {},
//     create: { name: "CLIENT" },
//   });

//   const rolAdmin = await prisma.role.upsert({
//     where: { name: "ADMIN" },
//     update: {},
//     create: { name: "ADMIN" },
//   });

//   console.log("Roles CLIENT y ADMIN disponibles.");

//   // Crear el administrador inicial si se configuraron sus datos.
//   if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
//     const contrasenaHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);

//     await prisma.user.upsert({
//       where: { email: process.env.ADMIN_EMAIL },
//       update: { roleId: rolAdmin.id },
//       create: {
//         name: "Administrador",
//         email: process.env.ADMIN_EMAIL,
//         passwordHash: contrasenaHash,
//         roleId: rolAdmin.id,
//       },
//     });

//     console.log("Administrador inicial configurado.");
//   } else {
//     console.log(
//       "No se configuró ADMIN_EMAIL y ADMIN_PASSWORD; solo se crearon los roles.",
//     );
//   }
// }

// main()
//   .catch((error) => {
//     console.error("Error al crear los datos iniciales:", error);
//     process.exitCode = 1;
//   })
//   .finally(async () => {
//     await prisma.$disconnect();
//   });

import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Crear el rol CLIENT si no existe.
  const rolCliente = await prisma.role.upsert({
    where: {
      name: "CLIENT",
    },
    update: {},
    create: {
      name: "CLIENT",
    },
  });

  // Crear el rol ADMIN si no existe.
  const rolAdmin = await prisma.role.upsert({
    where: {
      name: "ADMIN",
    },
    update: {},
    create: {
      name: "ADMIN",
    },
  });

  console.log("Roles CLIENT y ADMIN disponibles.");

  // Lista de amenidades que utilizaremos
  // tanto en los filtros como en los espacios.
  const amenidadesIniciales = [
    "WiFi",
    "Pizarra",
    "Proyector",
    "Café",
    "Aire acondicionado",
    "Monitor",
    "Estacionamiento",
  ];

  // Insertamos las amenidades sin duplicarlas.
  for (const nombre of amenidadesIniciales) {
    await prisma.amenity.upsert({
      where: {
        name: nombre,
      },
      update: {},
      create: {
        name: nombre,
      },
    });
  }

  console.log("Amenidades iniciales disponibles.");

  // Crear administrador inicial.
  // Los datos se obtienen del archivo .env.
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);

    await prisma.user.upsert({
      where: {
        email: process.env.ADMIN_EMAIL,
      },
      update: {
        roleId: rolAdmin.id,
      },
      create: {
        name: "Administrador",
        email: process.env.ADMIN_EMAIL,
        passwordHash,
        roleId: rolAdmin.id,
      },
    });

    console.log("Administrador inicial configurado.");
  } else {
    console.log("No se configuró ADMIN_EMAIL y ADMIN_PASSWORD.");
  }
}

main()
  .catch((error) => {
    console.error("Error al crear los datos iniciales:", error);

    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
