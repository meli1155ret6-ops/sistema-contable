const loginForm = document.getElementById("loginForm");
const mensaje = document.getElementById("mensaje");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const correo = document.getElementById("correo").value.trim();
  const password = document.getElementById("password").value.trim();

  mensaje.textContent = "";
  mensaje.className = "mensaje";

  if (!correo || !password) {
    mensaje.textContent = "Debes ingresar correo y contraseña.";
    mensaje.classList.add("error");
    return;
  }

  try {
    const respuesta = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        correo: correo,
        password: password
      })
    });

    const data = await respuesta.json();

    if (!data.success) {
      mensaje.textContent = data.message;
      mensaje.classList.add("error");
      return;
    }

    localStorage.setItem("usuario", JSON.stringify(data.usuario));

    mensaje.textContent = "Inicio de sesión exitoso. Redirigiendo...";
    mensaje.classList.add("success");

    setTimeout(() => {
      window.location.href = "dashboard.html";
    }, 1000);

  } catch (error) {
    mensaje.textContent = "No se pudo conectar con el servidor. Verifica que el backend esté encendido.";
    mensaje.classList.add("error");
    console.error("Error de conexión:", error);
  }
});