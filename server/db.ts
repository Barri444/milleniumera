import { and, asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  franchiseDocuments,
  type InsertFranchiseDocument,
  type InsertUser,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function listPublishedFranchiseDocuments() {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot list documents: database not available");
    return [];
  }

  return db
    .select()
    .from(franchiseDocuments)
    .where(eq(franchiseDocuments.isPublished, 1))
    .orderBy(
      asc(franchiseDocuments.folderKey),
      asc(franchiseDocuments.sortOrder),
      asc(franchiseDocuments.id),
    );
}

export async function listPublishedFranchiseDocumentsByFolder(folderKey: "01" | "02" | "03" | "04" | "05") {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot list documents by folder: database not available");
    return [];
  }

  return db
    .select()
    .from(franchiseDocuments)
    .where(and(eq(franchiseDocuments.folderKey, folderKey), eq(franchiseDocuments.isPublished, 1)))
    .orderBy(asc(franchiseDocuments.sortOrder), asc(franchiseDocuments.id));
}

export async function createFranchiseDocument(input: InsertFranchiseDocument) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }

  const insertResult = await db.insert(franchiseDocuments).values(input);
  const insertedId = Number((insertResult as { insertId?: number }).insertId ?? 0);

  if (insertedId > 0) {
    const createdById = await db
      .select()
      .from(franchiseDocuments)
      .where(eq(franchiseDocuments.id, insertedId))
      .limit(1);

    if (createdById[0]) {
      return createdById[0];
    }
  }

  const createdByFileKey = await db
    .select()
    .from(franchiseDocuments)
    .where(eq(franchiseDocuments.fileKey, input.fileKey))
    .orderBy(asc(franchiseDocuments.id))
    .limit(1);

  if (!createdByFileKey[0]) {
    throw new Error("Failed to load created franchise document");
  }

  return createdByFileKey[0];
}
