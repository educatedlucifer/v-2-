import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Edit2, Save, X, Receipt, RefreshCw, IndianRupee } from 'lucide-react';
import { format, subDays } from 'date-fns';

interface ShopExpense {
  id: string;
  shopId: string;
  date: string;
  name: string;
  amount: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

interface ShopExpenseManagerProps {
  token: string;
  shopId: string;
}

function todayStr() { return format(new Date(), 'yyyy-MM-dd'); }
function yesterdayStr() { return format(subDays(new Date(), 1), 'yyyy-MM-dd'); }

export default function ShopExpenseManager({ token, shopId }: ShopExpenseManagerProps) {
  const [expenses, setExpenses] = useState<ShopExpense[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form state
  const [formDate, setFormDate] = useState<string>(yesterdayStr());
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newNote, setNewNote] = useState('');

  // Filter state
  const [filterFrom, setFilterFrom] = useState<string>('');
  const [filterTo, setFilterTo] = useState<string>('');

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');

  const nameRef = useRef<HTMLInputElement>(null);

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3000);
  };

  const loadExpenses = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('shopId', shopId);
      if (filterFrom) params.set('from', filterFrom);
      if (filterTo) params.set('to', filterTo);
      if (!filterFrom && !filterTo) {
        // default: last 30 days
        params.set('from', format(subDays(new Date(), 30), 'yyyy-MM-dd'));
        params.set('to', todayStr());
      }
      const res = await fetch(`/api/shop-expenses?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setExpenses(Array.isArray(data) ? data : []);
      } else {
        const err = await res.json().catch(() => ({}));
        showMsg('error', err.error || 'खर्चे लोड नहीं हुए');
        setExpenses([]);
      }
    } catch (e: any) {
      showMsg('error', `नेटवर्क एरर: ${e?.message || 'Server से connect नहीं हो पाया'}`);
      setExpenses([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [shopId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimName = newName.trim();
    const amt = parseFloat(newAmount);
    if (!trimName) { showMsg('error', 'खर्च का नाम लिखें'); return; }
    if (!newAmount || isNaN(amt) || amt <= 0) { showMsg('error', 'सही राशि लिखें'); return; }
    setIsSaving(true);
    try {
      const res = await fetch('/api/shop-expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ shopId, date: formDate, name: trimName, amount: amt, note: newNote.trim() || null })
      });
      if (res.ok) {
        setNewName('');
        setNewAmount('');
        setNewNote('');
        showMsg('success', `✅ "${trimName}" खर्चा जोड़ा गया`);
        nameRef.current?.focus();
        loadExpenses();
      } else {
        const err = await res.json().catch(() => ({}));
        showMsg('error', err.error || 'खर्चा नहीं जुड़ा');
      }
    } catch (e: any) {
      showMsg('error', `नेटवर्क एरर: ${e?.message || 'Server से connect नहीं हो पाया'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`"${name}" हटाएं?`)) return;
    try {
      const res = await fetch(`/api/shop-expenses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        showMsg('success', `"${name}" हटाया गया`);
        loadExpenses();
      } else {
        const err = await res.json().catch(() => ({}));
        showMsg('error', err.error || 'हटाने में एरर');
      }
    } catch (e: any) {
      showMsg('error', `नेटवर्क एरर: ${e?.message || 'Server से connect नहीं हो पाया'}`);
    }
  };

  const startEdit = (exp: ShopExpense) => {
    setEditingId(exp.id);
    setEditName(exp.name);
    setEditAmount(String(exp.amount));
    setEditNote(exp.note || '');
  };

  const cancelEdit = () => setEditingId(null);

  const handleSaveEdit = async (id: string) => {
    const trimName = editName.trim();
    const amt = parseFloat(editAmount);
    if (!trimName) { showMsg('error', 'नाम जरूरी है'); return; }
    if (isNaN(amt) || amt <= 0) { showMsg('error', 'सही राशि लिखें'); return; }
    setIsSaving(true);
    try {
      const res = await fetch(`/api/shop-expenses/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: trimName, amount: amt, note: editNote.trim() || null })
      });
      if (res.ok) {
        setEditingId(null);
        showMsg('success', '✅ खर्चा अपडेट हुआ');
        loadExpenses();
      } else {
        const err = await res.json().catch(() => ({}));
        showMsg('error', err.error || 'अपडेट नहीं हुआ');
      }
    } catch (e: any) {
      showMsg('error', `नेटवर्क एरर: ${e?.message || 'Server से connect नहीं हो पाया'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (e.currentTarget.name === 'expName') {
        document.getElementById('expAmountInput')?.focus();
      } else if (e.currentTarget.name === 'expAmount') {
        e.preventDefault();
        handleAdd(e as any);
      }
    }
  };

  // Group by date for history view
  const byDate: Record<string, ShopExpense[]> = {};
  expenses.forEach(e => {
    if (!byDate[e.date]) byDate[e.date] = [];
    byDate[e.date].push(e);
  });
  const sortedDates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));
  const totalAll = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-orange-100 p-2 rounded-lg"><Receipt className="w-5 h-5 text-orange-600" /></div>
          <div>
            <h2 className="text-base font-black text-slate-900 uppercase tracking-tight">दुकान खर्चा</h2>
            <p className="text-[11px] text-slate-400 font-mono">Shop Expense Management</p>
          </div>
        </div>
        <button
          onClick={loadExpenses}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> ताज़ा करें
        </button>
      </div>

      {/* Message */}
      {msg && (
        <div className={`px-4 py-2.5 rounded-xl text-sm font-semibold border ${
          msg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
        }`}>{msg.text}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Entry Form */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-2 uppercase tracking-wide flex items-center gap-2">
            <Plus className="w-4 h-4 text-orange-500" /> नया खर्चा दर्ज करें
          </h3>

          <form onSubmit={handleAdd} className="space-y-3">
            {/* Date */}
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 space-y-1">
              <label className="block text-[10px] font-bold text-orange-600 uppercase tracking-wider">📅 किस दिन का खर्चा?</label>
              <div className="flex gap-1.5 mb-2">
                <button type="button"
                  onClick={() => setFormDate(yesterdayStr())}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    formDate === yesterdayStr() ? 'bg-orange-500 text-white border-orange-500' : 'border-orange-200 text-orange-600 hover:bg-orange-50'
                  }`}>
                  कल ({format(subDays(new Date(), 1), 'dd MMM')})
                </button>
                <button type="button"
                  onClick={() => setFormDate(todayStr())}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    formDate === todayStr() ? 'bg-orange-500 text-white border-orange-500' : 'border-orange-200 text-orange-600 hover:bg-orange-50'
                  }`}>
                  आज ({format(new Date(), 'dd MMM')})
                </button>
              </div>
              <input
                type="date"
                value={formDate}
                onChange={e => setFormDate(e.target.value)}
                className="w-full border border-orange-200 rounded-lg px-3 py-2 text-xs outline-none bg-white focus:border-orange-400"
              />
            </div>

            {/* Name */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">खर्च का नाम</label>
              <input
                ref={nameRef}
                type="text"
                name="expName"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="जैसे: बिजली बिल, साफ-सफाई, किराया"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-400 bg-slate-50 placeholder:text-slate-300"
              />
            </div>

            {/* Amount */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">राशि (Amount)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">₹</span>
                <input
                  id="expAmountInput"
                  type="number"
                  name="expAmount"
                  value={newAmount}
                  onChange={e => setNewAmount(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="0"
                  min="0"
                  className="w-full border border-slate-200 rounded-lg pl-8 pr-3 py-2 text-sm focus:outline-none focus:border-orange-400 bg-slate-50 font-mono font-bold text-slate-800"
                />
              </div>
            </div>

            {/* Note */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">नोट (Optional)</label>
              <input
                type="text"
                value={newNote}
                onChange={e => setNewNote(e.target.value)}
                placeholder="अतिरिक्त जानकारी..."
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-orange-300 bg-slate-50 placeholder:text-slate-300"
              />
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 text-white py-2.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {isSaving ? 'जोड़ा जा रहा है...' : 'खर्चा जोड़ें'}
            </button>
            <p className="text-[10px] text-slate-400 text-center">💡 Enter दबाएं — नाम → राशि → जोड़ें</p>
          </form>
        </div>

        {/* Right: History Table */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col lg:col-span-2">
          {/* Filter Bar */}
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide flex-1">खर्चा इतिहास</h3>
            <div className="flex gap-2 items-center flex-wrap">
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">से</label>
                <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)}
                  className="border border-slate-200 rounded-lg px-2 py-1 text-xs outline-none bg-slate-50 focus:border-orange-400" />
              </div>
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">तक</label>
                <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)}
                  className="border border-slate-200 rounded-lg px-2 py-1 text-xs outline-none bg-slate-50 focus:border-orange-400" />
              </div>
              <button onClick={loadExpenses}
                className="mt-4 bg-orange-500 hover:bg-orange-600 text-white font-bold px-3 py-1 rounded-lg text-xs transition-colors">खोजें</button>
              <button onClick={() => { setFilterFrom(''); setFilterTo(''); setTimeout(loadExpenses, 50); }}
                className="mt-4 border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold px-3 py-1 rounded-lg text-xs transition-colors">साफ करें</button>
            </div>
          </div>

          {/* Summary badge */}
          {expenses.length > 0 && (
            <div className="flex items-center justify-between bg-orange-50 border border-orange-100 rounded-lg px-4 py-2 mb-3">
              <span className="text-xs font-bold text-orange-700">{expenses.length} खर्चे ({sortedDates.length} दिन)</span>
              <span className="text-sm font-black text-orange-800 font-mono">कुल: ₹{totalAll.toLocaleString()}</span>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto flex-1">
            {isLoading ? (
              <div className="py-16 text-center">
                <div className="w-6 h-6 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-slate-400 text-sm">लोड हो रहा है...</p>
              </div>
            ) : sortedDates.length === 0 ? (
              <div className="py-16 text-center">
                <IndianRupee className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                <p className="text-slate-400 text-sm font-medium">कोई खर्चा नहीं मिला</p>
                <p className="text-slate-300 text-xs mt-1">बाईं तरफ खर्चा दर्ज करें</p>
              </div>
            ) : (
              <table className="w-full text-center border-collapse text-[11px] font-sans">
                <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-extrabold border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-left">तारीख</th>
                    <th className="px-3 py-2.5 text-left">खर्च का नाम</th>
                    <th className="px-3 py-2.5 text-left">नोट</th>
                    <th className="px-3 py-2.5 text-right">राशि</th>
                    <th className="px-3 py-2.5">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedDates.map(date => {
                    const dayExps = byDate[date];
                    const dayTotal = dayExps.reduce((s, e) => s + e.amount, 0);
                    return (
                      <React.Fragment key={date}>
                        {/* Date header row */}
                        <tr className="bg-orange-50/60">
                          <td colSpan={3} className="px-3 py-1.5 text-left">
                            <span className="text-[10px] font-black text-orange-700">{date}</span>
                          </td>
                          <td className="px-3 py-1.5 text-right">
                            <span className="text-[10px] font-black text-orange-700 font-mono">₹{dayTotal.toLocaleString()}</span>
                          </td>
                          <td></td>
                        </tr>
                        {dayExps.map((exp) => (
                          <tr key={exp.id} className="hover:bg-slate-50/50">
                            <td className="px-3 py-2 text-left text-slate-400 text-[10px] font-mono">—</td>
                            {editingId === exp.id ? (
                              <>
                                <td className="px-2 py-1.5" colSpan={2}>
                                  <div className="flex gap-1.5">
                                    <input
                                      type="text" value={editName}
                                      onChange={e => setEditName(e.target.value)}
                                      className="flex-1 border border-orange-300 rounded-lg px-2 py-1 text-xs outline-none bg-white"
                                    />
                                    <input
                                      type="text" value={editNote}
                                      onChange={e => setEditNote(e.target.value)}
                                      placeholder="नोट"
                                      className="w-24 border border-slate-200 rounded-lg px-2 py-1 text-xs outline-none bg-white"
                                    />
                                  </div>
                                </td>
                                <td className="px-2 py-1.5 text-right">
                                  <div className="relative inline-block">
                                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">₹</span>
                                    <input
                                      type="number" value={editAmount}
                                      onChange={e => setEditAmount(e.target.value)}
                                      className="w-24 border border-orange-300 rounded-lg pl-6 pr-2 py-1 text-xs outline-none bg-white font-mono text-right"
                                    />
                                  </div>
                                </td>
                                <td className="px-2 py-1.5">
                                  <div className="flex gap-1 justify-center">
                                    <button onClick={() => handleSaveEdit(exp.id)} disabled={isSaving}
                                      className="text-emerald-600 hover:text-emerald-800 p-1 hover:bg-emerald-50 rounded" title="सहेजें">
                                      <Save className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={cancelEdit}
                                      className="text-slate-400 hover:text-slate-700 p-1 hover:bg-slate-50 rounded" title="रद्द">
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-3 py-2 text-left font-bold text-slate-800">{exp.name}</td>
                                <td className="px-3 py-2 text-left text-slate-400 text-[10px]">{exp.note || '—'}</td>
                                <td className="px-3 py-2 text-right font-black font-mono text-slate-900">₹{exp.amount.toLocaleString()}</td>
                                <td className="px-3 py-2">
                                  <div className="flex gap-1 justify-center">
                                    <button onClick={() => startEdit(exp)}
                                      className="text-indigo-600 hover:text-indigo-800 p-1 hover:bg-indigo-50 rounded" title="संपादन">
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => handleDelete(exp.id, exp.name)}
                                      className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded" title="हटाएं">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
                {/* Grand Total Footer */}
                <tfoot>
                  <tr className="bg-slate-900">
                    <td colSpan={3} className="px-3 py-3 text-left">
                      <span className="text-xs font-black text-slate-400 uppercase tracking-widest">कुल खर्च</span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className="font-black text-white font-mono text-base">₹{totalAll.toLocaleString()}</span>
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
