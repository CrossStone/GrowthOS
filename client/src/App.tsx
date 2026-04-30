import { useState } from 'react';
import ParentDashboard from './components/parent/Dashboard';
import ChildDashboard from './components/child/Dashboard';

function App() {
  const [role, setRole] = useState<'家长' | '孩子'>('家长');

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-center gap-4">
          <button
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              role === '家长'
                ? 'bg-blue-500 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            onClick={() => setRole('家长')}
          >
            家长页面
          </button>
          <button
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              role === '孩子'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            onClick={() => setRole('孩子')}
          >
            孩子页面
          </button>
        </div>
      </header>

      <main className="p-6">
        <div className="max-w-7xl mx-auto">
          {role === '家长' ? <ParentDashboard /> : <ChildDashboard />}
        </div>
      </main>
    </div>
  );
}

export default App;
