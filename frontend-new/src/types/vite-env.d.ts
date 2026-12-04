/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly APP_BACKEND_URL: string,
    readonly REACT_APP_GOOGLE_CLIENT_ID: string,
}

declare function __(message: string): string;
