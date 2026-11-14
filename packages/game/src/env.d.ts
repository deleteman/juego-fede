/// <reference types="vite/client" />

// Variables de build propias (las inyecta `pnpm mobile:apk`). Vite exige `interface` para fusionar la declaración.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- declaration merging con vite/client
interface ImportMetaEnv {
  /** '1' activa el overlay de debug fuera de `pnpm dev` (APK de pruebas). */
  readonly VITE_DEVTOOLS?: string;
  /** Commit corto del build, para el informe de rendimiento. */
  readonly VITE_COMMIT?: string;
}
