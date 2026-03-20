# 📘 Basadrino - Simulador Académico UNJBG

![Basadrino Logo](https://img.shields.io/badge/Basadrino-blue?style=for-the-badge&logo=book&logoColor=white) 
![Vue 3](https://img.shields.io/badge/Vue_3-42b883?style=for-the-badge&logo=vue.js&logoColor=white) 
![Supabase](https://img.shields.io/badge/Supabase-3ecf8e?style=for-the-badge&logo=supabase&logoColor=white) 
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06b6d4?style=for-the-badge&logo=tailwind-css&logoColor=white)

**Basadrino** es una plataforma educativa moderna y colaborativa diseñada específicamente para los aspirantes a la **Universidad Nacional Jorge Basadre Grohmann (UNJBG)** en Tacna, Perú. Este simulador permite a los estudiantes practicar con preguntas reales organizadas por cursos y temas, además de colaborar activamente enviando sus propias preguntas para revisión.

---

## ✨ Características Principales

### 📚 Modo de Estudio (Biblioteca)
- **Navegación Intuitiva**: Preguntas categorizadas por Cursos (Matemáticas, Letras, Ciencias, etc.), Temas y Subtemas.
- **Explicaciones Detalladas**: Cada respuesta correcta puede venir acompañada de una explicación para reforzar la técnica de resolución.

### 📝 Simulador de Práctica
- **Generación de Exámenes**: Crea simulacros personalizados según tu nivel y carrera.
- **Cronómetro & Resultados**: Mide tu tiempo y revisa tus fallos con una interfaz de resultados interactiva y limpia.

### 🤝 Colaboración y Moderación
- **Sumar Preguntas**: Los alumnos pueden enviar preguntas nuevas al sistema.
- **Moderación Admin**: Los administradores cuentan con un panel dedicado para aprobar, rechazar o editar preguntas rápidamente.
- **Notificaciones en Tiempo Real**: Alertas instantáneas (campana) cuando hay nuevas preguntas pendientes o cambios de estado.
- **Contador Online**: Visualización de alumnos conectados en vivo para una experiencia más social.

---

## 🚀 Stack Tecnológico

- **Frontend**: [Vue 3](https://vuejs.org/) con Composition API.
- **Estilos**: [Tailwind CSS 4](https://tailwindcss.com/) (diseño premium y responsivo).
- **Base de Datos & Auth**: [Supabase](https://supabase.com/) (PostgreSQL + Realtime).
- **Gestión de Estado**: [Pinia](https://pinia.vuejs.org/).
- **Iconografía**: [Lucide Vue Next](https://lucide.dev/).
- **Componentes UI**: [Headless UI](https://headlessui.com/).

---

## 🛠️ Configuración e Instalación

### Requisitos Previos
- [Node.js](https://nodejs.org/) (versión 20+)
- [pnpm](https://pnpm.io/) (recomendado) o `npm`

### Pasos de Instalación

1. **Clonar el repositorio**
   ```bash
   git clone https://github.com/tu-usuario/basadrino-app.git
   cd basadrino-app
   ```

2. **Instalar dependencias**
   ```bash
   pnpm install
   ```

3. **Variables de Entorno**
   Crea un archivo `.env.local` en la raíz del proyecto con tus credenciales de Supabase:
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-anon-key-aqui
   ```

4. **Ejecutar en desarrollo**
   ```bash
   pnpm dev
   ```

5. **Construir para producción**
   ```bash
   pnpm build
   ```

---

## 🛡️ Estructura del Proyecto

```text
src/
├── assets/         # Estilos globales y tokens de diseño
├── components/     # Componentes reutilizables (Celdas, Campana, OnlineCounter)
├── lib/            # Configuración de clientes (Supabase)
├── router/         # Rutas de la aplicación (Vue Router)
├── stores/         # Gestión de estado global (Pinia Auth Store)
└── views/          # Páginas principales (Estudio, Práctica, Admin, Colaborar)
```

---

## 📄 Licencia

Este proyecto es privado. Todos los derechos reservados.

---
*Desarrollado con ❤️ para los futuros basadrinos.* 🎓
