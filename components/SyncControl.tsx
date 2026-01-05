import React, { useState, useEffect } from 'react';
import { dbService } from '../services/dbService';
import { Globe, Copy, Refresh } from './Icons';

interface SyncControlProps {
    onSync: () => void;
    isOffline: boolean;
}

export const SyncControl: React.FC<SyncControlProps> = ({ onSync, isOffline }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [dbId, setDbId] = useState<string>('');
    const [inputCode, setInputCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [copySuccess, setCopySuccess] = useState(false);

    useEffect(() => {
        const id = dbService.getConnectionId();
        if (id) setDbId(id);
    }, [isOffline]); // Re-check if offline status changes

    const handleConnect = async () => {
        if (!inputCode.trim()) return;
        setLoading(true);
        // Clean input: handle if user pastes full URL instead of just ID
        let cleanId = inputCode.trim();
        if (cleanId.includes('npoint.io/')) {
            const parts = cleanId.split('/');
            cleanId = parts[parts.length - 1];
        }

        const success = await dbService.connectToId(cleanId);
        if (success) {
            setDbId(cleanId);
            setInputCode('');
            setIsOpen(false);
            onSync(); // Refresh parent data
            alert("Connesso con successo al server NPoint!");
        } else {
            alert("Codice non trovato o errore di connessione. Verifica che il dispositivo sia online.");
        }
        setLoading(false);
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(dbId);
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
    };

    return (
        <div className="relative">
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-lg border transition-colors
                    ${isOffline 
                        ? 'text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100' 
                        : 'text-blue-700 bg-blue-50 border-blue-200 hover:bg-blue-100'
                    }
                `}
            >
                <Globe className="w-4 h-4" />
                {isOffline ? 'Offline' : (dbId ? 'Condiviso' : 'Connetti')}
            </button>

            {isOpen && (
                <>
                    <div className="fixed inset-0 bg-black/20 z-40" onClick={() => setIsOpen(false)} />
                    <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-xl border border-gray-200 z-50 p-4 animate-in fade-in slide-in-from-top-2 max-h-[80vh] overflow-y-auto">
                        <h3 className="font-bold text-gray-800 mb-2">
                            Sincronizzazione
                        </h3>

                        {isOffline ? (
                            <div className="mb-4 text-xs text-amber-800 bg-amber-50 p-3 rounded border border-amber-100">
                                <p className="font-semibold mb-1">Problemi di connessione?</p>
                                <p className="mb-2">La tua rete sembra bloccare la creazione automatica. Prova questo metodo manuale infallibile:</p>
                                <ol className="list-decimal pl-4 space-y-2 mb-2">
                                    <li>Vai su <a href="https://www.npoint.io/" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-bold">npoint.io</a></li>
                                    <li>Clicca su <strong>+ New</strong> o scrolla all'editor.</li>
                                    <li>Incolla: <code>{`{"shifts":[],"employees":[]}`}</code></li>
                                    <li>Clicca <strong>Save</strong> in basso.</li>
                                    <li>Copia l'ID che appare nella barra indirizzi (dopo npoint.io/docs/...)</li>
                                    <li>Incollalo qui sotto.</li>
                                </ol>
                            </div>
                        ) : (
                            <>
                                <p className="text-xs text-gray-500 mb-4">
                                    Dai questo codice ai colleghi per vedere gli stessi turni:
                                </p>

                                <div className="flex items-center gap-2 bg-blue-50 p-3 rounded-lg mb-4 border border-blue-100">
                                    <code className="flex-1 text-lg font-mono font-bold text-blue-800 text-center tracking-wider break-all">
                                        {dbId || "..."}
                                    </code>
                                    <button 
                                        onClick={copyToClipboard}
                                        className="p-2 hover:bg-white rounded-full shadow-sm transition-all text-blue-600"
                                        title="Copia codice"
                                    >
                                        <Copy className="w-4 h-4" />
                                    </button>
                                </div>
                                {copySuccess && <p className="text-xs text-green-600 mb-2 text-center font-bold">Codice Copiato!</p>}
                            </>
                        )}

                        <div className="border-t border-gray-100 my-3"></div>

                        <p className="text-xs text-gray-500 mb-2">
                            Hai un codice da inserire?
                        </p>
                        <div className="flex gap-2">
                            <input 
                                type="text" 
                                placeholder="Incolla ID..."
                                value={inputCode}
                                onChange={(e) => setInputCode(e.target.value)}
                                className="flex-1 text-sm border border-gray-300 rounded px-2 py-1.5 focus:ring-2 focus:ring-blue-500 outline-none font-mono"
                            />
                            <button 
                                onClick={handleConnect}
                                disabled={loading || !inputCode}
                                className="bg-blue-600 text-white p-1.5 rounded hover:bg-blue-700 disabled:opacity-50"
                            >
                                {loading ? <Refresh className="w-4 h-4 animate-spin"/> : <Refresh className="w-4 h-4"/>}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};