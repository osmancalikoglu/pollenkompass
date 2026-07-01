import { create } from "zustand";

export interface AppData {
  origin?: string;
  locale?: string;
  [key: string]: unknown;
}

export interface AccountData {
  id?: number;
  sub?: string;
  username?: string;
  email?: string | null;
  name?: string | null;
  given_name?: string | null;
  family_name?: string | null;
  roles?: string[];
  account_type?: "user" | "business";
  onboarded?: boolean;
  [key: string]: unknown;
}

interface Store {
  appData: AppData;
  accountData: AccountData;
  setAppData: (data: AppData) => void;
  setAccountData: (data: AccountData) => void;
  reset: () => void;
}

export const useStore = create<Store>((set) => ({
  appData: {},
  accountData: {},
  setAppData: (data) => set((s) => ({ appData: { ...s.appData, ...data } })),
  setAccountData: (data) => set((s) => ({ accountData: { ...s.accountData, ...data } })),
  reset: () => set({ appData: {}, accountData: {} }),
}));
