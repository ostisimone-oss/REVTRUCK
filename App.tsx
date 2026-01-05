import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { dbService } from './services/dbService';
import { Shift, Employee } from './types';
import { getSaturdaysInMonth, formatDateIT, toISODate, generateUUID } from './utils/dateUtils';
import { Calendar, ChevronLeft, ChevronRight, Save, User, Refresh, BarChart } from './components/Icons';
import { EmployeeManager } from './components/EmployeeManager';
import { SyncControl } from './components/SyncControl';

const App: React.FC = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setDbError(null);
    
    // Force online attempt when explicitly reloading
    dbService.setOnline();

    try {
      // Initialize handles network errors internally and switches to offline mode
      await dbService.initialize();
      const [loadedShifts, loadedEmployees] = await Promise.all([
        dbService.getShifts(),
        dbService.getEmployees()
      ]);
      setShifts(loadedShifts);
      setEmployees(loadedEmployees);
      setIsOffline(dbService.isOffline());
      setDbError(dbService.getLastError());
    } catch (err) {
      // This catch is for unexpected errors, dbService.initialize catches fetch errors
      setError('Errore critico nel caricamento. Verifica la console.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load data on mount
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Calculate statistics
  const employeeStats = useMemo(() => {
    // Count shifts for each employee
    const stats = employees.map(emp => {
      const count = shifts.filter(s => s.employeeName === emp.name).length;
      return { ...emp, count };
    });
    // Sort by count descending (most shifts first)
    return stats.sort((a, b) => b.count - a.count);
  }, [employees, shifts]);

  const changeMonth = (delta: number) => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + delta);
      return newDate;
    });
  };

  const handleMonthSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
      const newMonth = parseInt(e.target.value);
      setCurrentDate(prev => {
          const d = new Date(prev);
          d.setMonth(newMonth);
          return d;
      });
  };

  const handleYearSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
      const newYear = parseInt(e.target.value);
      setCurrentDate(prev => {
          const d = new Date(prev);
          d.setFullYear(newYear);
          return d;
      });
  };

  const handleAssignShift = async (date: string, employeeName: string) => {
    const newShift: Shift = {
      id: generateUUID(),
      date,
      employeeName
    };
    
    // Optimistic update
    setShifts(prev => {
      const filtered = prev.filter(s => s.date !== date);
      return [...filtered, newShift];
    });

    try {
      await dbService.saveShift(newShift);
    } catch (err) {
      console.error("Failed to save shift", err);
      setError("Salvataggio fallito. Riprova.");
    }
  };

  const handleAddEmployee = async (name: string) => {
    try {
      const tempId = generateUUID();
      const newEmpTemp = { id: tempId, name };
      setEmployees(prev => [...prev, newEmpTemp]);
      
      await dbService.addEmployee(name);
      loadData();
    } catch (err) {
      console.error(err);
      setError("Errore aggiunta impiegato.");
    }
  };

  const handleRemoveEmployee = async (id: string) => {
    try {
      setEmployees(prev => prev.filter(e => e.id !== id));
      await dbService.removeEmployee(id);
    } catch (err) {
      console.error(err);
      setError("Errore rimozione impiegato.");
    }
  };

  const saturdays = getSaturdaysInMonth(currentDate.getFullYear(), currentDate.getMonth());

  // Generate options for selectors
  const monthNames = Array.from({ length: 12 }, (_, i) => {
      const d = new Date();
      d.setMonth(i);
      return new Intl.DateTimeFormat('it-IT', { month: 'long' }).format(d);
  });
  
  const currentYear = new Date().getFullYear();
  // Range: currentYear - 1 to currentYear + 3
  const years = Array.from({ length: 5 }, (_, i) => currentYear - 1 + i);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-700">
                <Calendar className="w-6 h-6" />
                <h1 className="text-xl font-bold tracking-tight hidden sm:block">TurniSabato</h1>
            </div>
            
            <div className="flex items-center gap-2">
                <button 
                    onClick={loadData}
                    className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
                    title="Aggiorna Dati"
                >
                    <Refresh className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <SyncControl onSync={loadData} isOffline={isOffline} />
            </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        
        {/* Date Selection Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-200">
            {/* Year Selector */}
            <div className="flex items-center gap-3 w-full sm:w-auto">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Anno</label>
                <div className="relative flex-1 sm:flex-none">
                    <select
                        value={currentDate.getFullYear()}
                        onChange={handleYearSelect}
                        className="w-full sm:w-24 bg-gray-50 border border-gray-200 text-gray-800 text-sm font-semibold rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 outline-none cursor-pointer hover:bg-gray-100 appearance-none text-center"
                    >
                        {years.map(y => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Month Selector with Arrows */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
                <button 
                    onClick={() => changeMonth(-1)}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
                >
                    <ChevronLeft />
                </button>
                
                <div className="relative flex-1 sm:w-48">
                    <select 
                        value={currentDate.getMonth()}
                        onChange={handleMonthSelect}
                        className="w-full bg-white text-gray-800 text-lg font-bold capitalize text-center appearance-none cursor-pointer outline-none hover:text-blue-600 transition-colors py-1"
                    >
                        {monthNames.map((name, index) => (
                            <option key={index} value={index}>{name}</option>
                        ))}
                    </select>
                </div>

                <button 
                    onClick={() => changeMonth(1)}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-600"
                >
                    <ChevronRight />
                </button>
            </div>
        </div>

        {isOffline && (
            <div className="bg-amber-50 text-amber-800 p-4 rounded-lg mb-6 text-sm border border-amber-200 flex flex-col gap-2 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-between w-full">
                    <span className="font-bold flex items-center gap-2">
                         ⚠️ Modalità Offline
                    </span>
                    <button 
                        onClick={loadData}
                        className="whitespace-nowrap px-3 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded font-medium text-xs transition-colors"
                    >
                        Riprova
                    </button>
                </div>
                <p>Impossibile connettersi al database. I dati sono salvati solo su questo dispositivo.</p>
                {dbError && (
                    <div className="mt-2 p-2 bg-amber-100 rounded text-xs font-mono">
                        Errore: {dbError}
                    </div>
                )}
                <p className="text-xs mt-1">Verifica la connessione internet o prova un'altra rete.</p>
            </div>
        )}

        {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-6 text-sm border border-red-200">
                {error}
            </div>
        )}

        {/* Shift List */}
        {loading && shifts.length === 0 ? (
             <div className="text-center py-12 text-gray-400">Caricamento turni...</div>
        ) : (
        <div className="space-y-4 mb-12">
          {saturdays.map((saturday) => {
            const dateStr = toISODate(saturday);
            const currentShift = shifts.find(s => s.date === dateStr);
            const assignedName = currentShift?.employeeName || '';

            return (
              <div key={dateStr} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-all hover:shadow-md">
                <div className="flex flex-col sm:flex-row sm:items-center">
                    {/* Date Column */}
                    <div className="bg-blue-50 sm:w-1/3 px-6 py-4 flex flex-col justify-center border-b sm:border-b-0 sm:border-r border-blue-100">
                        <span className="text-blue-900 font-bold text-lg capitalize">
                            Sabato
                        </span>
                        <span className="text-blue-600 font-medium">
                            {formatDateIT(saturday)}
                        </span>
                    </div>

                    {/* Action Column */}
                    <div className="flex-1 px-6 py-4">
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Impiegato Assegnato
                        </label>
                        <div className="relative">
                            <select
                                value={assignedName}
                                onChange={(e) => handleAssignShift(dateStr, e.target.value)}
                                disabled={loading}
                                className={`
                                    w-full appearance-none pl-10 pr-4 py-3 rounded-lg border outline-none transition-colors cursor-pointer
                                    ${assignedName 
                                        ? 'border-green-200 bg-green-50 text-green-800 font-semibold' 
                                        : 'border-gray-200 bg-white text-gray-500 hover:border-blue-300'
                                    }
                                `}
                            >
                                <option value="">-- Seleziona o lascia vuoto --</option>
                                {employees.map(emp => (
                                    <option key={emp.id} value={emp.name}>{emp.name}</option>
                                ))}
                            </select>
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                                <User className={`w-5 h-5 ${assignedName ? 'text-green-600' : 'text-gray-400'}`} />
                            </div>
                            {assignedName && (
                                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-green-600 pointer-events-none">
                                    <Save className="w-4 h-4" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {saturdays.length === 0 && (
            <div className="text-center py-12 text-gray-400">
                Nessun sabato trovato in questo mese.
            </div>
        )}

        {/* STATS REPORT SECTION */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                <BarChart className="text-blue-600" />
                Riepilogo Presenze
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {employeeStats.map(stat => (
                    <div key={stat.id} className="flex items-center justify-between px-4 py-3 bg-gray-50 rounded-lg border border-gray-100">
                        <span className="font-medium text-gray-700 truncate mr-2">{stat.name}</span>
                        <span className={`
                            px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap
                            ${stat.count > 0 ? 'bg-blue-100 text-blue-800' : 'bg-gray-200 text-gray-500'}
                        `}>
                            {stat.count} {stat.count === 1 ? 'Turno' : 'Turni'}
                        </span>
                    </div>
                ))}
                {employeeStats.length === 0 && (
                    <p className="text-gray-400 text-sm col-span-full text-center py-2">
                        Nessun dato o impiegato disponibile per il calcolo.
                    </p>
                )}
            </div>
        </div>

        {/* Separator for Setup Section */}
        <div className="relative py-4">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-gray-200"></div>
            </div>
            <div className="relative flex justify-center">
                <span className="bg-gray-50 px-2 text-sm text-gray-500">Configurazione</span>
            </div>
        </div>

        {/* Employee Management (Moved to bottom) */}
        <div className="mt-4 opacity-90 hover:opacity-100 transition-opacity">
            <EmployeeManager 
              employees={employees}
              onAdd={handleAddEmployee}
              onRemove={handleRemoveEmployee}
            />
        </div>

      </main>
    </div>
  );
};

export default App;