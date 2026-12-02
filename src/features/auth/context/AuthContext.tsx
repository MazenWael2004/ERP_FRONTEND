import { createContext } from "react";

// What this file does

// This file does not store anything.

export interface AuthContextType {
    user: any | null;
    token: string | null;
    login: (user: any, token: string, permissions?: any[]) => void;
    logout: () => void;
    hasPermission: (route: string, action_code: string) => boolean;
    refreshPermissions: () => Promise<void>;
    permissions: any,
};

export const AuthContext = createContext<AuthContextType | null>(null);

// This creates the empty box.

// Right now it contains nothing.
