export const SECRET_KEY = process.env.SECRET_KEY;
export const PORT = Number(process.env.PORT ?? 3000);
export const HOST = process.env.HOST || 'localhost';

if (!SECRET_KEY) {
    throw new Error('SECRET_KEY is not set. Add it to your .env file.');
}
if (SECRET_KEY.length < 32) {
    throw new Error('SECRET_KEY is too short. It must be at least 32 characters long.');
}
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error(`PORT is invalid: "${process.env.PORT}". It must be an integer between 1 and 65535.`);
}