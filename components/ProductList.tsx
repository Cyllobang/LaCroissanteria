
import React, { useState, useEffect } from 'react';
import { Product, Supplier } from '../types';
import { Search, Plus, Edit2, Trash2, X, Save, Truck, Croissant, Pizza, GripVertical, ChevronDown, AlertTriangle } from 'lucide-react';
import { DEFAULT_SUPPLIER_ID } from '../constants';

interface ProductListProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  suppliers: Supplier[];
}

const PASTE_DOLCI_ID = 'p3';
const ORDER_STORAGE_KEY = 'croissanteria_brioche_order';

const DEFAULT_CHILDREN = [
    'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 
    'd11', 'd12', 'd13', 'd14', 'd15', 'd16', 'd17', 'd18', 'd19', 'd20',
    'd27', 'd28', 'd29', 'd30', 'd31', 'd32', 'd33', 'd34', 'd35', 'd36', 'd37', 'd38', 'd39'
];

export const ProductList: React.FC<ProductListProps> = ({ products, setProducts, suppliers }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isBriochesExpanded, setIsBriochesExpanded] = useState(true);
  
  // Stato per il modal di conferma eliminazione
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  
  const [orderedChildIds, setOrderedChildIds] = useState<string[]>(() => {
    try {
        const saved = localStorage.getItem(ORDER_STORAGE_KEY);
        return saved ? JSON.parse(saved) : DEFAULT_CHILDREN;
    } catch (e) { return DEFAULT_CHILDREN; }
  });

  useEffect(() => {
    localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orderedChildIds));
  }, [orderedChildIds]);

  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const briochesInOrder = orderedChildIds
    .map(id => products.find(p => p.id === id))
    .filter((p): p is Product => !!p)
    .filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const standaloneSweet = filteredProducts.filter(p => 
    p.category === 'Croissanteria' && 
    !orderedChildIds.includes(p.id) && 
    p.id !== PASTE_DOLCI_ID
  );
  
  const savoryProducts = filteredProducts.filter(p => p.category === 'Salato');

  const handleEdit = (product: Product) => {
    setEditingProduct({ ...product });
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingProduct({
      id: `new-${Date.now()}`,
      name: '',
      category: 'Croissanteria', 
      supplierId: DEFAULT_SUPPLIER_ID,
      costPrice: 0,
      basePrice: 0.68,
      isActive: true
    });
    setIsModalOpen(true);
  };

  // Funzione che apre il modal di conferma invece di window.confirm
  const confirmDelete = (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    e.stopPropagation();
    setProductToDelete(product);
  };

  // Esegue l'eliminazione effettiva
  const executeDelete = () => {
    if (!productToDelete) return;
    const id = productToDelete.id;
    setProducts(prev => prev.filter(p => p.id !== id));
    setOrderedChildIds(prev => prev.filter(pId => pId !== id));
    setProductToDelete(null);
  };

  const handleSave = () => {
    if (!editingProduct || !editingProduct.name) return;
    
    if (products.some(p => p.id === editingProduct.id)) {
      setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, ...editingProduct } as Product : p));
    } else {
      const newProd = { ...editingProduct } as Product;
      setProducts(prev => [...prev, newProd]);
      if (newProd.category === 'Croissanteria') {
        setOrderedChildIds(prev => [...prev, newProd.id]);
      }
    }
    setIsModalOpen(false);
  };

  const [draggedId, setDraggedId] = useState<string | null>(null);

  const onDragStart = (id: string) => setDraggedId(id);
  const onDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    if (draggedId === null || draggedId === id) return;
    const newList = [...orderedChildIds];
    const draggedIdx = newList.indexOf(draggedId);
    const targetIdx = newList.indexOf(id);
    if (draggedIdx === -1 || targetIdx === -1) return;
    newList.splice(draggedIdx, 1);
    newList.splice(targetIdx, 0, draggedId);
    setOrderedChildIds(newList);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-20 relative">
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <div>
            <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Catalogo Prodotti</h2>
            <p className="text-xs text-slate-500 font-medium tracking-tight">Gestisci articoli e l'ordine di produzione PDF</p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                <input 
                  type="text" 
                  placeholder="Cerca prodotto..."
                  className="w-full md:w-64 pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium text-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
            <button onClick={handleAddNew} className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg flex items-center gap-2 transition-all active:scale-95">
              <Plus size={16} /> Nuovo
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* SEZIONE DOLCE */}
          <div className="space-y-4">
              <div className="flex items-center gap-2 border-b-2 border-amber-500 pb-2">
                  <Croissant className="text-amber-500" />
                  <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Pasticceria Dolce</h3>
              </div>
              
              <div className="grid gap-2">
                  <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                      <button 
                        type="button"
                        onClick={() => setIsBriochesExpanded(!isBriochesExpanded)}
                        className="w-full flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 transition-colors"
                      >
                          <div className="flex items-center gap-3">
                              <span className="bg-amber-500 text-white p-1 rounded-md shadow-sm">
                                <ChevronDown size={14} className={`transition-transform duration-300 ${isBriochesExpanded ? '' : '-rotate-90'}`} />
                              </span>
                              <span className="font-black text-slate-700 uppercase tracking-widest text-[11px]">Ordine Produzione (Trascinabile)</span>
                          </div>
                          <span className="text-[10px] font-black text-slate-400 uppercase">{briochesInOrder.length} varianti</span>
                      </button>
                      
                      {isBriochesExpanded && (
                          <div className="p-2 space-y-1 bg-white">
                              {briochesInOrder.map(p => (
                                  <div 
                                    key={p.id}
                                    onDragOver={(e) => onDragOver(e, p.id)}
                                    className={`flex items-center justify-between p-3 rounded-lg border border-transparent hover:border-amber-200 hover:bg-amber-50 transition-all group ${draggedId === p.id ? 'opacity-30 bg-slate-100' : ''}`}
                                  >
                                      <div className="flex items-center gap-3 flex-1 overflow-hidden">
                                          <div 
                                            draggable 
                                            onDragStart={() => onDragStart(p.id)}
                                            onDragEnd={() => setDraggedId(null)}
                                            className="cursor-grab active:cursor-grabbing p-2 text-slate-300 hover:text-amber-500 transition-colors"
                                          >
                                            <GripVertical size={16} />
                                          </div>
                                          <span className="text-xs font-bold text-slate-700 uppercase truncate">{p.name}</span>
                                      </div>
                                      
                                      <div className="flex items-center gap-1 flex-shrink-0 relative z-10">
                                          <span className="text-xs font-black text-amber-600 mr-2">€ {p.basePrice.toFixed(2)}</span>
                                          <button 
                                            type="button"
                                            onMouseDown={(e) => e.stopPropagation()}
                                            onClick={(e) => { e.stopPropagation(); handleEdit(p); }} 
                                            className="p-2 text-slate-300 hover:text-amber-500 transition-colors"
                                          >
                                            <Edit2 size={16}/>
                                          </button>
                                          <button 
                                            type="button"
                                            onMouseDown={(e) => e.stopPropagation()}
                                            onClick={(e) => confirmDelete(e, p)} 
                                            className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                                          >
                                            <Trash2 size={16}/>
                                          </button>
                                      </div>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>

                  {standaloneSweet.map(p => (
                      <div key={p.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex justify-between items-center group hover:border-amber-400 transition-colors">
                          <div className="overflow-hidden">
                              <h4 className="font-bold text-slate-800 text-sm uppercase truncate">{p.name}</h4>
                              <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded flex items-center gap-1 uppercase tracking-widest"><Truck size={10}/> {suppliers.find(s => s.id === p.supplierId)?.name || "N/A"}</span>
                                  <span className="text-[10px] font-black text-amber-600 uppercase">€ {p.basePrice.toFixed(2)}</span>
                              </div>
                          </div>
                          <div className="flex gap-1 flex-shrink-0 relative z-10">
                              <button type="button" onMouseDown={(e) => e.stopPropagation()} onClick={() => handleEdit(p)} className="p-2 text-slate-300 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-colors"><Edit2 size={18}/></button>
                              <button type="button" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => confirmDelete(e, p)} className="p-2 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={18}/></button>
                          </div>
                      </div>
                  ))}
              </div>
          </div>

          {/* SEZIONE SALATO */}
          <div className="space-y-4">
              <div className="flex items-center gap-2 border-b-2 border-slate-700 pb-2">
                  <Pizza className="text-slate-700" />
                  <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Salato & Panificati</h3>
              </div>
              <div className="grid gap-2">
                  {savoryProducts.map(p => (
                      <div key={p.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex justify-between items-center group hover:border-slate-800 transition-colors">
                          <div className="overflow-hidden">
                              <h4 className="font-bold text-slate-800 text-sm uppercase truncate">{p.name}</h4>
                              <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded flex items-center gap-1 uppercase tracking-widest"><Truck size={10}/> {suppliers.find(s => s.id === p.supplierId)?.name || "N/A"}</span>
                                  <span className="text-[10px] font-black text-amber-600 uppercase">€ {p.basePrice.toFixed(2)}</span>
                              </div>
                          </div>
                          <div className="flex gap-1 flex-shrink-0 relative z-10">
                              <button type="button" onMouseDown={(e) => e.stopPropagation()} onClick={() => handleEdit(p)} className="p-2 text-slate-300 hover:text-slate-800 hover:bg-slate-50 rounded-lg transition-colors"><Edit2 size={18}/></button>
                              <button type="button" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => confirmDelete(e, p)} className="p-2 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={18}/></button>
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      </div>

      {/* MODAL EDIT PRODOTTO */}
      {isModalOpen && editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-bounce-in border-2 border-amber-500/20">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Scheda Prodotto</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-2"><X size={20} /></button>
            </div>
            
            <div className="p-6 space-y-5">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Nome Articolo</label>
                <input type="text" value={editingProduct.name} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-bold text-sm uppercase" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Categoria</label>
                    <select value={editingProduct.category} onChange={(e) => setEditingProduct({...editingProduct, category: e.target.value})} className="w-full p-2.5 border border-slate-200 rounded-xl outline-none bg-white font-bold text-sm">
                        <option value="Croissanteria">Dolce</option>
                        <option value="Salato">Salato</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Prezzo Listino (€)</label>
                    <input type="number" step="0.01" value={editingProduct.basePrice} onChange={(e) => setEditingProduct({...editingProduct, basePrice: parseFloat(e.target.value)})} className="w-full p-2.5 border border-slate-200 rounded-xl outline-none font-bold text-sm" />
                  </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Fornitore Associato</label>
                <select value={editingProduct.supplierId} onChange={(e) => setEditingProduct({...editingProduct, supplierId: e.target.value})} className="w-full p-2.5 border border-slate-200 rounded-xl outline-none bg-white font-bold text-sm">
                    {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>

            <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-slate-500 font-bold uppercase text-[10px] tracking-widest hover:bg-slate-200 rounded-xl transition-colors">Chiudi</button>
              <button type="button" onClick={handleSave} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg active:scale-95 transition-all"><Save size={14} className="inline mr-2" /> Salva</button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRM DELETE MODAL (Sostituisce window.confirm) */}
      {productToDelete && (
        <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden animate-bounce-in border-4 border-red-500/20">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertTriangle size={40} />
              </div>
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-tighter mb-2">Eliminare Prodotto?</h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed">
                Stai per rimuovere definitivamente <br/>
                <span className="text-red-600 font-black">"{productToDelete.name.toUpperCase()}"</span><br/>
                Questa azione non può essere annullata.
              </p>
            </div>
            <div className="flex border-t border-slate-100">
              <button 
                onClick={() => setProductToDelete(null)}
                className="flex-1 p-5 text-slate-400 font-black uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-colors border-r border-slate-100"
              >
                Annulla
              </button>
              <button 
                onClick={executeDelete}
                className="flex-1 p-5 text-red-600 font-black uppercase text-[10px] tracking-widest hover:bg-red-50 transition-colors"
              >
                Sì, Elimina
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
