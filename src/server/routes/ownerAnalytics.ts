/**
 * Owner Analytics API
 * GET /api/owner/analytics?shopId=xxx&view=day|month|total&date=YYYY-MM-DD&month=YYYY-MM
 *
 * Returns day-wise rows with:
 *   - parchaTotal    (parcha rate sale)
 *   - mrpTotal       (MRP rate valuation)
 *   - govtCostTotal  (govt purchase cost of sold units)
 *   - stockPurchased (new maal kharida — govt cost)
 *   - stockInHand    (closing stock qty + value at govt rate)
 *   - expenses       (parcha expenses that day)
 *   - grossProfit    = parchaTotal - govtCostTotal
 *   - netProfit      = grossProfit - expenses
 */
import { Router } from 'express';
import { db } from '../../db/index.js';
import { parchas, parchaItems, parchaExpenses, products, stockArrivals } from '../../db/schema.js';
import { eq, and, gte, lte, sql } from 'drizzle-orm';

const router = Router();

// ─── helper: get product rate map { [productId]: {govtB,govtH,govtQ,mrpB,mrpH,mrpQ} } ───
async function getProductRates(groupId: string) {
  const prods = await db
    .select()
    .from(products)
    .where(eq(products.groupId, groupId));
  const map: Record<string, any> = {};
  prods.forEach(p => {
    map[p.id] = {
      govtB: p.govtBottle   || 0,
      govtH: p.govtHalf     || 0,
      govtQ: p.govtQuarter  || 0,
      mrpB:  p.mrpBottle    || 0,
      mrpH:  p.mrpHalf      || 0,
      mrpQ:  p.mrpQuarter   || 0,
    };
  });
  return map;
}

// ─── Build day rows from parchas in a date range ───────────────────────────────
async function buildDayRows(
  shopId: string,
  groupId: string,
  fromDate: string,
  toDate: string
) {
  const rateMap = await getProductRates(groupId);

  // 1. Fetch all parchas in range
  const pList = await db
    .select()
    .from(parchas)
    .where(
      and(
        eq(parchas.shopId, shopId),
        gte(parchas.date, fromDate),
        lte(parchas.date, toDate)
      )
    );

  // 2. Fetch parcha items for those parchas
  const parchaIds = pList.map(p => p.id);
  const allItems = parchaIds.length
    ? await db
        .select()
        .from(parchaItems)
        .where(sql`${parchaItems.parchaId} IN (${sql.join(parchaIds.map(id => sql`${id}`), sql`, `)})`)
    : [];

  // 3. Fetch expenses
  const allExpenses = parchaIds.length
    ? await db
        .select()
        .from(parchaExpenses)
        .where(sql`${parchaExpenses.parchaId} IN (${sql.join(parchaIds.map(id => sql`${id}`), sql`, `)})`)
    : [];

  // 4. Fetch stock arrivals in range
  const arrivals = await db
    .select()
    .from(stockArrivals)
    .where(
      and(
        eq(stockArrivals.shopId, shopId),
        gte(stockArrivals.date, fromDate),
        lte(stockArrivals.date, toDate)
      )
    );

  // 5. Build per-day map
  const dayMap: Record<string, {
    date: string;
    parchaTotal: number;
    mrpTotal: number;
    govtCostTotal: number;
    stockPurchased: number;
    expenses: number;
    grossProfit: number;
    netProfit: number;
    parchaCount: number;
  }> = {};

  const ensureDay = (d: string) => {
    if (!dayMap[d]) dayMap[d] = {
      date: d, parchaTotal: 0, mrpTotal: 0, govtCostTotal: 0,
      stockPurchased: 0, expenses: 0, grossProfit: 0, netProfit: 0, parchaCount: 0
    };
  };

  // Parcha sale totals
  pList.forEach(p => {
    ensureDay(p.date);
    dayMap[p.date].parchaTotal += p.totalSalesAmount || 0;
    dayMap[p.date].parchaCount += 1;
  });

  // MRP + Govt cost from items
  allItems.forEach(item => {
    const parcha = pList.find(p => p.id === item.parchaId);
    if (!parcha) return;
    const d = parcha.date;
    ensureDay(d);
    const rates = item.productId ? rateMap[item.productId] : null;
    const sB = item.saleB || 0;
    const sH = item.saleH || 0;
    const sQ = item.saleQ || 0;
    if (rates) {
      dayMap[d].mrpTotal      += sB * rates.mrpB  + sH * rates.mrpH  + sQ * rates.mrpQ;
      dayMap[d].govtCostTotal += sB * rates.govtB + sH * rates.govtH + sQ * rates.govtQ;
    }
  });

  // Expenses
  allExpenses.forEach(exp => {
    const parcha = pList.find(p => p.id === exp.parchaId);
    if (!parcha) return;
    const d = parcha.date;
    ensureDay(d);
    dayMap[d].expenses += exp.amount || 0;
  });

  // Stock purchased (govt cost) — use govtPurchaseAmount if set, else calc
  arrivals.forEach(arr => {
    ensureDay(arr.date);
    const rates = rateMap[arr.productId];
    const purchased = arr.govtPurchaseAmount
      ? arr.govtPurchaseAmount
      : rates
        ? (arr.qtyB || 0) * rates.govtB + (arr.qtyH || 0) * rates.govtH + (arr.qtyQ || 0) * rates.govtQ
        : 0;
    dayMap[arr.date].stockPurchased += purchased;
  });

  // Gross + Net profit
  Object.values(dayMap).forEach(row => {
    row.grossProfit = row.parchaTotal - row.govtCostTotal;
    row.netProfit   = row.grossProfit - row.expenses;
  });

  return Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date));
}

// ─── GET /api/owner/analytics ─────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { shopId, view = 'month', date, month } = req.query as any;
    if (!shopId) return res.status(400).json({ error: 'shopId required' });

    // Resolve groupId from shopId
    const { shops } = await import('../../db/schema.js');
    const { db: database } = await import('../../db/index.js');
    const shopRow = await database.select().from(shops).where(eq(shops.id, shopId)).get();
    if (!shopRow) return res.status(404).json({ error: 'Shop not found' });
    const groupId = shopRow.groupId;

    let fromDate: string;
    let toDate: string;
    const today = new Date().toISOString().slice(0, 10);

    if (view === 'day') {
      fromDate = toDate = date || today;
    } else if (view === 'month') {
      const m = month || today.slice(0, 7);
      fromDate = `${m}-01`;
      const lastDay = new Date(parseInt(m.split('-')[0]), parseInt(m.split('-')[1]), 0).getDate();
      toDate = `${m}-${String(lastDay).padStart(2, '0')}`;
    } else {
      // total — all time
      fromDate = '2000-01-01';
      toDate = '2099-12-31';
    }

    const rows = await buildDayRows(shopId, groupId, fromDate, toDate);

    // Aggregate totals
    const totals = rows.reduce((acc, r) => ({
      parchaTotal:    acc.parchaTotal    + r.parchaTotal,
      mrpTotal:       acc.mrpTotal       + r.mrpTotal,
      govtCostTotal:  acc.govtCostTotal  + r.govtCostTotal,
      stockPurchased: acc.stockPurchased + r.stockPurchased,
      expenses:       acc.expenses       + r.expenses,
      grossProfit:    acc.grossProfit    + r.grossProfit,
      netProfit:      acc.netProfit      + r.netProfit,
      parchaCount:    acc.parchaCount    + r.parchaCount,
    }), { parchaTotal:0, mrpTotal:0, govtCostTotal:0, stockPurchased:0, expenses:0, grossProfit:0, netProfit:0, parchaCount:0 });

    res.json({ rows, totals, fromDate, toDate });
  } catch (err: any) {
    console.error('[ownerAnalytics]', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
