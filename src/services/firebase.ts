import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'micentellas@gmail.com'
)
  .trim()
  .toLowerCase()

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
)

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  if (!ADMIN_EMAIL) return false
  return email.trim().toLowerCase() === ADMIN_EMAIL
}

let app: FirebaseApp | null = null
let db: Firestore | null = null
let auth: Auth | null = null

function ensureFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null
  if (!app) {
    app = initializeApp(firebaseConfig)
  }
  return app
}

export function getFirebaseDb(): Firestore | null {
  const firebaseApp = ensureFirebaseApp()
  if (!firebaseApp) return null
  if (!db) {
    try {
      db = initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      })
    } catch {
      db = getFirestore(firebaseApp)
    }
  }
  return db
}

export function getFirebaseAuth(): Auth | null {
  const firebaseApp = ensureFirebaseApp()
  if (!firebaseApp) return null
  if (!auth) {
    auth = getAuth(firebaseApp)
    // Complete pending redirect sign-ins on iOS / mobile PWAs silently
    getRedirectResult(auth).catch(() => {})
  }
  return auth
}

export function subscribeToAdminAuth(
  onChange: (user: User | null, isAdmin: boolean) => void
): () => void {
  const firebaseAuth = getFirebaseAuth()
  if (!firebaseAuth) {
    onChange(null, false)
    return () => {}
  }
  return onAuthStateChanged(firebaseAuth, (user) => {
    onChange(user, isAdminEmail(user?.email))
  })
}

export async function signInAdminWithGoogle(): Promise<{ ok: boolean; error?: string }> {
  const firebaseAuth = getFirebaseAuth()
  if (!firebaseAuth) {
    return { ok: false, error: 'Firebase no está configurado en este entorno.' }
  }
  if (!ADMIN_EMAIL) {
    return {
      ok: false,
      error: 'Falta configurar el secret VITE_ADMIN_EMAIL con tu correo de administrador.',
    }
  }

  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  try {
    const result = await signInWithPopup(firebaseAuth, provider)
    const email = result.user.email
    if (!isAdminEmail(email)) {
      await signOut(firebaseAuth)
      return {
        ok: false,
        error: `La cuenta ${email || ''} no tiene permisos de administrador.`,
      }
    }
    return { ok: true }
  } catch (err) {
    const code = (err as { code?: string })?.code || ''
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(firebaseAuth, provider)
      return { ok: true }
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, error: 'Inicio de sesión cancelado.' }
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        error: 'Dominio no autorizado en Firebase Authentication → Settings → Authorized domains.',
      }
    }
    return {
      ok: false,
      error: 'No se pudo iniciar sesión con Google. Comprueba que Google Sign-In esté activado en Firebase Console.',
    }
  }
}

export async function signOutAdmin(): Promise<void> {
  const firebaseAuth = getFirebaseAuth()
  if (!firebaseAuth) return
  await signOut(firebaseAuth)
}
