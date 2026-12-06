const API_URL = "http://localhost:3000";

// Obtiene el token y el espacio desde las variables de entorno.
const token = process.env.CLIENT_TOKEN;
const spaceId = Number(process.env.SPACE_ID);

if (!token || !Number.isInteger(spaceId) || spaceId <= 0) {
  console.error("Debes configurar CLIENT_TOKEN y SPACE_ID.");
  process.exit(1);
}

// Genera un horario futuro compartido por las dos solicitudes.
const inicio = new Date(Date.now() + 24 * 60 * 60 * 1000);
const fin = new Date(inicio.getTime() + 2 * 60 * 60 * 1000);

// Las dos peticiones intentarán reservar exactamente el mismo horario.
const datos = {
  spaceId,
  startAt: inicio.toISOString(),
  endAt: fin.toISOString(),
};

// Envía una solicitud de reserva.
async function enviarReserva(numero) {
  const respuesta = await fetch(`${API_URL}/api/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(datos),
  });

  const resultado = await respuesta.json();

  console.log(`Resultado de la solicitud ${numero}:`);
  console.log("Estado HTTP:", respuesta.status);
  console.log("Respuesta:", resultado);

  return respuesta.status;
}

// Ejecuta las dos solicitudes al mismo tiempo.
async function probarConcurrencia() {
  console.log("Iniciando prueba de concurrencia...");
  console.log("Espacio:", spaceId);
  console.log("Inicio UTC:", datos.startAt);
  console.log("Fin UTC:", datos.endAt);

  try {
    const resultados = await Promise.all([enviarReserva(1), enviarReserva(2)]);

    console.log("\nResumen de resultados:");
    console.log("Solicitud 1:", resultados[0]);
    console.log("Solicitud 2:", resultados[1]);

    const exitosas = resultados.filter((estado) => estado === 201).length;
    const rechazadas = resultados.filter((estado) => estado === 409).length;

    if (exitosas === 1 && rechazadas === 1) {
      console.log(
        "PRUEBA CORRECTA: una reserva fue aceptada y otra rechazada.",
      );
    } else {
      console.log("Revisa el resultado: no se obtuvo el resultado esperado.");
    }
  } catch (error) {
    console.error("Error durante la prueba:", error.message);
  }
}

probarConcurrencia();
