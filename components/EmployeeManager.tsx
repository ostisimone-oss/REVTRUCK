import React, { useState } from 'react';
import { Employee } from '../types';
import { Plus, Trash, User } from './Icons';

interface EmployeeManagerProps {
  employees: Employee[];
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
}

export const EmployeeManager: React.FC<EmployeeManagerProps> = ({ employees, onAdd, onRemove }) => {
  const [newName, setNewName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim()) {
      onAdd(newName.trim());
      setNewName('');
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
      <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
        <User className="text-blue-600" />
        Gestione Personale
      </h2>
      
      <form onSubmit={handleSubmit} className="flex gap-2 mb-4">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nome nuovo impiegato..."
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" />
          Aggiungi
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {employees.length === 0 && <p className="text-gray-400 text-sm italic">Nessun impiegato registrato.</p>}
        {employees.map(emp => (
          <div key={emp.id} className="group flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-full border border-gray-200 text-sm text-gray-700">
            <span>{emp.name}</span>
            <button
              onClick={() => onRemove(emp.id)}
              className="text-gray-400 hover:text-red-500 transition-colors"
              title="Rimuovi"
            >
              <Trash className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};