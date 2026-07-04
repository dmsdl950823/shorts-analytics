export type AppResult<T> =
  | {
      ok: true;
      value: T;
    }
  | {
      ok: false;
      error: AppError;
    };

export interface AppError {
  code: string;
  message: string;
  statusCode: number;
}

export const ok = <T>(value: T): AppResult<T> => ({ ok: true, value });

export const fail = (
  code: string,
  message: string,
  statusCode = 400,
): AppResult<never> => ({
  ok: false,
  error: { code, message, statusCode },
});
