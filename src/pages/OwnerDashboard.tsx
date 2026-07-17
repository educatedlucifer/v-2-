import React, { useState, useEffect, useMemo } from 'react';
import { useAuthStore } from '../store';
import {
  Database, Store, Users, FileText, PlusCircle, Building, Download,
  FileSpreadsheet, ClipboardList, Menu, X, Upload, Wallet, BarChart2
} from 'lucide-react';
import ParchaEditor from '../components/ParchaEditor';
import MonthlyReport from '../components/MonthlyReport';
import { exportShopParchasToPDF, exportShopParchasToExcel } from '../utils/exportUtils';

type BulkRow = {
  category: string;
  name: string;
  priceBottle: number;
  priceHalf: number;
  priceQuarter: number;
  _error?: string;
};

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
function getCurrentFY(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return m >= 4 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}
function getFY(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  if (m >= 4) return `${y}-${y + 1}`;
  return `${y - 1}-${y}`;
}
function getFYRange(fy: string): { from: string; to: string } {
  const [startY] = fy.split('-').map(Number);
  return { from: `${startY}-04-01`, to: `${startY + 1}-03-31` };
}
function getMonthKey(dateStr: string): string { return dateStr.slice(0, 7); }

export default function OwnerDashboard() {
  const { user, token, logout } = useAuthStore();
  const [shops, setShops] = useState<any[]>([]);
  const [salesmen, setSalesmen] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [parchas, setParchas] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any>(null);
  const [isAddingShop, setIsAddingShop] = useState(false);
  const [editingShop, setEditingShop] = useState<any>(null);
  const [isAddingSalesman, setIsAddingSalesman] = useState(false);
  const [editingSalesman, setEditingSalesman] = useState<any>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);

  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkRows, setBulkRows] = useState<BulkRow[]>([]);
  const [bulkStep, setBulkStep] = useState<'input' | 'preview'>('input');
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkError, setBulkError] = useState('');
  const [bulkSuccess, setBulkSuccess] = useState('');

  const [activeParchaId, setActiveParchaId] = useState<string | null>(null);
  const [isParchaViewOnly, setIsParchaViewOnly] = useState(false);
  const [activeParchaShopId, setActiveParchaShopId] = useState<string>('');

  const [errorMsg, setErrorMsg] = useState('');
  const [selectedShopIdForParchas, setSelectedShopIdForParchas] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ message: string; onConfirm: () => void; confirmText?: string } | null>(null);

  const [salesmanFilter, setSalesmanFilter] = useState<string>('all');
  const [logs, setLogs] = useState<any[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  const [dashMonthFilter, setDashMonthFilter] = useState<string>(getCurrentMonthKey());
  const [dashFYFilter, setDashFYFilter] = useState<string>(getCurrentFY());

  const [ssShopId, setSsShopId] = useState<string>('');
  const [ssLedger, setSsLedger] = useState<any[]>([]);
  const [ssBaseEntry, setSsBaseEntry] = useState<any>(null);
  const [ssCurrentBalance, setSsCurrentBalance] = useState<number>(0);
  const [ssLoading, setSsLoading] = useState(false);
  const [ssMsg, setSsMsg] = useState('');
  const [ssError, setSsError] = useState('');
  const [isAddingBase, setIsAddingBase] = useState(false);
  const [baseAmount, setBaseAmount] = useState<number>(0);
  const [baseDate, setBaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [baseNote, setBaseNote] = useState('');
  const [baseSaving, setBaseSaving] = useState(false);

  const VALID_CATEGORIES = ['English', 'Rum', 'Beer', 'Desi', 'Other'];

  const activeGroupShops = useMemo(() => shops.filter(s => s.groupId === selectedGroupId), [shops, selectedGroupId]);
  const activeGroupShopIds = useMemo(() => activeGroupShops.map(s => s.id), [activeGroupShops]);
  const groupParchas = useMemo(() => parchas.filter((p: any) => activeGroupShopIds.includes(p.shopId)), [parchas, activeGroupShopIds]);

  useEffect(() => {
    setSelectedShopIdForParchas(null);
    setSalesmanFilter('all');
  }, [selectedGroupId]);

  useEffect(() => {
    if (activeTab === 'logbook' && token) fetchLogs();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'shreeshesh' && ssShopId) fetchSsLedger(ssShopId);
  }, [activeTab, ssShopId]);

  useEffect(() => {
    if (activeGroupShops.length > 0) {
      setSsShopId(prev => {
        const stillValid = activeGroupShops.some(s => s.id === prev);
        return stillValid ? prev : activeGroupShops[0].id;
      });
    } else {
      setSsShopId('');
    }
  }, [activeGroupShops]);

  const allMonths = useMemo(() => {
    const keys = new Set(groupParchas.map((p: any) => getMonthKey(p.date)));
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [groupParchas]);

  const allFYs = useMemo(() => {
    const keys = new Set(groupParchas.map((p: any) => getFY(p.date)));
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [groupParchas]);

  const monthlyStats = useMemo(() => {
    const f = groupParchas.filter((p: any) => getMonthKey(p.date) === dashMonthFilter);
    return {
      totalParcha: f.reduce((s: number, p: any) => s + (p.totalSalesAmount || 0), 0),
      totalKharcha: f.reduce((s: number, p: any) => s + (p.expenses || 0), 0),
      totalUdhari: f.reduce((s: number, p: any) => s + (p.outstanding || 0), 0),
      count: f.length,
    };
  }, [groupParchas, dashMonthFilter]);

  const fyStats = useMemo(() => {
    const { from, to } = getFYRange(dashFYFilter);
    const f = groupParchas.filter((p: any) => p.date >= from && p.date <= to);
    return {
      totalParcha: f.reduce((s: number, p: any) => s + (p.totalSalesAmount || 0), 0),
      totalKharcha: f.reduce((s: number, p: any) => s + (p.expenses || 0), 0),
      totalUdhari: f.reduce((s: number, p: any) => s + (p.outstanding || 0), 0),
      count: f.length,
    };
  }, [groupParchas, dashFYFilter]);

  const shopStats = useMemo(() => {
    const { from, to } = getFYRange(dashFYFilter);
    return activeGroupShops.map(shop => {
      const sp = groupParchas.filter((p: any) => p.shopId === shop.id && p.date >= from && p.date <= to);
      return {
        shop,
        totalParcha: sp.reduce((s: number, p: any) => s + (p.totalSalesAmount || 0), 0),
        totalUdhari: sp.reduce((s: number, p: any) => s + (p.outstanding || 0), 0),
        count: sp.length,
      };
    });
  }, [groupParchas, activeGroupShops, dashFYFilter]);

  const fetchLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const res = await fetch('/api/logs', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setLogs(await res.json());
    } catch (err) { console.error(err); }
    finally { setIsLoadingLogs(false); }
  };

  const fetchSsLedger = async (shopId: string) => {
    if (!shopId || !token) return;
    setSsLoading(true); setSsError('');
    try {
      const res = await fetch(`/api/shreeshesh/ledger/${shopId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setSsBaseEntry(data.baseEntry || null);
        setSsLedger(data.ledger || []);
        setSsCurrentBalance(data.currentShreeShesh || 0);
      } else {
        setSsError('Ledger load nahi ho saka.');
      }
    } catch { setSsError('Network error.'); } finally { setSsLoading(false); }
  };

  const loadData = async () => {
    try {
      const [shopsRes, usersRes, groupsRes, parchasRes] = await Promise.all([
        fetch('/api/shops', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
        fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
        fetch('/api/groups', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
        fetch('/api/parchas', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      ]);
      if (Array.isArray(groupsRes)) {
        setGroups(groupsRes);
        if (groupsRes.length > 0 && !selectedGroupId) setSelectedGroupId(groupsRes[0].id);
      }
      if (Array.isArray(shopsRes)) setShops(shopsRes);
      if (Array.isArray(usersRes)) setSalesmen(usersRes.filter((u: any) => u.role === 'salesman'));
      if (Array.isArray(parchasRes)) setParchas(parchasRes);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (selectedGroupId && token) {
      fetch(`/api/products/${selectedGroupId}`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json()).then(d => { if (Array.isArray(d)) setProducts(d); }).catch(console.error);
    } else { setProducts([]); }
  }, [selectedGroupId, token]);

  const parseBulkText = (text: string): BulkRow[] =>
    text.split('\n').map(l => l.trim()).filter(Boolean).map((line, idx) => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(',');
      const t = parts.map(p => p.trim());
      if (t.length < 2) return { category: '', name: '', priceBottle: 0, priceHalf: 0, priceQuarter: 0, _error: `Line ${idx + 1}: kam se kam Category aur Name do` };
      const [cat, name, b, h, q] = t;
      const category = VALID_CATEGORIES.find(c => c.toLowerCase() === (cat || '').toLowerCase()) || cat || 'English';
      const _error = !name || name.length < 2 ? `Line ${idx + 1}: Product Name khaali hai` : '';
      return { category, name: name || '', priceBottle: parseFloat(b || '0') || 0, priceHalf: parseFloat(h || '0') || 0, priceQuarter: parseFloat(q || '0') || 0, _error };
    });

  const handleBulkParse = () => {
    setBulkError('');
    if (!bulkText.trim()) { setBulkError('Koi data nahi hai - pehle list paste karo.'); return; }
    const rows = parseBulkText(bulkText);
    if (!rows.length) { setBulkError('Koi valid row nahi mili.'); return; }
    setBulkRows(rows); setBulkStep('preview');
  };

  const updateBulkRow = (idx: number, field: keyof BulkRow, value: string | number) =>
    setBulkRows(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value, _error: '' } : r));

  const removeBulkRow = (idx: number) => setBulkRows(prev => prev.filter((_, i) => i !== idx));

  const handleBulkSave = async () => {
    if (!selectedGroupId) { setBulkError('Pehle ek Company/Group select karo.'); return; }
    const validRows = bulkRows.filter(r => !r._error && r.name.trim());
    if (!validRows.length) { setBulkError('Koi valid product nahi hai save karne ke liye.'); return; }
    setBulkSaving(true); setBulkError(''); setBulkSuccess('');
    let ok = 0, fail = 0;
    for (const row of validRows) {
      try {
        const res = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ groupId: selectedGroupId, category: row.category, name: row.name, priceBottle: row.priceBottle, priceHalf: row.priceHalf, priceQuarter: row.priceQuarter })
        });
        if (res.ok) { const saved = await res.json(); setProducts(prev => [...prev, saved]); ok++; }
        else { fail++; }
      } catch { fail++; }
    }
    setBulkSaving(false);
    if (ok > 0) {
      setBulkSuccess(`${ok} product${ok > 1 ? 's' : ''} successfully add ho gaye!${fail > 0 ? ` (${fail} failed)` : ''}`);
      setTimeout(() => { closeBulkImport(); }, 2000);
    } else { setBulkError(`Sabhi ${fail} products add karne mein error aayi.`); }
  };

  const closeBulkImport = () => {
    setIsBulkImporting(false); setBulkText(''); setBulkRows([]); setBulkStep('input'); setBulkError(''); setBulkSuccess('');
  };

  const handleSaveGroup = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = new FormData(e.currentTarget).get('name');
    setConfirmAction({
      message: 'Are you sure you want to save these company details?',
      onConfirm: async () => {
        try {
          const url = editingGroup ? `/api/groups/${editingGroup.id}` : '/api/groups';
          const res = await fetch(url, { method: editingGroup ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ name }) });
          if (!res.ok) throw new Error('Failed to save company/group');
          const data = await res.json();
          if (editingGroup) setGroups(groups.map(g => g.id === editingGroup.id ? data : g));
          else { setGroups([...groups, data]); setSelectedGroupId(data.id); }
          setIsAddingGroup(false); setEditingGroup(null);
        } catch (err: any) { setErrorMsg(err.message); }
      }
    });
  };

  const handleDeleteGroup = () => {
    if (!selectedGroupId) return;
    setConfirmAction({
      message: 'Are you sure you want to delete this company?',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/groups/${selectedGroupId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
          if (res.ok) { const ng = groups.filter(g => g.id !== selectedGroupId); setGroups(ng); setSelectedGroupId(ng.length ? ng[0].id : ''); }
          else { const d = await res.json(); alert(`Failed: ${d.error}`); }
        } catch (err) { console.error(err); }
      }
    });
  };

  const handleSaveShop = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = { groupId: selectedGroupId, name: fd.get('name'), location: fd.get('location') };
    setConfirmAction({
      message: 'Save shop details?',
      onConfirm: async () => {
        try {
          const url = editingShop ? `/api/shops/${editingShop.id}` : '/api/shops';
          const res = await fetch(url, { method: editingShop ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
          if (!res.ok) throw new Error('Failed to save shop');
          const data = await res.json();
          if (editingShop) setShops(shops.map(s => s.id === editingShop.id ? data : s)); else setShops([...shops, data]);
          setIsAddingShop(false); setEditingShop(null);
        } catch (err: any) { setErrorMsg(err.message); }
      }
    });
  };

  const handleDeleteShop = (id: string) => {
    setConfirmAction({
      message: 'Delete this shop?',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/shops/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
          if (res.ok) setShops(shops.filter(s => s.id !== id)); else { const d = await res.json(); alert(`Failed: ${d.error}`); }
        } catch (err) { console.error(err); }
      }
    });
  };

  const handleSaveSalesman = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: any = { name: fd.get('name'), phone: fd.get('phone'), shopId: fd.get('shopId') };
    if (!editingSalesman) payload.username = fd.get('username');
    const pw = fd.get('password'); if (pw) payload.password = pw;
    setConfirmAction({
      message: 'Save salesman details?',
      onConfirm: async () => {
        try {
          const url = editingSalesman ? `/api/users/${editingSalesman.id}` : '/api/users/salesman';
          const res = await fetch(url, { method: editingSalesman ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
          const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Failed');
          if (editingSalesman) setSalesmen(salesmen.map(s => s.id === editingSalesman.id ? data : s)); else setSalesmen([...salesmen, data]);
          setIsAddingSalesman(false); setEditingSalesman(null);
        } catch (err: any) { setErrorMsg(err.message); }
      }
    });
  };

  const handleDeleteSalesman = (id: string) => {
    setConfirmAction({
      message: 'Delete this salesman?',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/users/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
          if (res.ok) setSalesmen(salesmen.filter(s => s.id !== id)); else { const d = await res.json(); alert(`Failed: ${d.error}`); }
        } catch (err) { console.error(err); }
      }
    });
  };

  const handleSaveProduct = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      id: editingProduct?.id,
      groupId: selectedGroupId,
      category: fd.get('category'),
      name: fd.get('name'),
      priceBottle: Number(fd.get('priceBottle')),
      priceHalf: Number(fd.get('priceHalf')),
      priceQuarter: Number(fd.get('priceQuarter'))
    };
    setConfirmAction({
      message: 'Save product details? Incorrect prices will affect sales records!',
      onConfirm: async () => {
        try {
          const res = await fetch('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
          if (!res.ok) throw new Error('Failed to save product');
          const saved = await res.json();
          if (editingProduct) setProducts(products.map(p => p.id === saved.id ? saved : p)); else setProducts([...products, saved]);
          setIsAddingProduct(false); setEditingProduct(null);
        } catch (err: any) { setErrorMsg(err.message); }
      }
    });
  };

  const handleDeleteProduct = (id: string) => {
    setConfirmAction({
      message: 'Delete this product?',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/products/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
          if (res.ok) setProducts(products.filter(p => p.id !== id)); else { const d = await res.json(); alert(`Failed: ${d.error}`); }
        } catch (err) { console.error(err); }
      }
    });
  };

  const handleDeleteParcha = (id: string) => {
    setConfirmAction({
      message: 'Delete this parcha? WARNING: Cannot be undone.',
      onConfirm: () => setConfirmAction({
        message: 'FINAL WARNING: Confirm again to delete permanently.',
        onConfirm: async () => {
          try {
            const res = await fetch(`/api/parchas/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
            if (res.ok) setParchas(parchas.filter(p => p.id !== id)); else { const d = await res.json(); alert(`Failed: ${d.error}`); }
          } catch (err) { console.error(err); }
        }
      })
    });
  };

  const handleSaveBase = async () => {
    if (!ssShopId || baseAmount <= 0) { setSsError('Shop select karo aur valid rakam bharein.'); return; }
    setBaseSaving(true); setSsMsg(''); setSsError('');
    try {
      const res = await fetch('/api/shreeshesh/base', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ shopId: ssShopId, date: baseDate, baseAmount, note: baseNote || 'Base Shree Shesh' }),
      });
      if (res.ok) {
        setSsMsg('Base Shree Shesh save ho gaya!');
        setIsAddingBase(false); setBaseAmount(0); setBaseNote('');
        fetchSsLedger(ssShopId);
      } else { const e = await res.json(); setSsError(e.error || 'Save nahi ho saka.'); }
    } catch { setSsError('Network error.'); } finally { setBaseSaving(false); }
  };

  const handleDeleteBase = () => {
    if (!ssShopId) return;
    setConfirmAction({
      message: 'Base Shree Shesh delete karna chahte ho? Poora ledger reset ho jayega.',
      confirmText: 'Haan, Reset Karo',
      onConfirm: async () => {
        try {
          await fetch(`/api/shreeshesh/base/${ssShopId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
          setSsMsg('Base entry delete ho gayi.'); fetchSsLedger(ssShopId);
        } catch { setSsError('Delete failed.'); }
      },
    });
  };

  const getSalesmanIds = (salesmanId: string): string[] => {
    if (!salesmanId) return [];
    if (salesmanId.startsWith('[')) { try { const p = JSON.parse(salesmanId); if (Array.isArray(p)) return p; } catch (_) {} }
    if (salesmanId.includes(',')) return salesmanId.split(',').map(x => x.trim());
    return [salesmanId];
  };

  const formatIndianTimestamp = (timestamp: number) => {
    if (!timestamp) return '-';
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    }).format(new Date(timestamp));
  };

  if (activeParchaId !== null) {
    return (
      <ParchaEditor
        parchaId={activeParchaId === '' ? null : activeParchaId}
        shopId={activeParchaShopId}
        viewOnly={isParchaViewOnly}
        onClose={() => { setActiveParchaId(null); setIsParchaViewOnly(false); loadData(); }}
      />
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#F8FAFC] font-sans text-slate-900 overflow-hidden relative">
      {isSidebarOpen && <div onClick={() => setIsSidebarOpen(false)} className="fixed inset-0 bg-slate-900/60 z-40 md:hidden" />}

      {/* SIDEBAR */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 z-50 transform md:translate-x-0 md:static md:h-full transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Wine Parcha</h1>
            <p className="text-xs text-emerald-500 font-medium mt-1 uppercase tracking-wider">Owner Dashboard</p>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="p-1 px-2 text-slate-400 hover:text-white md:hidden bg-slate-800 hover:bg-slate-700 rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <div className="px-4 py-3 border-b border-slate-800">
          <label className="block text-[9px] uppercase font-bold text-slate-500 tracking-widest mb-1.5">Active Group</label>
          <select value={selectedGroupId} onChange={e => setSelectedGroupId(e.target.value)}
            className="w-full border border-slate-700 rounded-lg text-xs px-3 py-2 bg-slate-800 font-bold text-slate-200 outline-none focus:border-indigo-400">
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
            {groups.length === 0 && <option value="">No groups yet</option>}
          </select>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {[
            { key: 'dashboard', label: 'Overview Dashboard', icon: <Database className="w-4 h-4 mr-2" /> },
            { key: 'shops', label: 'Shop Management', icon: <Store className="w-4 h-4 mr-2" /> },
            { key: 'salesmen', label: 'Salesmen', icon: <Users className="w-4 h-4 mr-2" /> },
            { key: 'products', label: 'Products & Prices', icon: <Database className="w-4 h-4 mr-2" /> },
            { key: 'parchas', label: 'Daily Parchas', icon: <FileText className="w-4 h-4 mr-2" /> },
            { key: 'shreeshesh', label: 'Shree Shesh', icon: <Wallet className="w-4 h-4 mr-2" /> },
            { key: 'monthly-report', label: 'Maasik Report', icon: <BarChart2 className="w-4 h-4 mr-2" />, badge: 'new' },
          ].map(({ key, label, icon, badge }) => (
            <button key={key} onClick={() => { setActiveTab(key); setIsSidebarOpen(false); }}
              className={`w-full flex items-center px-4 py-2.5 rounded-lg transition-colors cursor-pointer ${activeTab === key ? 'bg-slate-800 text-white' : 'hover:bg-slate-800 hover:text-white'}`}>
              {icon}<span className="text-sm font-semibold">{label}</span>
              {badge && activeTab !== key && (
                <span className="ml-auto text-[8px] bg-amber-400 text-amber-900 font-black px-1.5 py-0.5 rounded-full uppercase">{badge}</span>
              )}
            </button>
          ))}
          <button onClick={() => { setActiveTab('logbook'); setIsSidebarOpen(false); }}
            className={`w-full flex items-center px-4 py-2.5 rounded-lg transition-colors cursor-pointer ${activeTab === 'logbook' ? 'bg-slate-800 text-white' : 'hover:bg-slate-800 hover:text-white'}`}>
            <ClipboardList className="w-4 h-4 mr-2" /><span className="text-sm font-semibold text-rose-300">Gatividhi Logbook</span>
          </button>
        </nav>
        <div className="p-4 border-t border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center font-bold text-white uppercase">{user?.name?.slice(0, 2) || 'OW'}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <button onClick={() => { setIsSidebarOpen(false); logout(); }} className="text-[10px] text-rose-400 font-bold uppercase tracking-widest hover:text-rose-300">Logout</button>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 flex flex-col min-w-0 relative">

        {/* Confirm Modal */}
        {confirmAction && (
          <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-sm p-6 text-center">
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">Are you sure?</h3>
              <p className="text-sm text-slate-500 mb-6">{confirmAction.message}</p>
              <div className="flex gap-3 justify-center">
                <button onClick={() => setConfirmAction(null)} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg hover:bg-slate-50">Cancel</button>
                <button onClick={() => { const fn = confirmAction.onConfirm; setConfirmAction(null); fn(); }} className="px-4 py-2 bg-rose-600 text-white text-sm font-bold rounded-lg hover:bg-rose-700">{confirmAction.confirmText || 'Confirm'}</button>
              </div>
            </div>
          </div>
        )}

        {/* Add Group Modal */}
        {isAddingGroup && (
          <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-sm overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-100 p-4"><h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest">{editingGroup ? 'Edit Company' : 'New Company/Group'}</h2></div>
              <form onSubmit={handleSaveGroup} className="p-6">
                {errorMsg && <div className="mb-4 text-[11px] font-bold text-rose-600 bg-rose-50 p-2 rounded">{errorMsg}</div>}
                <div className="mb-4">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Company Name</label>
                  <input required name="name" defaultValue={editingGroup?.name} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" placeholder="e.g. Royal Enterprises" />
                </div>
                <div className="flex justify-end gap-3 mt-6">
                  <button type="button" onClick={() => { setIsAddingGroup(false); setEditingGroup(null); }} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg hover:bg-slate-50">Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700">Save Company</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Bulk Import Modal */}
        {isBulkImporting && (
          <div className="absolute inset-0 bg-slate-900/60 flex items-start justify-center z-[90] p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl my-6 overflow-hidden">
              <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 p-5 flex items-center justify-between">
                <div>
                  <h2 className="text-white font-black text-lg flex items-center gap-2"><Upload className="w-5 h-5" /> Bulk Product Import</h2>
                  <p className="text-indigo-200 text-xs mt-1">CSV/Tab format mein paste karo - preview mein edit karo - save karo</p>
                </div>
                <button onClick={closeBulkImport} className="p-2 rounded-lg bg-indigo-500/40 hover:bg-indigo-500/60 text-white"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-6">
                {bulkStep === 'input' ? (
                  <>
                    <div className="mb-5 bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Format (har line ek product):</p>
                      <code className="text-xs font-mono text-indigo-700 bg-indigo-50 px-3 py-2 rounded-lg block leading-relaxed">
                        Category, Product Name, Price(Bottle), Price(Half), Price(Quarter)<br />
                        English, Royal Stag Select, 400, 210, 0<br />
                        Beer, Kingfisher Strong, 210, 160, 0
                      </code>
                      <p className="text-[10px] text-slate-400 mt-2">Valid Categories: English, Rum, Beer, Desi, Other</p>
                    </div>
                    <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={12}
                      className="w-full border-2 border-slate-200 focus:border-indigo-400 rounded-xl p-4 text-sm font-mono outline-none resize-y mb-4"
                      placeholder={`English, Blenders Pride, 0, 0, 0\nBeer, Kingfisher Strong, 210, 160, 0`} />
                    {bulkError && <div className="mb-4 text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 p-3 rounded-lg">{bulkError}</div>}
                    <div className="flex justify-end gap-3">
                      <button onClick={closeBulkImport} className="px-5 py-2.5 border border-slate-200 text-slate-600 text-sm font-bold rounded-xl hover:bg-slate-50">Cancel</button>
                      <button onClick={handleBulkParse} disabled={!bulkText.trim()} className="px-6 py-2.5 bg-indigo-600 text-white text-sm font-black rounded-xl hover:bg-indigo-700 disabled:opacity-50">Preview Karo</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-4">
                      <p className="font-black text-slate-800">{bulkRows.filter(r => !r._error).length} valid | {bulkRows.filter(r => r._error).length} errors</p>
                      <button onClick={() => setBulkStep('input')} className="text-xs text-indigo-600 font-bold">Edit Karo</button>
                    </div>
                    {bulkError && <div className="mb-4 text-[11px] font-bold text-rose-600 bg-rose-50 p-3 rounded-lg">{bulkError}</div>}
                    {bulkSuccess && <div className="mb-4 text-[11px] font-bold text-emerald-700 bg-emerald-50 p-3 rounded-lg">{bulkSuccess}</div>}
                    <div className="overflow-x-auto rounded-xl border border-slate-200 mb-5">
                      <table className="w-full text-sm border-collapse">
                        <thead className="bg-slate-50 text-[10px] uppercase font-black text-slate-500">
                          <tr>
                            <th className="px-3 py-3 text-left">#</th>
                            <th className="px-3 py-3 text-left">Category</th>
                            <th className="px-3 py-3 text-left">Name</th>
                            <th className="px-3 py-3 text-left">Bottle</th>
                            <th className="px-3 py-3 text-left">Half</th>
                            <th className="px-3 py-3 text-left">Quarter</th>
                            <th className="px-3 py-3 text-left">Status</th>
                            <th className="px-3 py-3"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {bulkRows.map((row, idx) => (
                            <tr key={idx} className={row._error ? 'bg-rose-50' : 'hover:bg-slate-50'}>
                              <td className="px-3 py-2 text-xs text-slate-400">{idx + 1}</td>
                              <td className="px-3 py-2">
                                <select value={row.category} onChange={e => updateBulkRow(idx, 'category', e.target.value)} className="border border-slate-200 rounded px-2 py-1 text-xs bg-white">
                                  {VALID_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                              </td>
                              <td className="px-3 py-2"><input value={row.name} onChange={e => updateBulkRow(idx, 'name', e.target.value)} className="border border-slate-200 rounded px-2 py-1 text-xs w-full min-w-[140px]" /></td>
                              <td className="px-3 py-2"><input type="number" value={row.priceBottle} onChange={e => updateBulkRow(idx, 'priceBottle', parseFloat(e.target.value) || 0)} className="border border-slate-200 rounded px-2 py-1 text-xs w-20" /></td>
                              <td className="px-3 py-2"><input type="number" value={row.priceHalf} onChange={e => updateBulkRow(idx, 'priceHalf', parseFloat(e.target.value) || 0)} className="border border-slate-200 rounded px-2 py-1 text-xs w-20" /></td>
                              <td className="px-3 py-2"><input type="number" value={row.priceQuarter} onChange={e => updateBulkRow(idx, 'priceQuarter', parseFloat(e.target.value) || 0)} className="border border-slate-200 rounded px-2 py-1 text-xs w-20" /></td>
                              <td className="px-3 py-2">{row._error ? <span className="text-[10px] font-bold text-rose-600">{row._error}</span> : <span className="text-[10px] font-bold text-emerald-600">Ready</span>}</td>
                              <td className="px-3 py-2"><button onClick={() => removeBulkRow(idx)} className="text-slate-300 hover:text-rose-500"><X className="w-4 h-4" /></button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex justify-between items-center">
                      <p className="text-xs text-slate-400">Company: <span className="font-bold text-slate-700">{groups.find(g => g.id === selectedGroupId)?.name || '-'}</span></p>
                      <div className="flex gap-3">
                        <button onClick={closeBulkImport} className="px-5 py-2.5 border border-slate-200 text-slate-600 text-sm font-bold rounded-xl">Cancel</button>
                        <button onClick={handleBulkSave} disabled={bulkSaving || bulkRows.filter(r => !r._error && r.name.trim()).length === 0}
                          className="px-6 py-2.5 bg-emerald-600 text-white text-sm font-black rounded-xl hover:bg-emerald-700 disabled:opacity-50">
                          {bulkSaving ? 'Saving...' : `${bulkRows.filter(r => !r._error && r.name.trim()).length} Products Save Karo`}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* HEADER */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between shrink-0 relative z-10 overflow-x-auto">
          <div className="flex items-center gap-2 md:gap-4 shrink-0">
            <button type="button" onClick={() => setIsSidebarOpen(true)} className="p-1.5 -ml-1 text-slate-600 hover:text-slate-900 md:hidden border border-slate-200 bg-slate-50 rounded">
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center bg-slate-100 rounded-md p-1">
              <Building className="w-4 h-4 text-slate-500 ml-2" />
              <select value={selectedGroupId} onChange={e => setSelectedGroupId(e.target.value)} className="text-sm font-semibold bg-transparent border-none px-2 py-1 cursor-pointer outline-none text-slate-800">
                {!groups.length && <option value="">No companies...</option>}
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <button onClick={() => { setErrorMsg(''); setEditingGroup(null); setIsAddingGroup(true); }} className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 hover:text-indigo-800">+ New Company</button>
            {selectedGroupId && (
              <>
                <span className="h-4 w-[1px] bg-slate-200 ml-2"></span>
                <button onClick={() => { setErrorMsg(''); setEditingGroup(groups.find(g => g.id === selectedGroupId)); setIsAddingGroup(true); }} className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:text-emerald-800">Edit</button>
                <button onClick={handleDeleteGroup} className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-700">Delete</button>
              </>
            )}
            <span className="h-4 w-[1px] bg-slate-200 ml-2"></span>
            <div className="text-sm text-slate-500">Shops: <span className="font-bold text-slate-800">{activeGroupShops.length}</span></div>
          </div>
          <div className="flex items-center gap-2 text-emerald-600">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-xs font-bold uppercase tracking-widest hidden sm:block">Active</span>
          </div>
        </header>

        <div className="p-4 md:p-6 flex-1 overflow-auto">

          {/* ── MONTHLY REPORT TAB ── */}
          {activeTab === 'monthly-report' && (
            <MonthlyReport
              parchas={parchas}
              groupShopIds={activeGroupShopIds}
            />
          )}

          {/* DASHBOARD TAB */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Total Salesmen</p>
                  <p className="text-2xl font-black text-slate-900">{salesmen.length}</p>
                  <p className="text-xs text-slate-500 mt-1">{salesmen.filter(s => s.status !== 'banned').length} active</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Total Shops</p>
                  <p className="text-2xl font-black text-slate-900">{activeGroupShops.length}</p>
                  <p className="text-xs text-slate-500 mt-1">Is group mein</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Is Mahine Bikri</p>
                  <p className="text-2xl font-black text-emerald-700">₹{Math.round(monthlyStats.totalParcha).toLocaleString('en-IN')}</p>
                  <p className="text-xs text-slate-500 mt-1">{monthlyStats.count} parchas</p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Is Mahine Udhari</p>
                  <p className="text-2xl font-black text-amber-600">₹{Math.round(monthlyStats.totalUdhari).toLocaleString('en-IN')}</p>
                  <p className="text-xs text-slate-500 mt-1">Wapas leni hai</p>
                </div>
              </div>
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <BarChart2 className="w-5 h-5 text-indigo-500 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-bold text-indigo-800">Maasik Report dekhna hai?</p>
                  <p className="text-xs text-indigo-600">Har mahine ki Desi/English bikri, kharche aur net munafa ek jagah.</p>
                </div>
                <button onClick={() => setActiveTab('monthly-report')} className="px-4 py-2 bg-indigo-600 text-white text-xs font-black rounded-lg hover:bg-indigo-700 shrink-0">
                  📊 Report Dekho
                </button>
              </div>
            </div>
          )}

          {/* Remaining tabs are unchanged below — shops, salesmen, products, parchas, shreeshesh, logbook */}
          {activeTab === 'shops' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-black text-slate-800">Shop Management</h2>
                <button onClick={() => { setErrorMsg(''); setEditingShop(null); setIsAddingShop(true); }} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700">
                  <PlusCircle className="w-4 h-4" /> Add Shop
                </button>
              </div>
              {isAddingShop && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 mb-4">
                  {errorMsg && <div className="mb-3 text-[11px] font-bold text-rose-600 bg-rose-50 p-2 rounded">{errorMsg}</div>}
                  <form onSubmit={handleSaveShop} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Shop Name</label>
                      <input required name="name" defaultValue={editingShop?.name} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Location</label>
                      <input name="location" defaultValue={editingShop?.location} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="sm:col-span-2 flex justify-end gap-2">
                      <button type="button" onClick={() => { setIsAddingShop(false); setEditingShop(null); }} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg">Cancel</button>
                      <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg">Save Shop</button>
                    </div>
                  </form>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeGroupShops.map(shop => (
                  <div key={shop.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-bold text-slate-800">{shop.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{shop.location || 'No location'}</p>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => { setErrorMsg(''); setEditingShop(shop); setIsAddingShop(true); }} className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 px-2 py-1 rounded bg-indigo-50">Edit</button>
                        <button onClick={() => handleDeleteShop(shop.id)} className="text-[10px] font-bold text-rose-500 hover:text-rose-700 px-2 py-1 rounded bg-rose-50">Del</button>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
                      {salesmen.filter(s => getSalesmanIds(s.shopId).includes(shop.id)).length} salesmen assigned
                    </div>
                  </div>
                ))}
                {activeGroupShops.length === 0 && <p className="text-sm text-slate-400 col-span-3">Koi shop nahi hai. Upar se add karo.</p>}
              </div>
            </div>
          )}

          {activeTab === 'salesmen' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-black text-slate-800">Salesmen</h2>
                <button onClick={() => { setErrorMsg(''); setEditingSalesman(null); setIsAddingSalesman(true); }} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700">
                  <PlusCircle className="w-4 h-4" /> Add Salesman
                </button>
              </div>
              {isAddingSalesman && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 mb-4">
                  {errorMsg && <div className="mb-3 text-[11px] font-bold text-rose-600 bg-rose-50 p-2 rounded">{errorMsg}</div>}
                  <form onSubmit={handleSaveSalesman} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Full Name</label>
                      <input required name="name" defaultValue={editingSalesman?.name} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Phone</label>
                      <input name="phone" defaultValue={editingSalesman?.phone} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    {!editingSalesman && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Username</label>
                        <input required name="username" className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Password {editingSalesman && '(khali = change nahi)'}</label>
                      <input type="password" name="password" className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Shop Assign</label>
                      <select name="shopId" defaultValue={editingSalesman?.shopId || ''} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500 bg-white">
                        <option value="">-- Koi shop nahi --</option>
                        {activeGroupShops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <div className="sm:col-span-2 flex justify-end gap-2">
                      <button type="button" onClick={() => { setIsAddingSalesman(false); setEditingSalesman(null); }} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg">Cancel</button>
                      <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg">Save</button>
                    </div>
                  </form>
                </div>
              )}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider">Name</th>
                      <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider hidden sm:table-cell">Username</th>
                      <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider hidden md:table-cell">Phone</th>
                      <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider hidden lg:table-cell">Shop</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {salesmen.map(s => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-slate-800">{s.name}</td>
                        <td className="px-4 py-3 text-slate-500 hidden sm:table-cell">{s.username}</td>
                        <td className="px-4 py-3 text-slate-500 hidden md:table-cell">{s.phone || '-'}</td>
                        <td className="px-4 py-3 text-slate-500 hidden lg:table-cell">{activeGroupShops.find(sh => getSalesmanIds(s.shopId).includes(sh.id))?.name || '-'}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setErrorMsg(''); setEditingSalesman(s); setIsAddingSalesman(true); }} className="text-[10px] font-bold text-indigo-600 mr-2">Edit</button>
                          <button onClick={() => handleDeleteSalesman(s.id)} className="text-[10px] font-bold text-rose-500">Delete</button>
                        </td>
                      </tr>
                    ))}
                    {salesmen.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400 text-sm">Koi salesman nahi.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'products' && (
            <div>
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h2 className="text-lg font-black text-slate-800">Products & Prices</h2>
                <div className="flex gap-2">
                  <button onClick={() => { setErrorMsg(''); setEditingProduct(null); setIsAddingProduct(true); }} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700">
                    <PlusCircle className="w-4 h-4" /> Add Product
                  </button>
                  <button onClick={() => { setBulkText(''); setBulkRows([]); setBulkStep('input'); setBulkError(''); setBulkSuccess(''); setIsBulkImporting(true); }} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-sm font-bold rounded-lg hover:bg-emerald-700">
                    <Upload className="w-4 h-4" /> Bulk Import
                  </button>
                </div>
              </div>
              {isAddingProduct && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 mb-4">
                  {errorMsg && <div className="mb-3 text-[11px] font-bold text-rose-600 bg-rose-50 p-2 rounded">{errorMsg}</div>}
                  <form onSubmit={handleSaveProduct} className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Category</label>
                      <select name="category" defaultValue={editingProduct?.category || 'English'} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500 bg-white">
                        {VALID_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Product Name</label>
                      <input required name="name" defaultValue={editingProduct?.name} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Bottle ₹</label>
                      <input type="number" name="priceBottle" defaultValue={editingProduct?.priceBottle || 0} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Half ₹</label>
                      <input type="number" name="priceHalf" defaultValue={editingProduct?.priceHalf || 0} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Quarter ₹</label>
                      <input type="number" name="priceQuarter" defaultValue={editingProduct?.priceQuarter || 0} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="col-span-2 sm:col-span-3 flex justify-end gap-2">
                      <button type="button" onClick={() => { setIsAddingProduct(false); setEditingProduct(null); }} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg">Cancel</button>
                      <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg">Save Product</button>
                    </div>
                  </form>
                </div>
              )}
              {['English', 'Rum', 'Beer', 'Desi', 'Other'].map(cat => {
                const catProducts = products.filter(p => p.category === cat);
                if (!catProducts.length) return null;
                return (
                  <div key={cat} className="mb-4">
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-2">{cat} ({catProducts.length})</h3>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-2 text-left text-[10px] uppercase font-black text-slate-400">Name</th>
                            <th className="px-4 py-2 text-right text-[10px] uppercase font-black text-slate-400">Bottle</th>
                            <th className="px-4 py-2 text-right text-[10px] uppercase font-black text-slate-400">Half</th>
                            <th className="px-4 py-2 text-right text-[10px] uppercase font-black text-slate-400">Quarter</th>
                            <th className="px-4 py-2"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {catProducts.map(p => (
                            <tr key={p.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-medium text-slate-800">{p.name}</td>
                              <td className="px-4 py-2.5 text-right text-slate-600">₹{p.priceBottle}</td>
                              <td className="px-4 py-2.5 text-right text-slate-600">₹{p.priceHalf}</td>
                              <td className="px-4 py-2.5 text-right text-slate-600">₹{p.priceQuarter}</td>
                              <td className="px-4 py-2.5 text-right">
                                <button onClick={() => { setErrorMsg(''); setEditingProduct(p); setIsAddingProduct(true); }} className="text-[10px] font-bold text-indigo-600 mr-2">Edit</button>
                                <button onClick={() => handleDeleteProduct(p.id)} className="text-[10px] font-bold text-rose-500">Del</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
              {products.length === 0 && <p className="text-sm text-slate-400">Koi product nahi. Upar se add karo ya bulk import karo.</p>}
            </div>
          )}

          {activeTab === 'parchas' && (
            <div>
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h2 className="text-lg font-black text-slate-800">Daily Parchas</h2>
                <div className="flex gap-2 flex-wrap">
                  {selectedShopIdForParchas && (
                    <>
                      <button onClick={() => exportShopParchasToPDF(groupParchas.filter((p: any) => p.shopId === selectedShopIdForParchas), activeGroupShops.find(s => s.id === selectedShopIdForParchas)?.name || '')} className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white text-xs font-bold rounded-lg hover:bg-rose-700">
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                      <button onClick={() => exportShopParchasToExcel(groupParchas.filter((p: any) => p.shopId === selectedShopIdForParchas), activeGroupShops.find(s => s.id === selectedShopIdForParchas)?.name || '')} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700">
                        <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                      </button>
                    </>
                  )}
                  <button onClick={() => { setActiveParchaShopId(selectedShopIdForParchas || activeGroupShops[0]?.id || ''); setActiveParchaId(''); setIsParchaViewOnly(false); }} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700">
                    <PlusCircle className="w-4 h-4" /> New Parcha
                  </button>
                </div>
              </div>
              <div className="flex gap-2 mb-4 flex-wrap">
                <button onClick={() => setSelectedShopIdForParchas(null)} className={`px-3 py-1.5 text-xs font-bold rounded-lg border ${!selectedShopIdForParchas ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                  Sab ({groupParchas.length})
                </button>
                {activeGroupShops.map(shop => (
                  <button key={shop.id} onClick={() => setSelectedShopIdForParchas(shop.id)} className={`px-3 py-1.5 text-xs font-bold rounded-lg border ${selectedShopIdForParchas === shop.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                    {shop.name} ({groupParchas.filter((p: any) => p.shopId === shop.id).length})
                  </button>
                ))}
              </div>
              <div className="flex gap-2 mb-4 flex-wrap">
                <button onClick={() => setSalesmanFilter('all')} className={`px-3 py-1 text-xs font-bold rounded border ${salesmanFilter === 'all' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200'}`}>Sab Salesmen</button>
                {salesmen.filter(s => activeGroupShopIds.includes(s.shopId) || getSalesmanIds(s.shopId).some(id => activeGroupShopIds.includes(id))).map(s => (
                  <button key={s.id} onClick={() => setSalesmanFilter(s.id)} className={`px-3 py-1 text-xs font-bold rounded border ${salesmanFilter === s.id ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200'}`}>{s.name}</button>
                ))}
              </div>
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider">Date</th>
                      <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider hidden sm:table-cell">Shop</th>
                      <th className="px-4 py-3 text-right text-[10px] uppercase font-black text-slate-500 tracking-wider">Bikri</th>
                      <th className="px-4 py-3 text-right text-[10px] uppercase font-black text-slate-500 tracking-wider hidden md:table-cell">Kharcha</th>
                      <th className="px-4 py-3 text-right text-[10px] uppercase font-black text-slate-500 tracking-wider hidden lg:table-cell">Udhari</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {groupParchas
                      .filter((p: any) => (!selectedShopIdForParchas || p.shopId === selectedShopIdForParchas) && (salesmanFilter === 'all' || getSalesmanIds(p.salesmanId).includes(salesmanFilter)))
                      .sort((a: any, b: any) => b.date.localeCompare(a.date))
                      .slice(0, 100)
                      .map((p: any) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-bold text-slate-700">{p.date}</td>
                          <td className="px-4 py-2.5 text-slate-500 hidden sm:table-cell">{activeGroupShops.find(s => s.id === p.shopId)?.name || '-'}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-emerald-700">₹{Math.round(p.totalSalesAmount || 0).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2.5 text-right text-rose-600 hidden md:table-cell">₹{Math.round(p.expenses || 0).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2.5 text-right text-amber-600 hidden lg:table-cell">₹{Math.round(p.outstanding || 0).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2.5 text-right">
                            <button onClick={() => { setActiveParchaShopId(p.shopId); setActiveParchaId(p.id); setIsParchaViewOnly(true); }} className="text-[10px] font-bold text-indigo-600 mr-2">View</button>
                            <button onClick={() => { setActiveParchaShopId(p.shopId); setActiveParchaId(p.id); setIsParchaViewOnly(false); }} className="text-[10px] font-bold text-emerald-600 mr-2">Edit</button>
                            <button onClick={() => handleDeleteParcha(p.id)} className="text-[10px] font-bold text-rose-500">Del</button>
                          </td>
                        </tr>
                      ))}
                    {groupParchas.filter((p: any) => !selectedShopIdForParchas || p.shopId === selectedShopIdForParchas).length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Koi parcha nahi mila.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'shreeshesh' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-lg font-black text-slate-800">Shree Shesh Ledger</h2>
                <div className="flex gap-2 flex-wrap">
                  {activeGroupShops.map(s => (
                    <button key={s.id} onClick={() => { setSsShopId(s.id); fetchSsLedger(s.id); }} className={`px-3 py-1.5 text-xs font-bold rounded-lg border ${ssShopId === s.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'}`}>{s.name}</button>
                  ))}
                </div>
              </div>
              {ssMsg && <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 p-3 rounded-lg">{ssMsg}</div>}
              {ssError && <div className="text-[11px] font-bold text-rose-600 bg-rose-50 p-3 rounded-lg">{ssError}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:col-span-1">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Abhi Shree Shesh</p>
                  <p className={`text-3xl font-black ${ssCurrentBalance >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>₹{Math.round(ssCurrentBalance).toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Base Entry</p>
                  {ssBaseEntry ? (
                    <div>
                      <p className="text-xl font-black text-slate-800">₹{Math.round(ssBaseEntry.baseAmount).toLocaleString('en-IN')}</p>
                      <p className="text-xs text-slate-400">{ssBaseEntry.date} — {ssBaseEntry.note}</p>
                      <button onClick={handleDeleteBase} className="mt-2 text-[10px] font-bold text-rose-500 hover:text-rose-700">Reset Karo</button>
                    </div>
                  ) : (
                    <button onClick={() => setIsAddingBase(true)} className="mt-1 text-xs font-bold text-indigo-600 hover:text-indigo-800">+ Base Set Karo</button>
                  )}
                </div>
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Total Entries</p>
                  <p className="text-2xl font-black text-slate-800">{ssLedger.length}</p>
                </div>
              </div>
              {isAddingBase && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                  <h3 className="text-sm font-black text-slate-800 mb-3">Base Shree Shesh Set Karo</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Rakam ₹</label>
                      <input type="number" value={baseAmount} onChange={e => setBaseAmount(parseFloat(e.target.value) || 0)} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Tarikh</label>
                      <input type="date" value={baseDate} onChange={e => setBaseDate(e.target.value)} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Note</label>
                      <input value={baseNote} onChange={e => setBaseNote(e.target.value)} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-none focus:border-indigo-500" placeholder="e.g. Opening balance" />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-3">
                    <button onClick={() => setIsAddingBase(false)} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg">Cancel</button>
                    <button onClick={handleSaveBase} disabled={baseSaving} className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg disabled:opacity-50">{baseSaving ? 'Saving...' : 'Save'}</button>
                  </div>
                </div>
              )}
              {ssLoading ? (
                <div className="text-center py-8 text-slate-400 text-sm">Loading ledger...</div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider">Tarikh</th>
                        <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider hidden sm:table-cell">Note</th>
                        <th className="px-4 py-3 text-right text-[10px] uppercase font-black text-slate-500 tracking-wider">Debit</th>
                        <th className="px-4 py-3 text-right text-[10px] uppercase font-black text-slate-500 tracking-wider">Credit</th>
                        <th className="px-4 py-3 text-right text-[10px] uppercase font-black text-slate-500 tracking-wider">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ssLedger.map((entry: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-bold text-slate-700">{entry.date}</td>
                          <td className="px-4 py-2.5 text-slate-500 hidden sm:table-cell text-xs">{entry.note}</td>
                          <td className="px-4 py-2.5 text-right text-rose-600">{entry.debit > 0 ? `₹${Math.round(entry.debit).toLocaleString('en-IN')}` : '-'}</td>
                          <td className="px-4 py-2.5 text-right text-emerald-600">{entry.credit > 0 ? `₹${Math.round(entry.credit).toLocaleString('en-IN')}` : '-'}</td>
                          <td className={`px-4 py-2.5 text-right font-bold ${entry.balance >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>₹{Math.round(entry.balance).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                      {ssLedger.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Koi entry nahi. Pehle base set karo.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'logbook' && (
            <div>
              <h2 className="text-lg font-black text-slate-800 mb-4">Gatividhi Logbook</h2>
              {isLoadingLogs ? (
                <div className="text-center py-8 text-slate-400">Loading...</div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider">Samay</th>
                        <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider hidden sm:table-cell">User</th>
                        <th className="px-4 py-3 text-left text-[10px] uppercase font-black text-slate-500 tracking-wider">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {logs.slice(0, 200).map((log: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">{formatIndianTimestamp(log.timestamp)}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-700 hidden sm:table-cell">{log.username || log.userId || '-'}</td>
                          <td className="px-4 py-2.5 text-slate-600">{log.action}</td>
                        </tr>
                      ))}
                      {logs.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-400">Koi activity nahi.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
