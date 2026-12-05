/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly DEV: boolean;
  readonly PROD: boolean;
  readonly VITE_ALLOW_SANDBOX: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}