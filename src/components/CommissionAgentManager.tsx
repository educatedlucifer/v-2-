import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import {
  Plus, Edit2, Trash2, Save, X, Users, AlertCircle,
  BookOpen, ArrowDownCircle, ArrowUpCircle, ChevronDown, ChevronUp, IndianRupee
} from 'lucide-react';

interface CommissionAgentManagerProps {
  token: string | null;
  shopId: string | undefined;
}

export default function CommissionAgentManager({ token, shopId }: CommissionAgentManagerProps) {
  const [agents, setAgents] = useState<any[]>([]);
  const [agentBalances, setAgentBalances] = useState<{ [id: string]: number }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form state
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formOpeningBalance, setFormOpeningBalance] = useState<number>(0);

  // Khatabook history state
  const [openHistoryAgentId, setOpenHistoryAgentId] = useState<string | null>(null);
  const [historyData, setHistoryData] = useState<any>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Direct Payment (Jamaa) state
  const [showJamaaForm, setShowJamaaForm] = useState<string | null>(null);
  const [jamaaAmount, setJamaaAmount] = useState<number>(0);
  const [jamaaDate, setJamaaDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [jamaaNote, setJamaaNote] = useState('');
  const [isSavingJamaa, setIsSavingJamaa] = useState(false);

  const loadAgents = async () => {
    if (!shopId) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/parchas/commission/agents?shopId=${shopId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAgents(data);
        loadAllBalances(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadAllBalances = async (agentList: any[]) => {
    const balMap: { [id: string]: number } = {};
    await Promise.all(
      agentList.map(async (a) => {
        try {
          const r = await fetch(`/api/parchas/commission/current-balance/${a.id}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (r.ok) {
            const d = await r.json();
            balMap[a.id] = d.currentBalance ?? 0;
          }
        } catch { balMap[a.id] = 0; }
      })
    );
    setAgentBalances(balMap);
  };

  useEffect(() => { loadAgents(); }, [shopId]);

  const resetForm = () => {
    setFormName(''); setFormPhone(''); setFormOpeningBalance(0);
    setEditingId(null); setShowAddForm(false); setErrorMsg('');
  };

  const handleStartEdit = (agent: any) => {
    setEditingId(agent.id); setFormName(agent.name);
    setFormPhone(agent.phone || '');
    setFormOpeningBalance(agent.openingBalance || 0);
    setShowAddForm(false); setErrorMsg('');
  };

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) { setErrorMsg('नाम आवश्यक है'); return; }
    setIsLoading(true); setErrorMsg('');
    try {
      const res = await fetch('/api/parchas/commission/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: formName, phone: formPhone, shopId, openingBalance: formOpeningBalance })
      });
      if (!res.ok) throw new Error('Failed to create agent');
      setSuccessMsg(`${formName} को सफलतापूर्वक जोड़ा गया!`);
      setTimeout(() => setSuccessMsg(''), 3000);
      resetForm(); loadAgents();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally { setIsLoading(false); }
  };

  const handleSaveEdit = async () => {
    if (!editingId || !formName.trim()) { setErrorMsg('नाम आवश्यक है'); return; }
    setIsLoading(true); setErrorMsg('');
    try {
      const res = await fetch(`/api/parchas/commission/agents/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: formName, phone: formPhone, openingBalance: formOpeningBalance })
      });
      if (!res.ok) throw new Error('Failed to update agent');
      setSuccessMsg('एजेंट अपडेट हो गया!');
      setTimeout(() => setSuccessMsg(''), 3000);
      resetForm(); loadAgents();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally { setIsLoading(false); }
  };

  const handleDelete = async (agentId: string, agentName: string) => {
    if (!window.confirm(`क्या आप "${agentName}" को हटाना चाहते हैं? उनकी सभी दरें और भुगतान भी हट जाएंगे।`)) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/parchas/commission/agents/${agentId}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete');
      setSuccessMsg(`${agentName} हटा दिया गया।`);
      setTimeout(() => setSuccessMsg(''), 3000);
      loadAgents();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally { setIsLoading(false); }
  };

  const handleOpenHistory = async (agentId: string) => {
    if (openHistoryAgentId === agentId) {
      setOpenHistoryAgentId(null); setHistoryData(null); return;
    }
    setOpenHistoryAgentId(agentId);
    setHistoryLoading(true);
    setHistoryData(null);
    try {
      const r = await fetch(`/api/parchas/commission/history/${agentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (r.ok) setHistoryData(await r.json());
    } catch { /* silent */ }
    setHistoryLoading(false);
  };

  const handleSaveJamaa = async (agentId: string) => {
    if (!jamaaAmount || jamaaAmount <= 0) { alert('राशि दर्ज करें'); return; }
    if (!jamaaDate) { alert('तारीख दर्ज करें'); return; }
    setIsSavingJamaa(true);
    try {
      const res = await fetch('/api/parchas/commission/direct-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ agentId, amount: jamaaAmount, date: jamaaDate, note: jamaaNote, shopId })
      });
      if (!res.ok) throw new Error('Failed');
      setSuccessMsg('जमा राशि सफलतापूर्वक दर्ज हो गई!');
      setTimeout(() => setSuccessMsg(''), 3000);
      setShowJamaaForm(null); setJamaaAmount(0); setJamaaNote('');
      setJamaaDate(format(new Date(), 'yyyy-MM-dd'));
      loadAgents();
      if (openHistoryAgentId === agentId) handleOpenHistory(agentId);
    } catch {
      alert('जमा दर्ज करने में विफल');
    } finally { setIsSavingJamaa(false); }
  };

  const handleDeletePayment = async (paymentId: string, agentId: string) => {
    if (!window.confirm('क्या यह जमा प्रविष्टि हटाएं?')) return;
    await fetch(`/api/parchas/commission/direct-payment/${paymentId}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
    });
    handleOpenHistory(agentId);
    loadAllBalances(agents);
  };

  // ✅ Peti rate calculator — category-wise
  // Bottle peti = 12 bottles, Adha peti = 24 halves, Pavva peti = 48 quarters
  const getPetiDisplay = (item: any) => {
    const qtyP = item.qtyP || 0;
    if (qtyP === 0) return null;
    const rateP = item.rateP || (item.rateB ? item.rateB * 12 : 0);
    return { qtyP, rateP };
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-sm font-black uppercase text-slate-400 tracking-widest">Commission Agent Management</h2>
          <p className="text-xs text-slate-500 mt-1">कमीशन एजेंट खाता बही — जोड़ें, जमा दर्ज करें, पूरा इतिहास देखें</p>
        </div>
        {!showAddForm && !editingId && (
          <button onClick={() => { resetForm(); setShowAddForm(true); }}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm hover:bg-indigo-700 transition-colors flex items-center gap-2">
            <Plus className="w-4 h-4" /> नया एजेंट जोड़ें
          </button>
        )}
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-lg text-sm font-bold">✓ {successMsg}</div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> {errorMsg}
        </div>
      )}

      {/* Add New Agent Form */}
      {showAddForm && (
        <div className="bg-white border border-indigo-200 rounded-xl p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4 uppercase tracking-widest flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" /> नया कमीशन एजेंट
          </h3>
          <form onSubmit={handleSaveNew} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">नाम *</label>
                <input required value={formName} onChange={e => setFormName(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" placeholder="एजेंट का नाम" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">फ़ोन नंबर</label>
                <input value={formPhone} onChange={e => setFormPhone(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" placeholder="मोबाइल नंबर" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">पुराना बकाया (Opening Balance) ₹</label>
                <input type="number" min="0" value={formOpeningBalance || ''}
                  onChange={e => setFormOpeningBalance(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 font-mono" placeholder="0" />
                <p className="text-[10px] text-slate-400 mt-1">पुराना हिसाब जो system में नहीं है</p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
              <button type="button" onClick={resetForm} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg hover:bg-slate-50">
                <X className="w-4 h-4 inline mr-1" /> रद्द
              </button>
              <button type="submit" disabled={isLoading} className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700 shadow-sm disabled:opacity-50">
                <Save className="w-4 h-4 inline mr-1" /> {isLoading ? 'सहेज रहे हैं...' : 'सहेजें'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Agents Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-500" />
          <span className="font-extrabold text-sm text-slate-700 uppercase tracking-wider">एजेंट सूची ({agents.length})</span>
        </div>

        {isLoading && agents.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">लोड हो रहा है...</div>
        ) : agents.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="w-10 h-10 text-slate-200 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">अभी कोई एजेंट नहीं है।</p>
          </div>
        ) : (
          <div>
            {agents.map(agent => (
              <div key={agent.id} className="border-b border-slate-100 last:border-0">

                {/* Agent Row */}
                <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 transition-colors ${
                  editingId === agent.id ? 'bg-indigo-50/40' : ''
                }`}>
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-bold text-slate-900">{agent.name}</p>
                    <p className="text-[10px] text-slate-400">{agent.phone || '—'} | Opening: ₹{(agent.openingBalance || 0).toLocaleString()}</p>
                  </div>

                  {/* Balance chips */}
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-[10px] text-slate-400 uppercase tracking-widest">वर्तमान बकाया</span>
                    <span className={`font-black font-mono text-lg ${
                      (agentBalances[agent.id] ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}>
                      ₹{(agentBalances[agent.id] ?? 0).toLocaleString()}
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => {
                        setShowJamaaForm(showJamaaForm === agent.id ? null : agent.id);
                        setJamaaAmount(0); setJamaaNote('');
                        setJamaaDate(format(new Date(), 'yyyy-MM-dd'));
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors"
                    >
                      <ArrowDownCircle className="w-3.5 h-3.5" /> जमा करें
                    </button>

                    <button
                      onClick={() => handleOpenHistory(agent.id)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg border border-indigo-200 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      खाता बही
                      {openHistoryAgentId === agent.id
                        ? <ChevronUp className="w-3 h-3" />
                        : <ChevronDown className="w-3 h-3" />}
                    </button>

                    <button onClick={() => handleStartEdit(agent)}
                      className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Edit">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(agent.id, agent.name)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Inline Edit Row */}
                {editingId === agent.id && (
                  <div className="bg-indigo-50/30 px-5 py-4 border-t border-indigo-100">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">नाम *</label>
                        <input value={formName} onChange={e => setFormName(e.target.value)}
                          className="w-full border border-indigo-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">फ़ोन</label>
                        <input value={formPhone} onChange={e => setFormPhone(e.target.value)}
                          className="w-full border border-indigo-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">पुराना बकाया ₹</label>
                        <input type="number" min="0" value={formOpeningBalance || ''}
                          onChange={e => setFormOpeningBalance(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full border border-indigo-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 font-mono" placeholder="0" />
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 mt-3">
                      <button onClick={resetForm} className="px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-bold rounded-lg hover:bg-slate-50">
                        <X className="w-3.5 h-3.5 inline mr-1" /> रद्द
                      </button>
                      <button onClick={handleSaveEdit} disabled={isLoading}
                        className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 shadow-sm disabled:opacity-50">
                        <Save className="w-3.5 h-3.5 inline mr-1" /> {isLoading ? 'सहेज रहे हैं...' : 'अपडेट करें'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Jamaa (Direct Payment) Form */}
                {showJamaaForm === agent.id && (
                  <div className="bg-emerald-50/60 border-t border-emerald-200 px-5 py-4">
                    <h4 className="text-[11px] font-extrabold text-emerald-800 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                      <ArrowDownCircle className="w-3.5 h-3.5" /> {agent.name} — जमा राशि दर्ज करें
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">तारीख *</label>
                        <input type="date" value={jamaaDate} onChange={e => setJamaaDate(e.target.value)}
                          className="w-full border border-emerald-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 bg-white" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">राशि (₹) *</label>
                        <input type="number" min="1" value={jamaaAmount || ''} onChange={e => setJamaaAmount(Number(e.target.value) || 0)}
                          className="w-full border border-emerald-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono font-bold bg-white" placeholder="0" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">नोट (वैकल्पिक)</label>
                        <input value={jamaaNote} onChange={e => setJamaaNote(e.target.value)}
                          className="w-full border border-emerald-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 bg-white" placeholder="जैसे: नकद, UPI..." />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 mt-3">
                      <button onClick={() => setShowJamaaForm(null)}
                        className="px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-bold rounded-lg hover:bg-slate-50">
                        रद्द
                      </button>
                      <button onClick={() => handleSaveJamaa(agent.id)} disabled={isSavingJamaa}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-lg shadow-sm disabled:opacity-50 flex items-center gap-1.5">
                        <Save className="w-3.5 h-3.5" /> {isSavingJamaa ? 'सहेज रहे हैं...' : 'जमा सहेजें'}
                      </button>
                    </div>
                  </div>
                )}

                {/* KHATABOOK HISTORY */}
                {openHistoryAgentId === agent.id && (
                  <div className="border-t border-slate-200 bg-slate-50/80">
                    <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-100">
                      <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-widest flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-600" /> {agent.name} — खाता बही (पूरा इतिहास)
                      </span>
                      {historyData && (
                        <span className="text-[10px] font-bold text-slate-500">
                          Opening Balance: ₹{(historyData.openingBalance || 0).toLocaleString()}
                        </span>
                      )}
                    </div>

                    {historyLoading ? (
                      <div className="py-8 text-center text-slate-400 text-xs">लोड हो रहा है...</div>
                    ) : !historyData || historyData.entries.length === 0 ? (
                      <div className="py-10 text-center text-slate-400 text-xs italic">
                        अभी कोई लेनदेन नहीं है। पर्चे में लेनदेन दर्ज करें या ऊपर जमा बटन से भुगतान जोड़ें।
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        {(() => {
                          const grouped: { [date: string]: any[] } = {};
                          historyData.entries.forEach((e: any) => {
                            const d = e.date || 'unknown';
                            if (!grouped[d]) grouped[d] = [];
                            grouped[d].push(e);
                          });
                          const sortedDates = Object.keys(grouped).sort();
                          let runningBalance = historyData.openingBalance || 0;

                          return sortedDates.map(date => {
                            const dayEntries = grouped[date];
                            return (
                              <div key={date} className="border-b border-slate-200 last:border-0">
                                {/* Date header */}
                                <div className="px-5 py-2 bg-indigo-50/60 border-b border-indigo-100 flex items-center gap-2">
                                  <span className="text-[11px] font-extrabold text-indigo-700 uppercase tracking-wider">
                                    📅 {date}
                                  </span>
                                </div>

                                {dayEntries.map((entry: any) => {
                                  if (entry.entryType === 'parcha_tx') {
                                    runningBalance = entry.remainingBalance;
                                    // Check if any item has peti qty
                                    const hasPeti = entry.items?.some((it: any) => (it.qtyP || 0) > 0);
                                    return (
                                      <div key={entry.id} className="px-5 py-4 border-b border-slate-100 bg-white">
                                        {/* Parcha Transaction Header */}
                                        <div className="flex items-center justify-between mb-3">
                                          <div className="flex items-center gap-2">
                                            <ArrowUpCircle className="w-4 h-4 text-rose-500" />
                                            <span className="text-xs font-extrabold text-slate-700 uppercase">माल खरीद (पर्चा लेनदेन)</span>
                                            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono">{entry.parchaId?.slice(0, 12)}</span>
                                            {hasPeti && (
                                              <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">📦 पेटी शामिल</span>
                                            )}
                                          </div>
                                          <div className="text-right">
                                            <span className="text-[10px] text-slate-400">शेष बकाया:</span>
                                            <span className={`ml-1 font-black text-sm font-mono ${
                                              runningBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
                                            }`}>₹{runningBalance.toLocaleString()}</span>
                                          </div>
                                        </div>

                                        {/* Items Table — with Peti (P) column */}
                                        {entry.items && entry.items.length > 0 && (
                                          <div className="border border-slate-200 rounded-lg overflow-hidden mb-3">
                                            <table className="w-full text-[10px]">
                                              <thead className="bg-slate-50 border-b border-slate-200">
                                                <tr>
                                                  <th className="px-3 py-1.5 text-left font-bold text-slate-500">उत्पाद</th>
                                                  <th className="px-2 py-1.5 text-center font-bold text-slate-500">मात्रा B / H / Q</th>
                                                  {hasPeti && (
                                                    <th className="px-2 py-1.5 text-center font-bold text-amber-600 bg-amber-50">पेटी (P)</th>
                                                  )}
                                                  <th className="px-2 py-1.5 text-center font-bold text-slate-500">दर B / H / Q</th>
                                                  {hasPeti && (
                                                    <th className="px-2 py-1.5 text-center font-bold text-amber-600 bg-amber-50">पेटी दर (₹)</th>
                                                  )}
                                                  <th className="px-3 py-1.5 text-right font-bold text-slate-500">राशि</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-100">
                                                {entry.items.map((item: any, idx: number) => {
                                                  const qtyP = item.qtyP || 0;
                                                  // rateP saved in item; fallback: rateB×12
                                                  const rateP = item.rateP || ((item.rateB || 0) * 12);
                                                  return (
                                                    <tr key={idx} className="hover:bg-slate-50">
                                                      <td className="px-3 py-1.5 font-bold text-slate-800">{item.name}</td>
                                                      <td className="px-2 py-1.5 text-center font-mono text-slate-600">
                                                        {item.qtyB || 0}B / {item.qtyH || 0}H / {item.qtyQ || 0}Q
                                                      </td>
                                                      {hasPeti && (
                                                        <td className="px-2 py-1.5 text-center font-mono font-bold bg-amber-50">
                                                          {qtyP > 0 ? (
                                                            <span className="text-amber-700">{qtyP} पेटी</span>
                                                          ) : (
                                                            <span className="text-slate-300">—</span>
                                                          )}
                                                        </td>
                                                      )}
                                                      <td className="px-2 py-1.5 text-center font-mono text-slate-500 text-[9px]">
                                                        ₹{item.rateB || 0} / ₹{item.rateH || 0} / ₹{item.rateQ || 0}
                                                      </td>
                                                      {hasPeti && (
                                                        <td className="px-2 py-1.5 text-center font-mono bg-amber-50">
                                                          {qtyP > 0 ? (
                                                            <span className="text-amber-700 font-bold text-[9px]">₹{rateP.toLocaleString()}</span>
                                                          ) : (
                                                            <span className="text-slate-300">—</span>
                                                          )}
                                                        </td>
                                                      )}
                                                      <td className="px-3 py-1.5 text-right font-bold text-slate-900">₹{(item.amount || 0).toLocaleString()}</td>
                                                    </tr>
                                                  );
                                                })}
                                              </tbody>
                                            </table>
                                          </div>
                                        )}

                                        {/* Peti Summary Badge — show breakdown */}
                                        {hasPeti && (() => {
                                          const petiItems = entry.items.filter((it: any) => (it.qtyP || 0) > 0);
                                          return (
                                            <div className="mb-3 flex flex-wrap gap-2">
                                              {petiItems.map((it: any, i: number) => {
                                                const rP = it.rateP || ((it.rateB || 0) * 12);
                                                return (
                                                  <div key={i} className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-[9px] font-bold text-amber-800 flex items-center gap-1.5">
                                                    <span>📦</span>
                                                    <span>{it.name}</span>
                                                    <span className="text-amber-500">×{it.qtyP} पेटी</span>
                                                    <span className="text-amber-400">@ ₹{rP.toLocaleString()}/पेटी</span>
                                                    <span className="text-amber-700">= ₹{((it.qtyP || 0) * rP).toLocaleString()}</span>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          );
                                        })()}

                                        {/* Transaction Summary */}
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                                          <div className="bg-slate-50 rounded p-2 border border-slate-200">
                                            <p className="text-slate-400 uppercase font-bold">पिछला बकाया</p>
                                            <p className="font-black text-slate-700 font-mono">₹{(entry.previousBalance || 0).toLocaleString()}</p>
                                          </div>
                                          <div className="bg-rose-50 rounded p-2 border border-rose-100">
                                            <p className="text-rose-400 uppercase font-bold">नया माल</p>
                                            <p className="font-black text-rose-600 font-mono">₹{(entry.totalAmount || 0).toLocaleString()}</p>
                                          </div>
                                          <div className="bg-emerald-50 rounded p-2 border border-emerald-100">
                                            <p className="text-emerald-500 uppercase font-bold">जमा (पर्चा)</p>
                                            <p className="font-black text-emerald-600 font-mono">₹{(entry.amountPaid || 0).toLocaleString()}</p>
                                          </div>
                                          <div className={`rounded p-2 border ${
                                            runningBalance > 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'
                                          }`}>
                                            <p className={`uppercase font-bold ${
                                              runningBalance > 0 ? 'text-rose-400' : 'text-emerald-500'
                                            }`}>शेष</p>
                                            <p className={`font-black font-mono ${
                                              runningBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                                            }`}>₹{runningBalance.toLocaleString()}</p>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  }

                                  // Direct Payment Entry
                                  if (entry.entryType === 'direct_payment') {
                                    runningBalance = Math.max(0, runningBalance - entry.amount);
                                    return (
                                      <div key={entry.id} className="px-5 py-3 border-b border-slate-100 bg-emerald-50/40 flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-3">
                                          <ArrowDownCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                          <div>
                                            <p className="text-xs font-extrabold text-emerald-800">जमा राशि (Direct Payment)</p>
                                            {entry.note && <p className="text-[10px] text-emerald-600 italic">{entry.note}</p>}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                          <div className="text-right">
                                            <p className="text-lg font-black text-emerald-700 font-mono">- ₹{(entry.amount || 0).toLocaleString()}</p>
                                            <p className="text-[10px] text-slate-400">बाद बकाया: <span className={`font-bold ${
                                              runningBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
                                            }`}>₹{runningBalance.toLocaleString()}</span></p>
                                          </div>
                                          <button onClick={() => handleDeletePayment(entry.id, agent.id)}
                                            className="p-1 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors">
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  }
                                  return null;
                                })}
                              </div>
                            );
                          });
                        })()}

                        {/* Final Balance Row */}
                        <div className="px-5 py-4 bg-slate-900 flex justify-between items-center">
                          <span className="text-xs font-extrabold text-slate-300 uppercase tracking-widest">कुल वर्तमान बकाया</span>
                          <span className={`text-2xl font-black font-mono ${
                            (agentBalances[agent.id] ?? 0) > 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}>
                            ₹{(agentBalances[agent.id] ?? 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Peti Reference Card */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
        <p className="font-bold mb-2">📦 पेटी (Peti) — मात्रा गाइड</p>
        <div className="grid grid-cols-3 gap-3 mb-2">
          <div className="bg-white border border-amber-200 rounded-lg p-2 text-center">
            <p className="font-extrabold text-amber-700 text-sm">बोतल पेटी</p>
            <p className="text-amber-600 font-mono font-bold">1 पेटी = 12 बोतल</p>
            <p className="text-[10px] text-amber-500">Rate = दर × 12</p>
          </div>
          <div className="bg-white border border-amber-200 rounded-lg p-2 text-center">
            <p className="font-extrabold text-amber-700 text-sm">अधा पेटी</p>
            <p className="text-amber-600 font-mono font-bold">1 पेटी = 24 अधा</p>
            <p className="text-[10px] text-amber-500">Rate = दर × 24</p>
          </div>
          <div className="bg-white border border-amber-200 rounded-lg p-2 text-center">
            <p className="font-extrabold text-amber-700 text-sm">पव्वा पेटी</p>
            <p className="text-amber-600 font-mono font-bold">1 पेटी = 48 पव्वा</p>
            <p className="text-[10px] text-amber-500">Rate = दर × 48</p>
          </div>
        </div>
        <p className="text-[10px] text-amber-700">💡 पेटी में माल दर्ज करने के लिए पर्चे में एजेंट लेनदेन के दौरान <strong>P (पेटी)</strong> कॉलम में मात्रा दर्ज करें। खाता बही में 📦 बैज दिखेगा।</p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
        <p className="font-bold mb-1">📌 जमा करें (Direct Payment) क्या है?</p>
        <p>अगर कोई एजेंट पर्चे के बाहर अलग से पैसे जमा कराता है, तो <strong>"जमा करें"</strong> बटन से उस दिन की तारीख के साथ राशि दर्ज करें। यह खाता बही में automatically दिखेगा और बकाया balance update हो जाएगा।</p>
      </div>
    </div>
  );
}
