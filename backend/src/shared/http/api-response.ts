import { ValidationDetail } from "../errors/application-error.js";
export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: PageMeta;
}

export interface ApiFailure {
  error: {
    code: string;
    message: string;
    details?: readonly ValidationDetail[];
  };
  requestId: string;
}

export function success<T>(data: T): ApiSuccess<T> {
  return { data };
}

export function page<T>(
  data: readonly T[],
  meta: PageMeta,
): ApiSuccess<readonly T[]> {
  if (
    !Number.isSafeInteger(meta.page) ||
    meta.page < 1 ||
    !Number.isSafeInteger(meta.pageSize) ||
    meta.pageSize < 1 ||
    meta.pageSize > 100 ||
    !Number.isSafeInteger(meta.total) ||
    meta.total < 0 ||
    data.length > meta.pageSize ||
    data.length > meta.total
  ) {
    throw new Error("Invalid pagination metadata");
  }
  return { data, meta };
}

export function failure(
  code: string,
  message: string,
  requestId: string,
  details?: readonly ValidationDetail[],
): ApiFailure {
  return {
    error: { code, message, ...(details?.length ? { details } : {}) },
    requestId,
  };
}

// Only throw this for deliberately public, developer-authored error messages.
