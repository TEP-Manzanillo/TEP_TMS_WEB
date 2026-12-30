
import { LogLevel } from "@azure/msal-browser";
import type { Configuration, PopupRequest } from "@azure/msal-browser";

export const msalConfig: Configuration = {
    auth: {
        clientId: "0e47c41d-9002-4ac0-93dd-de3b38a6de32",
        authority: "https://login.microsoftonline.com/0251403f-ec7e-438c-87f9-1f70f186399f",
        redirectUri: `${window.location.origin}/login`,
        postLogoutRedirectUri: `${window.location.origin}/login`,
    },
    cache: {
        cacheLocation: "sessionStorage",
    },
    system: {
        loggerOptions: {
            logLevel: LogLevel.Warning,
            piiLoggingEnabled: false,
            loggerCallback: (level, message, containsPii) => {
                if (containsPii) return;

                if (level === LogLevel.Error) {
                    console.error(message);
                }
            },
        },
    },
};

// Solicitud inicial de autenticación
export const loginRequest: PopupRequest = {
    scopes: ["openid", "profile", "email"],
    extraScopesToConsent: ["api://f2d333fd-d9d3-4a52-983f-c63a5aed6846/access_as_user"],
};

// En desarrollo se usa el proxy de Vite (/api → http://localhost:5006); ver vite.config.ts.
// El build publicado llama directo a la API de Azure (requiere el origen del front en su CORS).
export const apiBaseUrl = import.meta.env.DEV
    ? "/api"
    : "https://apptep-dph8e3ambpaqedfk.westus3-01.azurewebsites.net";

// Permisos para consumir TMS-API
export const apiRequest: PopupRequest = {
    scopes: [
        "api://f2d333fd-d9d3-4a52-983f-c63a5aed6846/access_as_user"
    ],
};
