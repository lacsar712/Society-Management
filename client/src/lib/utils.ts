import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Monetary amounts are stored/transmitted as integer fen (1 yuan = 100 fen).
 * These helpers convert between yuan (UI input/display) and fen (state/API).
 */
export const yuanToFen = (yuan: string | number): number => {
  const num = typeof yuan === 'string' ? parseFloat(yuan) : yuan;
  if (Number.isNaN(num)) return 0;
  return Math.round(num * 100);
};

export const fenToYuanNumber = (fen: number): number => fen / 100;

export const formatCurrency = (fen: number): string => `¥${(fen / 100).toFixed(2)}`;
