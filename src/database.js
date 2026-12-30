import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { AS_OF, createInvoices, vendors } from '../data/source.js';

const TABLES = `
CREATE TABLE vendors (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  country TEXT NOT NULL
);
CREATE TABLE invoices (
  id INTEGER PRIMARY KEY,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  invoice_number TEXT NOT NULL UNIQUE,
  invoice_date TEXT NOT NULL,  -- YYYY-MM-DD
  due_date TEXT NOT NULL,      -- YYYY-MM-DD
  paid_date TEXT,              -- YYYY-MM-DD, NULL unless paid
  department TEXT NOT NULL,    -- Finance, IT, Operations, People
  amount REAL NOT NULL,        -- Malaysian ringgit
  status TEXT NOT NULL         -- pending, approved, paid, rejected
);`;

// The model sees this text: table structure plus what the words mean here.
export const SCHEMA_GUIDE = `${TABLES.trim()}

Business rules:
- "Spend" means every invoice except rejected ones, by invoice_date.
- "Overdue" means pending or approved, with due_date before today.
- Today is ${AS_OF}. The data covers 2026 only.`;

// Builds a separate reporting database. Private fields such as bank accounts are
// left out here, so no query can ever reach them.
export function buildReportingDatabase(path) {
  mkdirSync(dirname(path), { recursive: true });
  rmSync(path, { force: true });
  const db = new DatabaseSync(path);
  db.exec(TABLES);
  db.exec('BEGIN');
  const addVendor = db.prepare('INSERT INTO vendors VALUES (?, ?, ?, ?)');
  for (const v of vendors) addVendor.run(v.id, v.name, v.category, v.country);
  const addInvoice = db.prepare('INSERT INTO invoices VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const i of createInvoices()) {
    addInvoice.run(i.id, i.vendorId, i.number, i.invoiceDate, i.dueDate, i.paidDate, i.department, i.amount, i.status);
  }
  db.exec('COMMIT');
  db.close();
}
