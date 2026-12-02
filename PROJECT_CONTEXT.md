# Contexto del Proyecto: Quedamos (Calendario 2.0)

Este archivo resume todas las decisiones tomadas y el estado actual del proyecto para continuar el desarrollo sin perder contexto.

## 1. Objetivo del producto
- **Aplicación de calendario grupal (*mobile-first*)** para coordinar fechas de planes diversos: **pádel** (con cupo de 4), **cumpleaños**, **quedadas espontáneas** y planes libres.
- **Instalable en el móvil vía enlace (PWA)** sin pasar por App Store ni Google Play.
- **Uso sencillo e inmediato**: no es un SaaS comercial masivo; prima la facilidad de uso para grupos de amigos y el mínimo número de servicios externos.

## 2. Decisiones ya confirmadas por el usuario
- **Stack**: React (Vite + TypeScript) + Tailwind CSS v4 + **Firebase** (Firestore en tiempo real + Hosting HTTPS + Push con FCM).
- **Acceso**: Sin fricción por enlace (solo nombre/apodo), con registro opcional en el futuro para guardar grupos.
- **UX de disponibilidad**:
  - Pantalla inicial con lista de planes activos.
  - Al abrir un plan, se muestra por defecto el **Mapa de calor grupal** (leyenda: Quizá / Pocos / Casi todos / ¡Completo!). Al tocar un día se abre el desglose de quién puede y botón para fijar fecha.
  - Pestaña **Pintar mis días** para marcar tocando o deslizando (**Puedo / Quizá / No / Borrar**) + selector de franja horaria.
  - Ranking automático de mejores días, confirmación de fecha definitiva, **RSVP** (*Voy seguro / Al final no puedo*) y exportación a **Apple Calendar (`.ics`)** y **Google Calendar**.
  - Botón **Editar** en cada plan (nombre, tipo, fechas, franja, mínimo de personas, lugar, descripción) y **confirmación de borrado** para evitar eliminaciones accidentales.

## 3. Estado actual del código
Todo el MVP visual y funcional ya está construido y compilando limpiamente (`npm run build`):
- `src/App.tsx`: navegación lista/detalle, deep-link `#plan=<slug>`, crear/editar/borrar seguro, compartir e instalar PWA.
- `src/components/AvailabilityCalendar.tsx`: mapa de calor + pintor táctil por arrastre + bottom-sheet de detalle diario.
- `src/components/BestDaysPanel.tsx`: ranking de mejores días, fijar fecha, RSVP y exportación `.ics`/Google Calendar.
- `src/components/CreatePlanSheet.tsx`: creación y edición de planes con plantillas.
- `src/components/ShareSheet.tsx`: copiar enlace, compartir por WhatsApp e instrucciones/botón PWA.
- `src/components/ProfileModal.tsx`: nombre/apodo, simulador de usuarios en modo local, notificaciones y botón de restaurar demo.
- `src/services/firebase.ts` y `src/services/planStore.ts`: capa dual que funciona en local (`localStorage`) y se conecta automáticamente a Firestore (con caché offline persistente, limpieza de campos `undefined` e IDs únicos por dispositivo) en cuanto se configuran las variables `VITE_FIREBASE_*` en `.env`.
- `public/manifest.webmanifest`, `public/sw.js`, `public/app-icon.jpg`: configuración PWA lista (Service Worker limitado al mismo origen para no interferir con los streams de Firestore).
- `firebase.json`, `firestore.rules`, `.env.example` y `.github/workflows/firebase-hosting.yml`: despliegue automático HTTPS en Firebase Hosting al hacer push a `main` y reglas de validación para la colección `plans`.

## 4. Siguientes pasos inmediatos
1. **Conectar Firebase**: crear el proyecto gratuito en Firebase Console (Firestore Database + App Web), copiar `.env.example` a `.env` para pruebas locales y pegar las reglas de `firestore.rules` en Firestore.
2. **Activar el despliegue automático HTTPS**: configurar los secrets `VITE_FIREBASE_*` y `FIREBASE_SERVICE_ACCOUNT` en GitHub → Settings → Secrets and variables → Actions para que cada `git push` a `main` publique automáticamente en `https://<tu-proyecto>.web.app`.
3. **Siguientes iteraciones**: notificaciones push reales (FCM), grupos recurrentes y mejoras de UX según pruebas reales en móvil.
