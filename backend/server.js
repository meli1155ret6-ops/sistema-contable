const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = 3000;

// Middlewares
app.use(cors());
app.use(express.json());

// Servir archivos del frontend
app.use(express.static(path.join(__dirname, "../frontend")));

// Usuarios temporales de prueba
// Más adelante estos usuarios vendrán desde MySQL
const usuarios = [
  {
    id: 1,
    nombre: "Administrador",
    correo: "admin@vivero.com",
    password: "123456",
    rol: "administrador"
  },
  {
    id: 2,
    nombre: "Vendedor",
    correo: "vendedor@vivero.com",
    password: "123456",
    rol: "vendedor"
  }
];

// Ruta de prueba del backend
app.get("/api", (req, res) => {
  res.json({
    success: true,
    message: "Backend del Sistema Contable Vivero funcionando correctamente"
  });
});

// Ruta de inicio de sesión
app.post("/login", (req, res) => {
  const { correo, password } = req.body;

  if (!correo || !password) {
    return res.status(400).json({
      success: false,
      message: "Debes ingresar correo y contraseña."
    });
  }

  const usuarioEncontrado = usuarios.find(
    (usuario) => usuario.correo === correo && usuario.password === password
  );

  if (!usuarioEncontrado) {
    return res.status(401).json({
      success: false,
      message: "Correo o contraseña incorrectos."
    });
  }

  res.json({
    success: true,
    message: "Inicio de sesión exitoso.",
    usuario: {
      id: usuarioEncontrado.id,
      nombre: usuarioEncontrado.nombre,
      correo: usuarioEncontrado.correo,
      rol: usuarioEncontrado.rol
    }
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});