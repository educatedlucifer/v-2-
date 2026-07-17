import React, { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import {
  ArrowRightLeft, Send, Plus, Trash2, RefreshCw,
  ChevronDown, ChevronUp, Package, History, X, Edit2, Save
} from 'lucide-react';

interface Props {
  token: string | null;
  shopId: string | undefined;
  products: any[];
}

// One row in the transfer form
interface TransferItem {
  productId: string;
  name: string;
  category: string;
  // Loose
  qtyB: number; qtyH: number; qtyQ: number;
  rateB: number; rateH: number; rateQ: number;
  // Peti
  qtyBP: number; qtyHP: number; qtyQP: number;
  rateBP: number; rateHP: number; rateQP: number;
  amount: number;
}

export default function ShopTransferManager({ token, shopId, products }: Props) {
  const [allShops, setAllShops] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Form state
  const [toShopId, setToShopId] = useState('');
  const [transferDate, setTransferDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedProductId, setSelectedProductId] = useState('');
  const [tempItems, setTempItems] = useState<TransferItem[]>([]);
  const [editingTransferId, setEditingTransferId] = useState<string | null>(null);

  // History expand/collapse
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  // ─── Load shops ───────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    fetch('/api/shops', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => setAllShops(data.filter((s: any) => s.id !== shopId)))
      .catch(console.error);
  }, [shopId, token]);

  // ─── Load transfer history ────────────────────────────────────
  const loadTransfers = useCallback(async () => {
    if (!shopId) return;
    setIsLoading(true);
    try {
      const r = await fetch(`/api/parchas/shop-transfer?shopId=${shopId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (r.ok) setTransfers(await r.json());
    } catch { /* silent */ }
    setIsLoading(false);
  }, [shopId, token]);

  useEffect(() => { loadTransfers(); }, [loadTransfers]);

  // ─── Add product to form ──────────────────────────────────────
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
      rateB: prod.priceBottle || 0,
      rateH: prod.priceHalf || 0,
      rateQ: prod.priceQuarter || 0,
      qtyBP: 0, qtyHP: 0, qtyQP: 0,
      rateBP: prod.priceBottlePeti || 0,
      rateHP: prod.priceHalfPeti || 0,
      rateQP: prod.priceQuarterPeti || 0,
      amount: 0,
    }]);
    setSelectedProductId('');
  };

  const handleRemoveProduct = (productId: string) =>
    setTempItems(prev => prev.filter(i => i.productId !== productId));

  // ─── Update qty/rate + auto-recalc amount ────────────────────
  const handleItemChange = (productId: string, field: string, val: string) => {
    const num = Math.max(0, Number(val) || 0);
    setTempItems(prev => prev.map(item => {
      if (item.productId !== productId) return item;
      const u = { ...item, [field]: num };
      const amount =
        (u.qtyB  || 0) * (u.rateB  || 0) +
        (u.qtyH  || 0) * (u.rateH  || 0) +
        (u.qtyQ  || 0) * (u.rateQ  || 0) +
        (u.qtyBP || 0) * (u.rateBP || 0) +
        (u.qtyHP || 0) * (u.rateHP || 0) +
        (u.qtyQP || 0) * (u.rateQP || 0);
      return { ...u, amount };
    }));
  };

  const formTotal = tempItems.reduce((s, i) => s + (i.amount || 0), 0);

  // ─── Edit existing transfer ───────────────────────────────────
  const handleEdit = (t: any) => {
    setToShopId(t.toShopId);
    setTransferDate(t.date);
    setTempItems((t.items || []).map((it: any) => ({ ...it })));
    setEditingTransferId(t.id);
    setErrorMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingTransferId(null);
    setToShopId('');
    setTempItems([]);
    setErrorMsg('');
  };

  // ─── Save ─────────────────────────────────────────────────────
  const handleSaveTransfer = async () => {
    setErrorMsg(''); setSuccessMsg('');
    if (!toShopId) { setErrorMsg('कृपया पाने वाली दुकान चुनें'); return; }
    if (!transferDate) { setErrorMsg('कृपया तारीख चुनें'); return; }
    const validItems = tempItems.filter(i =>
      i.qtyB > 0 || i.qtyH > 0 || i.qtyQ > 0 ||
      i.qtyBP > 0 || i.qtyHP > 0 || i.qtyQP > 0
    );
    if (validItems.length === 0) {
      setErrorMsg('कम से कम एक उत्पाद की मात्रा दर्ज करें');
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        fromShopId: shopId,
        toShopId,
        date: transferDate,
        items: validItems,
        totalAmount: formTotal,
        ...(editingTransferId ? { transferId: editingTransferId } : {})
      };
      const res = await fetch('/api/parchas/shop-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Transfer failed');
      }
      const toShopName = allShops.find(s => s.id === toShopId)?.name || toShopId;
      setSuccessMsg(
        `✓ ट्रांसफर सफलतापूर्वक दर्ज! इस दुकान के पर्चे में भेजान और "${toShopName}" के पर्चे में आमद auto-update हो गई।`
      );
      setTimeout(() => setSuccessMsg(''), 6000);
      setToShopId('');
      setTempItems([]);
      setEditingTransferId(null);
      loadTransfers();
    } catch (err: any) {
      setErrorMsg(err.message || 'ट्रांसफर में विफल — कृपया पुनः प्रयास करें');
    } finally {
      setIsSaving(false);
    }
  };

  // ─── Delete ───────────────────────────────────────────────────
  const handleDelete = async (transferId: string) => {
    if (!window.confirm('क्या आप इस ट्रांसफर को हटाना चाहते हैं?')) return;
    try {
      const res = await fetch(`/api/parchas/shop-transfer/${transferId}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) loadTransfers();
    } catch { /* silent */ }
  };

  // ─── Group history by date ────────────────────────────────────
  const grouped: Record<string, any[]> = {};
  transfers.forEach(t => {
    if (!grouped[t.date]) grouped[t.date] = [];
    grouped[t.date].push(t);
  });
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  const toggleDate = (d: string) => {
    setExpandedDates(prev => {
      const next = new Set(prev);
      next.has(d) ? next.delete(d) : next.add(d);
      return next;
    });
  };

  // ─── Smart item row for history (only show filled fields) ─────
  const renderSmartItemRow = (item: any) => {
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
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-xs font-bold text-slate-800">{item.name}</span>
          <span className="text-xs font-black text-rose-600 font-mono">₹{(item.amount || 0).toLocaleString()}</span>
        </div>

        {hasAnyLoose && (
          <div className="flex flex-wrap gap-2 mb-1">
            {hasB && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-slate-400 font-bold uppercase block">🍾 बोतल</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyB}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-indigo-600 font-bold font-mono">₹{item.rateB || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyB||0)*(item.rateB||0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasH && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-slate-400 font-bold uppercase block">½ अधा</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyH}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-indigo-600 font-bold font-mono">₹{item.rateH || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyH||0)*(item.rateH||0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasQ && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-slate-400 font-bold uppercase block">¼ पव्वा</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyQ}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-indigo-600 font-bold font-mono">₹{item.rateQ || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyQ||0)*(item.rateQ||0)).toLocaleString()}</strong></span>
              </div>
            )}
          </div>
        )}

        {hasAnyPeti && (
          <div className="flex flex-wrap gap-2">
            {hasBP && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-amber-600 font-bold uppercase block">📦 बोतल पेटी</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyBP}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-amber-600 font-bold font-mono">₹{item.rateBP || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyBP||0)*(item.rateBP||0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasHP && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-amber-600 font-bold uppercase block">📦 अधा पेटी</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyHP}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-amber-600 font-bold font-mono">₹{item.rateHP || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyHP||0)*(item.rateHP||0)).toLocaleString()}</strong></span>
              </div>
            )}
            {hasQP && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px]">
                <span className="text-amber-600 font-bold uppercase block">📦 पव्वा पेटी</span>
                <span className="font-black text-slate-800 font-mono">{item.qtyQP}</span>
                <span className="text-slate-400 mx-1">×</span>
                <span className="text-amber-600 font-bold font-mono">₹{item.rateQP || 0}</span>
                <span className="text-slate-500 ml-1">= <strong>₹{((item.qtyQP||0)*(item.rateQP||0)).toLocaleString()}</strong></span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-black uppercase text-slate-400 tracking-widest flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-indigo-400" />
            दुकान के बीच माल ट्रांसफर
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            इस दुकान से दूसरी दुकान को माल भेजें —
            भेजने वाले के पर्चे में <strong>भेजान</strong> और पाने वाले के पर्चे में <strong>आमद</strong> auto-update होगी।
            अगर पर्चा नहीं बना है तो जब बनेगा, entry अपने-आप जुड़ जाएगी।
          </p>
        </div>
        <button onClick={loadTransfers}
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

        {/* ══════ LEFT: ENTRY FORM ══════ */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-2 uppercase tracking-wide flex items-center gap-2">
            {editingTransferId ? (
              <><Edit2 className="w-4 h-4 text-amber-500" /> ट्रांसफर अपडेट करें</>
            ) : (
              <><Send className="w-4 h-4 text-indigo-600" /> नया ट्रांसफर</>
            )}
          </h3>

          {/* From shop (readonly) */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">भेजने वाली दुकान (From)</label>
            <div className="bg-slate-100 rounded-lg px-3 py-2 text-xs font-bold text-slate-600">{shopId}</div>
          </div>

          {/* To shop */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">पाने वाली दुकान (To) *</label>
            <select value={toShopId} onChange={e => { setToShopId(e.target.value); setTempItems([]); }}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-white">
              <option value="">दुकान चुनें...</option>
              {allShops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          {/* Date */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">तारीख *</label>
            <input type="date" value={transferDate} onChange={e => setTransferDate(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
            <p className="text-[10px] text-slate-400 mt-1">उसी तारीख के पर्चे में entry जाएगी</p>
          </div>

          {/* Add product */}
          {toShopId && (
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">उत्पाद जोड़ें</label>
              <div className="flex gap-2">
                <select value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)}
                  className="flex-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500 bg-white">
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

          {/* Items */}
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
                        <button type="button" onClick={() => handleRemoveProduct(item.productId)} className="text-rose-400 hover:text-rose-600">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Loose */}
                    <div className="grid grid-cols-6 gap-1 text-[9px] mb-2">
                      <div className="col-span-6 text-slate-400 font-bold uppercase mb-0.5">छुट्टा (Loose)</div>
                      {([
                        ['qtyB', 'rateB', 'बोतल B'],
                        ['qtyH', 'rateH', 'अधा H'],
                        ['qtyQ', 'rateQ', 'पव्वा Q']
                      ] as const).map(([qF, rF, lbl]) => (
                        <React.Fragment key={qF}>
                          <div className="col-span-2">
                            <p className="text-[8px] text-slate-400 mb-0.5">{lbl} qty</p>
                            <input type="number" min="0" value={(item as any)[qF] || ''}
                              onChange={e => handleItemChange(item.productId, qF, e.target.value)}
                              className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-indigo-400" placeholder="0" />
                          </div>
                          <div className="col-span-2">
                            <p className="text-[8px] text-slate-400 mb-0.5">दर ₹</p>
                            <input type="number" min="0" value={(item as any)[rF] || ''}
                              onChange={e => handleItemChange(item.productId, rF, e.target.value)}
                              className="w-full border border-amber-200 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-amber-400 bg-amber-50" placeholder="0" />
                          </div>
                          <div className="col-span-2 flex items-end pb-1">
                            <span className="text-[9px] text-slate-500 font-mono">= ₹{(((item as any)[qF]||0)*((item as any)[rF]||0)).toLocaleString()}</span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>

                    {/* Peti */}
                    <div className="grid grid-cols-6 gap-1 text-[9px] bg-amber-50 rounded-lg p-2 border border-amber-100">
                      <div className="col-span-6 text-amber-600 font-bold uppercase mb-0.5">📦 पेटी (Peti)</div>
                      {([
                        ['qtyBP', 'rateBP', 'बोतल पेटी'],
                        ['qtyHP', 'rateHP', 'अधा पेटी'],
                        ['qtyQP', 'rateQP', 'पव्वा पेटी']
                      ] as const).map(([qF, rF, lbl]) => (
                        <React.Fragment key={qF}>
                          <div className="col-span-2">
                            <p className="text-[8px] text-amber-500 mb-0.5">{lbl}</p>
                            <input type="number" min="0" value={(item as any)[qF] || ''}
                              onChange={e => handleItemChange(item.productId, qF, e.target.value)}
                              className="w-full border border-amber-200 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-amber-400" placeholder="0" />
                          </div>
                          <div className="col-span-2">
                            <p className="text-[8px] text-amber-500 mb-0.5">दर ₹/पेटी</p>
                            <input type="number" min="0" value={(item as any)[rF] || ''}
                              onChange={e => handleItemChange(item.productId, rF, e.target.value)}
                              className="w-full border border-amber-300 rounded px-1.5 py-1 text-[10px] text-center focus:outline-none focus:border-amber-500 bg-white" placeholder="0" />
                          </div>
                          <div className="col-span-2 flex items-end pb-1">
                            <span className="text-[9px] text-amber-600 font-mono font-bold">= ₹{(((item as any)[qF]||0)*((item as any)[rF]||0)).toLocaleString()}</span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Total */}
          {tempItems.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-600 uppercase">कुल ट्रांसफर राशि</span>
                <span className="text-base font-black text-rose-600 font-mono">₹{formTotal.toLocaleString()}</span>
              </div>
            </div>
          )}

          {/* Save/Cancel */}
          <div className="flex gap-2">
            {editingTransferId && (
              <button type="button" onClick={handleCancelEdit}
                className="flex-1 border border-slate-200 text-slate-600 text-sm font-bold py-2 rounded-lg hover:bg-slate-50">
                <X className="w-4 h-4 inline mr-1" /> रद्द
              </button>
            )}
            <button type="button" onClick={handleSaveTransfer} disabled={isSaving}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
              {editingTransferId ? <Save className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              {isSaving ? 'भेज रहे हैं...' : (editingTransferId ? 'अपडेट करें' : 'ट्रांसफर भेजें')}
            </button>
          </div>

          {/* How it works */}
          <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 text-[10px] text-indigo-700">
            <p className="font-bold mb-1">💡 यह कैसे काम करता है?</p>
            <ul className="space-y-0.5">
              <li>• Transfer save होने पर <strong>इस दुकान के पर्चे में भेजान</strong> auto-update होगा</li>
              <li>• <strong>पाने वाली दुकान के पर्चे में आमद</strong> automatically जुड़ेगी</li>
              <li>• अगर उस दिन का पर्चा अभी नहीं बना — <strong>जब बनेगा, entry अपने-आप आ जाएगी</strong></li>
              <li>• Bottle, Aadha, Pavva — loose aur peti dono support hai</li>
            </ul>
          </div>
        </div>

        {/* ══════ RIGHT: HISTORY ══════ */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-500" />
            <span className="font-extrabold text-sm text-slate-700 uppercase tracking-wider">
              ट्रांसफर इतिहास ({transfers.length})
            </span>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-slate-400 text-sm">लोड हो रहा है...</div>
          ) : transfers.length === 0 ? (
            <div className="py-16 text-center">
              <Package className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">अभी कोई ट्रांसफर नहीं है।</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sortedDates.map(d => {
                const dayTransfers = grouped[d];
                const dayTotal = dayTransfers.reduce((s: number, t: any) => s + (t.totalAmount || 0), 0);
                const isExpanded = expandedDates.has(d);
                return (
                  <div key={d}>
                    {/* Date header */}
                    <button
                      onClick={() => toggleDate(d)}
                      className="w-full flex items-center justify-between px-5 py-3 bg-indigo-50/60 hover:bg-indigo-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-extrabold text-indigo-700 uppercase tracking-wider">📅 {d}</span>
                        <span className="text-[10px] bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded font-bold">
                          {dayTransfers.length} transfer{dayTransfers.length > 1 ? 's' : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-black text-rose-600 font-mono">₹{dayTotal.toLocaleString()}</span>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </div>
                    </button>

                    {/* Expanded transfers */}
                    {isExpanded && dayTransfers.map((t: any) => (
                      <div key={t.id} className="px-5 py-4 border-t border-slate-100 bg-white">
                        {/* Transfer header */}
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-500">From:</span>
                              <span className="text-xs font-extrabold text-indigo-700">{t.fromShopName || t.fromShopId}</span>
                              <ArrowRightLeft className="w-3 h-3 text-slate-300" />
                              <span className="text-xs font-bold text-slate-500">To:</span>
                              <span className="text-xs font-extrabold text-emerald-700">{t.toShopName || t.toShopId}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">{(t.items || []).length} उत्पाद</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="text-[10px] text-slate-400">कुल</p>
                              <p className="font-black text-rose-600 font-mono">₹{(t.totalAmount || 0).toLocaleString()}</p>
                            </div>
                            <div className="flex gap-1">
                              <button onClick={() => handleEdit(t)}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => handleDelete(t.id)}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Smart items breakdown */}
                        {(t.items || []).length > 0 && (
                          <div className="border border-slate-100 rounded-lg overflow-hidden">
                            <div className="bg-slate-50 px-3 py-1.5 border-b border-slate-100">
                              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">माल का ब्यौरा (जो भेजा वही दिखेगा)</p>
                            </div>
                            {(t.items || []).map((item: any) => renderSmartItemRow(item))}
                          </div>
                        )}

                        {/* Parcha status badges */}
                        <div className="mt-2 flex flex-wrap gap-2">
                          {t.fromParchaUpdated !== undefined && (
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              t.fromParchaUpdated
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}>
                              {t.fromParchaUpdated ? '✓ भेजान पर्चे में जुड़ा' : '⏳ पर्चा बनने पर भेजान जुड़ेगा'}
                            </span>
                          )}
                          {t.toParchaUpdated !== undefined && (
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              t.toParchaUpdated
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}>
                              {t.toParchaUpdated ? '✓ आमद पर्चे में जुड़ी' : '⏳ पर्चा बनने पर आमद जुड़ेगी'}
                            </span>
                          )}
                        </div>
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
