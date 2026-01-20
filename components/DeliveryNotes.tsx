
import React, { useState, useMemo } from 'react';
import { Bar, Product, DayOfWeek } from '../types';
import { 
  Printer, 
  ChevronLeft, 
  ChevronRight, 
  Search,
  CheckSquare,
  Square
} from 'lucide-react';

interface DeliveryNotesProps {
  bars: Bar[];
  products: Product[];
  dailyMods: Record<string, Record<string, Record<string, number>>>;
}

// Lista degli ID per le paste dolci standard da raggruppare
const STANDARD_SWEET_IDS = [
  'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 
  'd11', 'd12', 'd13', 'd14', 'd15', 'd16', 'd17', 'd18', 'd19', 'd20',
  'd27', 'd28', 'd29', 'd30', 'd31', 'd32', 'd33', 'd34', 'd35', 'd36', 'd37', 'd38', 'd39', 'p3'
];

export const DeliveryNotes: React.FC<DeliveryNotesProps> = ({ bars, products, dailyMods }) => {
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1); // Default domani
    return d;
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBarIds, setSelectedBarIds] = useState<Set<string>>(new Set());

  const dateStr = selectedDate.toISOString().split('T')[0];
  const dayKey = Object.values(DayOfWeek)[(selectedDate.getDay() + 6) % 7] as DayOfWeek;

  const deliveries = useMemo(() => {
    return bars.map(bar => {
      const baseItems = bar.weeklyOrder[dayKey] || {};
      const mods = dailyMods[dateStr]?.[bar.id] || {};
      const allProductIds = Array.from(new Set([...Object.keys(baseItems), ...Object.keys(mods)]));
      
      const items: Record<string, number> = {};
      let totalQty = 0;

      allProductIds.forEach(pid => {
        let qty = mods[pid];
        if (qty === undefined) qty = baseItems[pid] || 0;
        if (qty > 0) {
          items[pid] = qty;
          totalQty += qty;
        }
      });

      return { bar, items, totalQty };
    })
    .filter(d => d.totalQty > 0)
    .sort((a, b) => a.bar.routeOrder - b.bar.routeOrder);
  }, [bars, dateStr, dayKey, dailyMods]);

  const filteredDeliveries = deliveries.filter(d => 
    d.bar.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleSelectAll = () => {
    if (selectedBarIds.size === filteredDeliveries.length) {
      setSelectedBarIds(new Set());
    } else {
      setSelectedBarIds(new Set(filteredDeliveries.map(d => d.bar.id)));
    }
  };

  const toggleSelectBar = (id: string) => {
    const newSet = new Set(selectedBarIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedBarIds(newSet);
  };

  const changeDate = (delta: number) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(selectedDate.getDate() + delta);
    setSelectedDate(newDate);
    setSelectedBarIds(new Set());
  };

  const printBolle = (targetBars?: typeof filteredDeliveries) => {
    const jsPDF = (window as any).jspdf.jsPDF;
    if (!jsPDF) return;

    const itemsToPrint = targetBars || filteredDeliveries.filter(d => selectedBarIds.has(d.bar.id));
    if (itemsToPrint.length === 0) {
      alert("Seleziona almeno un bar per stampare le bolle.");
      return;
    }

    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const halfWidth = pageWidth / 2;
    const margin = 10;
    const contentWidth = halfWidth - (margin * 2);

    for (let i = 0; i < itemsToPrint.length; i += 2) {
      if (i > 0) doc.addPage();

      const drawBolla = (delivery: typeof itemsToPrint[0], startX: number) => {
        if (startX === 0) {
          doc.setDrawColor(200);
          doc.setLineDashPattern([2, 2], 0);
          doc.line(halfWidth, 0, halfWidth, doc.internal.pageSize.getHeight());
          doc.setLineDashPattern([], 0);
        }

        const leftX = startX + margin;

        // HEADER
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.text("La Croissanteria", leftX, 15);
        
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.text("Distribuzione Notturna Brioches e Salati", leftX, 20);

        // TITOLO
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("BOLLA DI CONSEGNA", leftX + (contentWidth / 2), 30, { align: 'center' });
        doc.setFontSize(9);
        const longDate = selectedDate.toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
        doc.text(`Data: ${longDate}`, leftX + (contentWidth / 2), 35, { align: 'center' });

        // DESTINATARIO
        const clientBoxY = 42;
        doc.setDrawColor(220);
        doc.rect(leftX, clientBoxY, contentWidth, 25);
        doc.setFontSize(8);
        doc.text("DESTINATARIO:", leftX + 4, clientBoxY + 5);
        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.text(delivery.bar.name.toUpperCase(), leftX + 4, clientBoxY + 12);
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text(`${delivery.bar.address}`, leftX + 4, clientBoxY + 18);
        doc.text(`${delivery.bar.city}`, leftX + 4, clientBoxY + 23);

        // RAGGRUPPAMENTO PRODOTTI
        let groupedSweetQty = 0;
        const otherItems: [string, number][] = [];

        Object.entries(delivery.items).forEach(([pid, qty]) => {
          const quantity = qty as number;
          if (STANDARD_SWEET_IDS.includes(pid)) {
            groupedSweetQty += quantity;
          } else {
            const product = products.find(p => p.id === pid);
            otherItems.push([product?.name.toUpperCase() || 'PRODOTTO IGNOTO', quantity]);
          }
        });

        const tableBody = [];
        if (groupedSweetQty > 0) {
          tableBody.push(["PASTE DOLCI", groupedSweetQty]);
        }
        otherItems.forEach(item => tableBody.push(item));

        (doc as any).autoTable({
          startY: 72,
          margin: { left: leftX },
          tableWidth: contentWidth,
          head: [['ARTICOLO', 'Q.TÀ']],
          body: tableBody,
          theme: 'grid',
          headStyles: { fillColor: [60, 60, 60], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
          bodyStyles: { fontSize: 10, textColor: [0, 0, 0], fontStyle: 'bold', valign: 'middle', cellPadding: 2 },
          columnStyles: {
            0: { cellWidth: 'auto', halign: 'left' },
            1: { cellWidth: 15, halign: 'center', fontSize: 13 }
          },
          styles: { lineWidth: 0.1, lineColor: [0, 0, 0] }
        });
      };

      drawBolla(itemsToPrint[i], 0);
      if (itemsToPrint[i + 1]) {
        drawBolla(itemsToPrint[i + 1], halfWidth);
      }
    }

    doc.save(`Bolle_${dateStr}.pdf`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col lg:flex-row justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Bolle di Consegna</h2>
        </div>

        <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-xl border border-slate-200">
          <button onClick={() => changeDate(-1)} className="p-2 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors"><ChevronLeft size={20}/></button>
          <div className="flex flex-col items-center min-w-[140px]">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Data Consegna</span>
            <span className="font-bold text-slate-800 text-sm uppercase">
              {selectedDate.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>
          </div>
          <button onClick={() => changeDate(1)} className="p-2 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors"><ChevronRight size={20}/></button>
        </div>

        <div className="flex gap-2 w-full lg:w-auto">
          <button 
            onClick={() => printBolle()}
            disabled={selectedBarIds.size === 0}
            className={`flex-1 lg:flex-none flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-black uppercase text-[10px] tracking-widest transition-all shadow-lg ${selectedBarIds.size > 0 ? 'bg-amber-500 hover:bg-amber-600 text-white active:scale-95' : 'bg-slate-100 text-slate-300 cursor-not-allowed'}`}
          >
            <Printer size={18} /> Stampa Selezionate ({selectedBarIds.size})
          </button>
          <button 
            onClick={() => printBolle(filteredDeliveries)}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-slate-900 hover:bg-black text-white px-6 py-3 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg transition-all active:scale-95"
          >
            <Printer size={18} /> Stampa Tutte
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-col md:flex-row justify-between items-center gap-4">
           <div className="flex items-center gap-4 w-full md:w-auto">
              <button onClick={toggleSelectAll} className="flex items-center gap-2 text-slate-600 hover:text-amber-500 transition-colors">
                 {selectedBarIds.size === filteredDeliveries.length && filteredDeliveries.length > 0 ? <CheckSquare size={20} className="text-amber-500"/> : <Square size={20}/>}
                 <span className="text-[10px] font-black uppercase tracking-widest">Seleziona Tutti</span>
              </button>
              <div className="relative flex-1 md:w-64">
                <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Filtra per nome..."
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
           </div>
           <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Trovati {filteredDeliveries.length} bar con ordini
           </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/50 text-slate-500 text-[10px] font-black uppercase tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-6 py-4 w-12"></th>
                <th className="px-6 py-4">Bar</th>
                <th className="px-6 py-4 text-center">Pezzi Totali</th>
                <th className="px-6 py-4 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDeliveries.map((d) => (
                <tr 
                  key={d.bar.id} 
                  onClick={() => toggleSelectBar(d.bar.id)}
                  className={`group cursor-pointer transition-colors ${selectedBarIds.has(d.bar.id) ? 'bg-amber-50/50' : 'hover:bg-slate-50'}`}
                >
                  <td className="px-6 py-4">
                    {selectedBarIds.has(d.bar.id) ? <CheckSquare size={20} className="text-amber-500"/> : <Square size={20} className="text-slate-300 group-hover:text-slate-400"/>}
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-800 text-sm uppercase">{d.bar.name}</div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-black">{d.totalQty}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={(e) => { e.stopPropagation(); printBolle([d]); }}
                      className="p-2 text-slate-400 hover:text-amber-500 transition-colors"
                      title="Stampa questa bolla"
                    >
                      <Printer size={18} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredDeliveries.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-20 text-center text-slate-400 font-bold uppercase text-sm italic border-dashed border-2 border-slate-100 m-4 rounded-3xl">
                    Nessun ordine trovato per questa data.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
