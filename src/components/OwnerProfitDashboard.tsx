import React, { useState, useEffect, useCallback } from 'react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import {
  TrendingUp, TrendingDown, Package, ShoppingCart,
  Receipt, BarChart2, RefreshCw, ChevronDown, ChevronUp,
  Calendar, IndianRupee, Layers
} from 'lucide-react';

interface Props {
  token: string | null;
  shopId: string | undefined;
}

type ViewMode = 'day' | 'month' | 'total';

interface DayRow {
  date: string;
  parchaTotal: number;
  mrpTotal: number;
  govtCostTotal: number;
  stockPurchased: number;
  expenses: number;
  grossProfit: number;
  netProfit: number;
  parchaCount: number;
}

interface Totals {
  parchaTotal: number;
  mrpTotal: number;
  govtCostTotal: number;
  stockPurchased: number;
  expenses: number;
  grossProfit: number;
  netProfit: number;
  parchaCount: number;
}

const fmt = (n: number) => Math.abs(n).toLocaleString('en-IN');
const sign = (n: number) => n < 0 ? '-' : '';

function KpiCard({ label, value, sub, color, icon: Icon }: {
  label: string; value: string; sub?: string;
  color: string; icon: React.ElementType;
}) {
  return (
    <div className={`bg-white rounded-xl border p-4 shadow-sm ${color}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</span>
        <Icon className="w-4 h-4 opacity-40" />
      </div>
      <div className="text-xl font-black font-mono text-slate-800">{value}</div>
      {sub && <div className="text-[10px] text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );
}

export default function OwnerProfitDashboard({ token, shopId }: Props) {
  const [view, setView] = useState<ViewMode>('month');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [rows, setRows] = useState<DayRow[]>([]);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [errorMsg, setErrorMsg] = useState('');

  const load = useCallback(async () => {
    if (!shopId) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      let url = `/api/owner/analytics?shopId=${shopId}&view=${view}`;
      if (view === 'day')   url += `&date=${selectedDate}`;
      if (view === 'month') url += `&month=${selectedMonth}`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error(await r.text());
      const data = await r.json();
      setRows(data.rows || []);
      setTotals(data.totals || null);
    } catch (e: any) {
      setErrorMsg(e.message);
    }
    setIsLoading(false);
  }, [shopId, token, view, selectedDate, selectedMonth]);

  useEffect(() => { load(); }, [load]);

  const toggleDate = (d: string) => {
    setExpandedDates(prev => {
      const n = new Set(prev); n.has(d) ? n.delete(d) : n.add(d); return n;
    });
  };

  const profitColor = (n: number) =>
    n > 0 ? 'text-emerald-600' : n < 0 ? 'text-rose-600' : 'text-slate-400';

  return (
    <div className="space-y-5 max-w-5xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-black uppercase text-slate-400 tracking-widest flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-indigo-400" />
            Owner Profit Dashboard
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Teen tarah ki rate — Parcha / MRP / Govt — se daily profit-loss analysis
          </p>
        </div>
        <button onClick={load}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50">
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm">{errorMsg}</div>
      )}

      {/* ── View Tabs + Date Filter ── */}
      <div className="flex flex-wrap items-center gap-3">
        {(['day','month','total'] as ViewMode[]).map(v => (
          <button key={v} onClick={() => setView(v)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-colors ${
              view === v
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}>
            {v === 'day' ? '📅 Aaj ka Din' : v === 'month' ? '🗓️ Is Mahine' : '📊 Total Sab'}
          </button>
        ))}
        {view === 'day' && (
          <input type="date" value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500" />
        )}
        {view === 'month' && (
          <input type="month" value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500" />
        )}
      </div>

      {/* ── KPI Cards ── */}
      {totals && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Parcha Sale" icon={IndianRupee}
            value={`₹${fmt(totals.parchaTotal)}`}
            sub={`${totals.parchaCount} parche`}
            color="border-indigo-100" />
          <KpiCard label="MRP Value" icon={Layers}
            value={`₹${fmt(totals.mrpTotal)}`}
            sub="MRP rate par"
            color="border-blue-100" />
          <KpiCard label="Govt Cost" icon={ShoppingCart}
            value={`₹${fmt(totals.govtCostTotal)}`}
            sub="Sold units ka cost"
            color="border-amber-100" />
          <KpiCard label="Naya Maal" icon={Package}
            value={`₹${fmt(totals.stockPurchased)}`}
            sub="Purchase (govt rate)"
            color="border-orange-100" />
          <KpiCard label="Kharcha" icon={Receipt}
            value={`₹${fmt(totals.expenses)}`}
            sub="Parcha expenses"
            color="border-rose-100" />
          <div className={`bg-white rounded-xl border p-4 shadow-sm ${
            totals.grossProfit >= 0 ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'
          }`}>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Gross Profit</div>
            <div className={`text-xl font-black font-mono ${
              totals.grossProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}>{sign(totals.grossProfit)}₹{fmt(totals.grossProfit)}</div>
            <div className="text-[10px] text-slate-400">Sale - Govt Cost</div>
          </div>
          <div className={`bg-white rounded-xl border p-4 shadow-sm col-span-2 ${
            totals.netProfit >= 0 ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'
          }`}>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Net Profit / Loss</div>
            <div className={`text-2xl font-black font-mono ${
              totals.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}>{sign(totals.netProfit)}₹{fmt(totals.netProfit)}</div>
            <div className="text-[10px] text-slate-400">Gross Profit - Kharcha</div>
          </div>
        </div>
      )}

      {/* ── 3-Rate Comparison Bar ── */}
      {totals && totals.parchaTotal > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Teen Rate Comparison (Sold Units)</h3>
          <div className="space-y-3">
            {([
              { label: '🧾 Parcha Rate (Actual Sale)', value: totals.parchaTotal, color: 'bg-indigo-500' },
              { label: '🏷️ MRP Rate (Max Value)', value: totals.mrpTotal, color: 'bg-blue-400' },
              { label: '🏛️ Govt Purchase Cost', value: totals.govtCostTotal, color: 'bg-amber-400' },
            ]).map(item => {
              const max = Math.max(totals.parchaTotal, totals.mrpTotal, totals.govtCostTotal);
              const pct = max > 0 ? (item.value / max) * 100 : 0;
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-600">{item.label}</span>
                    <span className="font-black font-mono text-slate-800">₹{fmt(item.value)}</span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${item.color} rounded-full transition-all duration-500`}
                      style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex gap-6 text-[11px]">
            <div>
              <span className="text-slate-400">MRP vs Parcha gap: </span>
              <span className="font-bold text-blue-600">₹{fmt(totals.mrpTotal - totals.parchaTotal)}</span>
            </div>
            <div>
              <span className="text-slate-400">Parcha Margin: </span>
              <span className="font-bold text-indigo-600">₹{fmt(totals.parchaTotal - totals.govtCostTotal)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Day-wise Table ── */}
      {rows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-400" />
            <span className="font-extrabold text-sm text-slate-700 uppercase tracking-wider">Din-wise Breakdown ({rows.length} din)</span>
          </div>

          {/* Table Header */}
          <div className="grid grid-cols-8 gap-1 px-4 py-2 bg-slate-50 border-b border-slate-100 text-[9px] font-bold uppercase text-slate-400 tracking-wider">
            <span className="col-span-1">Tarikh</span>
            <span className="text-right">Parcha</span>
            <span className="text-right">MRP</span>
            <span className="text-right">Govt Cost</span>
            <span className="text-right">Naya Maal</span>
            <span className="text-right">Kharcha</span>
            <span className="text-right">Gross</span>
            <span className="text-right">Net P/L</span>
          </div>

          <div className="divide-y divide-slate-50">
            {rows.map(row => (
              <div key={row.date}>
                <div className="grid grid-cols-8 gap-1 px-4 py-2.5 hover:bg-slate-50 cursor-pointer"
                  onClick={() => toggleDate(row.date)}>
                  <span className="text-xs font-bold text-slate-700 col-span-1">{row.date.slice(5)}</span>
                  <span className="text-xs font-mono text-right text-indigo-600">₹{fmt(row.parchaTotal)}</span>
                  <span className="text-xs font-mono text-right text-blue-500">₹{fmt(row.mrpTotal)}</span>
                  <span className="text-xs font-mono text-right text-amber-600">₹{fmt(row.govtCostTotal)}</span>
                  <span className="text-xs font-mono text-right text-orange-500">₹{fmt(row.stockPurchased)}</span>
                  <span className="text-xs font-mono text-right text-rose-500">₹{fmt(row.expenses)}</span>
                  <span className={`text-xs font-mono text-right ${profitColor(row.grossProfit)}`}>{sign(row.grossProfit)}₹{fmt(row.grossProfit)}</span>
                  <div className="flex items-center justify-end gap-1">
                    <span className={`text-xs font-black font-mono ${profitColor(row.netProfit)}`}>
                      {row.netProfit >= 0 ? '▲' : '▼'}₹{fmt(row.netProfit)}
                    </span>
                  </div>
                </div>

                {/* Expanded row: detailed breakdown */}
                {expandedDates.has(row.date) && (
                  <div className="px-4 pb-3 bg-indigo-50/30 border-t border-indigo-100">
                    <div className="grid grid-cols-3 gap-3 mt-2">
                      {/* Parcha Rate */}
                      <div className="bg-white border border-indigo-100 rounded-lg p-3">
                        <p className="text-[9px] font-bold text-indigo-400 uppercase mb-2">🧾 Parcha Rate Sale</p>
                        <p className="text-lg font-black font-mono text-indigo-700">₹{fmt(row.parchaTotal)}</p>
                        <p className="text-[10px] text-slate-400">{row.parchaCount} parche</p>
                      </div>
                      {/* MRP */}
                      <div className="bg-white border border-blue-100 rounded-lg p-3">
                        <p className="text-[9px] font-bold text-blue-400 uppercase mb-2">🏷️ MRP Rate Value</p>
                        <p className="text-lg font-black font-mono text-blue-700">₹{fmt(row.mrpTotal)}</p>
                        <p className="text-[10px] text-slate-400">Agar MRP par becha hota</p>
                      </div>
                      {/* Govt */}
                      <div className="bg-white border border-amber-100 rounded-lg p-3">
                        <p className="text-[9px] font-bold text-amber-500 uppercase mb-2">🏛️ Govt Cost (Sold)</p>
                        <p className="text-lg font-black font-mono text-amber-700">₹{fmt(row.govtCostTotal)}</p>
                        <p className="text-[10px] text-slate-400">Becha hua maal ka cost</p>
                      </div>
                      {/* Stock Purchased */}
                      <div className="bg-white border border-orange-100 rounded-lg p-3">
                        <p className="text-[9px] font-bold text-orange-400 uppercase mb-2">📦 Naya Maal Kharida</p>
                        <p className="text-lg font-black font-mono text-orange-600">₹{fmt(row.stockPurchased)}</p>
                        <p className="text-[10px] text-slate-400">Govt rate par</p>
                      </div>
                      {/* Expenses */}
                      <div className="bg-white border border-rose-100 rounded-lg p-3">
                        <p className="text-[9px] font-bold text-rose-400 uppercase mb-2">💸 Kharcha</p>
                        <p className="text-lg font-black font-mono text-rose-600">₹{fmt(row.expenses)}</p>
                        <p className="text-[10px] text-slate-400">Parcha expenses</p>
                      </div>
                      {/* Net Profit */}
                      <div className={`rounded-lg p-3 border ${
                        row.netProfit >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                      }`}>
                        <p className="text-[9px] font-bold text-slate-400 uppercase mb-2">📈 Net Profit/Loss</p>
                        <p className={`text-lg font-black font-mono ${
                          row.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}>{sign(row.netProfit)}₹{fmt(row.netProfit)}</p>
                        <p className="text-[10px] text-slate-400">Gross - Kharcha</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Totals Footer */}
          {totals && rows.length > 1 && (
            <div className="grid grid-cols-8 gap-1 px-4 py-3 bg-slate-800 text-[11px]">
              <span className="font-black text-white col-span-1">TOTAL</span>
              <span className="font-black font-mono text-right text-indigo-300">₹{fmt(totals.parchaTotal)}</span>
              <span className="font-black font-mono text-right text-blue-300">₹{fmt(totals.mrpTotal)}</span>
              <span className="font-black font-mono text-right text-amber-300">₹{fmt(totals.govtCostTotal)}</span>
              <span className="font-black font-mono text-right text-orange-300">₹{fmt(totals.stockPurchased)}</span>
              <span className="font-black font-mono text-right text-rose-300">₹{fmt(totals.expenses)}</span>
              <span className={`font-black font-mono text-right ${
                totals.grossProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}>{sign(totals.grossProfit)}₹{fmt(totals.grossProfit)}</span>
              <span className={`font-black font-mono text-right text-base ${
                totals.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}>{sign(totals.netProfit)}₹{fmt(totals.netProfit)}</span>
            </div>
          )}
        </div>
      )}

      {!isLoading && rows.length === 0 && (
        <div className="py-16 text-center">
          <BarChart2 className="w-10 h-10 text-slate-200 mx-auto mb-3" />
          <p className="text-slate-400 text-sm">Is period mein koi parcha nahi mila.</p>
          <p className="text-slate-300 text-xs mt-1">Pehle products mein Govt Rate aur MRP rate set karein.</p>
        </div>
      )}

      {/* Rate setup reminder */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-[11px] text-amber-800">
        <p className="font-bold mb-1">⚠️ Pehle Products mein Teen Rates Set Karein</p>
        <ul className="space-y-0.5">
          <li>• <strong>Parcha Rate</strong> — Existing price (parcha mein yahi use hoga, kuch nahi badlega)</li>
          <li>• <strong>Govt Purchase Rate</strong> — Aapko kitne mein maal milta hai (profit calculate ke liye)</li>
          <li>• <strong>MRP Rate</strong> — Bottle par chapa MRP (comparison ke liye)</li>
          <li>• Products page par Owner Products section mein edit karein</li>
        </ul>
      </div>
    </div>
  );
}
