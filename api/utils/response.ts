import type { ApiResponse } from '../../shared/types.js';

export function success<T>(data: T, message = 'success'): ApiResponse<T> {
  return {
    code: 0,
    message,
    data,
  };
}

export function error(message: string, code = 1): ApiResponse<null> {
  return {
    code,
    message,
    data: null,
  };
}

export function pagination<T>(list: T[], total: number, page: number, pageSize: number) {
  return success({
    list,
    total,
    page,
    pageSize,
  });
}
