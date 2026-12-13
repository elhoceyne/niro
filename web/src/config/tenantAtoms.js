import { atom } from "jotai";

const ACTIVE_SCHOOL_KEY = "active_school_id";
const ACTIVE_DEPARTMENT_KEY = "active_department_id";

function readStorageId(key) {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(key);
  if (!value || value === "null" || value === "undefined") {
    return null;
  }
  return value;
}

function writeStorageId(key, id) {
  if (typeof window === "undefined") return;
  if (id === null || id === undefined || id === "" || id === "null" || id === "undefined") {
    window.localStorage.removeItem(key);
    return;
  }
  window.localStorage.setItem(key, String(id));
}

export function getStoredSchoolId() {
  return readStorageId(ACTIVE_SCHOOL_KEY);
}

export function setStoredSchoolId(id) {
  writeStorageId(ACTIVE_SCHOOL_KEY, id);
}

export function getStoredDepartmentId() {
  return readStorageId(ACTIVE_DEPARTMENT_KEY);
}

export function setStoredDepartmentId(id) {
  writeStorageId(ACTIVE_DEPARTMENT_KEY, id);
}

export const schoolsAtom = atom([]);
export const activeSchoolIdAtom = atom(getStoredSchoolId());
export const activeDepartmentIdAtom = atom(getStoredDepartmentId());
