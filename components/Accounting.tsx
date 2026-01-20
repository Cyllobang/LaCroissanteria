
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Bar, Product, DayOfWeek, PaymentTerm } from '../types';
import { 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  Circle, 
  Calendar as CalendarIcon,
  Download,
  Mic,
  MicOff
} from 'lucide-react';

interface AccountingProps {
  bars: Bar[];
  products: Product[];
  dailyMods: Record<string, Record<string, Record<string, number>>>;
  paidRecords: Record<string, boolean>;
  setPaidRecords: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

type ViewMode = 'daily' | 'weekly' | 'monthly';

const STANDARD_SWEET_IDS = [
    'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 
    'd11', 'd12', 'd13', 'd14', 'd15', 'd16', 'd17', 'd18', 'd19', 'd20',
    'd27', 'd28', 'd29', 'd30', 'd31', 'd32', 'd33', 'd34', 'd35', 'd36', 'd37', 'd38', 'd39', 'p3'
];
const PISTACCHIO_ID = 'd24';
const SPECIAL_SWEET_IDS = ['d21', 'd22', 'd23', 'd25', 'd26', 'd40', 'd41'];

export const Accounting: React.FC<AccountingProps> = ({ bars, products, dailyMods, paidRecords, setPaidRecords }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [searchTerm, setSearchTerm] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const dateStr = selectedDate.toISOString().split('T')[0];

  const getStartOfWeek = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
  };

  const startOfWeek = getStartOfWeek(selectedDate);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);

  const calculateDetailedPeriodTotal = (bar: Bar, startDate: Date, endDate: Date) => {
    const detail: Record<string, { qty: number, price: number }> = {};
    let totalAmount = 0;
    let totalItems = 0;

    const current = new Date(startDate);
    while (current <= endDate) {
      const dStr = current.toISOString().split('T')[0];
      const dayKey = Object.values(DayOfWeek)[(current.getDay() + 6) % 7] as DayOfWeek;
      
      const baseItems = bar.weeklyOrder[dayKey] || {};
      const mods = dailyMods[dStr]?.[bar.id] || {};
      const allProductIds = Array.from(new Set([...Object.keys(baseItems), ...Object.keys(mods)]));

      allProductIds.forEach(pid => {
        const product = products.find(p => p.id === pid);
        if (!product) return;
        
        let qty = mods[pid];
        if (qty === undefined) qty = baseItems[pid] || 0;
        
        if (qty > 0) {
          const price = bar.customPrices[pid] ?? product.basePrice;
          if (!detail[pid]) {
            detail[pid] = { qty: 0, price };
          }
          detail[pid].qty += qty;
          totalAmount += price * qty;
          totalItems += qty;
        }
      });
      current.setDate(current.getDate() + 1);
    }

    return { detail, totalAmount, totalItems };
  };

  const accountingData = useMemo(() => {
    const modeToTerm = {
        daily: PaymentTerm.DAILY,
        weekly: PaymentTerm.WEEKLY,
        monthly: PaymentTerm.MONTHLY
    };
    const targetTerm = modeToTerm[viewMode];

    return bars.map(bar => {
      let startDate = new Date(selectedDate);
      let endDate = new Date(selectedDate);
      let key = '';

      if (viewMode === 'daily') {
        key = `daily-${bar.id}-${dateStr}`;
      } else if (viewMode === 'weekly') {
        startDate = new Date(startOfWeek);
        endDate = new Date(endOfWeek);
        key = `weekly-${bar.id}-${startDate.toISOString().split('T')[0]}`;
      } else if (viewMode === 'monthly') {
        startDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
        endDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0);
        key = `monthly-${bar.id}-${selectedDate.getFullYear()}-${selectedDate.getMonth()}`;
      }

      const { detail, totalAmount, totalItems } = calculateDetailedPeriodTotal(bar, startDate, endDate);
      const isSettled = !!paidRecords[key];

      return { bar, total: totalAmount, itemsCount: totalItems, isSettled, key, detail };
    })
    .filter(d => 
        d.total > 0 && 
        d.bar.paymentTerm === targetTerm && 
        d.bar.name.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => b.total - a.total);
  }, [bars, viewMode, selectedDate, dailyMods, paidRecords, searchTerm, startOfWeek, endOfWeek]);

  const stats = useMemo(() => {
    const total = accountingData.reduce((acc, curr) => acc + curr.total, 0);
    const settled = accountingData.filter(d => d.isSettled).reduce((acc, curr) => acc + curr.total, 0);
    return { total, settled, pending: total - settled };
  }, [accountingData]);

  const togglePaid = (key: string) => {
    setPaidRecords(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const changePeriod = (delta: number) => {
    const newDate = new Date(selectedDate);
    if (viewMode === 'daily') newDate.setDate(selectedDate.getDate() + delta);
    else if (viewMode === 'weekly') newDate.setDate(selectedDate.getDate() + (delta * 7));
    else if (viewMode === 'monthly') newDate.setMonth(selectedDate.getMonth() + delta);
    setSelectedDate(newDate);
  };

  const handleVoiceSearch = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert("Il tuo browser non supporta la ricerca vocale.");
        return;
    }
    if (isListening) {
        if (recognitionRef.current) recognitionRef.current.stop();
        return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'it-IT';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setSearchTerm(transcript);
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  useEffect(() => {
    return () => { if (recognitionRef.current) recognitionRef.current.stop(); };
  }, []);

  const handleDownloadPDF = (data: any) => {
    const jsPDF = (window as any).jspdf.jsPDF;
    if (!jsPDF) return;
    const doc = new jsPDF();
    
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // 1. Titolo in alto a destra
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    const periodTitle = viewMode === 'daily' ? 'CONTO GIORNALIERO' : viewMode === 'weekly' ? 'CONTO SETTIMANALE' : 'CONTO MENSILE';
    doc.text(periodTitle, pageWidth - margin, 15, { align: 'right' });
    
    const periodLabel = viewMode === 'daily' 
        ? selectedDate.toLocaleDateString('it-IT')
        : viewMode === 'weekly' 
            ? `${startOfWeek.toLocaleDateString('it-IT')} - ${endOfWeek.toLocaleDateString('it-IT')}`
            : selectedDate.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    doc.setFont("helvetica", "normal");
    doc.text(`DATA: ${periodLabel}`, pageWidth - margin, 20, { align: 'right' });

    // 2. LaCroissanteria a sinistra
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("LaCroissanteria", margin, 25);
    
    // 3. Blocco Cliente a sinistra (sotto l'azienda)
    const clientX = margin;
    const clientY = 40;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("Spett.le", clientX, clientY);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(data.bar.name.toUpperCase(), clientX, clientY + 6);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(data.bar.address, clientX, clientY + 11);
    doc.text(`${data.bar.city}`, clientX, clientY + 16);
    if (data.bar.vatNumber) doc.text(`P.IVA ${data.bar.vatNumber}`, clientX, clientY + 21);

    // 4. Elaborazione righe raggruppate
    let sweetQty = 0;
    let sweetTotal = 0;
    let sweetPrice = 0;

    const specialLines: any[] = [];
    const savoryLines: any[] = [];

    Object.entries(data.detail).forEach(([pid, detail]: [string, any]) => {
        const product = products.find(p => p.id === pid);
        if (!product) return;

        const subtotal = detail.qty * detail.price;

        if (STANDARD_SWEET_IDS.includes(pid)) {
            sweetQty += detail.qty;
            sweetTotal += subtotal;
            sweetPrice = detail.price; // Assumiamo prezzo costante per le dolci standard
        } else if (pid === PISTACCHIO_ID || SPECIAL_SWEET_IDS.includes(pid)) {
            specialLines.push([
                product.name.toUpperCase(),
                detail.qty,
                `€ ${detail.price.toFixed(2)}`,
                `€ ${subtotal.toFixed(2)}`
            ]);
        } else {
            savoryLines.push([
                product.name.toUpperCase(),
                detail.qty,
                `€ ${detail.price.toFixed(2)}`,
                `€ ${subtotal.toFixed(2)}`
            ]);
        }
    });

    const tableBody = [];
    if (sweetQty > 0) {
        tableBody.push([
            "PASTE DOLCI",
            sweetQty,
            `€ ${sweetPrice.toFixed(2)}`,
            `€ ${sweetTotal.toFixed(2)}`
        ]);
    }
    specialLines.forEach(line => tableBody.push(line));
    savoryLines.forEach(line => tableBody.push(line));

    (doc as any).autoTable({
      startY: 75,
      head: [['PRODOTTO', 'Q.TÀ', 'PREZZO UNIT.', 'TOTALE']],
      body: tableBody,
      theme: 'grid',
      headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontStyle: 'bold' },
      bodyStyles: { textColor: [0, 0, 0], lineColor: [200, 200, 200] },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { cellWidth: 20, halign: 'center' },
        2: { cellWidth: 35, halign: 'right' },
        3: { cellWidth: 35, halign: 'right', fontStyle: 'bold' }
      },
      foot: [[
        'TOTALE GENERALE DA SALDARE', 
        data.itemsCount, 
        '', 
        `€ ${data.total.toFixed(2)}`
      ]],
      footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', lineWidth: 0.1, lineColor: [0, 0, 0] }
    });
    
    doc.save(`Conto_${data.bar.name}_${dateStr}.pdf`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* KPI Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Totale Periodo</p>
          <h3 className="text-2xl font-black text-slate-800">€ {stats.total.toFixed(2)}</h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Incassato</p>
          <h3 className="text-2xl font-black text-green-600">€ {stats.settled.toFixed(2)}</h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Da Riscuotere</p>
          <h3 className="text-2xl font-black text-red-500">€ {stats.pending.toFixed(2)}</h3>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex bg-slate-100 p-1 rounded-lg">
          <button 
            onClick={() => setViewMode('daily')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${viewMode === 'daily' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >Giornaliero</button>
          <button 
            onClick={() => setViewMode('weekly')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${viewMode === 'weekly' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >Settimanale</button>
          <button 
            onClick={() => setViewMode('monthly')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${viewMode === 'monthly' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >Mensile</button>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={() => changePeriod(-1)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600"><ChevronLeft /></button>
          <div className="flex flex-col items-center min-w-[140px]">
            <span className="font-bold text-slate-800 text-sm">
              {viewMode === 'daily' && selectedDate.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })}
              {viewMode === 'weekly' && `${startOfWeek.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} - ${endOfWeek.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}`}
              {viewMode === 'monthly' && selectedDate.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}
            </span>
          </div>
          <button onClick={() => changePeriod(1)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600"><ChevronRight /></button>
        </div>

        <div className="relative w-full md:w-80 group">
          <Search className="absolute left-3 top-2.5 text-slate-400 group-focus-within:text-amber-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder={isListening ? "In ascolto..." : "Cerca bar..."}
            className={`w-full pl-10 pr-10 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all ${isListening ? 'bg-red-50 border-red-200 placeholder-red-400 text-red-700' : 'bg-slate-50 border-slate-200'}`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <button 
            onClick={handleVoiceSearch} 
            className={`absolute right-2 top-1.5 p-1 rounded-full transition-all ${isListening ? 'bg-red-500 text-white animate-pulse shadow-lg' : 'text-slate-400 hover:text-amber-500 hover:bg-amber-50'}`}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-4 font-bold text-slate-600 text-sm">Stato</th>
              <th className="p-4 font-bold text-slate-600 text-sm">Cliente</th>
              <th className="p-4 font-bold text-slate-600 text-sm text-center">Pezzi</th>
              <th className="p-4 font-bold text-slate-600 text-sm text-right">Totale Dovuto</th>
              <th className="p-4 font-bold text-slate-600 text-sm text-right">Conto Bar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {accountingData.map((data) => (
              <tr key={data.key} className={`hover:bg-slate-50 transition-colors ${data.isSettled ? 'opacity-60' : ''}`}>
                <td className="p-4">
                  <button onClick={() => togglePaid(data.key)} className={`transition-colors ${data.isSettled ? 'text-green-500' : 'text-slate-300 hover:text-amber-500'}`}>
                    {data.isSettled ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                  </button>
                </td>
                <td className="p-4">
                  <div className="font-bold text-slate-800">{data.bar.name}</div>
                </td>
                <td className="p-4 text-center">
                  <span className="bg-slate-100 px-2 py-1 rounded text-xs font-bold text-slate-600">{data.itemsCount} pz</span>
                </td>
                <td className="p-4 text-right">
                  <div className="font-black text-slate-800">€ {data.total.toFixed(2)}</div>
                </td>
                <td className="p-4 text-right">
                  <button 
                    onClick={() => handleDownloadPDF(data)}
                    className="inline-flex items-center gap-2 bg-amber-50 text-amber-600 hover:bg-amber-500 hover:text-white px-3 py-2 rounded-lg font-bold border border-amber-200 transition-all text-sm"
                  >
                    <Download size={16} /> Scarica Conto
                  </button>
                </td>
              </tr>
            ))}
            {accountingData.length === 0 && (
              <tr>
                <td colSpan={5} className="p-12 text-center text-slate-400">
                  <div className="flex flex-col items-center">
                    <CalendarIcon size={48} className="mb-4 opacity-20" />
                    <p>Nessun bar con pagamento <strong>{viewMode === 'daily' ? 'Giornaliero' : viewMode === 'weekly' ? 'Settimanale' : 'Mensile'}</strong> trovato per questo periodo.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
