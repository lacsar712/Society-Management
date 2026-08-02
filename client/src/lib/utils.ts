import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format an integer paise amount as ₹ rupees with two decimals.
 * e.g. 50000 -> "₹500.00"
 */
export function formatPaise(paise: number): string {
  const rupees = (paise || 0) / 100;
  return `₹${rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Convert a rupee value (string or number entered by an operator) to integer
 * paise for the API. Returns null when the input is not a valid non-negative
 * amount.
 */
export function rupeesToPaise(rupees: string | number): number | null {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (isNaN(num) || num < 0) return null;
  return Math.round(num * 100);
}

/**
 * Convert integer paise to a rupee number, useful for prefilling number inputs.
 */
export function paiseToRupees(paise: number): number {
  return (paise || 0) / 100;
}

/**
 * Generate consecutive "HH:mm" slots between open/close using a fixed duration.
 * Returns [{ start, end }] pairs that fully fit inside the window.
 */
export function generateSlots(openTime: string, closeTime: string, durationMinutes: number): { start: string; end: string }[] {
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const toHHMM = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const open = toMin(openTime);
  const close = toMin(closeTime);
  const slots: { start: string; end: string }[] = [];
  for (let s = open; s + durationMinutes <= close; s += durationMinutes) {
    slots.push({ start: toHHMM(s), end: toHHMM(s + durationMinutes) });
  }
  return slots;
}
