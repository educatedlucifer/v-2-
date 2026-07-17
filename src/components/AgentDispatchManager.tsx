import React, { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { Plus, Trash2, Save, X, Users, Package, RefreshCw, Edit2, ChevronDown, ChevronUp } from 'lucide-react';

interface AgentDispatchManagerProps {
  token: string | null;
  shopId: string | undefined;
  products: any[];
}

export default function AgentDispatchManager({ token, shopId, products }: AgentDispatchManagerProps) {
  const [agents, setAgents] = useState<any[]>([]);
  const [dispatches, setDispatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [date, setDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [agentPrevBalance, setAgentPrevBalance] = useState<number>(0);
  const [cashPaid, setCashPaid] = useState<number>(0);
  const [editingDispatchId, setEditingDispatchId] = useState<string | null>(null);

  // Items: { productId, name, category, qtyB, qtyH, qtyQ, qtyBP, qtyHP, qtyQP, rateB, rateH, rateQ, rateBP, rateHP, rateQP, amount }
  const [tempItems, setTempItems] = useState<any[]>([]);

  // Expand/collapse history per date
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  const loadAgents = useCallback(async () => {
    if (!shopId) return;
    try {
      const r = await fetch(`/api/parchas/commission/agents?shopId=${shopId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (r.ok) setAgents(await r.json());
    } catch { /* silent */ }
  }, [shopId, token]);

  const loadDispatches = useCallback(async () => {
    if (!shopId) return;
    setIsLoading(true);
    try {
      const r = await fetch(`/api/parchas/commission/agent-dispatch?shopId=${shopId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (r.ok) setDispatches(await r.json());
    } catch { /* silent */ }
    setIsLoading(false);
  }, [shopId, token]);

  useEffect(() => {
    loadAgents();
    loadDispatches();
  }, [loadAgents, loadDispatches]);

  // Load prev balance when agent or date changes
  useEffect(() => {
    if (!selectedAgentId || !date) { setAgentPrevBalance(0); return; }
    const load = async () => {
      try {
        const r = await fetch(`/api/parchas/commission/previous-balance/${selectedAgentId}?beforeDate=${date}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (r.ok) {
          const d = await r.json();
          setAgentPrevBalance(d.previousBalance || 0);
        }
      } catch { setAgentPrevBalance(0); }
    };
    load();
  }, [selectedAgentId, date, token]);

  // When editing an existing dispatch
  const handleEdit = (dispatch: any) => {
    setSelectedAgentId(dispatch.agentId);
    setDate(dispatch.date);
    setCashPaid(dispatch.amountPaid || 0);
    setTempItems(dispatch.items.map((it: any) => ({ ...it })));
    setEditingDispatchId(dispatch.id);
    setErrorMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingDispatchId(null);
    setSelectedAgentId('');
    setTempItems([]);
    setCashPaid(0);
    setErrorMsg('');
  };

  // Add product to temp items
  const handleAddProduct = () => {
    if (!selectedProductId) return;
    if (tempItems.some(i => i.productId === selectedProductId)) return;
    const prod = products.find(p => p.id === selectedProductId);
    if (!prod) return;
    setTempItems(prev => [...prev, {
      productId: prod.id,
      name: prod.name,
      category: prod.category,
      qtyB: 0, qtyH: 0, qtyQ: 0,
      qtyBP: 0, qtyHP: 0, qtyQP: 0,
      rateB: prod.priceBottle || 0,
      rateH: prod.priceHalf || 0,
      rateQ: prod.priceQuarter || 0,
      rateBP: prod.priceBottlePeti || 0,
      rateHP: prod.priceHalfPeti || 0,
      rateQP: prod.priceQuarterPeti || 0,
      amount: 0,
    }]);
    setSelectedProductId('');
  };

  const handleRemoveProduct = (productId: string) => {
    setTempItems(prev => prev.filter(i => i.productId !== productId));
  };

  // Update qty or rate — recalc amount automatically
  const handleItemChange = (productId: string, field: string, val: string) => {
    const num = Math.max(0, Number(val) || 0);
    setTempItems(prev => prev.map(item => {
      if (item.productId !== productId) return item;
      const updated = { ...item, [field]: num };
      const amount =
        (updated.qtyB || 0)  * (updated.rateB  || 0) +
        (updated.qtyH || 0)  * (updated.rateH  || 0) +
        (updated.qtyQ || 0)  * (updated.rateQ  || 0) +
        (updated.qtyBP || 0) * (updated.rateBP || 0) +
        (updated.qtyHP || 0) * (updated.rateHP || 0) +
        (updated.qtyQP || 0) * (updated.rateQP || 0);
      return { ...updated, amount };
    }));
  };

  // Total of current form
  const formTotal = tempItems.reduce((s, i) => s + (i.amount || 0), 0);
  const remaining = formTotal + agentPrevBalance - cashPaid;

  const handleSave = async () => {
    if (!selectedAgentId) { setErrorMsg('कृपया एजेंट चुनें।'); return; }
    if (!date) { setErrorMsg('कृपया तारीख चुनें।'); return; }
    if (tempItems.length === 0 && cashPaid === 0) {
      setErrorMsg('कम से कम एक उत्पाद जोड़ें या जमा राशि दर्ज करें।');
      return;
    }
    const hasQty = tempItems.some(i =>
      i.qtyB > 0 || i.qtyH > 0 || i.qtyQ > 0 || i.qtyBP > 0 || i.qtyHP > 0 || i.qtyQP > 0
    );
    if (!hasQty && cashPaid === 0) {
      setErrorMsg('कम से कम एक उत्पाद की मात्रा दर्ज करें।');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      const payload = {
        agentId: selectedAgentId,
        date,
        shopId,
        items: tempItems.filter(i =>
          i.qtyB > 0 || i.qtyH > 0 || i.qtyQ > 0 || i.qtyBP > 0 || i.qtyHP > 0 || i.qtyQP > 0
        ),
        totalAmount: formTotal,
        previousBalance: agentPrevBalance,
        amountPaid: cashPaid,
        remainingBalance: remaining,
      };
      const res = await fetch('/api/parchas/commission/agent-dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Save failed');
      }
      setSuccessMsg(`✓ ${agents.find(a => a.id === selectedAgentId)?.name || 'Agent'} की dispatch ${date} के लिए सहेज ली गई!`);
      setTimeout(() => setSuccessMsg(''), 5000);
      setSelectedAgentId('');
      setTempItems([]);
      setCashPaid(0);
      setEditingDispatchId(null);
      loadDispatches();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error saving dispatch');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (dispatchId: string) => {
    if (!window.confirm('क्या आप इस dispatch को हटाना चाहते हैं?')) return;
    try {
      const res = await fetch(`/api/parchas/commission/agent-dispatch/${dispatchId}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) { loadDispatches(); }
    } catch { /* silent */ }
  };

  // Group dispatches by date descending
  const grouped: Record<string, any[]> = {};
  dispatches.forEach(d => {
    if (!grouped[d.date]) grouped[d.date] = [];
    grouped[d.date].push(d);
  });
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  const toggleDate = (d: string) => {
    setExpandedDates(prev => {
      const next = new Set(prev);
      next.has(d) ? next.delete(d) : next.add(d);
      return next;
    });
  };

  // ─────────────────────────────────────────────────────────────────
  // SMART PRICE ROW: sirf woh columns dikhaye jo liye gaye hain
  // Agar sirf bottle li → sirf bottle ki qty + price
  // ─────────────────────────────────────────────────────────────────
  const renderSmartItemRow = (item: any) => {
    // Decide which loose + peti fields have quantity > 0
    const hasB  = (item.qtyB  || 0) > 0;
    const hasH  = (item.qtyH  || 0) > 0;
    const hasQ  = (item.qtyQ  || 0) > 0;
    const hasBP = (item.qtyBP || 0) > 0;
    const hasHP = (item.qtyHP || 0) > 0;
    const hasQP = (item.qtyQP || 0) > 0;

    const hasAnyLoose = hasB || hasH || hasQ;
    const hasAnyPeti  = hasBP || hasHP || hasQP;

    if (!hasAnyLoose && !hasAnyPeti) return null;

    return (
      <div key={item.productId || item.name} className="px-3 py-2 border-b border-slate-50 last:border-0">
        {/* Product name */}
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-xs font-bold text-slate-800">{item.name}</span>
          <span className="text-xs font-black text-rose-600 font-mono">₹{(item.amount || 0).toLocaleString()}</span>
        </div>

        {/* Loose row — only show columns that have qty > 0 */}
        {hasAnyLoose && (
          <div className="flex flex-wrap gap-2 mb-1">
            {hasB && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-slate-400 font-bold uppercase block">🍾 बोतल</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyB}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-indigo-600 font-bold font-mono">₹{item.rateB || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyB || 0) * (item.rateB || 0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasH && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-slate-400 font-bold uppercase block">½ अधा</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyH}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-indigo-600 font-bold font-mono">₹{item.rateH || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyH || 0) * (item.rateH || 0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasQ && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-slate-400 font-bold uppercase block">¼ पव्वा</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyQ}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-indigo-600 font-bold font-mono">₹{item.rateQ || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyQ || 0) * (item.rateQ || 0)).toLocaleString()}</strong></span>
              </div>
            )}
          </div>
        )}

        {/* Peti row — only show columns that have qty > 0 */}
        {hasAnyPeti && (
          <div className="flex flex-wrap gap-2">
            {hasBP && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-amber-600 font-bold uppercase block">📦 बोतल पेटी</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyBP}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-amber-600 font-bold font-mono">₹{item.rateBP || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyBP || 0) * (item.rateBP || 0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasHP && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-amber-600 font-bold uppercase block">📦 अधा पेटी</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyHP}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-amber-600 font-bold font-mono">₹{item.rateHP || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyHP || 0) * (item.rateHP || 0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasQP && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-amber-600 font-bold uppercase block">📦 पव्वा पेटी</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyQP}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-amber-600 font-bold font-mono">₹{item.rateQP || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyQP || 0) * (item.rateQP || 0)).toLocaleString()}</strong></span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-black uppercase text-slate-400 tracking-widest">Agent Dispatch</h2>
          <p className="text-xs text-slate-500 mt-1">एजेंट को माल भेजने की दैनिक प्रविष्टि — पर्चे में bhejan + Circle अपने-आप update होगा</p>
        </div>
        <button onClick={loadDispatches}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> ताज़ा करें
        </button>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-semibold">{successMsg}</div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm font-semibold">{errorMsg}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* ===== LEFT: ENTRY FORM ===== */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-2 uppercase tracking-wide flex items-center gap-2">
            {editingDispatchId ? (
              <><Edit2 className="w-4 h-4 text-amber-500" /> Dispatch अपडेट करें</>
            ) : (
              <><Package className="w-4 h-4 text-indigo-600" /> नई Dispatch प्रविष्टि</>
            )}
          </h3>

          {/* Date */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">तारीख (Parcha Date)</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
            <p className="text-[10px] text-slate-400 mt-1">जिस दिन का पर्चा है उस दिन की तारीख दर्ज करें</p>
          </div>

          {/* Agent */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">एजेंट चुनें</label>
            <select value={selectedAgentId} onChange={e => { setSelectedAgentId(e.target.value); setTempItems([]); }}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
              <option value="">— एजेंट चुनें —</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            {selectedAgentId && (
              <p className="text-[10px] text-amber-600 font-bold mt-1">
                पिछला बकाया: ₹{agentPrevBalance.toLocaleString()}
              </p>
            )}
          </div>

          {/* Add product */}
          {selectedAgentId && (
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">उत्पाद जोड़ें</label>
              <div className="flex gap-2">
                <select value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)}
                  className="flex-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500">
                  <option value="">उत्पाद चुनें...</option>
                  {products
                    .filter(p => !tempItems.some(i => i.productId === p.id))
                    .map(p => <option key={p.id} value={p.id}>{p.name} ({p.category})</option>)}
                </select>
                <button type="button" onClick={handleAddProduct}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Items Table — entry form */}
          {tempItems.length > 0 && (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 px-3 py-2 border-b border-slate-200">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">उत्पाद सूची — मात्रा व दर दर्ज करें</p>
              </div>
              <div className="divide-y divide-slate-100">
                {tempItems.map(item => (
                  <div key={item.productId} className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-800">{item.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-indigo-600">₹{(item.amount || 0).toLocaleString()}</span>
                        <button type="button" onClick={() => handleRemoveProduct(item.productId)}
                          className="text-rose-400 hover:text-rose-600">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Loose (Bottle/Half/Quarter) */}
                    <div className="grid grid-cols-6 gap-1 text-[9px] mb-1">
                      <div className="col-span-6 text-slate-400 font-bold uppercase mb-0.5">छुट्टा (Loose)</div>
                      {([['qtyB', 'rateB', 'बोतल B'], ['qtyH', 'rateH', 'अधा H'], ['qtyQ', 'rateQ', 'पव्वा Q']] as const).map(([qField, rField, label]) => (
                        <React.Fragment key={qField}>
                          <div className="col-span-2">
                            <p className="text-[8px] text-slate-400 mb-0.5">{label} qty</p>
                            <input type="number" min="0" value={(item as any)[qField] || ''}
                              onChange={e => handleItemChange(item.productId, qField, e.target.value)}
                              className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-indigo-400" placeholder="0" />
                          </div>
                          <div className="col-span-2">
                            <p className="text-[8px] text-slate-400 mb-0.5">दर ₹</p>
                            <input type="number" min="0" value={(item as any)[rField] || ''}
                              onChange={e => handleItemChange(item.productId, rField, e.target.value)}
                              className="w-full border border-amber-200 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-amber-400 bg-amber-50" placeholder="0" />
                          </div>
                          <div className="col-span-2 flex items-end pb-1">
                            <span className="text-[9px] text-slate-500 font-mono">= ₹{(((item as any)[qField] || 0) * ((item as any)[rField] || 0)).toLocaleString()}</span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>

                    {/* Peti */}
                    <div className="grid grid-cols-6 gap-1 text-[9px] bg-amber-50 rounded-lg p-2 border border-amber-100">
                      <div className="col-span-6 text-amber-600 font-bold uppercase mb-0.5">📦 पेटी (Peti)</div>
                      {([['qtyBP', 'rateBP', 'बोतल पेटी'], ['qtyHP', 'rateHP', 'अधा पेटी'], ['qtyQP', 'rateQP', 'पव्वा पेटी']] as const).map(([qField, rField, label]) => (
                        <React.Fragment key={qField}>
                          <div className="col-span-2">
                            <p className="text-[8px] text-amber-500 mb-0.5">{label}</p>
                            <input type="number" min="0" value={(item as any)[qField] || ''}
                              onChange={e => handleItemChange(item.productId, qField, e.target.value)}
                              className="w-full border border-amber-200 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-amber-400" placeholder="0" />
                          </div>
                          <div className="col-span-2">
                            <p className="text-[8px] text-amber-500 mb-0.5">दर ₹/पेटी</p>
                            <input type="number" min="0" value={(item as any)[rField] || ''}
                              onChange={e => handleItemChange(item.productId, rField, e.target.value)}
                              className="w-full border border-amber-300 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-amber-500 bg-white" placeholder="0" />
                          </div>
                          <div className="col-span-2 flex items-end pb-1">
                            <span className="text-[9px] text-amber-600 font-mono font-bold">= ₹{(((item as any)[qField] || 0) * ((item as any)[rField] || 0)).toLocaleString()}</span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary + Cash Paid */}
          {selectedAgentId && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">नया माल (Today)</span>
                <span className="font-bold font-mono text-rose-600">₹{formTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">पिछला बकाया</span>
                <span className="font-bold font-mono text-slate-700">₹{agentPrevBalance.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center border-t border-slate-200 pt-2">
                <span className="text-slate-500 font-bold">जमा (Cash Paid)</span>
                <input type="number" min="0" value={cashPaid || ''}
                  onChange={e => setCashPaid(Math.max(0, Number(e.target.value) || 0))}
                  className="w-28 border border-emerald-300 rounded-lg px-2 py-1 text-right font-bold font-mono focus:outline-none focus:border-emerald-500 bg-white" placeholder="0" />
              </div>
              <div className={`flex justify-between border-t border-slate-200 pt-2 ${
                remaining > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}>
                <span className="font-extrabold uppercase tracking-wide">शेष बकाया</span>
                <span className="font-black font-mono text-base">₹{remaining.toLocaleString()}</span>
              </div>
            </div>
          )}

          {/* Save / Cancel */}
          <div className="flex gap-2">
            {editingDispatchId && (
              <button type="button" onClick={handleCancelEdit}
                className="flex-1 border border-slate-200 text-slate-600 text-sm font-bold py-2 rounded-lg hover:bg-slate-50">
                <X className="w-4 h-4 inline mr-1" /> रद्द
              </button>
            )}
            <button type="button" onClick={handleSave} disabled={isSaving}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
              <Save className="w-4 h-4" />
              {isSaving ? 'सहेज रहे हैं...' : (editingDispatchId ? 'अपडेट करें' : 'Dispatch सहेजें')}
            </button>
          </div>

          <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 text-[10px] text-indigo-700">
            <p className="font-bold mb-1">💡 यह कैसे काम करता है?</p>
            <ul className="space-y-0.5">
              <li>• Dispatch save होने पर उस दिन के पर्चे में <strong>Bhejan अपने-आप update</strong> होगा</li>
              <li>• पर्चे के नीचे <strong>Circle (Agent Total)</strong> automatically जुड़ेगा</li>
              <li>• एजेंट के खाता बही में भी entry दिखेगी</li>
            </ul>
          </div>
        </div>

        {/* ===== RIGHT: HISTORY ===== */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-500" />
            <span className="font-extrabold text-sm text-slate-700 uppercase tracking-wider">Dispatch इतिहास ({dispatches.length})</span>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-slate-400 text-sm">लोड हो रहा है...</div>
          ) : dispatches.length === 0 ? (
            <div className="py-16 text-center">
              <Package className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">अभी कोई dispatch नहीं है।</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sortedDates.map(d => {
                const dayDispatches = grouped[d];
                const dayTotal = dayDispatches.reduce((s, x) => s + (x.totalAmount || 0), 0);
                const isExpanded = expandedDates.has(d);
                return (
                  <div key={d}>
                    {/* Date Header — clickable */}
                    <button
                      onClick={() => toggleDate(d)}
                      className="w-full flex items-center justify-between px-5 py-3 bg-indigo-50/60 hover:bg-indigo-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-extrabold text-indigo-700 uppercase tracking-wider">📅 {d}</span>
                        <span className="text-[10px] bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded font-bold">{dayDispatches.length} agent{dayDispatches.length > 1 ? 's' : ''}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-black text-rose-600 font-mono">Circle: ₹{dayTotal.toLocaleString()}</span>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </div>
                    </button>

                    {/* Expanded: per-agent dispatches */}
                    {isExpanded && dayDispatches.map(dispatch => (
                      <div key={dispatch.id} className="px-5 py-4 border-t border-slate-100 bg-white">
                        {/* Agent header row */}
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <p className="text-sm font-extrabold text-slate-800">{dispatch.agentName}</p>
                            <p className="text-[10px] text-slate-400">{dispatch.items.length} उत्पाद</p>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="text-[10px] text-slate-400">माल</p>
                              <p className="font-black text-rose-600 font-mono">₹{(dispatch.totalAmount || 0).toLocaleString()}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] text-slate-400">जमा</p>
                              <p className="font-black text-emerald-600 font-mono">₹{(dispatch.amountPaid || 0).toLocaleString()}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] text-slate-400">शेष</p>
                              <p className={`font-black font-mono ${
                                dispatch.remainingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
                              }`}>₹{(dispatch.remainingBalance || 0).toLocaleString()}</p>
                            </div>
                            <div className="flex gap-1">
                              <button onClick={() => handleEdit(dispatch)}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => handleDelete(dispatch.id)}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* ── SMART ITEMS BREAKDOWN ── */}
                        {/* Sirf woh fields dikhaye jisme qty > 0 hai */}
                        {dispatch.items.length > 0 && (
                          <div className="border border-slate-100 rounded-lg overflow-hidden">
                            <div className="bg-slate-50 px-3 py-1.5 border-b border-slate-100">
                              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">माल का ब्यौरा (जो लिया वही दिखेगा)</p>
                            </div>
                            {dispatch.items.map((item: any) => renderSmartItemRow(item))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
