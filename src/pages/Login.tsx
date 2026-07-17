import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuthStore } from '../store';
import { LogIn } from 'lucide-react';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const login = useAuthStore(s => s.login);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      
      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }
      
      login(data.user, data.token);
      
      if (data.user.role === 'admin') navigate('/admin');
      else if (data.user.role === 'owner') navigate('/owner');
      else navigate('/salesman');
      
    } catch (err) {
      setError('Network error');
    }
  };

  const handleSeedAdmin = async () => {
    const res = await fetch('/api/auth/seed', { method: 'POST' });
    const data = await res.json();
    alert(data.message || data.error);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] font-sans text-slate-900 p-4">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
        {/* Top Header decoration */}
        <div className="h-2 bg-slate-900 w-full" />
        
        <div className="p-8 pb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 bg-slate-900 rounded flex items-center justify-center text-white">
              <LogIn className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">RJ-Liquor SaaS</h1>
              <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Secure Access Portal</p>
            </div>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-600 p-3 rounded text-[11px] font-bold uppercase tracking-wide">
                {error}
              </div>
            )}
            
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Username</label>
              <input 
                type="text" 
                className="w-full border border-slate-200 rounded px-3 py-2 text-sm font-sans focus:outline-none focus:border-indigo-500 bg-slate-50" 
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                placeholder="Enter your username"
              />
            </div>
            
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Password</label>
              <input 
                type="password" 
                className="w-full border border-slate-200 rounded px-3 py-2 text-sm font-sans focus:outline-none focus:border-indigo-500 bg-slate-50" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="••••••••"
              />
            </div>
            
            <div className="pt-2">
              <button 
                type="submit" 
                className="w-full py-2.5 px-4 bg-slate-900 text-white text-sm font-bold rounded shadow-sm hover:bg-slate-800 transition-colors flex items-center justify-center"
              >
                Sign In
              </button>
            </div>
          </form>
        </div>

        <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
           <button onClick={handleSeedAdmin} className="hover:text-slate-600 outline-none">Admin Init</button>
           <span>v1.0.0</span>
        </div>
      </div>
    </div>
  );
}
