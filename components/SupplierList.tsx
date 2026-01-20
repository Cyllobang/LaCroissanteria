
import React, { useState } from 'react';
import { Supplier } from '../types';
import { Plus, Edit2, Trash2, X, Save, Phone, Mail, Truck } from 'lucide-react';

interface SupplierListProps {
  suppliers: Supplier[];
  setSuppliers: React.Dispatch<React.SetStateAction<Supplier[]>>;
}

export const SupplierList: React.FC<SupplierListProps> = ({ suppliers, setSuppliers }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Partial<Supplier> | null>(null);

  const handleEdit = (supplier: Supplier) => {
    setEditingSupplier({ ...supplier });
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingSupplier({
      id: `sup-${Date.now()}`,
      name: '',
      phone: '',
      email: '',
      isActive: true
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!editingSupplier || !editingSupplier.name) return;

    if (suppliers.find(s => s.id === editingSupplier.id)) {
      setSuppliers(prev => prev.map(s => s.id === editingSupplier.id ? { ...s, ...editingSupplier } as Supplier : s));
    } else {
      setSuppliers(prev => [...prev, editingSupplier as Supplier]);
    }
    setIsModalOpen(false);
  };

  const deleteSupplier = (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo fornitore?")) {
      setSuppliers(prev => prev.filter(s => s.id !== id));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Truck className="text-amber-500" /> Elenco Fornitori
        </h2>
        <button onClick={handleAddNew} className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md">
          <Plus size={20} /> Nuovo Fornitore
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {suppliers.map(sup => (
          <div key={sup.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:border-amber-400 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-xl font-bold text-slate-800">{sup.name}</h3>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleEdit(sup)} className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg">
                  <Edit2 size={18} />
                </button>
                <button onClick={() => deleteSupplier(sup.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg">
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            
            <div className="space-y-2 text-slate-600 text-sm">
              <div className="flex items-center gap-2">
                <Phone size={16} className="text-slate-400" />
                {sup.phone || "N/A"}
              </div>
              <div className="flex items-center gap-2">
                <Mail size={16} className="text-slate-400" />
                {sup.email || "N/A"}
              </div>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && editingSupplier && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="text-lg font-bold text-slate-800">Dati Fornitore</h3>
              <button onClick={() => setIsModalOpen(false)}><X size={20} className="text-slate-400" /></button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Nome Fornitore</label>
                <input 
                  type="text" 
                  value={editingSupplier.name}
                  onChange={(e) => setEditingSupplier({...editingSupplier, name: e.target.value})}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                  placeholder="Es. Pasticceria Rossi"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Telefono</label>
                <input 
                  type="text" 
                  value={editingSupplier.phone}
                  onChange={(e) => setEditingSupplier({...editingSupplier, phone: e.target.value})}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Email</label>
                <input 
                  type="email" 
                  value={editingSupplier.email}
                  onChange={(e) => setEditingSupplier({...editingSupplier, email: e.target.value})}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg font-medium">Annulla</button>
              <button onClick={handleSave} className="px-4 py-2 bg-amber-500 text-white rounded-lg font-bold shadow-md hover:bg-amber-600 flex items-center gap-2"><Save size={18} /> Salva</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
