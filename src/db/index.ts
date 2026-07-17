import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import path from 'path';

// Use an absolute path or relative to CWD correctly for production
const dbPath = process.env.NODE_ENV === 'production' 
  ? path.join(process.cwd(), 'sqlite.db') 
  : './sqlite.db';

export const sqlite = new Database(dbPath);
export const db = drizzle(sqlite, { schema });

// In a real app we'd want WAL mode for concurrent reads/writes
sqlite.pragma('journal_mode = WAL');
