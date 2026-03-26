import { atom } from "jotai";

export const urlAtom = atom(import.meta.env.VITE_API_URL_SCHOOL);
export const departmentAtom = atom("school");
export const dawaratPresenceSheetsAtom = atom([]);
export const groupsPresenceSheetsAtom = atom([]);