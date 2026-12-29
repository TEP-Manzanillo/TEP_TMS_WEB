
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { PublicClientApplication } from "@azure/msal-browser";
import { MsalProvider } from "@azure/msal-react";
import { msalConfig } from "./msalConfig";

const msalInstance = new PublicClientApplication(msalConfig);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [initialized, setInitialized] = useState(false);

    useEffect(() => {
        const initialize = async () => {
            await msalInstance.initialize();

            await msalInstance.handleRedirectPromise();

            setInitialized(true);
        };

        initialize().catch(console.error);
    }, []);

    if (!initialized) {
        return <div>Inicializando autenticación...</div>;
    }

    return (
        <MsalProvider instance={msalInstance}>
            {children}
        </MsalProvider>
    );
}
