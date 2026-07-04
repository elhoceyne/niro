import { atom } from "jotai";

export const urlAtom = atom(import.meta.env.VITE_API_URL);
export const dawaratPresenceSheetsAtom = atom([]);
export const groupsPresenceSheetsAtom = atom([]);