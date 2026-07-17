import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../store';
import { FileText, PlusCircle, ShoppingBag, Menu, X, Truck, Users, Package, Receipt, ArrowRightLeft } from 'lucide-react';
import { format, subDays } from 'date-fns';

import ParchaEditor from '../components/ParchaEditor';
import StockArrivalsManager from '../components/StockArrivalsManager';
import CommissionAgentManager from '../components/CommissionAgentManager';
import AgentDispatchManager from '../components/AgentDispatchManager';
import ShopExpenseManager from '../components/ShopExpenseManager';
import ShopTransferManager from '../components/ShopTransferManager';

function getSuggestedParchaDate(): string {
  const now = new Date();
  const hour = now.getHours();
  if (hour < 22) {
    return format(subDays(now, 1), 'yyyy-MM-dd');
  } else {
    return format(now, 'yyyy-MM-dd');
  }
}

export default function SalesmanDashboard() {
  const { user, token, logout } = useAuthStore();
  const [parchas, setParchas] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [editingParchaId, setEditingParchaId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'pos' | 'arrivals' | 'dispatch' | 'agents' | 'expenses' | 'transfer'>('pos');
  const [products, setProducts] = useState<any[]>([]);
  const [shopName, setShopName] = useState<string>('');
  const [confirmAction, setConfirmAction] = useState<{ message: string; onConfirm: () => void; confirmText?: string } | null>(null);

  const [showDateModal, setShowDateModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(getSuggestedParchaDate());
  const [dateModalError, setDateModalError] = useState('');
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);

  const loadData = async () => {
    try {
      const [parchasRes, prodRes, shopRes] = await Promise.all([
        fetch('/api/parchas', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/products/shop', { headers: { Authorization: `Bearer ${token}` } }),
        user?.shopId ? fetch(`/api/shops/${user.shopId}`, { headers: { Authorization: `Bearer ${token}` } }) : Promise.resolve(null),
      ]);
      if (parchasRes.ok) {
        const data = await parchasRes.json();
        if (Array.isArray(data)) setParchas(data);
      }
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        if (Array.isArray(prodData)) setProducts(prodData);
      }
      if (shopRes && shopRes.ok) {
        const shopData = await shopRes.json();
        if (shopData?.name) setShopName(shopData.name);
      }
    } catch(err) {
      console.error(err);
    }
  };

  useEffect(() => { loadData(); }, []);

  // Re-fetch products when tab becomes visible again (e.g. owner updated prices)
  useEffect(() => {
    const handleVisibility = () => { if (document.visibilityState === 'visible') loadData(); };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [token]);

  const handleNewParcha = () => {
    setSelectedDate(getSuggestedParchaDate());
    setDateModalError('');
    setShowDateModal(true);
  };

  const handleDateConfirm = async () => {
    if (!selectedDate) { setDateModalError('कृपया तारीख चुनें'); return; }
    setIsCheckingDuplicate(true);
    setDateModalError('');
    try {
      const shopId = user?.shopId;
      const res = await fetch(`/api/parchas/check-duplicate?shopId=${shopId}&date=${selectedDate}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.exists) {
        setDateModalError(
          `⚠️ ${selectedDate} का पर्चा पहले से बन चुका है (Status: ${data.status}).\nकृपया उसे list से Edit करें या दूसरी तारीख चुनें।`
        );
        setIsCheckingDuplicate(false);
        return;
      }
      setShowDateModal(false);
      setEditingParchaId(null);
      setIsCreating(true);
    } catch (err) {
      setDateModalError('Server से connect नहीं हो पाया। फिर से कोशिश करें।');
    } finally {
      setIsCheckingDuplicate(false);
    }
  };

  const handleEditParcha = (id: string, viewOnly = false) => {
    setEditingParchaId(viewOnly ? 'view_only' : id);
    setIsCreating(true);
  };

  const handleDeleteParcha = (id: string) => {
    setConfirmAction({
      message: 'क्या आप सचमुच इस पर्चे को हटाना चाहते हैं? यह क्रिया पूर्ववत नहीं की जा सकती।',
      onConfirm: () => {
        setConfirmAction({
          message: 'अंतिम पुष्टि: इस पर्चे के सभी रिकॉर्ड स्थायी रूप से हटा दिए जाएंगे।',
          onConfirm: async () => {
            try {
              const res = await fetch(`/api/parchas/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
              });
              if (res.ok) { loadData(); }
              else {
                const data = await res.json();
                alert(`पर्चा हटाने में विफल: ${data.error}`);
              }
            } catch(err) { console.error(err); }
          }
        });
      }
    });
  };

  // Sidebar nav items including ShopTransfer
  const navItems = [
    { key: 'pos',      icon: <ShoppingBag className="w-4 h-4" />,                              label: 'Daily POS (दैनिक पर्चा)' },
    { key: 'expenses', icon: <Receipt className="w-4 h-4 text-orange-400" />,                  label: 'दुकान खर्चा' },
    { key: 'arrivals', icon: <Truck className="w-4 h-4 text-indigo-400" />,                    label: 'Maal Amad (माल आमद)' },
    { key: 'transfer', icon: <ArrowRightLeft className="w-4 h-4 text-violet-400" />,           label: 'Shop Transfer (माल ट्रांसफर)' },
    { key: 'dispatch', icon: <Package className="w-4 h-4 text-amber-400" />,                   label: 'Agent Dispatch' },
    { key: 'agents',   icon: <Users className="w-4 h-4 text-emerald-400" />,                   label: 'Commission Agents' },
  ];

  return (
    <div className="flex h-screen w-full bg-[#F8FAFC] font-sans text-slate-900 overflow-hidden relative">
      {isSidebarOpen && (
        <div onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/60 z-40 md:hidden transition-opacity duration-300" />
      )}

      {/* Date Selection Modal */}
      {showDateModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">तारीख चुनें</h3>
                <p className="text-xs text-slate-500 mt-0.5">किस दिन का पर्चा बनाना है?</p>
              </div>
              <button onClick={() => setShowDateModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2 mb-4 text-xs text-indigo-700">
              💡 {new Date().getHours() < 22
                ? `अभी ${format(new Date(), 'HH:mm')} बजे हैं — रात 10 बजे से पहले है, इसलिए कल का पर्चा suggest हो रहा है।`
                : `अभी ${format(new Date(), 'HH:mm')} बजे हैं — रात 10 बजे के बाद है, इसलिए आज का पर्चा suggest हो रहा है।`
              }
            </div>
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => { setSelectedDate(format(subDays(new Date(), 1), 'yyyy-MM-dd')); setDateModalError(''); }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-colors ${
                  selectedDate === format(subDays(new Date(), 1), 'yyyy-MM-dd')
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}>
                कल ({format(subDays(new Date(), 1), 'dd MMM')})
              </button>
              <button
                onClick={() => { setSelectedDate(format(new Date(), 'yyyy-MM-dd')); setDateModalError(''); }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold border transition-colors ${
                  selectedDate === format(new Date(), 'yyyy-MM-dd')
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}>
                आज ({format(new Date(), 'dd MMM')})
              </button>
            </div>
            <div className="mb-4">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">या कोई और तारीख चुनें</label>
              <input type="date" value={selectedDate}
                onChange={e => { setSelectedDate(e.target.value); setDateModalError(''); }}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-slate-50" />
            </div>
            {dateModalError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2.5 rounded-lg text-xs font-semibold mb-4 whitespace-pre-line">
                {dateModalError}
              </div>
            )}
            <div className="flex gap-3">
              <button onClick={() => setShowDateModal(false)}
                className="flex-1 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg hover:bg-slate-50">रद्द</button>
              <button onClick={handleDateConfirm} disabled={isCheckingDuplicate}
                className="flex-1 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700 shadow-sm disabled:opacity-50">
                {isCheckingDuplicate ? 'जाँच रहे हैं...' : 'पर्चा बनाएं'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 z-50 transform md:translate-x-0 md:static md:h-full transition-transform duration-300 ease-in-out ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <div>
            <h1 className="text-lg md:text-xl font-bold text-white tracking-tight">RJ-Liquor SaaS</h1>
            <p className="text-xs text-orange-500 font-medium mt-1 uppercase tracking-wider">Salesman POS</p>
          </div>
          <button onClick={() => setIsSidebarOpen(false)}
            className="p-1 px-2 text-slate-400 hover:text-white md:hidden block focus:outline-none bg-slate-800 hover:bg-slate-700 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map(({ key, icon, label }) => (
            <div key={key} onClick={() => { setActiveTab(key as any); setIsSidebarOpen(false); }}
              className={`w-full flex items-center px-4 py-2.5 rounded-lg transition-colors cursor-pointer ${
                activeTab === key ? 'bg-slate-800 text-white font-bold' : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
              }`}>
              <span className="mr-2">{icon}</span>
              <span className="text-sm font-semibold">{label}</span>
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center font-bold text-white uppercase">
              {user?.name?.slice(0, 2) || 'SM'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <button onClick={() => { setIsSidebarOpen(false); logout(); }}
                className="text-[10px] text-rose-400 font-bold uppercase tracking-widest hover:text-rose-300 transition-colors">Logout</button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {confirmAction && (
          <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-sm p-6 text-center">
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">क्या आप सुनिश्चित हैं?</h3>
              <p className="text-sm text-slate-500 mb-6">{confirmAction.message}</p>
              <div className="flex gap-3 justify-center">
                <button onClick={() => setConfirmAction(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg hover:bg-slate-50">रद्द</button>
                <button onClick={() => { const a = confirmAction.onConfirm; setConfirmAction(null); a(); }}
                  className="px-4 py-2 bg-rose-600 text-white text-sm font-bold rounded-lg hover:bg-rose-700">
                  {confirmAction.confirmText || 'पुष्टि करें'}
                </button>
              </div>
            </div>
          </div>
        )}

        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 md:gap-4">
            <button onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 md:hidden block focus:outline-none">
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs md:text-sm font-semibold text-slate-800 whitespace-nowrap">
              🏪 {shopName || user?.shopId || 'Shop'}
            </div>
            <span className="h-4 w-[1px] bg-slate-200"></span>
            <div className="text-xs md:text-sm text-slate-500 whitespace-nowrap">
              Date: <span className="font-bold text-slate-800">{format(new Date(), 'dd MMM yyyy')}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {activeTab === 'pos' && !isCreating && (
              <button onClick={handleNewParcha}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm hover:bg-indigo-700 transition-colors flex items-center gap-2">
                <PlusCircle className="w-4 h-4" /> New Parcha
              </button>
            )}
          </div>
        </header>

        <div className="p-6 flex-1 overflow-auto">
          {activeTab === 'pos' ? (
            !isCreating ? (
              <div className="space-y-6">
                <h1 className="text-sm font-black uppercase text-slate-400 tracking-widest">Recent Sales Slips</h1>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {parchas.map((p: any) => (
                    <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="bg-slate-100 px-2 py-0.5 rounded text-[11px] font-mono text-slate-500 font-bold mb-2 inline-block">{p.date}</div>
                          <div className="flex items-center gap-2">
                            <button onClick={() => handleEditParcha(p.id, true)}
                              className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest hover:underline">View</button>
                            {p.status === 'draft' && (
                              <>
                                <span className="text-slate-300">|</span>
                                <button onClick={() => handleEditParcha(p.id)}
                                  className="text-[10px] text-amber-600 font-bold uppercase tracking-widest hover:underline">Edit</button>
                                <span className="text-slate-300">|</span>
                                <button onClick={() => handleDeleteParcha(p.id)}
                                  className="text-[10px] text-rose-600 font-bold uppercase tracking-widest hover:underline">Delete</button>
                              </>
                            )}
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider ${
                          p.status === 'locked' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-600'
                        }`}>{p.status}</span>
                      </div>
                      <div className="space-y-4 font-mono">
                        <div className="flex justify-between items-baseline border-b border-slate-100 pb-3">
                          <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider font-sans">Total Sales</span>
                          <span className="text-xl font-black text-slate-900">₹{(p.totalSalesAmount || 0).toLocaleString()}</span>
                        </div>
                        {p.agentCircleTotal > 0 && (
                          <div className="flex justify-between text-sm">
                            <span className="text-slate-500">Circle (Agent)</span>
                            <span className="font-bold text-amber-600">₹{p.agentCircleTotal.toLocaleString()}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">Submitted</span>
                          <span className="font-bold text-emerald-600">₹{p.amountSubmitted.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">Pending (Udhari)</span>
                          <span className="font-bold text-rose-600">₹{p.outstanding.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {parchas.length === 0 && (
                    <div className="col-span-full py-16 text-center border-2 border-dashed border-slate-200 rounded-xl bg-white">
                      <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                      <p className="text-slate-500 font-medium">अभी तक कोई पर्चा नहीं बना।</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <ParchaEditor
                token={token}
                shopId={user?.shopId}
                parchaId={editingParchaId !== 'view_only' ? editingParchaId : null}
                viewOnly={editingParchaId === 'view_only'}
                products={products}
                initialDate={selectedDate}
                onClose={() => { setIsCreating(false); setEditingParchaId(null); }}
                onSave={() => { setIsCreating(false); setEditingParchaId(null); loadData(); }}
              />
            )
          ) : activeTab === 'expenses' ? (
            <ShopExpenseManager token={token!} shopId={user?.shopId!} />
          ) : activeTab === 'arrivals' ? (
            <StockArrivalsManager token={token} shopId={user?.shopId} products={products} />
          ) : activeTab === 'transfer' ? (
            <ShopTransferManager token={token} shopId={user?.shopId} products={products} />
          ) : activeTab === 'dispatch' ? (
            <AgentDispatchManager token={token} shopId={user?.shopId} products={products} />
          ) : (
            <CommissionAgentManager token={token} shopId={user?.shopId} />
          )}
        </div>
      </main>
    </div>
  );
}
