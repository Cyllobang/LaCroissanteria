
import React, { useState, useRef } from 'react';
import { Bar, Product, DayOfWeek, PaymentTerm } from '../types';
import { 
  Search, 
  Phone, 
  Plus, 
  Save, 
  Edit2, 
  Euro, 
  Trash2, 
  Mic, 
  MicOff, 
  AlertTriangle, 
  CheckCircle, 
  Sparkles,
  Loader2,
  ArrowRight,
  Mail,
  CreditCard,
  MapPin,
  X,
  Calendar,
  Store,
  FileText
} from 'lucide-react';
import { parseOrderCommand } from '../services/geminiService';

interface BarListProps {
  bars: Bar[];
  setBars: React.Dispatch<React.SetStateAction<Bar[]>>;
  products: Product[];
  dailyMods: Record<string, Record<string, Record<string, number>>>;
  setDailyMods: React.Dispatch<React.SetStateAction<Record<string, Record<string, Record<string, number>>>>>;
}

const dayLabels: Record<string, string> = {
  MON: 'LUN', TUE: 'MAR', WED: 'MER', THU: 'GIO', FRI: 'VEN', SAT: 'SAB', SUN: 'DOM'
};

const normalizeText = (text: string) => {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

export const BarList: React.FC<BarListProps> = ({ bars, setBars, products, dailyMods, setDailyMods }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBarId, setSelectedBarId] = useState<string | null>(null);
  
  const [aiCommand, setAiCommand] = useState('');
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [isEditingPrices, setIsEditingPrices] = useState(false);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);

  const [editBarForm, setEditBarForm] = useState<Bar | null>(null);
  const [editPricesForm, setEditPricesForm] = useState<{[key: string]: number}>({});

  const selectedBar = bars.find(b => b.id === selectedBarId) || null;

  const filteredBars = bars.filter(b => 
    normalizeText(b.name).includes(normalizeText(searchTerm)) || 
    normalizeText(b.zone).includes(normalizeText(searchTerm))
  );

  const handleVoiceCommand = () => {
    if (!('webkitSpeechRecognition' in window)) {
        alert("Browser non supportato per la voce.");
        return;
    }
    if (isListening) { recognitionRef.current?.stop(); return; }

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.lang = 'it-IT';
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setAiCommand(transcript);
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleAiAction = async () => {
    if (!aiCommand.trim()) return;
    setIsAiProcessing(true);
    const barsList = bars.map(b => ({ id: b.id, name: b.name }));
    const productsList = products.map(p => ({ id: p.id, name: p.name }));
    const todayStr = new Date().toISOString().split('T')[0];

    const result = await parseOrderCommand(aiCommand, barsList, productsList, todayStr);
    
    if (!result) {
        setAiFeedback({ message: "Non ho capito il comando.", type: 'error' });
        setIsAiProcessing(false);
        return;
    }

    const targetBar = bars.find(b => b.id === result.barId);
    const targetProduct = products.find(p => p.id === result.productId);
    
    if (!targetBar || !targetProduct) {
        setAiFeedback({ message: "Dati non trovati.", type: 'error' });
        setIsAiProcessing(false);
        return;
    }

    if (result.target === 'base') {
        const day = result.day?.toUpperCase() as DayOfWeek;
        if (!day) {
            setAiFeedback({ message: "Devi specificare un giorno per l'ordine base.", type: 'error' });
            setIsAiProcessing(false);
            return;
        }
        setBars(prev => prev.map(b => {
            if (b.id === targetBar.id) {
                const currentQty = b.weeklyOrder[day]?.[targetProduct.id] || 0;
                let nQty = result.action === 'add' ? currentQty + result.quantity : result.action === 'remove' ? Math.max(0, currentQty - result.quantity) : result.quantity;
                return { ...b, weeklyOrder: { ...b.weeklyOrder, [day]: { ...b.weeklyOrder[day], [targetProduct.id]: nQty } } };
            }
            return b;
        }));
        setAiFeedback({ message: `Aggiornato ordine base per ${targetBar.name}.`, type: 'success' });
    } else {
        const date = result.date || todayStr;
        setDailyMods(prev => {
            const currentMods = prev[date]?.[targetBar.id] || {};
            const dObj = new Date(date);
            const dayKey = Object.values(DayOfWeek)[(dObj.getDay() + 6) % 7] as DayOfWeek;
            const baseQty = targetBar.weeklyOrder[dayKey]?.[targetProduct.id] || 0;
            const currentQty = currentMods[targetProduct.id] !== undefined ? currentMods[targetProduct.id] : baseQty;
            let nQty = result.action === 'add' ? currentQty + result.quantity : result.action === 'remove' ? Math.max(0, currentQty - result.quantity) : result.quantity;
            return { ...prev, [date]: { ...(prev[date] || {}), [targetBar.id]: { ...currentMods, [targetProduct.id]: nQty } } };
        });
        setAiFeedback({ message: `Modifica temporanea per ${targetBar.name}.`, type: 'success' });
    }
    setAiCommand('');
    setIsAiProcessing(false);
    setTimeout(() => setAiFeedback(null), 5000);
  };

  const startEditingInfo = () => {
    if (selectedBar) {
      setEditBarForm({ ...selectedBar });
      setIsEditingInfo(true);
    }
  };

  const saveInfo = () => {
    if (editBarForm) {
      setBars(prev => prev.map(b => b.id === editBarForm.id ? editBarForm : b));
      setIsEditingInfo(false);
      setShowSaveConfirmation(true);
    }
  };

  const startEditingPrices = () => {
    if (selectedBar) {
      setEditPricesForm({ ...selectedBar.customPrices });
      setIsEditingPrices(true);
    }
  };

  const savePrices = () => {
    if (selectedBar) {
      setBars(prev => prev.map(b => b.id === selectedBar.id ? { ...b, customPrices: { ...editPricesForm } } : b));
      setIsEditingPrices(false);
      setShowSaveConfirmation(true);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-100px)] relative">
      <div className="w-full lg:w-1/3 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        <div className="p-4 bg-slate-900 border-b border-slate-800">
            <div className="flex items-center gap-2 mb-2">
                <Sparkles size={16} className="text-amber-400" />
                <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">IA Assistente Ordini</span>
            </div>
            <div className="relative">
                <input 
                    type="text" 
                    placeholder="Esempio: Togli 3 trecce a sampei ogni martedì"
                    className="w-full bg-slate-800 border border-slate-700 text-white text-xs pl-3 pr-20 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    value={aiCommand}
                    onChange={(e) => setAiCommand(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAiAction()}
                />
                <div className="absolute right-1 top-1 flex gap-1">
                    <button onClick={handleVoiceCommand} className={`p-1.5 rounded transition-colors ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-700 text-slate-300 hover:text-white'}`}>
                        {isListening ? <MicOff size={14} /> : <Mic size={14} />}
                    </button>
                    <button onClick={handleAiAction} disabled={isAiProcessing} className="bg-amber-500 text-white p-1.5 rounded hover:bg-amber-600 transition-colors">
                        {isAiProcessing ? <Loader2 size={14} className="animate-spin" /> : <ArrowRight size={14} />}
                    </button>
                </div>
            </div>
            {aiFeedback && <div className={`mt-2 text-[10px] font-bold ${aiFeedback.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>{aiFeedback.message}</div>}
        </div>

        <div className="p-4 border-b border-slate-100 relative">
            <Search className="absolute left-7 top-6.5 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Cerca tra i bar..." 
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500" 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
            />
        </div>

        <div className="overflow-y-auto flex-1 p-2 space-y-1">
            {filteredBars.map((bar) => (
                <div 
                  key={bar.id} 
                  onClick={() => { setSelectedBarId(bar.id); setIsEditingInfo(false); setIsEditingPrices(false); }} 
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedBarId === bar.id ? 'bg-amber-50 border-amber-200 shadow-sm' : 'bg-white border-transparent hover:bg-slate-50'}`}
                >
                    <h3 className="font-bold text-slate-800 text-sm uppercase tracking-tight">{bar.name}</h3>
                    <p className="text-[10px] text-slate-500 truncate">{bar.address}</p>
                </div>
            ))}
        </div>
      </div>

      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        {selectedBar ? (
            <div className="h-full flex flex-col">
                <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-start">
                    <div>
                        {isEditingInfo ? (
                             <input type="text" value={editBarForm?.name} onChange={(e) => setEditBarForm({...editBarForm!, name: e.target.value})} className="text-2xl font-bold bg-transparent border-b-2 border-amber-500 outline-none" />
                        ) : (
                             <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">{selectedBar.name}</h2>
                        )}
                        <p className="text-sm text-slate-500 flex items-center gap-1 mt-1 font-medium"><MapPin size={14}/> {selectedBar.address}, {selectedBar.city}</p>
                    </div>
                    <div className="flex gap-2">
                         {isEditingInfo ? (
                             <button onClick={saveInfo} className="bg-green-600 text-white px-5 py-2 rounded-xl font-black uppercase tracking-widest text-xs shadow-lg shadow-green-600/20">Salva</button>
                         ) : (
                             <button onClick={startEditingInfo} className="bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-xl hover:bg-slate-100 flex items-center gap-2 font-black text-[10px] uppercase tracking-widest"><Edit2 size={14}/> Modifica Dati</button>
                         )}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-8">
                    <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b pb-1 flex items-center gap-2"><FileText size={14}/> Dati Aziendali</h3>
                            <div className="grid grid-cols-1 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 block uppercase mb-1">Partita IVA</label>
                                    {isEditingInfo ? <input type="text" value={editBarForm?.vatNumber} onChange={e => setEditBarForm({...editBarForm!, vatNumber: e.target.value})} className="border rounded px-2 py-1.5 w-full text-sm font-medium" /> : <p className="text-sm font-bold text-slate-800">{selectedBar.vatNumber || "-"}</p>}
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 block uppercase mb-1">Codice Fiscale</label>
                                    {isEditingInfo ? <input type="text" value={editBarForm?.fiscalCode} onChange={e => setEditBarForm({...editBarForm!, fiscalCode: e.target.value})} className="border rounded px-2 py-1.5 w-full text-sm font-medium" /> : <p className="text-sm font-bold text-slate-800">{selectedBar.fiscalCode || "-"}</p>}
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 block uppercase mb-1">Pagamento</label>
                                    {isEditingInfo ? (
                                        <select value={editBarForm?.paymentTerm} onChange={e => setEditBarForm({...editBarForm!, paymentTerm: e.target.value as PaymentTerm})} className="border rounded px-2 py-1.5 w-full text-sm bg-white font-medium">
                                            {Object.values(PaymentTerm).map(t => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    ) : <span className="inline-block bg-amber-100 text-amber-700 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest">{selectedBar.paymentTerm}</span>}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b pb-1 flex items-center gap-2"><Phone size={14}/> Contatti</h3>
                            <div className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="bg-slate-100 p-2 rounded-lg text-slate-500"><Phone size={16} /></div>
                                    {isEditingInfo ? <input type="text" value={editBarForm?.phone} onChange={e => setEditBarForm({...editBarForm!, phone: e.target.value})} className="border rounded px-2 py-1.5 w-full text-sm font-medium" /> : <p className="text-sm font-bold text-slate-800">{selectedBar.phone || "Nessun numero"}</p>}
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="bg-slate-100 p-2 rounded-lg text-slate-500"><Mail size={16} /></div>
                                    {isEditingInfo ? <input type="text" value={editBarForm?.email} onChange={e => setEditBarForm({...editBarForm!, email: e.target.value})} className="border rounded px-2 py-1.5 w-full text-sm font-medium" /> : <p className="text-sm font-bold text-slate-800">{selectedBar.email || "Nessuna email"}</p>}
                                </div>
                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                                     <label className="text-[10px] font-black text-slate-400 block uppercase mb-1">Note Cliente</label>
                                     {isEditingInfo ? <textarea value={editBarForm?.notes} onChange={e => setEditBarForm({...editBarForm!, notes: e.target.value})} className="w-full text-sm p-2 border rounded-lg h-20 outline-none" /> : <p className="text-xs text-slate-600 font-medium italic">{selectedBar.notes || "Nessuna nota."}</p>}
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="bg-slate-900 p-6 rounded-2xl shadow-xl border border-slate-800">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-black text-white flex items-center gap-2 uppercase tracking-tighter"><Euro size={20} className="text-amber-500"/> Listino Prezzi Personalizzato</h3>
                            {isEditingPrices ? (
                                <button onClick={savePrices} className="bg-amber-500 text-white px-5 py-2 rounded-xl font-black text-[10px] uppercase shadow-lg shadow-amber-500/20 tracking-widest">Salva Listino</button>
                            ) : (
                                <button onClick={startEditingPrices} className="text-amber-400 text-[10px] font-black uppercase hover:underline flex items-center gap-1 tracking-widest"><Edit2 size={12}/> Modifica</button>
                            )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {products.filter(p => p.isActive && p.id !== 'p3').map(p => {
                                const price = isEditingPrices ? (editPricesForm[p.id] ?? p.basePrice) : (selectedBar.customPrices[p.id] ?? p.basePrice);
                                const isCustom = selectedBar.customPrices[p.id] !== undefined;
                                return (
                                    <div key={p.id} className="bg-slate-800/50 p-3 rounded-xl border border-slate-700 flex justify-between items-center transition-all hover:bg-slate-800">
                                        <span className="text-[11px] font-bold text-slate-400 truncate mr-2">{p.name}</span>
                                        <div className="flex items-center">
                                            {isEditingPrices ? (
                                                <input type="number" step="0.01" value={price} onChange={e => setEditPricesForm({...editPricesForm, [p.id]: parseFloat(e.target.value)})} className="w-16 text-right bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-white font-black outline-none" />
                                            ) : (
                                                <span className={`text-xs font-black ${isCustom ? 'text-amber-400' : 'text-slate-500'}`}>€ {price.toFixed(2)}</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    <section>
                         <h3 className="text-lg font-black mb-4 flex items-center gap-2 uppercase tracking-tight text-slate-800"><Calendar size={20} className="text-amber-500"/> Ordine Settimanale Base</h3>
                         <div className="overflow-x-auto border border-slate-200 rounded-2xl shadow-sm bg-white">
                            <table className="w-full text-[11px] text-left">
                                <thead className="bg-slate-50 border-b border-slate-200">
                                    <tr>
                                        <th className="p-4 font-black text-slate-600 uppercase tracking-widest">Articolo</th>
                                        {Object.keys(DayOfWeek).map(k => <th key={k} className="p-4 text-center border-l border-slate-200 font-black text-slate-400 tracking-widest">{dayLabels[k]}</th>)}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {products.filter(p => p.isActive && p.id !== 'p3').map(p => {
                                        const hasOrders = Object.values(selectedBar.weeklyOrder).some(dayOrder => dayOrder[p.id] > 0);
                                        if (!hasOrders && !searchTerm) return null;
                                        return (
                                            <tr key={p.id} className="hover:bg-amber-50/20 transition-colors">
                                                <td className="p-4 font-bold text-slate-800">{p.name}</td>
                                                {Object.values(DayOfWeek).map(day => {
                                                    const qty = selectedBar.weeklyOrder[day]?.[p.id] || 0;
                                                    return (
                                                      <td key={day} className={`p-4 text-center border-l border-slate-100 font-black ${qty > 0 ? 'text-amber-600 bg-amber-50/30' : 'text-slate-300'}`}>
                                                        {qty > 0 ? qty : "-"}
                                                      </td>
                                                    )
                                                })}
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                         </div>
                    </section>
                </div>
            </div>
        ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-300 bg-slate-50/50">
                <Store size={80} className="mb-4 opacity-10" />
                <p className="font-black uppercase tracking-widest text-xs opacity-30">Seleziona un bar per iniziare</p>
            </div>
        )}
      </div>

      {showSaveConfirmation && (
          <div className="fixed inset-0 z-[70] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-10 text-center animate-bounce-in shadow-2xl border-4 border-green-500 max-w-sm">
                  <CheckCircle size={80} className="mx-auto text-green-500 mb-6" />
                  <h3 className="text-3xl font-black mb-2 text-slate-800 uppercase tracking-tighter">Fatto!</h3>
                  <p className="text-slate-500 mb-8 font-medium">I dati sono stati salvati correttamente nel sistema.</p>
                  <button onClick={() => setShowSaveConfirmation(false)} className="w-full bg-slate-900 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest hover:scale-105 transition-transform">Continua</button>
              </div>
          </div>
      )}
    </div>
  );
};
