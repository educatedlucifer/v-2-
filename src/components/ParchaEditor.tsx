import React, { useState, useEffect } from 'react';
import { Save, Send, FileText, X, Download, Edit } from 'lucide-react';
import { format } from 'date-fns';
import { exportSingleParchaToPDF } from '../utils/exportUtils';

interface ParchaEditorProps {
  token: string | null;
  shopId: string | undefined;
  parchaId: string | null;
  viewOnly: boolean;
  products: any[];
  initialDate?: string;
  onClose: () => void;
  onSave: () => void;
}

export default function ParchaEditor({
  token,
  shopId,
  parchaId,
  viewOnly,
  products,
  initialDate,
  onClose,
  onSave,
}: ParchaEditorProps) {
  const [date, setDate] = useState<string>(initialDate || format(new Date(), 'yyyy-MM-dd'));
  const [status, setStatus] = useState<'draft' | 'locked'>('draft');
  const [salesmanIds, setSalesmanIds] = useState<string[]>([]);
  const [amountSubmitted, setAmountSubmitted] = useState<number>(0);

  const [items, setItems] = useState<any[]>([]);

  // Expenses — loaded from ShopExpense independent collection (by date+shopId)
  const [expensesList, setExpensesList] = useState<any[]>([]);

  const [shopSalesmen, setShopSalesmen] = useState<any[]>([]);
  const [shopDetails, setShopDetails] = useState<{ name: string; location: string }>({
    name: 'दुकान ब्यौरा',
    location: 'वाइन्स'
  });

  const [agentTxs, setAgentTxs] = useState<any[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Load expenses from ShopExpense collection for given date
  const loadExpensesForDate = async (d: string) => {
    if (!shopId) return;
    try {
      const res = await fetch(`/api/shop-expenses?shopId=${shopId}&date=${d}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setExpensesList(Array.isArray(data) ? data : []);
      } else {
        setExpensesList([]);
      }
    } catch {
      setExpensesList([]);
    }
  };

  // Reload expenses when date changes (both create & edit mode)
  useEffect(() => {
    loadExpensesForDate(date);
  }, [date, shopId]);

  // 1. Initial Data Loading
  useEffect(() => {
    const initData = async () => {
      setIsLoading(true);
      setErrorMsg('');
      try {
        let currentAgentsList: any[] = [];
        if (shopId) {
          const agentsRes = await fetch(`/api/parchas/commission/agents?shopId=${shopId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (agentsRes.ok) {
            const agentsData = await agentsRes.json();
            currentAgentsList = agentsData;
          }
        }

        if (shopId) {
          const shopsRes = await fetch(`/api/shops`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (shopsRes.ok) {
            const shopsData = await shopsRes.json();
            const currentShop = shopsData.find((s: any) => s.id === shopId);
            if (currentShop) {
              setShopDetails({
                name: currentShop.name,
                location: currentShop.location || 'N/A'
              });
            }
          }
        }

        const usersRes = await fetch(`/api/users`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (usersRes.ok) {
          const usersData = await usersRes.json();
          const filteredSalesmen = usersData.filter(
            (u: any) => u.role === 'salesman' && u.shopId === shopId
          );
          setShopSalesmen(filteredSalesmen);
        }

        if (parchaId) {
          const res = await fetch(`/api/parchas/${parchaId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) throw new Error('Failed to load parcha details.');
          const data = await res.json();

          setDate(data.date);
          setStatus(data.status);
          if (data.salesmanId) {
            try {
              if (data.salesmanId.startsWith('[')) {
                setSalesmanIds(JSON.parse(data.salesmanId));
              } else {
                setSalesmanIds(data.salesmanId.split(',').map((x: string) => x.trim()).filter(Boolean));
              }
            } catch (e) {
              setSalesmanIds([data.salesmanId]);
            }
          } else {
            setSalesmanIds([]);
          }
          setAmountSubmitted(data.amountSubmitted || 0);

          const loadedItems = data.items.map((i: any) => ({
            productId: i.productId,
            category: i.category || 'English',
            name: i.name,
            openB: i.openB || 0, openH: i.openH || 0, openQ: i.openQ || 0,
            amadB: i.amadB || 0, amadH: i.amadH || 0, amadQ: i.amadQ || 0,
            bhejanB: i.bhejanB || 0, bhejanH: i.bhejanH || 0, bhejanQ: i.bhejanQ || 0,
            closeB: i.closeB || 0, closeH: i.closeH || 0, closeQ: i.closeQ || 0,
            rateB: i.rateB || 0, rateH: i.rateH || 0, rateQ: i.rateQ || 0,
          }));
          setItems(loadedItems);

          if (data.commissionTransactions && data.commissionTransactions.length > 0) {
            const txs = data.commissionTransactions.map((tx: any) => ({
              agentId: tx.agentId,
              agentName: currentAgentsList.find(a => a.id === tx.agentId)?.name || tx.agentName || 'कमीशन ग्राहक',
              items: tx.items || [],
              totalAmount: tx.totalAmount || 0,
              previousBalance: tx.previousBalance || 0,
              amountPaid: tx.amountPaid || 0,
              remainingBalance: tx.remainingBalance || 0,
            }));
            setAgentTxs(txs);
          }

          if (data.date && shopId) {
            try {
              const dispatchRes = await fetch(`/api/parchas/commission/agent-dispatch?date=${data.date}&shopId=${shopId}`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (dispatchRes.ok) {
                const dispatches = await dispatchRes.json();
                if (dispatches.length > 0) {
                  const mergedTxs = dispatches.map((d: any) => ({
                    agentId: d.agentId,
                    agentName: currentAgentsList.find((a: any) => a.id === d.agentId)?.name || d.agentName || 'कमीशन ग्राहक',
                    items: typeof d.items === 'string' ? JSON.parse(d.items) : (d.items || []),
                    totalAmount: d.totalAmount || 0,
                    previousBalance: d.previousBalance || 0,
                    amountPaid: d.amountPaid || 0,
                    remainingBalance: d.remainingBalance || 0,
                  }));
                  setAgentTxs(mergedTxs);
                }
              }
            } catch (e) {
              console.warn('Could not load agent dispatches:', e);
            }
          }
        } else {
          let prevParchaItemsMap = new Map();
          try {
            const listRes = await fetch('/api/parchas', {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (listRes.ok) {
              const parchasList = await listRes.json();
              const shopParchas = parchasList.filter((p: any) => p.shopId === shopId);
              if (shopParchas.length > 0) {
                const latestId = shopParchas[0].id;
                const detailsRes = await fetch(`/api/parchas/${latestId}`, {
                  headers: { Authorization: `Bearer ${token}` },
                });
                if (detailsRes.ok) {
                  const detailsData = await detailsRes.json();
                  detailsData.items.forEach((itm: any) => {
                    prevParchaItemsMap.set(itm.productId, {
                      closeB: itm.closeB || 0,
                      closeH: itm.closeH || 0,
                      closeQ: itm.closeQ || 0,
                    });
                  });
                }
              }
            }
          } catch (e) {
            console.warn('Failed to fetch previous closing stock:', e);
          }

          const initialItems = products.map((p) => {
            const prevStock = prevParchaItemsMap.get(p.id) || { closeB: 0, closeH: 0, closeQ: 0 };
            return {
              productId: p.id,
              category: p.category,
              name: p.name,
              openB: prevStock.closeB, openH: prevStock.closeH, openQ: prevStock.closeQ,
              amadB: 0, amadH: 0, amadQ: 0,
              bhejanB: 0, bhejanH: 0, bhejanQ: 0,
              closeB: 0, closeH: 0, closeQ: 0,
              rateB: p.priceBottle, rateH: p.priceHalf, rateQ: p.priceQuarter,
            };
          });
          initialItems.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
          setItems(initialItems);

          if (date && shopId) {
            try {
              const dispatchRes = await fetch(`/api/parchas/commission/agent-dispatch?date=${date}&shopId=${shopId}`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              if (dispatchRes.ok) {
                const dispatches = await dispatchRes.json();
                if (dispatches.length > 0) {
                  const mergedTxs = dispatches.map((d: any) => ({
                    agentId: d.agentId,
                    agentName: currentAgentsList.find((a: any) => a.id === d.agentId)?.name || 'कमीशन ग्राहक',
                    items: typeof d.items === 'string' ? JSON.parse(d.items) : (d.items || []),
                    totalAmount: d.totalAmount || 0,
                    previousBalance: d.previousBalance || 0,
                    amountPaid: d.amountPaid || 0,
                    remainingBalance: d.remainingBalance || 0,
                  }));
                  setAgentTxs(mergedTxs);
                }
              }
            } catch (e) {
              console.warn('Could not load agent dispatches for new parcha:', e);
            }
          }
        }
      } catch (err: any) {
        setErrorMsg(err.message || 'Error loading editor.');
      } finally {
        setIsLoading(false);
      }
    };

    initData();
  }, [parchaId, products, token, shopId]);

  // Reload agent dispatches when date changes (new parcha mode)
  useEffect(() => {
    if (!parchaId && date && shopId) {
      const loadDispatches = async () => {
        try {
          const agentsRes = await fetch(`/api/parchas/commission/agents?shopId=${shopId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const agentsList = agentsRes.ok ? await agentsRes.json() : [];
          const dispatchRes = await fetch(`/api/parchas/commission/agent-dispatch?date=${date}&shopId=${shopId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (dispatchRes.ok) {
            const dispatches = await dispatchRes.json();
            if (dispatches.length > 0) {
              setAgentTxs(dispatches.map((d: any) => ({
                agentId: d.agentId,
                agentName: agentsList.find((a: any) => a.id === d.agentId)?.name || 'कमीशन ग्राहक',
                items: typeof d.items === 'string' ? JSON.parse(d.items) : (d.items || []),
                totalAmount: d.totalAmount || 0,
                previousBalance: d.previousBalance || 0,
                amountPaid: d.amountPaid || 0,
                remainingBalance: d.remainingBalance || 0,
              })));
            } else {
              setAgentTxs([]);
            }
          }
        } catch (e) {
          console.warn('Could not reload dispatches on date change:', e);
        }
      };
      loadDispatches();
    }
  }, [date]);

  // Stock Arrivals auto-sync when date changes (CREATE mode only)
  useEffect(() => {
    if (!parchaId && items.length > 0 && date) {
      const syncArrivals = async () => {
        try {
          const res = await fetch(`/api/parchas/stock-arrivals/list?shopId=${shopId}&from=${date}&to=${date}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const arrivalsList = await res.json();
            const matchedArrivals = arrivalsList.filter((arr: any) => arr.parchaDate === date);
            const arrivalMap = new Map();
            matchedArrivals.forEach((arr: any) => {
              const prev = arrivalMap.get(arr.productId) || { qtyB: 0, qtyH: 0, qtyQ: 0 };
              arrivalMap.set(arr.productId, {
                qtyB: prev.qtyB + (arr.qtyB || 0),
                qtyH: prev.qtyH + (arr.qtyH || 0),
                qtyQ: prev.qtyQ + (arr.qtyQ || 0)
              });
            });
            setItems(prevItems => prevItems.map(item => {
              const arrival = arrivalMap.get(item.productId);
              return { ...item, amadB: arrival ? arrival.qtyB : 0, amadH: arrival ? arrival.qtyH : 0, amadQ: arrival ? arrival.qtyQ : 0 };
            }));
          }
        } catch (e) {
          console.warn('Failed to sync stock arrivals:', e);
        }
      };
      syncArrivals();
    }
  }, [date, parchaId]);

  // Calculations
  const getStockTotal = (item: any, type: 'B' | 'H' | 'Q') => {
    return (Number(item[`open${type}`]) || 0) + (Number(item[`amad${type}`]) || 0) - (Number(item[`bhejan${type}`]) || 0);
  };
  const getSale = (item: any, type: 'B' | 'H' | 'Q') => {
    return Math.max(0, getStockTotal(item, type) - (Number(item[`close${type}`]) || 0));
  };
  const getRowTotal = (item: any) =>
    getSale(item, 'B') * (Number(item.rateB) || 0)
    + getSale(item, 'H') * (Number(item.rateH) || 0)
    + getSale(item, 'Q') * (Number(item.rateQ) || 0);
  const categorySales = (catName: string) =>
    items.filter(i => i.category === catName).reduce((sum, i) => sum + getRowTotal(i), 0);

  const regularSalesAmount = items.reduce((sum, i) => sum + getRowTotal(i), 0);
  const agentCircleTotal = agentTxs.reduce((sum, t) => sum + (Number(t.totalAmount) || 0), 0);
  const parchaKiValue = regularSalesAmount + agentCircleTotal;
  const totalExpenses = expensesList.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const shreeshesh = parchaKiValue - totalExpenses;
  const outstanding = shreeshesh - amountSubmitted;

  const handleItemChange = (index: number, field: string, value: string) => {
    const updated = [...items];
    updated[index][field] = Number(value) || 0;
    setItems(updated);
  };

  const handleSaveParchaSubmit = async (saveStatus: 'draft' | 'locked') => {
    setErrorMsg('');
    setIsLoading(true);
    const processedItems = items.map(i => ({
      ...i,
      saleB: getSale(i, 'B'), saleH: getSale(i, 'H'), saleQ: getSale(i, 'Q'),
      totalAmount: getRowTotal(i),
    }));
    const payload = {
      shopId, date,
      englishSales: categorySales('English'),
      beerSales: categorySales('Beer'),
      desiSales: categorySales('Desi'),
      totalSalesAmount: regularSalesAmount,
      agentCircleTotal,
      parchaKiValue,
      expenses: totalExpenses,
      expenseItems: JSON.stringify(expensesList),
      amountSubmitted,
      shreeshesh,
      outstanding,
      status: saveStatus,
      items: processedItems,
      salesmanId: JSON.stringify(salesmanIds),
      commissionTransactions: agentTxs,
    };
    try {
      const url = parchaId ? `/api/parchas/${parchaId}` : '/api/parchas';
      const method = parchaId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to save daily parcha.');
      }
      onSave();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error occurred while saving parcha.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportPDF = async () => {
    const salesmanName = salesmanIds.map(id => shopSalesmen.find(s => s.id === id)?.name || id).join(', ') || 'N/A';
    const processedItems = items.map(i => ({
      ...i,
      saleB: getSale(i, 'B'), saleH: getSale(i, 'H'), saleQ: getSale(i, 'Q'),
      totalAmount: getRowTotal(i),
    }));
    await exportSingleParchaToPDF(
      'शिव शक्ति ग्रुप', shopDetails.name, shopDetails.location, shopId || 'N/A',
      salesmanName, date, processedItems, totalExpenses, regularSalesAmount,
      amountSubmitted, outstanding, {}, agentTxs
    );
  };

  if (isLoading && items.length === 0) {
    return <div className="py-20 text-center text-slate-500 font-sans font-bold">लोड हो रहा है...</div>;
  }

  const renderCircleSmartItem = (item: any, iIdx: number) => {
    const hasB  = (item.qtyB  || 0) > 0;
    const hasH  = (item.qtyH  || 0) > 0;
    const hasQ  = (item.qtyQ  || 0) > 0;
    const hasBP = (item.qtyBP || 0) > 0;
    const hasHP = (item.qtyHP || 0) > 0;
    const hasQP = (item.qtyQP || 0) > 0;
    const hasP  = (item.qtyP  || 0) > 0;
    const hasAnyLoose = hasB || hasH || hasQ;
    const hasAnyPeti  = hasBP || hasHP || hasQP || hasP;
    if (!hasAnyLoose && !hasAnyPeti) return null;
    const itemAmount = Number(item.amount) || 0;
    return (
      <div key={iIdx} className="px-3 py-2.5 border-b border-amber-50 last:border-0">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-bold text-slate-800 font-sans">{item.name}</span>
          <span className="text-xs font-black text-amber-700 font-mono">₹{itemAmount.toLocaleString()}</span>
        </div>
        {hasAnyLoose && (
          <div className="flex flex-wrap gap-1.5 mb-1.5">
            {hasB && (<div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1"><span className="text-slate-500 font-bold">🍾 बोतल</span><span className="font-black text-slate-800 font-mono">{item.qtyB}</span><span className="text-slate-300">×</span><span className="text-indigo-600 font-bold font-mono">₹{item.rateB || 0}</span><span className="text-slate-400">= <strong className="text-slate-700">₹{((item.qtyB || 0) * (item.rateB || 0)).toLocaleString()}</strong></span></div>)}
            {hasH && (<div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1"><span className="text-slate-500 font-bold">½ अधा</span><span className="font-black text-slate-800 font-mono">{item.qtyH}</span><span className="text-slate-300">×</span><span className="text-indigo-600 font-bold font-mono">₹{item.rateH || 0}</span><span className="text-slate-400">= <strong className="text-slate-700">₹{((item.qtyH || 0) * (item.rateH || 0)).toLocaleString()}</strong></span></div>)}
            {hasQ && (<div className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1"><span className="text-slate-500 font-bold">¼ पव्वा</span><span className="font-black text-slate-800 font-mono">{item.qtyQ}</span><span className="text-slate-300">×</span><span className="text-indigo-600 font-bold font-mono">₹{item.rateQ || 0}</span><span className="text-slate-400">= <strong className="text-slate-700">₹{((item.qtyQ || 0) * (item.rateQ || 0)).toLocaleString()}</strong></span></div>)}
          </div>
        )}
        {hasAnyPeti && (
          <div className="flex flex-wrap gap-1.5">
            {hasBP && (<div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1"><span className="text-amber-600 font-bold">📦 बो.पेटी</span><span className="font-black text-slate-800 font-mono">{item.qtyBP}</span><span className="text-slate-300">×</span><span className="text-amber-600 font-bold font-mono">₹{item.rateBP || 0}</span><span className="text-slate-400">= <strong className="text-amber-700">₹{((item.qtyBP || 0) * (item.rateBP || 0)).toLocaleString()}</strong></span></div>)}
            {hasHP && (<div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1"><span className="text-amber-600 font-bold">📦 अ.पेटी</span><span className="font-black text-slate-800 font-mono">{item.qtyHP}</span><span className="text-slate-300">×</span><span className="text-amber-600 font-bold font-mono">₹{item.rateHP || 0}</span><span className="text-slate-400">= <strong className="text-amber-700">₹{((item.qtyHP || 0) * (item.rateHP || 0)).toLocaleString()}</strong></span></div>)}
            {hasQP && (<div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1"><span className="text-amber-600 font-bold">📦 प.पेटी</span><span className="font-black text-slate-800 font-mono">{item.qtyQP}</span><span className="text-slate-300">×</span><span className="text-amber-600 font-bold font-mono">₹{item.rateQP || 0}</span><span className="text-slate-400">= <strong className="text-amber-700">₹{((item.qtyQP || 0) * (item.rateQP || 0)).toLocaleString()}</strong></span></div>)}
            {hasP && !hasBP && !hasHP && !hasQP && (<div className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1"><span className="text-amber-600 font-bold">📦 पेटी</span><span className="font-black text-slate-800 font-mono">{item.qtyP}</span><span className="text-slate-300">×</span><span className="text-amber-600 font-bold font-mono">₹{item.rateP || (item.rateB * 12) || 0}</span><span className="text-slate-400">= <strong className="text-amber-700">₹{((item.qtyP || 0) * (item.rateP || (item.rateB * 12) || 0)).toLocaleString()}</strong></span></div>)}
          </div>
        )}
      </div>
    );
  };

  const renderCategoryGrid = (categoryName: string, titleHindi: string) => {
    const catItems = items.filter(i => i.category === categoryName);
    if (catItems.length === 0) return null;
    const isBeer = categoryName === 'Beer';
    const isDesi = categoryName === 'Desi' || categoryName === 'DesiPrint';
    const labelB = isBeer ? '650ml' : isDesi ? 'बोतल' : 'बो.';
    const labelH = isBeer ? '500ml' : isDesi ? '' : 'अ.';
    const labelQ = isBeer ? '330ml' : isDesi ? 'पव्वा' : 'प.';
    const colSpanCount = isDesi ? 2 : 3;
    return (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm mb-6">
        <div className="px-5 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h3 className="font-extrabold text-sm text-slate-805 uppercase tracking-wider">★ {categoryName} Category — {titleHindi}</h3>
          <span className="bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full">₹{categorySales(categoryName).toLocaleString()}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse min-w-[1200px]">
            <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-extrabold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left w-64" rowSpan={2}>ब्रांड नाम (Brand Name)</th>
                <th className="px-2 py-1 bg-slate-100/50" colSpan={colSpanCount}>प्रारंभिक शेष (Open)</th>
                <th className="px-2 py-1 bg-indigo-50/20" colSpan={colSpanCount}>आमद (Amad/Recv)</th>
                <th className="px-2 py-1 bg-rose-50/20" colSpan={colSpanCount}>भेजान (Bhejan/Send)</th>
                <th className="px-2 py-1 bg-slate-150/50" colSpan={colSpanCount}>कुल योग (Total)</th>
                <th className="px-2 py-1 bg-amber-50/20" colSpan={colSpanCount}>शेष पोटा (Close)</th>
                <th className="px-2 py-1 bg-emerald-50/20" colSpan={colSpanCount}>बिक्री (Sales)</th>
                <th className="px-2 py-1 bg-slate-100/50" colSpan={colSpanCount}>बिक्री दर (Rate)</th>
                <th className="px-4 py-3 text-right" rowSpan={2}>कुल मूल्य (Total Amount)</th>
              </tr>
              <tr className="text-[9px] text-slate-400 border-b border-slate-100">
                <th className="px-1.5 py-1">{labelB}</th>
                {!isDesi && <th className="px-1.5 py-1">{labelH}</th>}
                <th className="px-1.5 py-1">{labelQ}</th>
                <th className="px-1.5 py-1">{labelB}</th>
                {!isDesi && <th className="px-1.5 py-1">{labelH}</th>}
                <th className="px-1.5 py-1">{labelQ}</th>
                <th className="px-1.5 py-1">{labelB}</th>
                {!isDesi && <th className="px-1.5 py-1">{labelH}</th>}
                <th className="px-1.5 py-1">{labelQ}</th>
                <th className="px-1.5 py-1">{labelB}</th>
                {!isDesi && <th className="px-1.5 py-1">{labelH}</th>}
                <th className="px-1.5 py-1">{labelQ}</th>
                <th className="px-1.5 py-1">{labelB}</th>
                {!isDesi && <th className="px-1.5 py-1">{labelH}</th>}
                <th className="px-1.5 py-1">{labelQ}</th>
                <th className="px-1.5 py-1">{labelB}</th>
                {!isDesi && <th className="px-1.5 py-1">{labelH}</th>}
                <th className="px-1.5 py-1">{labelQ}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700 font-mono">
              {catItems.map(item => {
                const originalIndex = items.findIndex(it => it.productId === item.productId);
                return (
                  <tr key={item.productId} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-2 text-left font-bold text-slate-900 font-sans">{item.name}</td>
                    <td className="px-1.5 py-1"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-slate-200 rounded py-0.5 focus:border-indigo-500 outline-none bg-slate-50" value={item.openB} onChange={e => handleItemChange(originalIndex, 'openB', e.target.value)} /></td>
                    {!isDesi && <td className="px-1.5 py-1"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-slate-200 rounded py-0.5 focus:border-indigo-500 outline-none bg-slate-50" value={item.openH} onChange={e => handleItemChange(originalIndex, 'openH', e.target.value)} /></td>}
                    <td className="px-1.5 py-1"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-slate-200 rounded py-0.5 focus:border-indigo-500 outline-none bg-slate-50" value={item.openQ} onChange={e => handleItemChange(originalIndex, 'openQ', e.target.value)} /></td>
                    <td className="px-1.5 py-1 bg-indigo-50/5"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-indigo-200 rounded py-0.5 focus:border-indigo-500 outline-none bg-indigo-50/20" value={item.amadB} onChange={e => handleItemChange(originalIndex, 'amadB', e.target.value)} /></td>
                    {!isDesi && <td className="px-1.5 py-1 bg-indigo-50/5"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-indigo-200 rounded py-0.5 focus:border-indigo-500 outline-none bg-indigo-50/20" value={item.amadH} onChange={e => handleItemChange(originalIndex, 'amadH', e.target.value)} /></td>}
                    <td className="px-1.5 py-1 bg-indigo-50/5"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-indigo-200 rounded py-0.5 focus:border-indigo-500 outline-none bg-indigo-50/20" value={item.amadQ} onChange={e => handleItemChange(originalIndex, 'amadQ', e.target.value)} /></td>
                    <td className="px-1.5 py-1 bg-rose-50/5"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-rose-200 rounded py-0.5 focus:border-rose-400 outline-none bg-rose-50/20" value={item.bhejanB} onChange={e => handleItemChange(originalIndex, 'bhejanB', e.target.value)} /></td>
                    {!isDesi && <td className="px-1.5 py-1 bg-rose-50/5"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-rose-200 rounded py-0.5 focus:border-rose-400 outline-none bg-rose-50/20" value={item.bhejanH} onChange={e => handleItemChange(originalIndex, 'bhejanH', e.target.value)} /></td>}
                    <td className="px-1.5 py-1 bg-rose-50/5"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-rose-200 rounded py-0.5 focus:border-rose-400 outline-none bg-rose-50/20" value={item.bhejanQ} onChange={e => handleItemChange(originalIndex, 'bhejanQ', e.target.value)} /></td>
                    <td className="px-1.5 py-1 text-slate-500">{getStockTotal(item, 'B')}</td>
                    {!isDesi && <td className="px-1.5 py-1 text-slate-500">{getStockTotal(item, 'H')}</td>}
                    <td className="px-1.5 py-1 text-slate-500">{getStockTotal(item, 'Q')}</td>
                    <td className="px-1.5 py-1 bg-amber-50/10"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-amber-200 rounded py-0.5 focus:border-amber-500 outline-none bg-amber-50/30" value={item.closeB} onChange={e => handleItemChange(originalIndex, 'closeB', e.target.value)} /></td>
                    {!isDesi && <td className="px-1.5 py-1 bg-amber-50/10"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-amber-200 rounded py-0.5 focus:border-amber-500 outline-none bg-amber-50/30" value={item.closeH} onChange={e => handleItemChange(originalIndex, 'closeH', e.target.value)} /></td>}
                    <td className="px-1.5 py-1 bg-amber-50/10"><input disabled={viewOnly || status === 'locked'} type="number" className="w-10 text-center border border-amber-200 rounded py-0.5 focus:border-amber-500 outline-none bg-amber-50/30" value={item.closeQ} onChange={e => handleItemChange(originalIndex, 'closeQ', e.target.value)} /></td>
                    <td className="px-1.5 py-1 font-bold text-emerald-700 bg-emerald-50/20">{getSale(item, 'B')}</td>
                    {!isDesi && <td className="px-1.5 py-1 font-bold text-emerald-700 bg-emerald-50/20">{getSale(item, 'H')}</td>}
                    <td className="px-1.5 py-1 font-bold text-emerald-700 bg-emerald-50/20">{getSale(item, 'Q')}</td>
                    <td className="px-1.5 py-1 text-indigo-600 font-bold">₹{item.rateB}</td>
                    {!isDesi && <td className="px-1.5 py-1 text-indigo-600 font-bold">₹{item.rateH}</td>}
                    <td className="px-1.5 py-1 text-indigo-600 font-bold">₹{item.rateQ}</td>
                    <td className="px-4 py-2 text-right font-black text-slate-900 font-mono">₹{getRowTotal(item).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navigation Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
            <X size={18} className="text-slate-600" />
          </button>
          <div>
            <h1 className="font-extrabold text-slate-900 text-sm">📋 दैनिक पर्चा (Daily Registry)</h1>
            <p className="text-[11px] text-slate-500">{shopDetails.name} • {shopDetails.location}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status === 'locked' && (<span className="bg-red-100 text-red-700 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">🔒 Locked</span>)}
          {status === 'draft' && (<span className="bg-amber-100 text-amber-700 text-[10px] font-black px-2.5 py-1 rounded-full uppercase">✏️ Draft</span>)}
          {!viewOnly && (
            <>
              <button onClick={handleExportPDF} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"><Download size={14} /> PDF</button>
              {status !== 'locked' && (
                <>
                  <button onClick={() => handleSaveParchaSubmit('draft')} disabled={isLoading} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg transition-colors disabled:opacity-50"><Save size={14} /> {isLoading ? 'सेव...' : 'Draft सेव'}</button>
                  <button onClick={() => handleSaveParchaSubmit('locked')} disabled={isLoading} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50"><Send size={14} /> {isLoading ? '...' : 'Lock & Submit'}</button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 py-6">
        {errorMsg && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2">
            <span className="text-red-600 font-bold text-sm">⚠️ {errorMsg}</span>
          </div>
        )}

        {/* Date & Salesman */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">📅 तारीख (Date)</label>
              <input type="date" disabled={viewOnly || status === 'locked'} value={date} onChange={e => setDate(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono focus:border-indigo-400 outline-none bg-slate-50" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">👤 सेल्समैन (Salesman)</label>
              {viewOnly || status === 'locked' ? (
                <div className="flex flex-wrap gap-2">
                  {salesmanIds.map(id => { const sm = shopSalesmen.find(s => s.id === id); return <span key={id} className="bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full">{sm?.name || id}</span>; })}
                  {salesmanIds.length === 0 && <span className="text-slate-400 text-sm">कोई सेल्समैन नहीं चुना</span>}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {shopSalesmen.map(sm => (
                    <label key={sm.id} className="flex items-center gap-2 cursor-pointer bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 hover:border-indigo-300 transition-colors">
                      <input type="checkbox" checked={salesmanIds.includes(sm.id)} onChange={e => { if (e.target.checked) setSalesmanIds(prev => [...prev, sm.id]); else setSalesmanIds(prev => prev.filter(x => x !== sm.id)); }} className="w-4 h-4 accent-indigo-600" />
                      <span className="text-xs font-bold text-slate-700">{sm.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {renderCategoryGrid('English', 'अंग्रेजी शराब')}
        {renderCategoryGrid('Beer', 'बियर')}
        {renderCategoryGrid('Desi', 'देसी शराब')}

        {/* Sales Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6 shadow-sm">
          <h2 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider mb-4">📊 बिक्री सारांश (Sales Summary)</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-purple-50 rounded-xl p-4 border border-purple-100"><p className="text-[10px] font-bold text-purple-600 uppercase mb-1">🥃 English Sales</p><p className="text-lg font-black text-purple-800 font-mono">₹{categorySales('English').toLocaleString()}</p></div>
            <div className="bg-yellow-50 rounded-xl p-4 border border-yellow-100"><p className="text-[10px] font-bold text-yellow-600 uppercase mb-1">🍺 Beer Sales</p><p className="text-lg font-black text-yellow-800 font-mono">₹{categorySales('Beer').toLocaleString()}</p></div>
            <div className="bg-orange-50 rounded-xl p-4 border border-orange-100"><p className="text-[10px] font-bold text-orange-600 uppercase mb-1">🍶 Desi Sales</p><p className="text-lg font-black text-orange-800 font-mono">₹{categorySales('Desi').toLocaleString()}</p></div>
            <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100"><p className="text-[10px] font-bold text-emerald-600 uppercase mb-1">📋 कुल नियमित बिक्री</p><p className="text-lg font-black text-emerald-800 font-mono">₹{regularSalesAmount.toLocaleString()}</p></div>
          </div>
        </div>

        {/* Commission / Circle Transactions */}
        {agentTxs.length > 0 && (
          <div className="bg-white rounded-xl border border-amber-200 p-5 mb-6 shadow-sm">
            <h2 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider mb-4">🔄 कमीशन सर्कल (Commission Circle)</h2>
            <div className="space-y-3">
              {agentTxs.map((tx, idx) => (
                <div key={idx} className="bg-amber-50 rounded-lg p-3 border border-amber-100">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-amber-800">{tx.agentName}</span>
                    <span className="text-xs font-black text-amber-700 font-mono">₹{(tx.totalAmount || 0).toLocaleString()}</span>
                  </div>
                  {tx.items && tx.items.length > 0 && (
                    <div className="space-y-1">
                      {tx.items.map((item: any, iIdx: number) => renderCircleSmartItem(item, iIdx))}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-slate-500">
                    <span>पिछला बकाया: <strong className="text-slate-700">₹{(tx.previousBalance || 0).toLocaleString()}</strong></span>
                    <span>भुगतान: <strong className="text-emerald-700">₹{(tx.amountPaid || 0).toLocaleString()}</strong></span>
                    <span>शेष: <strong className="text-red-600">₹{(tx.remainingBalance || 0).toLocaleString()}</strong></span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-amber-100 flex justify-between items-center">
              <span className="text-xs font-bold text-amber-700">कुल सर्कल राशि</span>
              <span className="text-sm font-black text-amber-800 font-mono">₹{agentCircleTotal.toLocaleString()}</span>
            </div>
          </div>
        )}

        {/* Expenses Section — READ ONLY, auto-loaded from ShopExpenseManager */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider">💸 खर्च (Expenses)</h2>
            <span className="text-[10px] text-slate-400 font-semibold bg-slate-100 px-2.5 py-1 rounded-full">
              📋 दुकान खर्चा टैब से auto-load
            </span>
          </div>
          {expensesList.length === 0 ? (
            <p className="text-slate-400 text-xs text-center py-4">इस तारीख का कोई खर्चा नहीं — &quot;दुकान खर्चा&quot; टैब में जाकर जोड़ें</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {expensesList.map((exp, idx) => (
                <div key={exp.id || idx} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full text-[10px] font-black flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800">{exp.name}</p>
                    {exp.note && <p className="text-[10px] text-slate-400">{exp.note}</p>}
                  </div>
                  <span className="font-black text-slate-900 font-mono text-sm">₹{Number(exp.amount).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
          {expensesList.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between items-center">
              <span className="text-xs font-bold text-slate-600">कुल खर्च</span>
              <span className="text-sm font-black text-rose-700 font-mono">₹{totalExpenses.toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Final Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6 shadow-sm">
          <h2 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider mb-4">🧾 अंतिम हिसाब (Final Summary)</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
            <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
              <p className="text-[10px] font-bold text-blue-600 uppercase mb-1">📋 पर्चा की वैल्यू</p>
              <p className="text-lg font-black text-blue-800 font-mono">₹{parchaKiValue.toLocaleString()}</p>
              <p className="text-[9px] text-blue-400 mt-1">नियमित + सर्कल</p>
            </div>
            <div className="bg-rose-50 rounded-xl p-4 border border-rose-100">
              <p className="text-[10px] font-bold text-rose-600 uppercase mb-1">💸 कुल खर्च</p>
              <p className="text-lg font-black text-rose-800 font-mono">₹{totalExpenses.toLocaleString()}</p>
            </div>
            <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
              <p className="text-[10px] font-bold text-indigo-600 uppercase mb-1">✨ श्री शेष</p>
              <p className="text-lg font-black text-indigo-800 font-mono">₹{shreeshesh.toLocaleString()}</p>
              <p className="text-[9px] text-indigo-400 mt-1">पर्चा वैल्यू − खर्च</p>
            </div>
          </div>
          <div className="flex items-center gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200">
            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wider">💰 जमा राशि (Amount Submitted)</label>
              <input
                disabled={viewOnly || status === 'locked'}
                type="number"
                value={amountSubmitted}
                onChange={e => setAmountSubmitted(Number(e.target.value) || 0)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono focus:border-emerald-400 outline-none bg-white"
              />
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold text-slate-600 uppercase mb-1.5">📌 बकाया (Outstanding)</p>
              <div className={`text-xl font-black font-mono px-3 py-2 rounded-lg ${outstanding > 0 ? 'text-red-700 bg-red-50' : outstanding < 0 ? 'text-emerald-700 bg-emerald-50' : 'text-slate-600 bg-slate-100'}`}>
                ₹{outstanding.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
