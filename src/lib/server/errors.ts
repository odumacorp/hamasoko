export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}
export const notFound = () => new HttpError(404, "We could not find that.");
export const forbidden = () => new HttpError(403, "You are not allowed to do that.");
export const bad = (message: string, fields?: Record<string, string>) => new HttpError(400, message, fields);
