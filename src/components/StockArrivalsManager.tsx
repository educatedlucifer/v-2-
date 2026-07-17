import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, Save, X, Truck, Package, Calendar, Filter, RefreshCw, FileText, ClipboardList } from 'lucide-react';
import { format } from 'date-fns';

interface StockArrivalsManagerProps {
  token: string | null;
  shopId?: string;
  products: any[];
  readOnly?: boolean;
}

export default function StockArrivalsManager({ token, shopId, products, readOnly = false }: StockArrivalsManagerProps) {
  const [arrivals, setArrivals] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [arrivalDate, setArrivalDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));    // Actual arrival date (auto)
  const [billDate, setBillDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));          // Govt bill date (manual)
  const [parchaDate, setParchaDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));      // Which parcha to update
  const [arrivalDetails, setArrivalDetails] = useState<string>('');
  const [tempArrivals, setTempArrivals] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<any>(null);

  // Filter state
  const [filterFrom, setFilterFrom] = useState<string>('');
  const [filterTo, setFilterTo] = useState<string>('');
  const [filterProductId, setFilterProductId] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  const loadArrivals = async () => {
    setIsLoading(true);
    try {
      let url = '/api/parchas/stock-arrivals/list';
      const params = new URLSearchParams();
      if (shopId) params.set('shopId', shopId);
      if (filterFrom) params.set('from', filterFrom);
      if (filterTo) params.set('to', filterTo);
      if (filterProductId) params.set('productId', filterProductId);
      const qs = params.toString();
      if (qs) url += '?' + qs;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setArrivals(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadArrivals();
  }, [shopId]);

  const handleAddProduct = () => {
    if (!selectedProductId) return;
    if (tempArrivals.some(a => a.productId === selectedProductId)) return;
    const prod = products.find(p => p.id === selectedProductId);
    if (!prod) return;
    setTempArrivals(prev => [...prev, {
      productId: selectedProductId,
      name: prod.name,
      category: prod.category,
      qtyB: 0, qtyH: 0, qtyQ: 0
    }]);
    setSelectedProductId('');
  };

  const handleTempQtyChange = (productId: string, field: 'qtyB' | 'qtyH' | 'qtyQ', val: string) => {
    const num = Math.max(0, Number(val) || 0);
    setTempArrivals(prev => prev.map(a => a.productId === productId ? { ...a, [field]: num } : a));
  };

  const handleRemoveFromTemp = (productId: string) => {
    setTempArrivals(prev => prev.filter(a => a.productId !== productId));
  };

  // Auto-update parcha amadB/H/Q after saving arrivals
  const updateParchaAmad = async (savedArrivals: { productId: string; qtyB: number; qtyH: number; qtyQ: number }[]) => {
    if (!parchaDate) return;
    try {
      // 1. Find parcha for this shopId + parchaDate
      const checkRes = await fetch(
        `/api/parchas/check-duplicate?shopId=${shopId}&date=${parchaDate}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!checkRes.ok) return;
      const checkData = await checkRes.json();
      if (!checkData.exists || !checkData.parchaId) {
        // Parcha doesn't exist yet — nothing to update, that's OK
        return;
      }
      const parchaId = checkData.parchaId;

      // 2. Fetch full parcha data
      const parchaRes = await fetch(`/api/parchas/${parchaId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!parchaRes.ok) return;
      const parchaData = await parchaRes.json();

      // 3. Update amadB/H/Q for matching productIds
      const updatedItems = (parchaData.items || []).map((item: any) => {
        const arrival = savedArrivals.find(a => a.productId === item.productId);
        if (!arrival) return item;
        return {
          ...item,
          amadB: (item.amadB || 0) + arrival.qtyB,
          amadH: (item.amadH || 0) + arrival.qtyH,
          amadQ: (item.amadQ || 0) + arrival.qtyQ,
        };
      });

      // 4. Save updated parcha
      await fetch(`/api/parchas/${parchaId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...parchaData, items: updatedItems })
      });
    } catch (err) {
      console.error('Failed to auto-update parcha amad:', err);
    }
  };

  const handleSaveArrivals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tempArrivals.length === 0) { alert('पहले उत्पाद जोड़ें।'); return; }
    const hasQty = tempArrivals.some(a => a.qtyB > 0 || a.qtyH > 0 || a.qtyQ > 0);
    if (!hasQty) { alert('कम से कम एक उत्पाद की मात्रा दर्ज करें।'); return; }

    setIsSaving(true);
    try {
      const toSave = tempArrivals.filter(a => a.qtyB > 0 || a.qtyH > 0 || a.qtyQ > 0);
      const promises = toSave.map(arr =>
        fetch('/api/parchas/stock-arrivals/new', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            date: arrivalDate,
            billDate,
            parchaDate,
            productId: arr.productId,
            qtyB: arr.qtyB, qtyH: arr.qtyH, qtyQ: arr.qtyQ,
            receiptDetails: arrivalDetails,
            shopId
          })
        })
      );

      const responses = await Promise.all(promises);
      const failed = responses.filter(r => !r.ok);
      if (failed.length === 0) {
        // Auto-update parcha amad fields
        await updateParchaAmad(toSave.map(a => ({ productId: a.productId, qtyB: a.qtyB, qtyH: a.qtyH, qtyQ: a.qtyQ })));
        setTempArrivals([]);
        setArrivalDetails('');
        loadArrivals();
        alert(`माल आमद सफलतापूर्वक दर्ज किया गया!${parchaDate ? `\n${parchaDate} के पर्चे में आमद अपडेट हो गई।` : ''}`);
      } else {
        alert(`${failed.length} रिकॉर्ड सहेजने में विफल।`);
      }
    } catch (err) {
      console.error(err);
      alert('Error saving arrivals');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartEdit = (arr: any) => {
    setEditingId(arr.id);
    setEditForm({
      date: arr.date,
      billDate: arr.billDate || arr.date,
      qtyB: arr.qtyB || 0, qtyH: arr.qtyH || 0, qtyQ: arr.qtyQ || 0,
      receiptDetails: arr.receiptDetails || ''
    });
  };

  const handleCancelEdit = () => { setEditingId(null); setEditForm(null); };

  const handleSaveEdit = async (id: string) => {
    if (!editForm) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/parchas/stock-arrivals/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(editForm)
      });
      if (res.ok) { setEditingId(null); setEditForm(null); loadArrivals(); }
      else alert('अपडेट करने में विफल।');
    } catch (err) { console.error(err); }
    finally { setIsSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('क्या आप सचमुच इस माल आमद विवरण को हटाना चाहते हैं?')) return;
    try {
      const res = await fetch(`/api/parchas/stock-arrivals/${id}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) loadArrivals();
      else alert('हटाने में विफल।');
    } catch (err) { console.error(err); }
  };

  // Summary stats
  const totalByProduct: Record<string, { name: string; category: string; totalB: number; totalH: number; totalQ: number }> = {};
  arrivals.forEach(arr => {
    const prod = products.find(p => p.id === arr.productId);
    if (!totalByProduct[arr.productId]) {
      totalByProduct[arr.productId] = { name: prod?.name || 'Unknown', category: prod?.category || 'N/A', totalB: 0, totalH: 0, totalQ: 0 };
    }
    totalByProduct[arr.productId].totalB += arr.qtyB || 0;
    totalByProduct[arr.productId].totalH += arr.qtyH || 0;
    totalByProduct[arr.productId].totalQ += arr.qtyQ || 0;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-100 p-2 rounded-lg"><Truck className="w-5 h-5 text-indigo-600" /></div>
          <div>
            <h2 className="text-base font-black text-slate-900 uppercase tracking-tight">माल आमद प्रबंधन</h2>
            <p className="text-[11px] text-slate-400 font-mono">Stock Arrivals Management</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
              showFilters ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          ><Filter className="w-3.5 h-3.5" /> फ़िल्टर</button>
          <button
            onClick={loadArrivals}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
          ><RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> ताज़ा करें</button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-1">से दिनांक (From)</label>
            <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)}
              className="w-full border border-indigo-200 rounded-lg px-3 py-1.5 text-xs outline-none bg-white focus:border-indigo-500" />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-1">तक दिनांक (To)</label>
            <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)}
              className="w-full border border-indigo-200 rounded-lg px-3 py-1.5 text-xs outline-none bg-white focus:border-indigo-500" />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-1">उत्पाद (Product)</label>
            <select value={filterProductId} onChange={e => setFilterProductId(e.target.value)}
              className="w-full border border-indigo-200 rounded-lg px-3 py-1.5 text-xs outline-none bg-white focus:border-indigo-500">
              <option value="">सभी उत्पाद (All Products)</option>
              {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.category})</option>)}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button onClick={loadArrivals}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-1.5 rounded-lg text-xs transition-colors">खोजें</button>
            <button onClick={() => { setFilterFrom(''); setFilterTo(''); setFilterProductId(''); }}
              className="flex-1 border border-indigo-200 text-indigo-600 hover:bg-white font-bold py-1.5 rounded-lg text-xs transition-colors">साफ करें</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Entry Form */}
        {!readOnly && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-2 uppercase tracking-wide flex items-center gap-2">
              <Package className="w-4 h-4 text-indigo-600" /> नई माल आमद प्रविष्टि
            </h3>
            <form onSubmit={handleSaveArrivals} className="space-y-3 text-xs font-semibold">

              {/* DATE 1: Actual arrival date (auto filled = today) */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <Truck className="w-3 h-3 text-indigo-400" />
                  आगमन दिनांक — मaal कब आया
                  <span className="ml-auto bg-indigo-100 text-indigo-600 text-[9px] font-bold px-1.5 py-0.5 rounded">AUTO</span>
                </label>
                <input
                  type="date" required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none bg-white focus:border-indigo-500"
                  value={arrivalDate}
                  onChange={e => setArrivalDate(e.target.value)}
                />
                <p className="text-[9px] text-slate-400">आज की तारीख अपने-आप आ जाती है, ज़रूरत पड़ने पर बदलें।</p>
              </div>

              {/* DATE 2: Govt Bill date (manual) */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                <label className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600 uppercase tracking-wider">
                  <FileText className="w-3 h-3" />
                  सरकारी बिल दिनांक — Govt Bill Date
                </label>
                <input
                  type="date" required
                  className="w-full border border-amber-200 rounded-lg px-3 py-2 outline-none bg-white focus:border-amber-400"
                  value={billDate}
                  onChange={e => setBillDate(e.target.value)}
                />
                <p className="text-[9px] text-amber-500">डिपो / सरकारी रसीद पर जो तारीख है वो दर्ज करें।</p>
              </div>

              {/* DATE 3: Parcha date (which parcha to update amad in) */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 space-y-1">
                <label className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                  <ClipboardList className="w-3 h-3" />
                  पर्चा दिनांक — किस पर्चे में आमद दर्ज हो?
                </label>
                <input
                  type="date" required
                  className="w-full border border-emerald-200 rounded-lg px-3 py-2 outline-none bg-white focus:border-emerald-400"
                  value={parchaDate}
                  onChange={e => setParchaDate(e.target.value)}
                />
                <p className="text-[9px] text-emerald-600">इस तारीख के पर्चे में आमद (Amad) स्वचालित रूप से जुड़ जाएगी।</p>
              </div>

              {/* Product selection */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">उत्पाद जोड़ें (Add Product)</label>
                <div className="flex gap-2 items-center">
                  <select
                    className="flex-1 border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50 focus:bg-white text-xs outline-none focus:border-indigo-500"
                    value={selectedProductId}
                    onChange={e => setSelectedProductId(e.target.value)}
                  >
                    <option value="">उत्पाद चुनें...</option>
                    {products.filter(p => !tempArrivals.some(a => a.productId === p.id)).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
                    ))}
                  </select>
                  <button type="button" onClick={handleAddProduct}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded text-xs flex items-center gap-1 transition-colors">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Products Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-[10px] text-center border-collapse">
                  <thead className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                    <tr>
                      <th className="p-2 text-left">उत्पाद</th>
                      <th className="p-2">बो. (B)</th>
                      <th className="p-2">अ. (H)</th>
                      <th className="p-2">प. (Q)</th>
                      <th className="p-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tempArrivals.map(arr => {
                      const isDesi = arr.category === 'Desi' || arr.category === 'DesiPrint';
                      return (
                        <tr key={arr.productId} className="hover:bg-slate-50">
                          <td className="p-2 text-left font-bold text-slate-700 truncate max-w-[90px]">{arr.name}</td>
                          <td className="p-1">
                            <input type="number" value={arr.qtyB || ''}
                              onChange={e => handleTempQtyChange(arr.productId, 'qtyB', e.target.value)}
                              className="w-10 border border-slate-200 rounded text-center py-0.5 text-[9px]" placeholder="0" />
                          </td>
                          <td className="p-1">
                            {!isDesi ? (
                              <input type="number" value={arr.qtyH || ''}
                                onChange={e => handleTempQtyChange(arr.productId, 'qtyH', e.target.value)}
                                className="w-10 border border-slate-200 rounded text-center py-0.5 text-[9px]" placeholder="0" />
                            ) : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="p-1">
                            <input type="number" value={arr.qtyQ || ''}
                              onChange={e => handleTempQtyChange(arr.productId, 'qtyQ', e.target.value)}
                              className="w-10 border border-slate-200 rounded text-center py-0.5 text-[9px]" placeholder="0" />
                          </td>
                          <td className="p-2">
                            <button type="button" onClick={() => handleRemoveFromTemp(arr.productId)}
                              className="text-rose-500 hover:text-rose-700 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {tempArrivals.length === 0 && (
                      <tr><td colSpan={5} className="p-4 text-center text-slate-400 italic">ऊपर से उत्पाद जोड़ें</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">रसीद / चालान ब्यौरा</label>
                <textarea rows={2}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none bg-slate-50 focus:bg-white focus:border-indigo-500 text-xs"
                  placeholder="invoice number, depot details..."
                  value={arrivalDetails}
                  onChange={e => setArrivalDetails(e.target.value)}
                />
              </div>

              <button type="submit" disabled={isSaving}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" />
                {isSaving ? 'सहेजा जा रहा है...' : 'माल आमद दर्ज करें (Save Arrival)'}
              </button>
            </form>
          </div>
        )}

        {/* Right: History List */}
        <div className={`bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col ${readOnly ? 'lg:col-span-3' : 'lg:col-span-2'}`}>
          <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-3">
            <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide">माल आमद इतिहास ({arrivals.length} रिकॉर्ड)</h3>
            <span className="bg-indigo-50 text-indigo-700 text-[9px] font-bold px-2 py-0.5 rounded-full">
              कुल: {arrivals.reduce((s, a) => s + (a.qtyB || 0), 0)}बो. / {arrivals.reduce((s, a) => s + (a.qtyH || 0), 0)}अ. / {arrivals.reduce((s, a) => s + (a.qtyQ || 0), 0)}प.
            </span>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-center border-collapse text-[11px] font-sans">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-extrabold border-b border-slate-200">
                <tr>
                  <th className="px-2 py-2.5 text-left">आगमन</th>
                  <th className="px-2 py-2.5 text-left">बिल</th>
                  <th className="px-2 py-2.5 text-left">पर्चा</th>
                  <th className="px-2 py-2.5 text-left">उत्पाद</th>
                  <th className="px-2 py-2.5">श्रेणी</th>
                  <th className="px-2 py-2.5">बो.</th>
                  <th className="px-2 py-2.5">अ.</th>
                  <th className="px-2 py-2.5">प.</th>
                  <th className="px-2 py-2.5 text-left">विवरण</th>
                  {!readOnly && <th className="px-2 py-2.5">कार्रवाई</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {arrivals.map(arr => {
                  const prod = products.find(p => p.id === arr.productId);
                  const isDesi = prod?.category === 'Desi' || prod?.category === 'DesiPrint';
                  const isEditing = editingId === arr.id;

                  if (isEditing && editForm) {
                    return (
                      <tr key={arr.id} className="bg-indigo-50/30">
                        <td className="px-2 py-1.5">
                          <input type="date" value={editForm.date}
                            onChange={e => setEditForm({ ...editForm, date: e.target.value })}
                            className="w-26 border border-indigo-300 rounded px-1.5 py-1 text-xs outline-none focus:border-indigo-500" />
                        </td>
                        <td className="px-2 py-1.5">
                          <input type="date" value={editForm.billDate || ''}
                            onChange={e => setEditForm({ ...editForm, billDate: e.target.value })}
                            className="w-26 border border-amber-300 rounded px-1.5 py-1 text-xs outline-none focus:border-amber-400" />
                        </td>
                        <td className="px-2 py-1.5 text-slate-400 font-mono text-[10px]">{arr.parchaDate || '—'}</td>
                        <td className="px-2 py-1.5 text-left font-bold text-slate-800">{prod?.name || 'Unknown'}</td>
                        <td className="px-2 py-1.5 text-indigo-600 font-bold">{prod?.category || 'N/A'}</td>
                        <td className="px-2 py-1.5">
                          <input type="number" value={editForm.qtyB || ''}
                            onChange={e => setEditForm({ ...editForm, qtyB: Number(e.target.value) || 0 })}
                            className="w-12 border border-indigo-300 rounded text-center py-1 text-xs outline-none" placeholder="0" />
                        </td>
                        <td className="px-2 py-1.5">
                          {!isDesi ? (
                            <input type="number" value={editForm.qtyH || ''}
                              onChange={e => setEditForm({ ...editForm, qtyH: Number(e.target.value) || 0 })}
                              className="w-12 border border-indigo-300 rounded text-center py-1 text-xs outline-none" placeholder="0" />
                          ) : <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-2 py-1.5">
                          <input type="number" value={editForm.qtyQ || ''}
                            onChange={e => setEditForm({ ...editForm, qtyQ: Number(e.target.value) || 0 })}
                            className="w-12 border border-indigo-300 rounded text-center py-1 text-xs outline-none" placeholder="0" />
                        </td>
                        <td className="px-2 py-1.5">
                          <input type="text" value={editForm.receiptDetails || ''}
                            onChange={e => setEditForm({ ...editForm, receiptDetails: e.target.value })}
                            className="w-24 border border-indigo-300 rounded px-1.5 py-1 text-xs outline-none" placeholder="विवरण..." />
                        </td>
                        <td className="px-2 py-1.5">
                          <div className="flex gap-1 justify-center">
                            <button onClick={() => handleSaveEdit(arr.id)} disabled={isSaving}
                              className="text-emerald-600 hover:text-emerald-800 p-1 hover:bg-emerald-50 rounded" title="सहेजें">
                              <Save className="w-4 h-4" />
                            </button>
                            <button onClick={handleCancelEdit}
                              className="text-slate-400 hover:text-slate-700 p-1 hover:bg-slate-50 rounded" title="रद्द">
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={arr.id} className="hover:bg-slate-50/50">
                      <td className="px-2 py-2.5 text-left font-mono font-bold text-slate-600">{arr.date}</td>
                      <td className="px-2 py-2.5 text-left font-mono text-amber-600 font-bold">{arr.billDate || '—'}</td>
                      <td className="px-2 py-2.5 text-left font-mono text-emerald-600 font-bold">{arr.parchaDate || '—'}</td>
                      <td className="px-2 py-2.5 text-left font-bold text-slate-800">{prod?.name || 'Unknown'}</td>
                      <td className="px-2 py-2.5 font-bold text-indigo-600">{prod?.category || 'N/A'}</td>
                      <td className="px-2 py-2.5 font-bold font-mono">{arr.qtyB > 0 ? arr.qtyB : '—'}</td>
                      <td className="px-2 py-2.5 font-bold font-mono">{isDesi ? '—' : (arr.qtyH > 0 ? arr.qtyH : '—')}</td>
                      <td className="px-2 py-2.5 font-bold font-mono">{arr.qtyQ > 0 ? arr.qtyQ : '—'}</td>
                      <td className="px-2 py-2.5 text-left text-slate-500 max-w-[100px] truncate" title={arr.receiptDetails}>{arr.receiptDetails || '—'}</td>
                      {!readOnly && (
                        <td className="px-2 py-2.5">
                          <div className="flex gap-1 justify-center">
                            <button onClick={() => handleStartEdit(arr)}
                              className="text-indigo-600 hover:text-indigo-800 p-1 hover:bg-indigo-50 rounded" title="संपादन">
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleDelete(arr.id)}
                              className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded" title="हटाएं">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {arrivals.length === 0 && (
                  <tr><td colSpan={readOnly ? 9 : 10} className="py-16 text-center text-slate-400 italic">कोई माल आमद रिकॉर्ड नहीं मिला।</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Summary by Product */}
      {arrivals.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-2 mb-4 uppercase tracking-wide flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" /> उत्पाद-वार सारांश
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] border-collapse">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-extrabold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-left">उत्पाद नाम</th>
                  <th className="px-3 py-2">श्रेणी</th>
                  <th className="px-3 py-2 text-right">कुल बोतल (B)</th>
                  <th className="px-3 py-2 text-right">कुल अद्धा (H)</th>
                  <th className="px-3 py-2 text-right">कुल पव्वा (Q)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.values(totalByProduct).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)).map(row => (
                  <tr key={row.name} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-bold text-slate-800">{row.name}</td>
                    <td className="px-3 py-2 text-center text-indigo-600 font-bold">{row.category}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">{row.totalB > 0 ? row.totalB : '—'}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">{row.totalH > 0 ? row.totalH : '—'}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">{row.totalQ > 0 ? row.totalQ : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
