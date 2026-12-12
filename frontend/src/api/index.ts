import axios from "axios";
import { supabase } from "../supabase/client";
import { toApiError } from "./errors";

// Create an axios instance using api URL as the base for all requests
export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
});

// Intercept all api requests to include supabase access token (if exists)
api.interceptors.request.use(async (config) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;

    if (token) {
        config.headers = config.headers ?? {}; // ensure config.headers exists as an object
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

// Every failure reaches the caller as an ApiError with a status and a message
api.interceptors.response.use(
    (response) => response,
    (error) => Promise.reject(toApiError(error))
);

export * from "./errors";
export * from "./notifications";
export * from "./organisations";
export * from "./profiles";
export * from "./teams";
export * from "./tickets";
export * from "./requests";
export * from "./connections";
export * from "./knowledge";
export * from "./settings";
export * from "./invites";
