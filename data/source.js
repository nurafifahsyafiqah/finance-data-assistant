// Invented data. Same numbers on every run, because the random generator has a fixed seed.
export const vendors = [
  // bankAccount is private: src/database.js never copies it to the reporting database.
  { id: 1, name: 'Kertas Jaya Demo', category: 'Office supplies', country: 'Malaysia', bankAccount: 'DEMO-0001' },
  { id: 2, name: 'Awan Nusa Demo', category: 'Cloud and software', country: 'Malaysia', bankAccount: 'DEMO-0002' },
  { id: 3, name: 'Langit Consulting Demo', category: 'Consulting', country: 'Malaysia', bankAccount: 'DEMO-0003' },
  { id: 4, name: 'Northwind Tools Demo', category: 'Cloud and software', country: 'Singapore', bankAccount: 'DEMO-0004' },
  { id: 5, name: 'Rimba Travel Demo', category: 'Travel', country: 'Malaysia', bankAccount: 'DEMO-0005' },
  { id: 6, name: 'Bakti Facilities Demo', category: 'Facilities', country: 'Malaysia', bankAccount: 'DEMO-0006' },
];

const DEPARTMENTS = ['Finance', 'IT', 'Operations', 'People'];
const TYPICAL = { 1: 900, 2: 6500, 3: 28000, 4: 4200, 5: 2300, 6: 3800 };
const DAY = 86_400_000;
const iso = (time) => new Date(time).toISOString().slice(0, 10);

export const AS_OF = '2026-12-31';

export function createInvoices(count = 180) {
  let seed = 20261231;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const start = Date.parse('2026-01-01');
  const end = Date.parse(AS_OF);
  const invoices = [];
  for (let id = 1; id <= count; id++) {
    const vendorId = 1 + Math.floor(random() * vendors.length);
    const issued = start + Math.floor(random() * 365) * DAY;
    const due = issued + 30 * DAY;
    const amount = Math.round(TYPICAL[vendorId] * (0.5 + random()) * 100) / 100;
    const department = DEPARTMENTS[Math.floor(random() * DEPARTMENTS.length)];
    const luck = random();
    const paid = issued + (15 + Math.floor(random() * 35)) * DAY;
    let status = 'pending';
    if (luck < 0.06) status = 'rejected';
    else if (paid <= end && luck < 0.92) status = 'paid';
    else if (luck < 0.6) status = 'approved';
    invoices.push({
      id, vendorId, number: `INV-${String(id).padStart(4, '0')}`, department, amount, status,
      invoiceDate: iso(issued), dueDate: iso(due), paidDate: status === 'paid' ? iso(paid) : null,
    });
  }
  return invoices;
}
