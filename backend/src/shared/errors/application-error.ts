export interface ValidationDetail {
  path: string;
  code: string;
}
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: readonly ValidationDetail[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}
