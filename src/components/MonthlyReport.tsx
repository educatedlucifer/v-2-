import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { Download, RefreshCw, CheckCircle } from 'lucide-react';

interface Parcha {
  id: string;
  shopId: string;
  date: string;
  totalSalesAmount?: number;
  desiSales?: number;
  englishSales?: number;
  expenses?: number;
  outstanding?: number;
  expenseBreakdown?: Record<string, number>;
  items?: any[];
}

interface StockArrival {
  id: string;
  shopId: string;
  date: string;
  totalPurchaseAmount?: number;
  items?: any[];
}

interface ShopTransfer {
  id: string;
  toShopId: string;
  fromShopId: string;
  date: string;
  items?: any[];
}

interface SavedReport {
  month: string;
  savedAt: number;
  totalSales: number;
  totalPurchase: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  desiSales: number;
  englishSales: number;
  totalOutstanding: number;
  expenseBreakdown: Record<string, number>;
  dailyRows: Array<{ date: string; desi: number; english: number; total: number; purchase: number; expenses: number; profit: number }>;
}

interface Props {
  parchas: Parcha[];
  groupShopIds: string[];
  stockArrivals?: StockArrival[];
  shopTransfers?: ShopTransfer[];
}

function fmt(n: number) {
  return '\u20b9' + Math.round(n).toLocaleString('en-IN');
}

function getMonthKey(d: string) { return d?.slice(0, 7) || ''; }

function monthLabel(m: string) {
  if (!m) return '';
  return new Date(m + '-01').toLocaleDateString('hi-IN', { month: 'long', year: 'numeric' });
}

// Save report to localStorage with month key
function saveReportToStorage(report: SavedReport) {
  try {
    const key = `monthly_report_${report.month}`;
    const allKeys = JSON.parse(localStorage.getItem('monthly_report_index') || '[]') as string[];
    if (!allKeys.includes(key)) allKeys.push(key);
    localStorage.setItem('monthly_report_index', JSON.stringify(allKeys));
    localStorage.setItem(key, JSON.stringify(report));
  } catch (_) {}
}

function loadReportFromStorage(month: string): SavedReport | null {
  try {
    const raw = localStorage.getItem(`monthly_report_${month}`);
    return raw ? JSON.parse(raw) : null;
  } catch (_) { return null; }
}

function getAllSavedMonths(): string[] {
  try {
    const keys = JSON.parse(localStorage.getItem('monthly_report_index') || '[]') as string[];
    return keys.map(k => k.replace('monthly_report_', '')).sort((a, b) => b.localeCompare(a));
  } catch (_) { return []; }
}

export default function MonthlyReport({ parchas, groupShopIds, stockArrivals = [], shopTransfers = [] }: Props) {
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [savedMonths, setSavedMonths] = useState<string[]>(getAllSavedMonths());
  const [lastSaved, setLastSaved] = useState<number | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saved'>('idle');

  const groupParchas = useMemo(() => parchas.filter(p => groupShopIds.includes(p.shopId)), [parchas, groupShopIds]);

  const allMonths = useMemo(() => {
    const keys = new Set([
      ...groupParchas.map(p => getMonthKey(p.date)),
      ...stockArrivals.filter(a => groupShopIds.includes(a.shopId)).map(a => getMonthKey(a.date)),
      ...savedMonths,
    ]);
    return Array.from(keys).filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [groupParchas, stockArrivals, groupShopIds, savedMonths]);

  const monthParchas = useMemo(() =>
    groupParchas.filter(p => getMonthKey(p.date) === selectedMonth),
    [groupParchas, selectedMonth]
  );

  const monthArrivals = useMemo(() =>
    stockArrivals.filter(a => groupShopIds.includes(a.shopId) && getMonthKey(a.date) === selectedMonth),
    [stockArrivals, groupShopIds, selectedMonth]
  );

  const monthTransfersReceived = useMemo(() =>
    shopTransfers.filter(t => groupShopIds.includes(t.toShopId) && getMonthKey(t.date) === selectedMonth),
    [shopTransfers, groupShopIds, selectedMonth]
  );

  // --- Core Calculations ---
  const totalSales = useMemo(() => monthParchas.reduce((s, p) => s + (p.totalSalesAmount || 0), 0), [monthParchas]);
  const desiSales = useMemo(() => monthParchas.reduce((s, p) => s + (p.desiSales || 0), 0), [monthParchas]);
  const englishSales = useMemo(() => monthParchas.reduce((s, p) => s + (p.englishSales || 0), 0), [monthParchas]);
  const totalExpenses = useMemo(() => monthParchas.reduce((s, p) => s + (p.expenses || 0), 0), [monthParchas]);
  const totalOutstanding = useMemo(() => monthParchas.reduce((s, p) => s + (p.outstanding || 0), 0), [monthParchas]);
  const totalPurchase = useMemo(() => monthArrivals.reduce((s, a) => s + (a.totalPurchaseAmount || 0), 0), [monthArrivals]);

  // --- Expense Breakdown from all parchas ---
  const expenseBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    monthParchas.forEach(p => {
      if (p.expenseBreakdown && typeof p.expenseBreakdown === 'object') {
        Object.entries(p.expenseBreakdown).forEach(([label, amt]) => {
          if (amt && Number(amt) > 0) {
            map[label] = (map[label] || 0) + Number(amt);
          }
        });
      } else if (p.expenses && p.expenses > 0) {
        // fallback: lump sum if no breakdown
        map['Anya Kharcha'] = (map['Anya Kharcha'] || 0) + p.expenses;
      }
    });
    return Object.entries(map).sort(([, a], [, b]) => b - a);
  }, [monthParchas]);

  const grossProfit = totalSales - totalPurchase;
  const netProfit = grossProfit - totalExpenses;
  const profitPct = totalSales > 0 ? ((netProfit / totalSales) * 100).toFixed(1) : '0.0';

  // --- Daily Table ---
  const dailyRows = useMemo(() => {
    const byDate: Record<string, { desi: number; english: number; total: number; expenses: number; purchase: number; count: number }> = {};
    monthParchas.forEach(p => {
      if (!byDate[p.date]) byDate[p.date] = { desi: 0, english: 0, total: 0, expenses: 0, purchase: 0, count: 0 };
      byDate[p.date].desi += p.desiSales || 0;
      byDate[p.date].english += p.englishSales || 0;
      byDate[p.date].total += p.totalSalesAmount || 0;
      byDate[p.date].expenses += p.expenses || 0;
      byDate[p.date].count += 1;
    });
    monthArrivals.forEach(a => {
      if (!byDate[a.date]) byDate[a.date] = { desi: 0, english: 0, total: 0, expenses: 0, purchase: 0, count: 0 };
      byDate[a.date].purchase += a.totalPurchaseAmount || 0;
    });
    return Object.entries(byDate).sort(([a], [b]) => a.localeCompare(b));
  }, [monthParchas, monthArrivals]);

  // --- Auto Save Report every time data changes ---
  const buildReport = useCallback((): SavedReport => ({
    month: selectedMonth,
    savedAt: Date.now(),
    totalSales,
    totalPurchase,
    totalExpenses,
    grossProfit,
    netProfit,
    desiSales,
    englishSales,
    totalOutstanding,
    expenseBreakdown: Object.fromEntries(expenseBreakdown),
    dailyRows: dailyRows.map(([date, d]) => ({
      date,
      desi: d.desi,
      english: d.english,
      total: d.total,
      purchase: d.purchase,
      expenses: d.expenses,
      profit: d.total - d.purchase - d.expenses,
    })),
  }), [selectedMonth, totalSales, totalPurchase, totalExpenses, grossProfit, netProfit, desiSales, englishSales, totalOutstanding, expenseBreakdown, dailyRows]);

  useEffect(() => {
    if (monthParchas.length === 0 && monthArrivals.length === 0) return;
    const report = buildReport();
    saveReportToStorage(report);
    setLastSaved(Date.now());
    setAutoSaveStatus('saved');
    setSavedMonths(getAllSavedMonths());
    const t = setTimeout(() => setAutoSaveStatus('idle'), 2500);
    return () => clearTimeout(t);
  }, [buildReport]);

  // --- CSV Download ---
  const handleDownloadCSV = () => {
    const rows = [
      ['Tarikh', 'Desi Bikri', 'English Bikri', 'Kul Bikri', 'Maal Khareed', 'Kharcha', 'Net Munafa'],
      ...dailyRows.map(([date, d]) => [
        date, d.desi, d.english, d.total, d.purchase, d.expenses,
        (d.total - d.purchase - d.expenses).toFixed(0)
      ]),
      [],
      ['Mahina', monthLabel(selectedMonth)],
      ['Kul Bikri', totalSales],
      ['Maal Khareed', totalPurchase],
      ['Sthool Munafa', grossProfit],
      ['Kul Kharcha', totalExpenses],
      ['Net Munafa', netProfit],
      ['Udhari', totalOutstanding],
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `Report_${selectedMonth}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const hasData = monthParchas.length > 0 || monthArrivals.length > 0;
  const saved = loadReportFromStorage(selectedMonth);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-800">📊 Maasik Report</h2>
          <p className="text-xs text-slate-500 mt-0.5">Parche se automatic — har update par khud save hoti hai</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Auto-save indicator */}
          {autoSaveStatus === 'saved' && (
            <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-full animate-pulse">
              <CheckCircle className="w-3 h-3" /> Auto-saved
            </span>
          )}
          {saved && autoSaveStatus === 'idle' && (
            <span className="flex items-center gap-1 text-[10px] text-slate-400 bg-slate-50 border border-slate-200 px-2 py-1 rounded-full">
              <RefreshCw className="w-3 h-3" />
              Last saved: {new Date(saved.savedAt).toLocaleTimeString('hi-IN')}
            </span>
          )}
          {hasData && (
            <button onClick={handleDownloadCSV}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700">
              <Download className="w-3.5 h-3.5" /> CSV Download
            </button>
          )}
          <select
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold bg-white text-slate-800 outline-none focus:border-indigo-400"
          >
            {allMonths.length === 0 && <option value={defaultMonth}>{defaultMonth}</option>}
            {allMonths.map(m => (
              <option key={m} value={m}>
                {monthLabel(m)}{savedMonths.includes(m) ? ' ✓' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!hasData ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <p className="text-4xl mb-3">📋</p>
          <p className="font-bold text-slate-600">Is mahine koi parcha nahi mila</p>
          <p className="text-sm text-slate-400 mt-1">Koi parcha add karo, report automatic ban jayegi</p>
          {saved && (
            <div className="mt-6 bg-amber-50 border border-amber-200 rounded-xl p-4 text-left max-w-sm mx-auto">
              <p className="text-xs font-black text-amber-700 uppercase tracking-widest mb-2">📁 Pehle Saved Report</p>
              <p className="text-sm text-amber-800">Bikri: <strong>{fmt(saved.totalSales)}</strong></p>
              <p className="text-sm text-amber-800">Net Munafa: <strong>{fmt(saved.netProfit)}</strong></p>
              <p className="text-[10px] text-amber-500 mt-1">Saved: {new Date(saved.savedAt).toLocaleString('hi-IN')}</p>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Kul Bikri</p>
              <p className="text-xl font-black text-slate-900">{fmt(totalSales)}</p>
              <p className="text-xs text-slate-400 mt-1">{monthParchas.length} parchas</p>
            </div>
            <div className="bg-white rounded-xl border border-indigo-200 shadow-sm p-4">
              <p className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider mb-1">Maal Khareed</p>
              <p className="text-xl font-black text-indigo-700">{fmt(totalPurchase)}</p>
              <p className="text-xs text-slate-400 mt-1">{monthArrivals.length} amad entries</p>
            </div>
            <div className={`bg-white rounded-xl border shadow-sm p-4 ${grossProfit >= 0 ? 'border-emerald-200' : 'border-rose-200'}`}>
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Sthool Munafa</p>
              <p className={`text-xl font-black ${grossProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{fmt(grossProfit)}</p>
              <p className="text-xs text-slate-400 mt-1">Bikri − Khareed</p>
            </div>
            <div className="bg-white rounded-xl border border-rose-200 shadow-sm p-4">
              <p className="text-[10px] uppercase font-bold text-rose-400 tracking-wider mb-1">Kul Kharcha</p>
              <p className="text-xl font-black text-rose-600">{fmt(totalExpenses)}</p>
              <p className="text-xs text-slate-400 mt-1">{expenseBreakdown.length} makaan</p>
            </div>
            <div className={`bg-white rounded-xl border shadow-sm p-4 ${netProfit >= 0 ? 'border-teal-200' : 'border-rose-200'}`}>
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Net Munafa</p>
              <p className={`text-xl font-black ${netProfit >= 0 ? 'text-teal-700' : 'text-rose-600'}`}>{fmt(netProfit)}</p>
              <p className="text-xs text-slate-400 mt-1">{profitPct}% margin</p>
            </div>
          </div>

          {/* P&L Account */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-800 px-5 py-3">
              <h3 className="text-white font-black text-sm tracking-wider uppercase">📑 Laabh-Haani Khata — {monthLabel(selectedMonth)}</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {/* Debit Side */}
              <div>
                <div className="bg-rose-50 px-4 py-2 border-b border-slate-200">
                  <p className="text-[10px] font-black uppercase tracking-widest text-rose-700">Kharcha / Lagat (Debit)</p>
                </div>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    <tr className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">Maal Khareed (Purchase)</td>
                      <td className="px-4 py-2.5 text-right font-bold text-indigo-600">{fmt(totalPurchase)}</td>
                    </tr>
                    {expenseBreakdown.length > 0 ? (
                      expenseBreakdown.map(([label, amt]) => (
                        <tr key={label} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 text-slate-600 pl-8 text-xs">{label}</td>
                          <td className="px-4 py-2.5 text-right text-rose-500">{fmt(amt)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-slate-600">Kul Kharcha</td>
                        <td className="px-4 py-2.5 text-right font-bold text-rose-600">{fmt(totalExpenses)}</td>
                      </tr>
                    )}
                    <tr className="bg-rose-50">
                      <td className="px-4 py-2 text-[11px] font-black text-rose-700">Kul Kharcha</td>
                      <td className="px-4 py-2 text-right font-black text-rose-700">{fmt(totalExpenses)}</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">Net Munafa (c/d)</td>
                      <td className={`px-4 py-2.5 text-right font-bold ${netProfit >= 0 ? 'text-teal-600' : 'text-rose-600'}`}>{fmt(netProfit)}</td>
                    </tr>
                    <tr className="bg-slate-100 font-black">
                      <td className="px-4 py-2.5 text-slate-800">Kul</td>
                      <td className="px-4 py-2.5 text-right text-slate-800">{fmt(totalSales)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {/* Credit Side */}
              <div>
                <div className="bg-emerald-50 px-4 py-2 border-b border-slate-200">
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Aay (Credit)</p>
                </div>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    <tr className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">Desi Bikri</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-800">{fmt(desiSales)}</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">English Bikri</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-800">{fmt(englishSales)}</td>
                    </tr>
                    {totalSales > (desiSales + englishSales) && (
                      <tr className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-slate-400 text-xs">Anya Bikri</td>
                        <td className="px-4 py-2.5 text-right text-slate-500">{fmt(totalSales - desiSales - englishSales)}</td>
                      </tr>
                    )}
                    <tr className="bg-slate-100 font-black">
                      <td className="px-4 py-2.5 text-slate-800">Kul Bikri</td>
                      <td className="px-4 py-2.5 text-right text-emerald-700">{fmt(totalSales)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Expense Breakdown */}
          {expenseBreakdown.length > 0 && (
            <div className="bg-white rounded-xl border border-rose-200 shadow-sm overflow-hidden">
              <div className="bg-rose-700 px-5 py-3">
                <h3 className="text-white font-black text-sm tracking-wider uppercase">💸 Kharcha Tafصیل — {monthLabel(selectedMonth)}</h3>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-rose-50">
                  <tr className="text-[10px] uppercase tracking-widest text-rose-400">
                    <th className="text-left px-4 py-2.5">Kharcha Ka Naam</th>
                    <th className="text-right px-4 py-2.5">Raqam</th>
                    <th className="text-right px-4 py-2.5">% Hissa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenseBreakdown.map(([label, amt]) => (
                    <tr key={label} className="hover:bg-rose-50">
                      <td className="px-4 py-2.5 text-slate-700 font-medium">{label}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-rose-600">{fmt(amt)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-400 text-xs">
                        {totalExpenses > 0 ? ((amt / totalExpenses) * 100).toFixed(1) + '%' : '—'}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-rose-50 font-black">
                    <td className="px-4 py-2.5 text-rose-800">Kul Kharcha</td>
                    <td className="px-4 py-2.5 text-right text-rose-800">{fmt(totalExpenses)}</td>
                    <td className="px-4 py-2.5 text-right text-rose-400 text-xs">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Maal Amad Summary */}
          {monthArrivals.length > 0 && (
            <div className="bg-white rounded-xl border border-indigo-200 shadow-sm overflow-hidden">
              <div className="bg-indigo-700 px-5 py-3">
                <h3 className="text-white font-black text-sm tracking-wider uppercase">🚚 Maal Amad (Purchase) — {monthLabel(selectedMonth)}</h3>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-indigo-50">
                  <tr className="text-[10px] uppercase tracking-widest text-indigo-400">
                    <th className="text-left px-4 py-2.5">Tarikh</th>
                    <th className="text-right px-4 py-2.5">Khareed Raqam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthArrivals.map(a => (
                    <tr key={a.id} className="hover:bg-indigo-50">
                      <td className="px-4 py-2.5 text-slate-700">{a.date}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-indigo-700">{fmt(a.totalPurchaseAmount || 0)}</td>
                    </tr>
                  ))}
                  <tr className="bg-indigo-50 font-black">
                    <td className="px-4 py-2.5 text-slate-800">Kul Khareed</td>
                    <td className="px-4 py-2.5 text-right text-indigo-800">{fmt(totalPurchase)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Shop Transfer Notice */}
          {monthTransfersReceived.length > 0 && (
            <div className="bg-violet-50 border border-violet-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-violet-600 font-black text-sm">🔄 Shop Transfer (Amad) — Purchase mein shamil NAHI</span>
                <span className="bg-violet-100 text-violet-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">Sirf Stock Movement</span>
              </div>
              <p className="text-xs text-violet-600">Ye maal kisi aur dukaan se aaya hai — khareed mein count nahi hota.</p>
            </div>
          )}

          {/* Daily Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-700 px-5 py-3">
              <h3 className="text-white font-black text-sm tracking-wider uppercase">📅 Rozana Ka Hisaab — {monthLabel(selectedMonth)}</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr className="text-[10px] uppercase tracking-widest text-slate-400">
                    <th className="text-left px-4 py-3">Tarikh</th>
                    <th className="text-right px-4 py-3">Desi</th>
                    <th className="text-right px-4 py-3">English</th>
                    <th className="text-right px-4 py-3">Kul Bikri</th>
                    <th className="text-right px-4 py-3">Khareed</th>
                    <th className="text-right px-4 py-3">Kharcha</th>
                    <th className="text-right px-4 py-3">Munafa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyRows.map(([date, d]) => {
                    const dailyProfit = d.total - d.purchase - d.expenses;
                    return (
                      <tr key={date} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-slate-600">{date}</td>
                        <td className="px-4 py-2.5 text-right text-slate-700">{fmt(d.desi)}</td>
                        <td className="px-4 py-2.5 text-right text-slate-700">{fmt(d.english)}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">{fmt(d.total)}</td>
                        <td className="px-4 py-2.5 text-right text-indigo-600">{d.purchase > 0 ? fmt(d.purchase) : '—'}</td>
                        <td className="px-4 py-2.5 text-right text-rose-500">{d.expenses > 0 ? fmt(d.expenses) : '—'}</td>
                        <td className={`px-4 py-2.5 text-right font-bold ${dailyProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{fmt(dailyProfit)}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-800 font-black text-white">
                    <td className="px-4 py-3">Kul ({dailyRows.length} din)</td>
                    <td className="px-4 py-3 text-right">{fmt(desiSales)}</td>
                    <td className="px-4 py-3 text-right">{fmt(englishSales)}</td>
                    <td className="px-4 py-3 text-right">{fmt(totalSales)}</td>
                    <td className="px-4 py-3 text-right">{fmt(totalPurchase)}</td>
                    <td className="px-4 py-3 text-right">{fmt(totalExpenses)}</td>
                    <td className={`px-4 py-3 text-right ${netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(netProfit)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Udhari */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Kul Baaki / Udhari</p>
              <p className="text-sm text-amber-700 mt-0.5">Is mahine ki wapas leni hai</p>
            </div>
            <p className="text-2xl font-black text-amber-700">{fmt(totalOutstanding)}</p>
          </div>
        </>
      )}
    </div>
  );
}
