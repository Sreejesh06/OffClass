import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const internalEndpoint = process.env.MINIO_ENDPOINT || "http://localhost:9000";
const publicEndpoint =
  process.env.MINIO_PUBLIC_URL || internalEndpoint;

const sharedS3Config = {
  region: process.env.MINIO_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY || "minioadmin",
    secretAccessKey: process.env.MINIO_SECRET_KEY || "minioadmin",
  },
  forcePathStyle: true, // Required for self-hosted MinIO path-based routing
};

// Internal client used for server-to-MinIO API operations (HEAD, byte-range GET, DELETE)
const s3Client = new S3Client({
  ...sharedS3Config,
  endpoint: internalEndpoint,
});

// Public client used strictly for local AWS SigV4 presigning so browser uploads/views sign the public Host header
const publicS3Client =
  publicEndpoint === internalEndpoint
    ? s3Client
    : new S3Client({
        ...sharedS3Config,
        endpoint: publicEndpoint,
      });

const BUCKET_NAME = process.env.MINIO_BUCKET || "cryptid-certs";

const isMockStorage = () =>
  process.env.MOCK_MINIO === "true" || process.env.NODE_ENV === "test";

export const generatePresignedPut = async (
  fileKey: string,
  mimeType: string
): Promise<string> => {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: fileKey,
    ContentType: mimeType,
  });

  // URL expires in 15 minutes
  return getSignedUrl(publicS3Client, command, { expiresIn: 900 });
};

export const generatePresignedGet = async (fileKey: string): Promise<string> => {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: fileKey,
  });

  // URL expires in 1 hour
  return getSignedUrl(publicS3Client, command, { expiresIn: 3600 });
};

export const deleteFile = async (fileKey: string): Promise<void> => {
  if (isMockStorage()) return;
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: fileKey,
    });
    await s3Client.send(command);
  } catch (err) {
    console.error(`Warning: Failed to delete object ${fileKey} from MinIO:`, err);
  }
};

export const fetchFileHeaderBytes = async (fileKey: string): Promise<Buffer> => {
  if (isMockStorage()) {
    // Minimal valid PDF magic-byte header (%PDF-1.4) for automated test runs
    return Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
  }

  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: fileKey,
    Range: "bytes=0-4100", // Sniff only the first ~4KB to save API bandwidth
  });

  const response = await s3Client.send(command);
  const byteArray = await response.Body?.transformToByteArray();

  if (!byteArray) throw new Error("Failed to read file bytes from MinIO");

  return Buffer.from(byteArray);
};

export const fetchObjectMetadata = async (
  fileKey: string
): Promise<{ size: number; contentType?: string }> => {
  if (isMockStorage()) {
    return { size: 1024, contentType: "application/pdf" };
  }

  const command = new HeadObjectCommand({
    Bucket: BUCKET_NAME,
    Key: fileKey,
  });

  const response = await s3Client.send(command);
  return {
    size: response.ContentLength ?? 0,
    contentType: response.ContentType,
  };
};
