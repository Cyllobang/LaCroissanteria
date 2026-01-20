
import React, { useEffect, useRef, useState } from 'react';
import { Bar, Prospect } from '../types';
import { Plus, Phone, Navigation, Locate } from 'lucide-react';

interface MapSectionProps {
  bars: Bar[];
  prospects: Prospect[];
  setProspects: React.Dispatch<React.SetStateAction<Prospect[]>>;
}

export const MapSection: React.FC<MapSectionProps> = ({ bars, prospects, setProspects }) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null);
  const [isAddingMode, setIsAddingMode] = useState(false);
  const [newProspectCoords, setNewProspectCoords] = useState<{lat: number, lng: number} | null>(null);
  const [newProspectName, setNewProspectName] = useState('');

  // Initialize Map
  useEffect(() => {
    if (!mapContainer.current) return;
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const L = (window as any).L;
    if (!L) return;

    if (mapInstance.current) {
        // Force refresh size if container changed (fixes gray tiles)
        setTimeout(() => mapInstance.current.invalidateSize(), 100);
        return; 
    }

    // Init map centered on Bologna (Two Towers)
    const map = L.map(mapContainer.current).setView([44.494887, 11.342616], 13);
    
    // USE CARTO DB VOYAGER TILES (LOOKS LIKE GOOGLE MAPS)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(map);

    mapInstance.current = map;

    // Handle clicks on map to add prospect
    map.on('click', (e: any) => {
        setNewProspectCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
        setIsAddingMode(true);
    });

    // Fix rendering on first load
    setTimeout(() => map.invalidateSize(), 200);

  }, []);

  // Update Markers
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const L = (window as any).L;
    if (!L || !mapInstance.current) return;
    
    const map = mapInstance.current;

    // Clear existing layers
    map.eachLayer((layer: any) => {
        if (layer instanceof L.Marker) {
            map.removeLayer(layer);
        }
    });

    // Custom Icons (Google Maps Style Colors)
    const createIcon = (color: string) => new L.Icon({
        iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
    });

    const blueIcon = createIcon('blue'); // Clients
    const redIcon = createIcon('red');   // Prospects
    const violetIcon = createIcon('violet'); // Selected

    // Add Clients (Blue)
    bars.forEach(bar => {
        if (bar.lat && bar.lng) {
            L.marker([bar.lat, bar.lng], { icon: blueIcon })
             .addTo(map)
             .bindPopup(`
                <div style="font-family: sans-serif;">
                    <strong style="font-size: 14px; color: #333;">${bar.name}</strong><br/>
                    <span style="font-size: 11px; color: #666;">${bar.address}</span><br/>
                    <div style="margin-top: 4px; padding: 2px 6px; background: #e0f2fe; color: #0369a1; border-radius: 4px; display: inline-block; font-size: 10px; font-weight: bold;">CLIENTE</div>
                </div>
             `);
        }
    });

    // Add Prospects (Red)
    prospects.forEach(p => {
        const isSelected = selectedProspect?.id === p.id;
        const marker = L.marker([p.lat, p.lng], { icon: isSelected ? violetIcon : redIcon }).addTo(map);
        
        const div = document.createElement('div');
        div.innerHTML = `
            <div style="font-family: sans-serif; min-width: 150px;">
                <h3 style="font-weight: bold; font-size: 14px; margin-bottom: 4px;">${p.name}</h3>
                <span style="background: #fee2e2; color: #b91c1c; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold;">PROSPECT</span>
                <p style="font-size: 12px; margin-top: 8px; color: #666;">${p.notes || "Nessuna nota"}</p>
                <button id="btn-${p.id}" style="margin-top: 8px; width: 100%; background: #334155; color: white; border: none; padding: 6px; border-radius: 4px; cursor: pointer; font-size: 11px;">Gestisci</button>
            </div>
        `;
        
        marker.bindPopup(div);
        
        marker.on('popupopen', () => {
            const btn = document.getElementById(`btn-${p.id}`);
            if (btn) {
                btn.onclick = () => {
                    setSelectedProspect(p);
                    marker.closePopup();
                };
            }
        });
    });

  }, [bars, prospects, selectedProspect]);

  const saveNewProspect = () => {
    if (newProspectCoords && newProspectName) {
        const newP: Prospect = {
            id: `prospect-${Date.now()}`,
            name: newProspectName,
            lat: newProspectCoords.lat,
            lng: newProspectCoords.lng,
            status: 'NEW',
            notes: ''
        };
        setProspects(prev => [...prev, newP]);
        setIsAddingMode(false);
        setNewProspectName('');
        setNewProspectCoords(null);
    }
  };

  const updateProspectStatus = (status: Prospect['status']) => {
      if(selectedProspect) {
          setProspects(prev => prev.map(p => p.id === selectedProspect.id ? { ...p, status } : p));
          setSelectedProspect({ ...selectedProspect, status });
      }
  };

  const deleteProspect = () => {
      if(selectedProspect) {
          setProspects(prev => prev.filter(p => p.id !== selectedProspect.id));
          setSelectedProspect(null);
      }
  };

  const centerMap = () => {
     if (mapInstance.current) {
         mapInstance.current.setView([44.494887, 11.342616], 13);
     }
  };

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-100px)] gap-4 relative animate-fade-in">
       
       {/* Map Container */}
       <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 relative overflow-hidden flex flex-col">
            <div ref={mapContainer} className="flex-1 w-full h-full z-0 bg-slate-100" />
            
            {/* Legend & Controls */}
            <div className="absolute top-4 right-4 z-[400] flex flex-col gap-2">
                <div className="bg-white p-3 rounded-lg shadow-md border border-slate-200 text-sm space-y-2">
                    <div className="flex items-center gap-2">
                        <img src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png" className="w-4 h-6" alt="" />
                        <span className="font-bold text-slate-700">Clienti</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <img src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png" className="w-4 h-6" alt="" />
                        <span className="font-bold text-slate-700">Prospect</span>
                    </div>
                </div>
                <button onClick={centerMap} className="bg-white p-2 rounded-lg shadow-md border border-slate-200 text-slate-600 hover:text-amber-600">
                    <Locate size={20} />
                </button>
            </div>

            {/* Hint Overlay */}
            {!isAddingMode && !selectedProspect && (
                <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow-lg border border-slate-200 z-[400] text-sm font-medium text-slate-600 pointer-events-none">
                    Clicca sulla mappa per aggiungere un nuovo Bar
                </div>
            )}
       </div>

       {/* Sidebar / Modal for Adding */}
       {isAddingMode && (
           <div className="absolute top-4 left-4 z-[500] bg-white p-6 rounded-xl shadow-2xl w-80 animate-fade-in border-2 border-amber-400">
               <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-slate-800">
                   <Plus className="text-amber-500" /> Nuovo Prospect
               </h3>
               <div className="space-y-3">
                   <div>
                       <label className="text-xs font-bold text-slate-500 uppercase">Nome Bar/Attività</label>
                       <input 
                           type="text" 
                           autoFocus
                           className="w-full border border-slate-300 rounded-lg p-2 font-medium focus:ring-2 focus:ring-amber-500 outline-none mt-1"
                           placeholder="Es. Bar Centrale"
                           value={newProspectName}
                           onChange={e => setNewProspectName(e.target.value)}
                       />
                   </div>
                   <div className="flex gap-2 pt-2">
                       <button onClick={() => setIsAddingMode(false)} className="flex-1 py-2 text-slate-500 hover:bg-slate-100 rounded-lg font-medium">Annulla</button>
                       <button onClick={saveNewProspect} className="flex-1 py-2 bg-amber-500 text-white rounded-lg font-bold shadow hover:bg-amber-600">Salva</button>
                   </div>
               </div>
           </div>
       )}

       {/* Sidebar for Details */}
       {selectedProspect && (
           <div className="w-full md:w-80 bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col z-[400] h-auto md:h-full">
               <div className="flex justify-between items-start mb-4 border-b border-slate-100 pb-4">
                   <div>
                       <h2 className="text-xl font-bold text-slate-800">{selectedProspect.name}</h2>
                       <span className="text-xs font-mono text-slate-400">Lat: {selectedProspect.lat.toFixed(4)}</span>
                   </div>
                   <button onClick={() => setSelectedProspect(null)} className="text-slate-400 hover:text-slate-600 bg-slate-100 rounded-full p-1">&times;</button>
               </div>

               <div className="space-y-4 flex-1 overflow-y-auto">
                   <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
                       <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Stato Attuale</span>
                       <div className="mt-3 flex flex-wrap gap-2">
                           {[
                             {id: 'NEW', label: 'Nuovo'}, 
                             {id: 'CONTACTED', label: 'Contattato'}, 
                             {id: 'INTERESTED', label: 'Interessato'},
                             {id: 'REJECTED', label: 'Rifiutato'}
                           ].map(s => (
                               <button 
                                key={s.id}
                                onClick={() => updateProspectStatus(s.id as any)}
                                className={`text-xs px-3 py-1.5 rounded-full border transition-all ${selectedProspect.status === s.id ? 'bg-amber-500 border-amber-600 text-white font-bold shadow-md' : 'bg-white border-slate-200 text-slate-500 hover:border-amber-300'}`}
                               >
                                   {s.label}
                               </button>
                           ))}
                       </div>
                   </div>

                   <div>
                       <label className="text-xs font-bold text-slate-500 uppercase">Note Commerciali</label>
                       <textarea 
                           className="w-full h-32 border border-slate-300 rounded-lg p-3 text-sm mt-1 focus:ring-2 focus:ring-amber-500 outline-none resize-none bg-slate-50 focus:bg-white transition-colors"
                           placeholder="Scrivi qui appunti, nome del titolare, orari di apertura..."
                           value={selectedProspect.notes}
                           onChange={(e) => {
                               const updated = { ...selectedProspect, notes: e.target.value };
                               setSelectedProspect(updated);
                               setProspects(prev => prev.map(p => p.id === updated.id ? updated : p));
                           }}
                       />
                   </div>
                   
                   <div className="grid grid-cols-2 gap-3">
                       <button className="flex items-center justify-center gap-2 bg-blue-50 text-blue-600 py-3 rounded-lg font-bold text-sm hover:bg-blue-100 transition-colors border border-blue-100">
                           <Phone size={16} /> Chiama
                       </button>
                       <button className="flex items-center justify-center gap-2 bg-green-50 text-green-600 py-3 rounded-lg font-bold text-sm hover:bg-green-100 transition-colors border border-green-100">
                           <Navigation size={16} /> Naviga
                       </button>
                   </div>
               </div>

               <div className="mt-4 pt-4 border-t border-slate-100">
                   <button onClick={deleteProspect} className="w-full text-red-500 hover:bg-red-50 py-3 rounded-lg text-sm font-medium transition-colors flex justify-center items-center gap-2">
                       Elimina Prospect
                   </button>
               </div>
           </div>
       )}
    </div>
  );
};
