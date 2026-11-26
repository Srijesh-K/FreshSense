import type { FreshnessCategory } from '../types/freshness';

export interface CategoryPresentation {
  label: FreshnessCategory;
  shortLabel: string;
  textColor: string;
  accentColor: string;
  surfaceClass: string;
  borderClass: string;
  barColor: string;
  hex: string;
}

export function getCategoryPresentation(category: FreshnessCategory): CategoryPresentation {
  switch (category) {
    case 'Fresh':
      return {
        label: 'Fresh',
        shortLabel: 'Fresh',
        textColor: 'text-emerald-700',
        accentColor: 'text-emerald-600',
        surfaceClass: 'bg-emerald-50/70',
        borderClass: 'border-emerald-200',
        barColor: 'bg-emerald-600',
        hex: '#16A34A',
      };
    case 'Moderately Fresh':
      return {
        label: 'Moderately Fresh',
        shortLabel: 'Moderate',
        textColor: 'text-amber-700',
        accentColor: 'text-amber-600',
        surfaceClass: 'bg-amber-50/70',
        borderClass: 'border-amber-200',
        barColor: 'bg-amber-600',
        hex: '#D97706',
      };
    case 'Spoiled':
      return {
        label: 'Spoiled',
        shortLabel: 'Spoiled',
        textColor: 'text-rose-700',
        accentColor: 'text-rose-600',
        surfaceClass: 'bg-rose-50/70',
        borderClass: 'border-rose-200',
        barColor: 'bg-rose-600',
        hex: '#DC2626',
      };
  }
}
