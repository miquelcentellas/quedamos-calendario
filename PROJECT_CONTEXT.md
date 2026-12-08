# Contexto del Proyecto: Quedamos (Calendario 2.0)

Este archivo resume todas las decisiones tomadas y el estado actual del proyecto para continuar el desarrollo sin perder contexto.

## 1. Objetivo del producto
- **Aplicación de calendario grupal (*mobile-first*)** para coordinar fechas de planes diversos: **pádel** (con cupo de 4), **cumpleaños**, **quedadas espontáneas** y planes libres.
- **Instalable en el móvil vía enlace (PWA)** sin pasar por App Store ni Google Play.
- **Uso sencillo e inmediato**: no es un SaaS comercial masivo; prima la facilidad de uso para grupos de amigos y el mínimo número de servicios externos.

## 2. Decisiones ya confirmadas por el usuario
- **Stack**: React (Vite + TypeScript) + Tailwind CSS v4 + **Firebase** (Firestore en tiempo real + Hosting HTTPS + Push con FCM).
- **Acceso y grupos privados**:
  - **Sin fricción para miembros**: acceso por enlace secreto (`#g=<groupId>` o `#g=<groupId>&plan=<slug>`) o código corto (`FALEJA-XXXX`), solo con nombre/apodo obligatorio al entrar (`WelcomeNameModal`).
  - **Aislamiento total entre grupos**: los planes viven en subcolecciones `groups/{groupId}/plans/{planId}` y nadie puede listar grupos ajenos (`allow list: if isAdmin()`).
  - **Superusuario (Admin)**: solo `micentellas@gmail.com` autenticado con Google (Firebase Auth) puede crear, editar, borrar y listar todos los grupos. Al iniciar sesión por primera vez migra automáticamente los planes legacy al grupo inicial **Faleja** manteniendo compatibilidad con enlaces antiguos `#plan=<slug>` vía `legacySlugs/{slug}`.
- **Navegación y UX**:
  - Menú superior justo debajo de la barra principal: **`Agenda general | Planes`** (arranca en **Agenda general** por defecto).
  - **Agenda general (`src/components/GlobalAgenda.tsx`)**: calendario mensual unificado con fechas fijadas (sólido), Top #1 más probables (punteado), filtro por grupo (`Todos` + tus grupos) y detector de choques (2+ planes el mismo día).
  - **Planes (`src/components/PlanList.tsx`)**: siempre muestra un grupo concreto activo (sin `Todos`), tarjetas ordenadas cronológicamente, avatares adaptativos y botón `+ Nuevo plan` exclusivo para el grupo activo.
  - Al abrir un plan: **Sugerencias del grupo** (scroll seguro en móvil), **Seleccionar mis días**, **Top 5 mejores días** (con `No: ...` en rojo), fijar fecha, RSVP, exportación `.ics`/Google Calendar, edición, gestión de participantes y Pull-to-Refresh + auto-actualización PWA (`version.json` + `sw.js`).

## 3. Estado actual del código
- `src/services/firebase.ts`, `src/services/groupStore.ts`, `src/services/planStore.ts`: Firestore offline persistente, Firebase Auth (Google) para Admin, gestión de grupos privados, migración automática a `Faleja` y planes en `groups/{groupId}/plans/{planId}`.
- `src/components/GlobalAgenda.tsx`, `src/components/GroupGate.tsx`, `src/components/GroupFormSheet.tsx`, `src/components/GroupInviteSheet.tsx`, `src/components/PlanList.tsx`: Agenda general unificada, pantalla privada de acceso por código/enlace y administración de grupos.
- `firestore.rules`, `firebase.json`, `.github/workflows/firebase-hosting.yml`: reglas de aislamiento por grupo y despliegue automático HTTPS en Firebase Hosting.

## 4. Siguientes pasos
1. Activar **Google Sign-In** en Firebase Authentication y publicar las nuevas [`firestore.rules`](firestore.rules) en Firebase Console.
2. Hacer merge del PR de grupos privados + Agenda general, iniciar sesión como Admin (`micentellas@gmail.com`) para migrar automáticamente los planes actuales a **Faleja** y crear los nuevos grupos (**Pareja**, **Barcelona**, etc.).
3. Siguientes iteraciones: notificaciones push reales (FCM) por grupo y mejoras según uso real.
