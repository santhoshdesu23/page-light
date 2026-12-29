import { MongoClient, type Collection, type Db } from "mongodb";
import type { UserProfileDoc } from "@/lib/profile/types";

declare global {
  var __pagelightMongoClient: MongoClient | undefined;
  var __pagelightMongoClientPromise: Promise<MongoClient> | undefined;
  var __pagelightProfileIndexReady: boolean | undefined;
}

function getMongoUri(): string | undefined {
  const raw = process.env.MONGODB_URI?.trim() || process.env.MONOGODB_URI?.trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.password) {
      parsed.password = encodeURIComponent(decodeURIComponent(parsed.password));
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

export function getMongoDbName(): string {
  return process.env.MONGODB_DB_NAME?.trim() || "pagelight";
}

export function isMongoConfigured(): boolean {
  return Boolean(getMongoUri());
}

/**
 * Returns a shared, singleton MongoClient instance across Next.js route handlers
 * and hot reloads. Never logs or exposes MONGODB_URI.
 */
export async function getMongoClient(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error(
      "MongoDB is not configured. Set MONGODB_URI in your server environment."
    );
  }

  if (globalThis.__pagelightMongoClientPromise) {
    return globalThis.__pagelightMongoClientPromise;
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8_000,
  });

  globalThis.__pagelightMongoClient = client;
  globalThis.__pagelightMongoClientPromise = client.connect().catch((err) => {
    globalThis.__pagelightMongoClient = undefined;
    globalThis.__pagelightMongoClientPromise = undefined;
    throw new Error(
      err instanceof Error
        ? `MongoDB connection failed: ${err.message}`
        : "MongoDB connection failed."
    );
  });

  return globalThis.__pagelightMongoClientPromise;
}

/**
 * Returns a synchronous-handle MongoClient + Db pair for adapters (such as Better Auth)
 * that accept a MongoClient and Db directly.
 */
export function getMongoClientAndDbSync(): { client: MongoClient; db: Db } {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error(
      "MongoDB is not configured. Set MONGODB_URI in your server environment."
    );
  }

  if (!globalThis.__pagelightMongoClient) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8_000,
    });
    globalThis.__pagelightMongoClient = client;
    globalThis.__pagelightMongoClientPromise = client.connect();
  }

  const client = globalThis.__pagelightMongoClient;
  return { client, db: client.db(getMongoDbName()) };
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(getMongoDbName());
}

export async function getUserProfilesCollection(): Promise<
  Collection<UserProfileDoc>
> {
  const db = await getMongoDb();
  const collection = db.collection<UserProfileDoc>("user_profiles");

  if (!globalThis.__pagelightProfileIndexReady) {
    await collection.createIndex({ userId: 1 }, { unique: true });
    globalThis.__pagelightProfileIndexReady = true;
  }

  return collection;
}
