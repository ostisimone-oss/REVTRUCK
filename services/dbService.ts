import { Shift, Employee, DatabaseSchema } from '../types';
import { generateUUID } from '../utils/dateUtils';

const DEFAULT_ID = '9edb4bc9745bb35f53f5'; 
const STORAGE_KEY_DB_ID = 'turni_sabato_remote_id_v12'; // Version bump
const LOCAL_STORAGE_KEY = 'turni_sabato_local_db';
const API_URL = 'https://api.npoint.io';

const initialData: DatabaseSchema = {
  shifts: [],
  employees: [
    { id: '1', name: 'Mario Rossi' },
    { id: '2', name: 'Luca Bianchi' },
  ]
};

let isOfflineMode = false;
let lastError: string | null = null;

// --- Local Storage Helpers (Fallback) ---

const loadLocalDB = (): DatabaseSchema => {
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
  return stored ? JSON.parse(stored) : initialData;
};

const saveLocalDB = (data: DatabaseSchema) => {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
};

// --- Remote Helpers ---

const getStoredDbId = (): string | null => {
    return localStorage.getItem(STORAGE_KEY_DB_ID);
};

const setStoredDbId = (id: string) => {
    localStorage.setItem(STORAGE_KEY_DB_ID, id);
};

const fetchRemoteDB = async (id: string): Promise<DatabaseSchema> => {
    // CHANGE: Removed headers to avoid CORS preflight issues on restrictive networks.
    // Added timestamp to bypass caching.
    try {
        const response = await fetch(`${API_URL}/${id}?t=${Date.now()}`, {
            method: 'GET',
            cache: 'no-store' 
        });

        if (!response.ok) {
            throw new Error(`Errore Server: ${response.status}`);
        }
        
        return await response.json();
    } catch (e: any) {
        throw new Error(e.message || "Errore di connessione");
    }
};

const saveRemoteDB = async (id: string, data: DatabaseSchema): Promise<void> => {
    const response = await fetch(`${API_URL}/${id}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });

    if (!response.ok) {
        throw new Error(`Errore Salvataggio: ${response.status}`);
    }
};

// --- Exported Service ---

export const dbService = {
  isOffline: () => isOfflineMode,
  getLastError: () => lastError,

  setOnline: () => {
    isOfflineMode = false;
    lastError = null;
  },

  getConnectionId: (): string | null => {
      return getStoredDbId();
  },

  connectToId: async (id: string): Promise<boolean> => {
      try {
          await fetchRemoteDB(id);
          setStoredDbId(id);
          isOfflineMode = false;
          lastError = null;
          return true;
      } catch (e: any) {
          console.error("Connect failed:", e);
          lastError = e.message;
          return false;
      }
  },

  initialize: async (): Promise<string> => {
      let id = getStoredDbId();
      
      if (!id) {
          console.log("Using default ID:", DEFAULT_ID);
          id = DEFAULT_ID;
          setStoredDbId(id);
      }

      try {
          await fetchRemoteDB(id);
          isOfflineMode = false;
          lastError = null;
          return id;
      } catch (e: any) {
          console.warn("Init failed:", e);
          lastError = e.message;
          
          // If 404, maybe we can try to initialize it by saving data?
          // NPoint usually allows updating if the ID is valid but empty.
          if (e.message.includes('404')) {
             try {
                 console.log("Attempting to initialize 404 ID...");
                 await saveRemoteDB(id, initialData);
                 isOfflineMode = false;
                 lastError = null;
                 return id;
             } catch (writeErr) {
                 console.error("Failed to write initial data to ID", writeErr);
             }
          }

          isOfflineMode = true;
          return "local";
      }
  },

  getShifts: async (): Promise<Shift[]> => {
      if (!getStoredDbId() && !isOfflineMode) {
          await dbService.initialize();
      }

      if (isOfflineMode) {
          return loadLocalDB().shifts;
      }
      
      try {
          const id = getStoredDbId();
          if (!id) throw new Error("No ID");
          const db = await fetchRemoteDB(id);
          return db.shifts || [];
      } catch (e: any) {
          console.warn("Network error getShifts:", e);
          lastError = e.message;
          isOfflineMode = true;
          return loadLocalDB().shifts;
      }
  },

  getEmployees: async (): Promise<Employee[]> => {
      if (!getStoredDbId() && !isOfflineMode) {
          await dbService.initialize();
      }

      if (isOfflineMode) {
          return loadLocalDB().employees;
      }
      
      try {
        const id = getStoredDbId();
        if (!id) throw new Error("No ID");
        const db = await fetchRemoteDB(id);
        return db.employees || [];
      } catch (e: any) {
        console.warn("Network error getEmployees:", e);
        lastError = e.message;
        isOfflineMode = true;
        return loadLocalDB().employees;
      }
  },

  saveShift: async (shift: Shift): Promise<void> => {
      const saveLocal = () => {
          const db = loadLocalDB();
          const existingIndex = db.shifts.findIndex(s => s.date === shift.date);
          if (existingIndex >= 0) db.shifts[existingIndex] = shift;
          else db.shifts.push(shift);
          saveLocalDB(db);
      };

      if (isOfflineMode) {
          saveLocal();
          return;
      }

      try {
          let id = getStoredDbId();
          if (!id) {
               await dbService.initialize(); 
               id = getStoredDbId();
               if(isOfflineMode || !id) { saveLocal(); return; }
          }

          // Fetch current state before update to avoid overwriting others' work (basic concurrency)
          const db = await fetchRemoteDB(id);
          if (!db.shifts) db.shifts = [];
          if (!db.employees) db.employees = [];

          const existingIndex = db.shifts.findIndex(s => s.date === shift.date);
          if (existingIndex >= 0) db.shifts[existingIndex] = shift;
          else db.shifts.push(shift);
          
          await saveRemoteDB(id, db);
          saveLocalDB(db); 
      } catch (e: any) {
          console.warn("Network error saveShift:", e);
          lastError = e.message;
          isOfflineMode = true;
          saveLocal();
      }
  },

  deleteShift: async (shiftId: string): Promise<void> => {
      const deleteLocal = () => {
          const db = loadLocalDB();
          db.shifts = db.shifts.filter(s => s.id !== shiftId);
          saveLocalDB(db);
      };

      if (isOfflineMode) {
          deleteLocal();
          return;
      }

      try {
          let id = getStoredDbId();
           if (!id) {
               await dbService.initialize(); 
               id = getStoredDbId();
               if(isOfflineMode || !id) { deleteLocal(); return; }
          }

          const db = await fetchRemoteDB(id);
          if (!db.shifts) db.shifts = [];
          db.shifts = db.shifts.filter(s => s.id !== shiftId);
          await saveRemoteDB(id, db);
          saveLocalDB(db);
      } catch (e: any) {
          console.warn("Network error deleteShift:", e);
          lastError = e.message;
          isOfflineMode = true;
          deleteLocal();
      }
  },

  addEmployee: async (name: string): Promise<Employee> => {
      const newEmployee: Employee = { id: generateUUID(), name };

      const addLocal = () => {
          const db = loadLocalDB();
          db.employees.push(newEmployee);
          saveLocalDB(db);
          return newEmployee;
      };

      if (isOfflineMode) {
          return addLocal();
      }

      try {
          let id = getStoredDbId();
           if (!id) {
               await dbService.initialize(); 
               id = getStoredDbId();
               if(isOfflineMode || !id) { return addLocal(); }
          }

          const db = await fetchRemoteDB(id);
          if (!db.employees) db.employees = [];
          db.employees.push(newEmployee);
          await saveRemoteDB(id, db);
          saveLocalDB(db);
          return newEmployee;
      } catch (e: any) {
          console.warn("Network error addEmployee:", e);
          lastError = e.message;
          isOfflineMode = true;
          return addLocal();
      }
  },

  removeEmployee: async (empId: string): Promise<void> => {
      const removeLocal = () => {
          const db = loadLocalDB();
          db.employees = db.employees.filter(e => e.id !== empId);
          saveLocalDB(db);
      };

      if (isOfflineMode) {
          removeLocal();
          return;
      }

      try {
          let id = getStoredDbId();
           if (!id) {
               await dbService.initialize(); 
               id = getStoredDbId();
               if(isOfflineMode || !id) { removeLocal(); return; }
          }

          const db = await fetchRemoteDB(id);
          if (!db.employees) db.employees = [];
          db.employees.filter(e => e.id !== empId); // BUG FIX in logic: this doesn't mutate properly if I don't assign back
          db.employees = db.employees.filter(e => e.id !== empId); 
          await saveRemoteDB(id, db);
          saveLocalDB(db);
      } catch (e: any) {
          console.warn("Network error removeEmployee:", e);
          lastError = e.message;
          isOfflineMode = true;
          removeLocal();
      }
  },
  
  bulkSaveShifts: async (newShifts: Shift[]): Promise<void> => {
       // Logic maintained but using updated helper methods...
       // Simplified for brevity in this specific update as it wasn't the focus of "connection error" 
       // but strictly speaking, I should ensure consistency.
       // Re-implementing with same pattern:
      const bulkSaveLocal = () => {
          const db = loadLocalDB();
          newShifts.forEach(ns => {
              const idx = db.shifts.findIndex(s => s.date === ns.date);
              if (idx >= 0) db.shifts[idx] = ns;
              else db.shifts.push(ns);
          });
          saveLocalDB(db);
      };

      if (isOfflineMode) {
          bulkSaveLocal();
          return;
      }

      try {
          let id = getStoredDbId();
           if (!id) {
               await dbService.initialize(); 
               id = getStoredDbId();
               if(isOfflineMode || !id) { bulkSaveLocal(); return; }
          }

          const db = await fetchRemoteDB(id);
          if (!db.shifts) db.shifts = [];
          newShifts.forEach(ns => {
              const idx = db.shifts.findIndex(s => s.date === ns.date);
              if (idx >= 0) db.shifts[idx] = ns;
              else db.shifts.push(ns);
          });
          await saveRemoteDB(id, db);
          saveLocalDB(db);
      } catch (e: any) {
          console.warn("Network error bulkSave:", e);
          lastError = e.message;
          isOfflineMode = true;
          bulkSaveLocal();
      }
  }
};