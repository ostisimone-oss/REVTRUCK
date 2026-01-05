export interface Shift {
  id: string;
  date: string; // ISO Date string YYYY-MM-DD
  employeeName: string;
  note?: string;
}

export interface Employee {
  id: string;
  name: string;
}

export interface GeneratedShift {
  date: string;
  employeeName: string;
}

// Simulates a database record structure
export interface DatabaseSchema {
  shifts: Shift[];
  employees: Employee[];
}