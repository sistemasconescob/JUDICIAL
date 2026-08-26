import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3Config = {
  endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
  region: process.env.S3_REGION ?? "us-east-1",
  bucket: process.env.S3_BUCKET ?? "judicial-documentos",
  accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "minioadmin",
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "minioadmin",
  forcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? "true") === "true",
};

export const s3Client = new S3Client({
  endpoint: s3Config.endpoint,
  region: s3Config.region,
  forcePathStyle: s3Config.forcePathStyle,
  credentials: {
    accessKeyId: s3Config.accessKeyId,
    secretAccessKey: s3Config.secretAccessKey,
  },
});

export async function ensureBucket(): Promise<void> {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: s3Config.bucket }));
  } catch {
    await s3Client.send(new CreateBucketCommand({ Bucket: s3Config.bucket }));
  }
}

export async function putObject(key: string, body: Buffer, contentType?: string): Promise<void> {
  await s3Client.send(
    new PutObjectCommand({ Bucket: s3Config.bucket, Key: key, Body: body, ContentType: contentType }),
  );
}

// S3 no tiene carpetas reales; se usa un objeto vacio con sufijo "/.keep"
// para que la estructura de carpetas por cliente/proceso/despacho
// (inspirada en KORUS, ver RFP 2.1) sea visible en cualquier explorador S3.
export async function ensureFolder(prefix: string): Promise<void> {
  await putObject(`${prefix.replace(/\/+$/, "")}/.keep`, Buffer.from(""), "application/octet-stream");
}

export async function presignDownloadUrl(key: string, expiresInSeconds = 300): Promise<string> {
  const command = new GetObjectCommand({ Bucket: s3Config.bucket, Key: key });
  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}

export { s3Config };
