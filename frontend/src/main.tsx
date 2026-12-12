import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "./contexts/ThemeContext.tsx";
import { UserProvider } from "./contexts/UserContext.tsx";
import { PopupProvider } from "./contexts/PopupContext.tsx";
import SidebarProvider from "./contexts/SidebarContext.tsx";
import { OrganisationProvider } from "./contexts/OrganisationContext.tsx";
import { isRetryable } from "./api/errors.ts";
import { ToastProvider } from "./components/Toast/ToastProvider.tsx";

// Data is fresh for half a minute. Only failures worth repeating are retried:
// a refused or missing request will be refused again.
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            retry: (failureCount, error) =>
                isRetryable(error) && failureCount < 2,
        },
    },
});

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <PopupProvider>
                    <UserProvider>
                        <OrganisationProvider>
                            <ThemeProvider>
                                <SidebarProvider>
                                    <App />
                                </SidebarProvider>
                            </ThemeProvider>
                        </OrganisationProvider>
                    </UserProvider>
                </PopupProvider>
            </ToastProvider>
        </QueryClientProvider>
    </StrictMode>
);
