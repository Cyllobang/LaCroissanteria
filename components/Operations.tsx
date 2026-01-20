
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Bar, Product, DayOfWeek, Supplier } from '../types';
import { Calendar, ChevronLeft, ChevronRight, Minus, Plus, FileText, Printer, Search, Mic, MicOff, Filter, Croissant, Pizza, X, Check } from 'lucide-react';

interface OperationsProps {
  bars: Bar[];
  products: Product[];
  currentDate: Date;
  dailyMods: Record<string, Record<string, Record<string, number>>>;
  setDailyMods: React.Dispatch<React.SetStateAction<Record<string, Record<string, Record<string, number>>>>>;
  suppliers: Supplier[];
}

const ORDER_STORAGE_KEY = 'croissanteria_brioche_order';

export const Operations: React.FC<OperationsProps> = ({ bars, products, currentDate: initialDate, dailyMods, setDailyMods, suppliers }) => {
  const [viewDate, setViewDate] = useState<Date>(initialDate);
  const [isExporting, setIsExporting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('all');
  const [addingProductToBar, setAddingProductToBar] = useState<string | null>(null);
  const [extraProductSearch, setExtraProductSearch] = useState('');
  const recognitionRef = useRef<any>(null);
  
  const dateStr = viewDate.toISOString().split('T')[0];
  const dayKey = Object.values(DayOfWeek)[(viewDate.getDay() + 6) % 7] as DayOfWeek;

  const handleVoiceSearch = () => {
    if (!('webkitSpeechRecognition' in window)) return;
    if (isListening) { recognitionRef.current?.stop(); return; }

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.lang = 'it-IT';
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setSearchTerm(transcript);
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const records = useMemo(() => {
    return bars.map(bar => {
      const baseItems = bar.weeklyOrder[dayKey] || {};
      const mods = dailyMods[dateStr]?.[bar.id] || {};
      const allProductIds = Array.from(new Set([...Object.keys(baseItems), ...Object.keys(mods)]));
      const items: Record<string, number> = {};

      allProductIds.forEach(pid => {
        const product = products.find(p => p.id === pid);
        if (!product) return;
        if (selectedSupplierId !== 'all' && product.supplierId !== selectedSupplierId) return;

        let qty = mods[pid];
        if (qty === undefined) qty = baseItems[pid] || 0;
        if (qty > 0) items[pid] = qty;
      });

      return { id: `rec-${bar.id}-${dateStr}`, bar, items };
    })
    .filter(r => Object.keys(r.items).length > 0 || addingProductToBar === r.bar.id)
    .sort((a, b) => a.bar.routeOrder - b.bar.routeOrder);
  }, [bars, products, dayKey, dailyMods, dateStr, selectedSupplierId, addingProductToBar]);

  const filteredRecords = useMemo(() => {
    if (!searchTerm) return records;
    const term = searchTerm.toLowerCase();
    return records.filter(r => 
      r.bar.name.toLowerCase().includes(term) || 
      r.bar.zone.toLowerCase().includes(term)
    );
  }, [records, searchTerm]);

  const productionTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    records.forEach(rec => {
        Object.entries(rec.items).forEach(([pid, qty]) => {
            totals[pid] = (totals[pid] || 0) + (qty as number);
        });
    });
    return totals;
  }, [records]);

  const changeDate = (days: number) => {
      const newDate = new Date(viewDate);
      newDate.setDate(newDate.getDate() + days);
      setViewDate(newDate);
      setAddingProductToBar(null);
  };

  const updateQuantity = (barId: string, productId: string, delta: number) => {
      setDailyMods(prev => {
          const currentMods = prev[dateStr]?.[barId] || {};
          const bar = bars.find(b => b.id === barId);
          const baseQty = bar?.weeklyOrder[dayKey]?.[productId] || 0;
          const currentQty = currentMods[productId] !== undefined ? currentMods[productId] : baseQty;
          let newQty = Math.max(0, currentQty + delta);
          return {
              ...prev,
              [dateStr]: { ...(prev[dateStr] || {}), [barId]: { ...currentMods, [productId]: newQty } }
          };
      });
  };

  const addExtraProduct = (barId: string, productId: string) => {
      updateQuantity(barId, productId, 1);
      setAddingProductToBar(null);
      setExtraProductSearch('');
  };

  const handleDownloadBakeryOrder = () => {
    const jsPDF = (window as any).jspdf.jsPDF;
    if (!jsPDF) return;

    setIsExporting(true);
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const margin = 10;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // DEFINIZIONE COLONNE RICHIESTE
    const leftColIds = [
      'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 
      'd11', 'd12', 'd13', 'd14', 'd15', 'd16', 'd17', 'd18', 'd19',
      'd21', 'd22', 'd23', 'd24', 'd25', 'd26', 'd41'
    ];
    const rightColIds = [
      'd20', 'd27', 'd28', 'd29', 'd30', 'd31', 'd32', 'd33', 'd34', 'd35', 'd36', 'd37', 'd38', 'd39', 'd40'
    ];

    // --- PAGINA 1: DOLCE ---
    doc.setFontSize(22); doc.setFont("helvetica", "bold");
    doc.text("La Croissanteria", margin, 15);
    doc.setFontSize(10);
    const dateFormatted = viewDate.toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).toUpperCase();
    doc.text(dateFormatted, pageWidth - margin, 15, { align: 'right' });
    
    const maxRows = Math.max(leftColIds.length, rightColIds.length);
    const sweetRows = [];
    for (let i = 0; i < maxRows; i++) {
        const row = [];
        const idL = leftColIds[i];
        if (idL) {
            const pL = products.find(p => p.id === idL);
            const qtyL = productionTotals[idL] || 0;
            row.push(pL ? pL.name.toUpperCase() : "", qtyL > 0 ? qtyL : "");
        } else { row.push("", ""); }
        
        row.push(""); 

        const idR = rightColIds[i];
        if (idR) {
            const pR = products.find(p => p.id === idR);
            const qtyR = productionTotals[idR] || 0;
            row.push(pR ? pR.name.toUpperCase() : "", qtyR > 0 ? qtyR : "");
        } else { row.push("", ""); }
        sweetRows.push(row);
    }

    (doc as any).autoTable({
        startY: 20,
        body: sweetRows,
        theme: 'grid',
        bodyStyles: { fontSize: 11, textColor: 0, fontStyle: 'bold', lineHeight: 1.1, lineColor: [0, 0, 0], valign: 'middle' },
        columnStyles: { 
            0: { cellWidth: 72, halign: 'left' }, 
            1: { cellWidth: 18, halign: 'center', fontSize: 14, fillColor: [245, 245, 245], lineWidth: 0.1 },
            2: { cellWidth: 8, border: 0, fillColor: [255, 255, 255], lineWidth: 0 }, 
            3: { cellWidth: 72, halign: 'left' }, 
            4: { cellWidth: 18, halign: 'center', fontSize: 14, fillColor: [245, 245, 245], lineWidth: 0.1 }
        },
        styles: { cellPadding: 1, font: 'helvetica', lineWidth: 0.1 },
        margin: { left: margin, right: margin },
        didParseCell: function(data: any) {
            if (data.column.index === 2) data.cell.styles.lineWidth = 0;
        },
        didDrawCell: function(data: any) {
            if (data.column.index === 1) {
                doc.setDrawColor(0, 0, 0);
                doc.setLineWidth(0.1);
                doc.line(data.cell.x + data.cell.width, data.cell.y, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
            }
        }
    });

    // --- PAGINA 2: SALATO E TOTALI ---
    doc.addPage();

    const savoryIds = products.filter(p => p.category === 'Salato' && p.isActive).map(p => p.id);
    const savoryRows = savoryIds.map(id => {
        const p = products.find(prod => prod.id === id);
        const qty = productionTotals[id] || 0;
        return p && (selectedSupplierId === 'all' || p.supplierId === selectedSupplierId) ? [p.name.toUpperCase(), qty > 0 ? qty : ""] : null;
    }).filter(r => r !== null);

    if (savoryRows.length > 0) {
        (doc as any).autoTable({
            startY: 10,
            body: savoryRows,
            theme: 'grid',
            bodyStyles: { fontSize: 9.5, textColor: 0, fontStyle: 'bold', lineColor: [0, 0, 0], valign: 'middle' },
            columnStyles: { 
                0: { cellWidth: 72, halign: 'left' }, 
                1: { cellWidth: 18, halign: 'center', fontSize: 15, fillColor: [245, 245, 245], lineWidth: 0.1 } 
            },
            styles: { cellPadding: 1.5, font: 'helvetica', lineWidth: 0.1 },
            margin: { left: margin },
        });
    }

    // LOGICA TOTALI AGGIORNATA
    // Pistacchio = cestini (d21) + chantilly (d22) + panna (d23) + pistacchio (d24) + spaccate (d25) + trecce fresca (d26)
    const totalPistacchio = (productionTotals['d21'] || 0) + (productionTotals['d22'] || 0) + (productionTotals['d23'] || 0) + (productionTotals['d24'] || 0) + (productionTotals['d25'] || 0) + (productionTotals['d26'] || 0);
    // Bigne = d40
    const totalBigne = productionTotals['d40'] || 0;
    // Integrali = miele (d41) + cereali (s2)
    const totalIntegrali = (productionTotals['d41'] || 0) + (productionTotals['s2'] || 0);
    
    // Totale Brioches = Tutto il dolce meno quelli raggruppati sopra
    const groupedIds = ['d21', 'd22', 'd23', 'd24', 'd25', 'd26', 'd40', 'd41', 'p3'];
    const totalBrioches = Object.entries(productionTotals)
        .filter(([id]) => {
            const p = products.find(prod => prod.id === id);
            return p?.category === 'Croissanteria' && !groupedIds.includes(id);
        })
        .reduce((sum: number, [, qty]) => sum + (qty as number), 0);
    
    const totalPizzeCalzoni = (productionTotals['s4'] || 0) + (productionTotals['s11'] || 0) + (productionTotals['s12'] || 0) + (productionTotals['s13'] || 0);
    const totalPanini = (productionTotals['s8'] || 0) + (productionTotals['s9'] || 0) + (productionTotals['s10'] || 0);

    const boxWidth = 75;
    const boxHeight = 55;
    const boxX = (pageWidth / 2) + 12; 
    const boxY = 10; 

    doc.setDrawColor(0);
    doc.setLineWidth(0.6);
    doc.rect(boxX, boxY, boxWidth, boxHeight);
    
    doc.setFontSize(11); doc.setFont("helvetica", "bold");
    let currentY = boxY + 10;
    const summaryItems = [
        { label: "TOTALE BRIOCHES:", val: totalBrioches },
        { label: "PISTACCHIO:", val: totalPistacchio },
        { label: "BIGNE:", val: totalBigne },
        { label: "INTEGRALI:", val: totalIntegrali },
        { label: "PIZZE / CALZONI:", val: totalPizzeCalzoni },
        { label: "PANINI:", val: totalPanini }
    ];

    summaryItems.forEach(item => {
        doc.text(item.label, boxX + 4, currentY);
        doc.setFontSize(14);
        doc.text(item.val.toString(), boxX + boxWidth - 6, currentY, { align: 'right' });
        doc.setFontSize(11);
        currentY += 8;
    });

    doc.save(`Produzione_LaCroissanteria_${dateStr}.pdf`);
    setIsExporting(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col lg:flex-row justify-between items-center gap-4">
        <div className="flex-1 flex flex-col md:flex-row items-center gap-4 w-full">
            <div className="relative group flex-1 w-full">
                <Search className="absolute left-3 top-2.5 text-slate-400" size={20} />
                <input 
                    type="text" 
                    placeholder="Cerca un bar specifico..."
                    className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium uppercase"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
                <button 
                  onClick={handleVoiceSearch}
                  className={`absolute right-2 top-1.5 p-1.5 rounded-lg transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'text-slate-400 hover:text-amber-500'}`}
                >
                    {isListening ? <MicOff size={20} /> : <Mic size={20} />}
                </button>
            </div>
            
            <div className="flex items-center gap-3 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <button onClick={() => changeDate(-1)} className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-600"><ChevronLeft size={20} /></button>
                <span className="font-bold text-slate-800 min-w-[140px] text-center uppercase text-sm">
                    {viewDate.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })}
                </span>
                <button onClick={() => changeDate(1)} className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-600"><ChevronRight size={20} /></button>
            </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-md">
            <Filter size={18} className="text-amber-400" />
            <select 
              value={selectedSupplierId} 
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="bg-transparent text-sm font-black focus:outline-none cursor-pointer uppercase tracking-wider"
            >
                <option value="all" className="bg-slate-900 text-white">Tutti i Fornitori</option>
                {suppliers.map(s => <option key={s.id} value={s.id} className="bg-slate-900 text-white">{s.name}</option>)}
            </select>
        </div>

        <div className="flex gap-3 w-full lg:w-auto">
            <button onClick={handleDownloadBakeryOrder} disabled={isExporting} className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-6 py-3 rounded-xl shadow-lg font-black uppercase text-xs transition-all tracking-widest active:scale-95">
                <Printer size={18} /> PDF PRODUZIONE
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRecords.map((record) => {
              const items = Object.entries(record.items).map(([pid, qty]) => ({
                  pid,
                  qty,
                  product: products.find(p => p.id === pid)
              }));
              const sweetItems = items.filter(item => item.product?.category === 'Croissanteria');
              const savoryItems = items.filter(item => item.product?.category === 'Salato');

              const isAdding = addingProductToBar === record.bar.id;
              
              const availableToAdd = products.filter(p => 
                  p.isActive && 
                  p.id !== 'p3' && 
                  !record.items[p.id] &&
                  (selectedSupplierId === 'all' || p.supplierId === selectedSupplierId) &&
                  p.name.toLowerCase().includes(extraProductSearch.toLowerCase())
              ).slice(0, 10);

              return (
                  <div key={record.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col group hover:border-amber-400 transition-colors">
                      <div className="p-4 border-b border-slate-50 bg-slate-50/50 flex justify-between items-center">
                          <h3 className="text-sm font-black text-slate-800 uppercase truncate">{record.bar.name}</h3>
                      </div>
                      <div className="p-4 flex-1 space-y-4">
                          {sweetItems.length > 0 && (
                              <div className="space-y-2">
                                  <div className="flex items-center gap-2 border-b border-slate-100 pb-1">
                                      <Croissant size={14} className="text-amber-500" />
                                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Dolce</span>
                                  </div>
                                  <div className="space-y-1">
                                      {sweetItems.map(({ pid, qty, product }) => (
                                          <div key={pid} className="flex justify-between items-center p-2 bg-slate-50 rounded-lg border border-transparent hover:border-amber-100 hover:bg-white transition-all">
                                              <span className="text-xs font-bold text-slate-600 truncate mr-2 uppercase">{product?.name}</span>
                                              <div className="flex items-center gap-2">
                                                  <button onClick={() => updateQuantity(record.bar.id, pid, -1)} className="p-1 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-amber-500 hover:border-amber-500"><Minus size={10} /></button>
                                                  <span className="w-6 text-center font-black text-sm text-amber-600">{qty}</span>
                                                  <button onClick={() => updateQuantity(record.bar.id, pid, 1)} className="p-1 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-amber-500 hover:border-amber-500"><Plus size={10} /></button>
                                              </div>
                                          </div>
                                      ))}
                                  </div>
                              </div>
                          )}

                          {savoryItems.length > 0 && (
                              <div className="space-y-2">
                                  <div className="flex items-center gap-2 border-b border-slate-100 pb-1">
                                      <Pizza size={14} className="text-slate-700" />
                                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Salato</span>
                                  </div>
                                  <div className="space-y-1">
                                      {savoryItems.map(({ pid, qty, product }) => (
                                          <div key={pid} className="flex justify-between items-center p-2 bg-slate-50 rounded-lg border border-transparent hover:border-slate-800 hover:bg-white transition-all">
                                              <span className="text-xs font-bold text-slate-600 truncate mr-2 uppercase">{product?.name}</span>
                                              <div className="flex items-center gap-2">
                                                  <button onClick={() => updateQuantity(record.bar.id, pid, -1)} className="p-1 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-slate-800 hover:border-slate-800"><Minus size={10} /></button>
                                                  <span className="w-6 text-center font-black text-sm text-slate-800">{qty}</span>
                                                  <button onClick={() => updateQuantity(record.bar.id, pid, 1)} className="p-1 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-slate-800 hover:border-slate-800"><Plus size={10} /></button>
                                              </div>
                                          </div>
                                      ))}
                                  </div>
                              </div>
                          )}
                          
                          {/* Pulsante aggiunta extra */}
                          <div className="pt-2">
                              {!isAdding ? (
                                  <button 
                                    onClick={() => setAddingProductToBar(record.bar.id)}
                                    className="w-full py-2 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 hover:text-amber-500 hover:border-amber-500 hover:bg-amber-50 transition-all flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest"
                                  >
                                      <Plus size={14} /> Aggiungi Fuori Listino
                                  </button>
                              ) : (
                                  <div className="space-y-2 p-3 bg-amber-50 rounded-xl border border-amber-200 animate-fade-in">
                                      <div className="flex items-center justify-between gap-2 mb-2">
                                          <div className="relative flex-1">
                                              <Search size={12} className="absolute left-2 top-2 text-amber-400" />
                                              <input 
                                                autoFocus
                                                type="text" 
                                                placeholder="Cerca brioche..."
                                                className="w-full pl-7 pr-2 py-1.5 text-[11px] bg-white border border-amber-200 rounded-lg outline-none focus:ring-1 focus:ring-amber-500 font-bold uppercase"
                                                value={extraProductSearch}
                                                onChange={(e) => setExtraProductSearch(e.target.value)}
                                              />
                                          </div>
                                          <button onClick={() => setAddingProductToBar(null)} className="p-1.5 text-slate-400 hover:text-red-500"><X size={14}/></button>
                                      </div>
                                      <div className="space-y-1 max-h-40 overflow-y-auto">
                                          {availableToAdd.map(p => (
                                              <button 
                                                key={p.id}
                                                onClick={() => addExtraProduct(record.bar.id, p.id)}
                                                className="w-full flex justify-between items-center p-2 bg-white hover:bg-amber-100 rounded-lg border border-slate-100 transition-colors text-left"
                                              >
                                                  <span className="text-[10px] font-black text-slate-700 uppercase truncate">{p.name}</span>
                                                  <Check size={12} className="text-amber-500" />
                                              </button>
                                          ))}
                                          {availableToAdd.length === 0 && (
                                              <p className="text-[9px] text-slate-400 text-center py-2 font-bold italic uppercase">Nessun prodotto trovato</p>
                                          )}
                                      </div>
                                  </div>
                              )}
                          </div>
                      </div>
                  </div>
              );
          })}
          {filteredRecords.length === 0 && (
              <div className="col-span-full py-20 text-center bg-white rounded-3xl border border-dashed border-slate-300">
                  <p className="text-slate-400 font-bold uppercase tracking-widest text-sm">Nessun ordine trovato per questa data o fornitore.</p>
              </div>
          )}
      </div>
    </div>
  );
};
