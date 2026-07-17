import { useState, useEffect } from 'react';
import { useAuthStore } from '../store';
import { Users, PlusCircle, Menu, X } from 'lucide-react';

export default function AdminDashboard() {
  const { user, token, logout } = useAuthStore();
  const [owners, setOwners] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const loadUsers = async () => {
    try {
      const res = await fetch('/api/users', { headers: { Authorization: `Bearer ${token}` }});
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      if (Array.isArray(data)) {
        setOwners(data.filter((u: any) => u.role === 'owner'));
      }
    } catch(err) {
      console.error(err);
    }
  };

  useEffect(() => { loadUsers(); }, []);

  const handleCreateOwner = async (e: any) => {
    e.preventDefault();
    setErrorMsg('');
    const formData = new FormData(e.currentTarget);
    const payload = {
      name: formData.get('name'),
      username: formData.get('username'),
      password: formData.get('password'),
      phone: formData.get('phone')
    };
    
    try {
      const res = await fetch('/api/users/owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create owner');
      }
      
      setIsAdding(false);
      loadUsers();
    } catch(err: any) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="flex h-screen w-full bg-[#F8FAFC] font-sans text-slate-900 overflow-hidden relative">
      {/* Mobile Sidebar Backdrop Overlay */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)} 
          className="fixed inset-0 bg-slate-900/60 z-40 md:hidden transition-opacity duration-300"
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 z-50 transform md:translate-x-0 md:static md:h-full transition-transform duration-300 ease-in-out ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">RJ-Liquor SaaS</h1>
            <p className="text-xs text-sky-500 font-medium mt-1 uppercase tracking-wider">Admin Dashboard</p>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 px-2 text-slate-400 hover:text-white md:hidden block focus:outline-none bg-slate-800 hover:bg-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          <div 
            onClick={() => setIsSidebarOpen(false)}
            className="w-full flex items-center px-4 py-2.5 rounded-lg transition-colors bg-slate-800 text-white cursor-pointer"
          >
            <Users className="w-4 h-4 mr-2" />
            <span className="text-sm font-semibold">Owners Management</span>
          </div>
        </nav>
        <div className="p-4 border-t border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center font-bold text-white uppercase">{user?.name?.slice(0, 2) || 'AD'}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <button onClick={() => { setIsSidebarOpen(false); logout(); }} className="text-[10px] text-rose-400 font-bold uppercase tracking-widest hover:text-rose-300 transition-colors">Logout</button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 md:gap-4">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 md:hidden block focus:outline-none"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs md:text-sm font-semibold text-slate-800 whitespace-nowrap">System Administrator</div>
            <span className="h-4 w-[1px] bg-slate-200"></span>
            <div className="text-xs md:text-sm text-slate-500 whitespace-nowrap">
              Active Owners: <span className="font-bold text-slate-800">{owners.length}</span>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-emerald-600">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest whitespace-nowrap">Platform Healthy</span>
            </div>
          </div>
        </header>

        {/* Content Grid */}
        <div className="p-4 md:p-6 flex-1 overflow-auto max-w-6xl mx-auto w-full">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-sm font-black uppercase text-slate-400 tracking-widest">Registered Owners</h1>
            {!isAdding && (
              <button 
                onClick={() => setIsAdding(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm hover:bg-indigo-700 transition-colors flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" /> New Owner
              </button>
            )}
          </div>

          {isAdding && (
            <div className="bg-white p-6 rounded-xl shadow-sm mb-6 border border-slate-200">
              <h3 className="text-sm font-bold text-slate-800 mb-4 uppercase tracking-widest">Create New Owner Account</h3>
              {errorMsg && <div className="mb-4 text-[11px] font-bold text-rose-600 bg-rose-50 p-2 rounded uppercase tracking-wider">{errorMsg}</div>}
              <form onSubmit={handleCreateOwner} className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Full Name</label>
                  <input required name="name" className="w-full border border-slate-200 rounded p-2 text-sm font-sans focus:outline-none focus:border-indigo-500" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Username</label>
                  <input required name="username" className="w-full border border-slate-200 rounded p-2 text-sm font-sans focus:outline-none focus:border-indigo-500" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Password</label>
                  <input required name="password" type="password" className="w-full border border-slate-200 rounded p-2 text-sm font-sans focus:outline-none focus:border-indigo-500" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Phone</label>
                  <input required name="phone" className="w-full border border-slate-200 rounded p-2 text-sm font-sans focus:outline-none focus:border-indigo-500" />
                </div>
                <div className="col-span-2 flex justify-end gap-3 mt-4 pt-4 border-t border-slate-100">
                  <button type="button" onClick={() => setIsAdding(false)} className="px-4 py-2 border border-slate-200 text-slate-600 text-sm font-bold rounded-lg hover:bg-slate-50 transition-colors">Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700 shadow-sm transition-colors">Save Owner</button>
                </div>
              </form>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-bold">
                  <tr>
                    <th className="px-6 py-3">Owner Details</th>
                    <th className="px-6 py-3">Username</th>
                    <th className="px-6 py-3">Phone</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-slate-100 font-mono">
                  {owners.map(owner => (
                    <tr key={owner.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900 font-sans">{owner.name}</p>
                        <p className="text-[10px] text-slate-400 font-sans">ID: {owner.id.slice(0,8)}</p>
                      </td>
                      <td className="px-6 py-4 text-slate-600">@{owner.username}</td>
                      <td className="px-6 py-4 text-slate-600">{owner.phone || '—'}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[10px] rounded-full font-bold uppercase">Active</span>
                      </td>
                    </tr>
                  ))}
                  {owners.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-slate-400 font-sans text-sm">
                        No owners created yet. Click "New Owner" to get started.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
