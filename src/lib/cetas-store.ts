import { prisma } from "@/lib/prisma";
import fs from "fs";
import path from "path";
import { INITIAL_UNIFIED_EVENTS, UnifiedEvent } from "@/lib/events-unified-data";
import { INITIAL_EVENT_VOTINGS, EventVotingConfig } from "@/lib/vote-unified-data";
import { INITIAL_UNIFIED_PRODUCTS, UnifiedProduct } from "@/lib/production-unified-data";
import { INITIAL_ATTENDEES, RegisteredAttendee } from "@/lib/events-registration-data";
import { INITIAL_STAFF_ACCOUNTS, StaffAccountRecord } from "@/lib/admin-auth";
import {
  sanitizeEventMedia,
  sanitizeVotingMedia,
  sanitizeAttendeeMedia,
} from "@/lib/media-store";

declare global {
  var __cetasTableInitialized: boolean | undefined;
  var __cetasMemoryFallback: Record<string, unknown> | undefined;
}

if (!global.__cetasMemoryFallback) {
  global.__cetasMemoryFallback = {};
}

const DISK_BACKUP_DIR = path.join(process.cwd(), ".cetas_data");

function readDiskBackup<T>(key: string): T | null {
  try {
    const filePath = path.join(DISK_BACKUP_DIR, `${key}.json`);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(raw) as T;
    }
  } catch {}
  return null;
}

function writeDiskBackup<T>(key: string, value: T): void {
  if (process.env.VERCEL || process.env.NODE_ENV === "production") return;
  try {
    if (!fs.existsSync(DISK_BACKUP_DIR)) {
      fs.mkdirSync(DISK_BACKUP_DIR, { recursive: true });
    }
    const filePath = path.join(DISK_BACKUP_DIR, `${key}.json`);
    fs.writeFileSync(filePath, JSON.stringify(value), "utf-8");
  } catch {}
}

async function executeWithRetry<R>(fn: () => Promise<R>, retries = 3, delayMs = 300): Promise<R> {
  let lastError: any;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((res) => setTimeout(res, delayMs * attempt));
      }
    }
  }
  throw lastError;
}

async function ensureCetasStoreTable(): Promise<void> {
  if (global.__cetasTableInitialized) return;
  try {
    await executeWithRetry(async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "CetasStore" (
          "key" TEXT PRIMARY KEY,
          "value" JSONB NOT NULL,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
    });
    global.__cetasTableInitialized = true;
  } catch (err) {
    console.error("Failed to ensure CetasStore table:", err);
  }
}

export async function getStoreData<T>(key: string, defaultValue: T): Promise<T> {
  try {
    await ensureCetasStoreTable();
    const rows = await executeWithRetry(async () => {
      return await prisma.$queryRawUnsafe<Array<{ value: T }>>(
        `SELECT "value" FROM "CetasStore" WHERE "key" = $1 LIMIT 1`,
        key
      );
    });

    if (rows && rows.length > 0 && rows[0].value !== undefined && rows[0].value !== null) {
      const rawVal: unknown = rows[0].value;
      let parsedVal: T = rawVal as T;
      if (typeof rawVal === "string") {
        try {
          parsedVal = JSON.parse(rawVal) as T;
        } catch {}
      }
      global.__cetasMemoryFallback![key] = parsedVal;
      return parsedVal;
    }

    // Cek disk backup lokal jika belum ada di database
    const localDisk = readDiskBackup<T>(key);
    if (localDisk !== null) {
      global.__cetasMemoryFallback![key] = localDisk;
      await setStoreData(key, localDisk);
      return localDisk;
    }

    // Seed initial default value into PostgreSQL so all instances share the same baseline
    await setStoreData(key, defaultValue);
    return defaultValue;
  } catch (err) {
    console.error(`getStoreData(${key}) error, using fallback:`, err);
    if (global.__cetasMemoryFallback && global.__cetasMemoryFallback[key] !== undefined) {
      return global.__cetasMemoryFallback[key] as T;
    }
    const localDisk = readDiskBackup<T>(key);
    if (localDisk !== null) {
      global.__cetasMemoryFallback![key] = localDisk;
      return localDisk;
    }
    global.__cetasMemoryFallback![key] = defaultValue;
    return defaultValue;
  }
}

export async function setStoreData<T>(key: string, value: T): Promise<void> {
  global.__cetasMemoryFallback![key] = value;
  writeDiskBackup(key, value);
  try {
    await ensureCetasStoreTable();
    const jsonString = JSON.stringify(value);
    await executeWithRetry(async () => {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "CetasStore" ("key", "value", "updatedAt")
         VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
         ON CONFLICT ("key")
         DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = CURRENT_TIMESTAMP`,
        key,
        jsonString
      );
    });
  } catch (err) {
    console.error(`setStoreData(${key}) error after retries:`, err);
  }
}

// Typed Store Helpers
export async function getEventsStore(): Promise<UnifiedEvent[]> {
  return getStoreData<UnifiedEvent[]>("cetas_events_v1", INITIAL_UNIFIED_EVENTS);
}

export async function saveEventsStore(events: UnifiedEvent[]): Promise<void> {
  const sanitized = await Promise.all(events.map((ev) => sanitizeEventMedia(ev)));
  await setStoreData<UnifiedEvent[]>("cetas_events_v1", sanitized);
}

export async function getVotingsStore(): Promise<EventVotingConfig[]> {
  return getStoreData<EventVotingConfig[]>("cetas_votings_v1", INITIAL_EVENT_VOTINGS);
}

export async function saveVotingsStore(votings: EventVotingConfig[]): Promise<void> {
  const sanitized = await Promise.all(votings.map((v) => sanitizeVotingMedia(v)));
  await setStoreData<EventVotingConfig[]>("cetas_votings_v1", sanitized);
}

export async function getProductsStore(): Promise<UnifiedProduct[]> {
  return getStoreData<UnifiedProduct[]>("cetas_products_v1", INITIAL_UNIFIED_PRODUCTS);
}

export async function saveProductsStore(products: UnifiedProduct[]): Promise<void> {
  await setStoreData<UnifiedProduct[]>("cetas_products_v1", products);
}

export async function getAttendeesStore(): Promise<RegisteredAttendee[]> {
  return getStoreData<RegisteredAttendee[]>("cetas_attendees_v1", INITIAL_ATTENDEES);
}

export async function saveAttendeesStore(attendees: RegisteredAttendee[]): Promise<void> {
  const sanitized = await Promise.all(attendees.map((a) => sanitizeAttendeeMedia(a)));
  await setStoreData<RegisteredAttendee[]>("cetas_attendees_v1", sanitized);
}

export async function getStaffStore(): Promise<StaffAccountRecord[]> {
  return getStoreData<StaffAccountRecord[]>("cetas_staff_list_v1", INITIAL_STAFF_ACCOUNTS);
}

export async function saveStaffStore(staff: StaffAccountRecord[]): Promise<void> {
  await setStoreData<StaffAccountRecord[]>("cetas_staff_list_v1", staff);
}
