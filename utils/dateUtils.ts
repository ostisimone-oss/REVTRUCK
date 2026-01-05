export const getSaturdaysInMonth = (year: number, month: number): Date[] => {
  const saturdays: Date[] = [];
  const date = new Date(year, month, 1);

  // Advance to the first Saturday
  while (date.getDay() !== 6) {
    date.setDate(date.getDate() + 1);
  }

  // Get all Saturdays in the month
  while (date.getMonth() === month) {
    saturdays.push(new Date(date));
    date.setDate(date.getDate() + 7);
  }

  return saturdays;
};

export const formatDateIT = (date: Date): string => {
  return new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
};

export const toISODate = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export const getMonthName = (date: Date): string => {
  return new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' }).format(date);
};

// Generatore ID compatibile anche con contesti non sicuri (HTTP)
export const generateUUID = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};
