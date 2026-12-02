# Quedamos — Calendario 2.0 (PWA Mobile-First)

Aplicación web instalable (PWA) pensada para coordinar fechas en grupo (pádel, cumpleaños, quedadas espontáneas) de forma rápida desde el móvil.

## Qué incluye esta primera versión

- **Calendario táctil de disponibilidad**: Pinta tocando o deslizando con el dedo (**Puedo / Quizá / No puedo / Borrar**) y elige franja horaria.
- **Mapa de calor grupal**: Vista instantánea de qué días coinciden más personas, con detalle de quién puede y quién no al tocar cualquier día.
- **Ranking automático de mejores días**: Detecta automáticamente cuándo se cumple el mínimo de personas (ej. 4 jugadores en pádel).
- **Plantillas de planes**: Pádel (meta de 4), Cumpleaños, Plan espontáneo y Plan libre.
- **Fijar fecha + RSVP + Exportación**: Confirma día/hora, confirma asistencia (*Voy seguro / No puedo*) y exporta en un toque a **Apple Calendar (`.ics`)** o **Google Calendar**.
- **Instalable por enlace (PWA)**: Manifiesto web, icono propio y Service Worker listos para iOS y Android sin pasar por tiendas.

## Cómo conectarlo a Firebase y publicarlo vía web (3 pasos)

1. Crea un proyecto gratuito en [Firebase Console](https://console.firebase.google.com/), activa **Firestore Database** y registra una **App Web**.
2. Copia `.env.example` a `.env` y pega las credenciales de tu proyecto.
3. Despliega en Firebase Hosting:
   ```bash
   npm install
   npm run build
   npx firebase-tools login
   npx firebase-tools init hosting
   npx firebase-tools deploy
   ```
   En unos segundos tendrás tu URL HTTPS (`https://tu-proyecto.web.app`) lista para compartir por WhatsApp e instalar en cualquier móvil.
