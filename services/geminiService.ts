
import { GoogleGenAI, Type } from "@google/genai";
import { Bar, DeliveryRecord, Product } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const parseOrderCommand = async (
  command: string, 
  availableBars: {id: string, name: string}[], 
  availableProducts: {id: string, name: string}[],
  todayDate: string
): Promise<{
  action: 'add' | 'remove' | 'set';
  quantity: number;
  barId: string;
  productId: string;
  target: 'base' | 'daily';
  date?: string;
  day?: string;
} | null> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Comando utente: "${command}" (Oggi è ${todayDate})`,
      config: {
        responseMimeType: "application/json",
        systemInstruction: `Sei l'assistente logistico di LaCroissanteria. Analizza il comando per modificare gli ordini.
        
        BAR DISPONIBILI: ${availableBars.map(b => `${b.id}:${b.name}`).join(', ')}
        PRODOTTI DISPONIBILI: ${availableProducts.map(p => `${p.id}:${p.name}`).join(', ')}

        REGOLE CRITICHE DI ELASTICITÀ:
        1. FUZZY MATCHING PRODOTTI: Sii estremamente tollerante. "clima" o "clima cotta" = "crema cotta". "corneto" = "cornetto". "trece" = "trecce". "saccotino" = "saccottino". Associa sempre al prodotto più simile nella lista.
        2. RISOLUZIONE GIORNO: 
           - Se l'utente dice "ogni [giorno]", "sempre", o semplicemente cita un giorno della settimana senza "questo" -> target: "base" e identifica il giorno (MON, TUE, etc.).
           - Se dice "per [giorno]", "domani", "oggi", "solo per" -> target: "daily".
           - Se target è "base", il campo 'day' è OBBLIGATORIO. Se l'utente non specifica un giorno ma usa "ogni" o "sempre", chiediti a quale giorno potrebbe riferirsi o usa quello citato.
        3. AZIONE: "togli"/"rimuovi" -> remove, "metti"/"aggiungi"/"più" -> add, "porta a"/"imposta" -> set.
        4. QUANTITÀ: Estrai il numero. "tre" -> 3.

        Restituisci esclusivamente JSON: {action, quantity, barId, productId, target, date, day}.
        Mapping giorni: lunedì->MON, martedì->TUE, mercoledì->WED, giovedì->THU, venerdì->FRI, sabato->SAT, domenica->SUN.`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: { type: Type.STRING, enum: ['add', 'remove', 'set'] },
            quantity: { type: Type.NUMBER },
            barId: { type: Type.STRING },
            productId: { type: Type.STRING },
            target: { type: Type.STRING, enum: ['base', 'daily'] },
            date: { type: Type.STRING },
            day: { type: Type.STRING }
          },
          required: ['action', 'quantity', 'barId', 'productId', 'target']
        }
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("AI Error:", error);
    return null;
  }
};

export const generateBriefing = async (
  date: string,
  totalItems: number,
  averageItems: number,
  weatherCondition: string,
  topZone: string
): Promise<string> => {
  try {
    const lastMonthAverage = Math.floor(averageItems * 0.90); 
    const growth = ((totalItems - lastMonthAverage) / lastMonthAverage) * 100;
    const prompt = `Analisi LaCroissanteria (${date}). Ordini: ${totalItems}, Media: ${lastMonthAverage}, Crescita: +${growth.toFixed(1)}%. Commento professionale breve (max 30 parole).`;
    const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
    return response.text || "Dati caricati.";
  } catch (error) {
    return "Dati operativi pronti.";
  }
};
