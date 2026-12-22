/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The prefix of the API. The Vite proxy serves it in development. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
