
import React, { useState, useMemo } from 'react';
import { Bar, Product, DayOfWeek } from '../types';
import { 
  BarChart, Bar as RechartsBar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend 
} from 'recharts';
import { Download, TrendingUp, Users, PieChart as PieIcon, DollarSign, Package } from 'lucide-react';

interface ReportsProps {
  bars: Bar[];
  products: Product[];
}

export const Reports: React.FC<ReportsProps> = ({ bars, products }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'clients' | 'products'>('overview');

  // --- CALCOLI DEI DATI ---

  // 1. Calcolo Totali Generali (Mensili stimati = Settimana * 4)
  const stats = useMemo(() => {
    let monthlyRevenue = 0;
    let monthlyItems = 0;
    const zoneRevenue: Record<string, number> = {};

    bars.forEach(bar => {
      if (!bar.isActive) return;
      
      let barWeeklyRevenue = 0;
      let barWeeklyItems = 0;

      // Itera su tutti i giorni della settimana
      Object.values(bar.weeklyOrder).forEach(dayOrder => {
        Object.entries(dayOrder).forEach(([pid, qty]) => {
          const quantity = qty as number;
          const product = products.find(p => p.id === pid);
          if (product) {
            const price = bar.customPrices[pid] ?? product.basePrice;
            barWeeklyRevenue += price * quantity;
            barWeeklyItems += quantity;
          }
        });
      });

      // Moltiplica per 4 settimane
      monthlyRevenue += barWeeklyRevenue * 4;
      monthlyItems += barWeeklyItems * 4;

      // Aggrega per Zona
      const zone = bar.zone || 'Altro';
      zoneRevenue[zone] = (zoneRevenue[zone] || 0) + (barWeeklyRevenue * 4);
    });

    return {
      monthlyRevenue,
      monthlyItems,
      avgTicket: bars.filter(b => b.isActive).length ? (monthlyRevenue / bars.filter(b => b.isActive).length) : 0,
      zoneData: Object.entries(zoneRevenue)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
    };
  }, [bars, products]);

  // 2. Classifica Clienti
  const clientRanking = useMemo(() => {
    return bars
      .filter(b => b.isActive)
      .map(bar => {
        let weeklyRev = 0;
        let weeklyQty = 0;
        
        Object.values(bar.weeklyOrder).forEach(dayOrder => {
          Object.entries(dayOrder).forEach(([pid, qty]) => {
            const quantity = qty as number;
            const product = products.find(p => p.id === pid);
            if (product) {
              const price = bar.customPrices[pid] ?? product.basePrice;
              weeklyRev += price * quantity;
              weeklyQty += quantity;
            }
          });
        });

        return {
          id: bar.id,
          name: bar.name,
          monthlyRev: weeklyRev * 4,
          monthlyQty: weeklyQty * 4,
          zone: bar.zone
        };
      })
      .sort((a, b) => b.monthlyRev - a.monthlyRev);
  }, [bars, products]);

  // 3. Analisi Prodotti
  const productStats = useMemo(() => {
    const counts: Record<string, number> = {};
    const categoryCounts: Record<string, number> = {};

    bars.forEach(bar => {
      if (!bar.isActive) return;
      Object.values(bar.weeklyOrder).forEach(dayOrder => {
        Object.entries(dayOrder).forEach(([pid, qty]) => {
          const quantity = qty as number;
          // Totale mensile stimato
          counts[pid] = (counts[pid] || 0) + (quantity * 4);
          
          const product = products.find(p => p.id === pid);
          if (product) {
             categoryCounts[product.category] = (categoryCounts[product.category] || 0) + (quantity * 4);
          }
        });
      });
    });

    const topList = Object.entries(counts)
      .map(([pid, total]) => {
        const p = products.find(pr => pr.id === pid);
        return p ? { ...p, total } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (b?.total || 0) - (a?.total || 0));

    const pieData = Object.entries(categoryCounts).map(([name, value]) => ({ name, value }));

    return { topList, pieData };
  }, [bars, products]);

  // --- EXPORT CSV ---
  const downloadCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    
    // Header
    csvContent += "Bar,Zona,Pezzi Mensili,Fatturato Mensile Stimato\n";
    
    // Rows
    clientRanking.forEach(client => {
      const row = `"${client.name}","${client.zone}",${client.monthlyQty},${client.monthlyRev.toFixed(2)}`;
      csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "report_clienti_lacroissanteria.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#ef4444', '#8b5cf6'];

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      
      {/* Header & Export */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <div>
           <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
             <TrendingUp className="text-amber-600" /> Report & Statistiche
           </h2>
           <p className="text-slate-500 text-sm mt-1">Analisi basata sugli ordini settimanali attivi</p>
        </div>
        <button 
          onClick={downloadCSV}
          className="mt-4 md:mt-0 flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-5 py-2.5 rounded-lg shadow-md font-medium transition-all active:scale-95"
        >
          <Download size={18} /> Scarica CSV Clienti
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        <button 
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition-colors whitespace-nowrap ${activeTab === 'overview' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
        >
           <DollarSign size={18} /> Panoramica Finanziaria
        </button>
        <button 
          onClick={() => setActiveTab('clients')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition-colors whitespace-nowrap ${activeTab === 'clients' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
        >
           <Users size={18} /> Analisi Clienti
        </button>
        <button 
          onClick={() => setActiveTab('products')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition-colors whitespace-nowrap ${activeTab === 'products' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
        >
           <PieIcon size={18} /> Analisi Prodotti
        </button>
      </div>

      {/* Content */}
      
      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
           {/* KPI Cards */}
           <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-green-500">
                <p className="text-slate-500 font-medium mb-1">Fatturato Mensile (Stimato)</p>
                <h3 className="text-3xl font-black text-slate-800">€ {stats.monthlyRevenue.toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</h3>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-amber-500">
                <p className="text-slate-500 font-medium mb-1">Pezzi Mensili (Stimati)</p>
                <h3 className="text-3xl font-black text-slate-800">{stats.monthlyItems.toLocaleString()} <span className="text-lg text-slate-400 font-normal">pz</span></h3>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-blue-500">
                <p className="text-slate-500 font-medium mb-1">Valore Medio Cliente / Mese</p>
                <h3 className="text-3xl font-black text-slate-800">€ {stats.avgTicket.toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</h3>
              </div>
           </div>

           {/* Chart */}
           <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-800 mb-6">Fatturato per Zona (Mensile)</h3>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.zoneData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" width={100} tick={{fill: '#64748b', fontSize: 12, fontWeight: 'bold'}} />
                    <Tooltip formatter={(value: number) => `€ ${value.toFixed(2)}`} cursor={{fill: 'transparent'}} />
                    <RechartsBar dataKey="value" fill="#f59e0b" radius={[0, 4, 4, 0]} barSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
           </div>
        </div>
      )}

      {/* TAB 2: CLIENTS */}
      {activeTab === 'clients' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
             <h3 className="font-bold text-slate-700">Classifica Fatturato Clienti</h3>
             <span className="text-xs font-bold bg-amber-100 text-amber-700 px-2 py-1 rounded-full">{clientRanking.length} Clienti Attivi</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-white border-b border-slate-200">
                   <th className="px-6 py-3 font-bold text-slate-600">Rank</th>
                   <th className="px-6 py-3 font-bold text-slate-600">Cliente</th>
                   <th className="px-6 py-3 font-bold text-slate-600">Zona</th>
                   <th className="px-6 py-3 font-bold text-slate-600 text-right">Pezzi / Mese</th>
                   <th className="px-6 py-3 font-bold text-slate-600 text-right">Fatturato / Mese</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clientRanking.map((client, idx) => (
                  <tr key={client.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <span className={`
                        w-8 h-8 flex items-center justify-center rounded-full font-bold text-xs
                        ${idx === 0 ? 'bg-amber-400 text-white' : idx === 1 ? 'bg-slate-300 text-slate-600' : idx === 2 ? 'bg-orange-200 text-orange-700' : 'bg-slate-100 text-slate-500'}
                      `}>
                        {idx + 1}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-800">{client.name}</td>
                    <td className="px-6 py-4 text-slate-500">{client.zone}</td>
                    <td className="px-6 py-4 text-right font-mono text-slate-600">{client.monthlyQty.toLocaleString()}</td>
                    <td className="px-6 py-4 text-right font-bold text-slate-800">€ {client.monthlyRev.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PRODUCTS */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
           {/* Pie Chart */}
           <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-800 mb-4 text-center">Mix Vendite per Categoria</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={productStats.pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {productStats.pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => val.toLocaleString() + ' pz'} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
           </div>

           {/* Top Products List */}
           <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
              <div className="p-4 border-b border-slate-100 bg-slate-50">
                <h3 className="font-bold text-slate-700">Top 10 Prodotti più venduti</h3>
              </div>
              <div className="overflow-y-auto flex-1 p-0">
                <table className="w-full text-sm">
                   <tbody>
                      {productStats.topList.slice(0, 10).map((prod, idx) => (
                         <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50">
                            <td className="px-4 py-3 w-8 text-slate-400 font-bold">{idx + 1}.</td>
                            <td className="px-4 py-3 font-medium text-slate-700">{prod?.name}</td>
                            <td className="px-4 py-3 text-right font-bold text-amber-600">{prod?.total?.toLocaleString()} <span className="text-xs text-slate-400 font-normal">pz/mese</span></td>
                         </tr>
                      ))}
                   </tbody>
                </table>
              </div>
           </div>
        </div>
      )}

    </div>
  );
};
