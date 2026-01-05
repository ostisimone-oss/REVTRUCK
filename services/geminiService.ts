import { GoogleGenAI, Type } from "@google/genai";
import { Employee, GeneratedShift } from "../types";

const createClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("API Key mancante");
    }
    return new GoogleGenAI({ apiKey });
};

export const generateSchedule = async (
    saturdays: string[],
    employees: Employee[],
    existingAssignments: GeneratedShift[]
): Promise<GeneratedShift[]> => {
    const ai = createClient();

    const employeeNames = employees.map(e => e.name).join(", ");
    const datesList = saturdays.join(", ");
    const occupied = existingAssignments.map(a => `${a.date}: ${a.employeeName}`).join("; ");

    const prompt = `
      Sei un assistente per la gestione dei turni. 
      
      Ho bisogno di assegnare un impiegato per ogni Sabato della lista fornita.
      
      Elenco date (Sabati) da coprire: ${datesList}
      Elenco impiegati disponibili: ${employeeNames}
      
      Turni già assegnati (NON modificare questi, ma usali per capire chi ha già lavorato): ${occupied || "Nessuno"}
      
      Regole:
      1. Assegna un impiegato diverso per ogni data se possibile.
      2. Cerca di distribuire il carico equamente.
      3. Restituisci SOLO un array JSON con le assegnazioni per le date che non hanno già un turno assegnato o se richiesto di ricalcolare tutto.
      4. Se una data ha già un assegnazione nell'input "Turni già assegnati", non includerla nell'output a meno che non sia necessario riequilibrarlo, ma preferibilmente riempi solo i buchi. In questo caso specifico: RIEMPI SOLO I BUCHI (date presenti in 'Elenco date' ma non in 'Turni già assegnati').
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            date: { type: Type.STRING, description: "Date in YYYY-MM-DD format" },
                            employeeName: { type: Type.STRING, description: "Name of the assigned employee" }
                        },
                        required: ["date", "employeeName"]
                    }
                }
            }
        });

        if (response.text) {
            const data = JSON.parse(response.text) as GeneratedShift[];
            return data;
        }
        return [];
    } catch (error) {
        console.error("Errore Gemini:", error);
        throw error;
    }
};