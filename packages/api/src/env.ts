function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) throw new Error(`Falta la variable de entorno ${name}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: required("JWT_SECRET", "dev-secret-change-me"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "8h",
  databaseUrl: required("DATABASE_URL"),
  s3: {
    endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
    region: process.env.S3_REGION ?? "us-east-1",
    bucket: process.env.S3_BUCKET ?? "judicial-documentos",
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "minioadmin",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "minioadmin",
    forcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? "true") === "true",
  },
  siigo: {
    baseUrl: process.env.SIIGO_API_BASE_URL ?? "https://api.siigo.com",
    username: process.env.SIIGO_USERNAME ?? "",
    accessKey: process.env.SIIGO_ACCESS_KEY ?? "",
    partnerId: process.env.SIIGO_PARTNER_ID ?? "",
  },
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
};
