import type { Option } from '@/components/option-group';

// The values match the checks of the garments table.
export type Category = 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'accessory';
export type Season = 'summer' | 'mid' | 'winter';
export type Formality = 1 | 2 | 3;

/** Garments per user in the free version. The database enforces it: check_garment_limit. */
export const MAX_GARMENTS = 50;

export const LIMIT_MESSAGE = `Llegaste a las ${MAX_GARMENTS} prendas de la versión gratis. Para sumar otra, borrá una que ya no uses.`;

export const CATEGORIES: readonly Option<Category>[] = [
  { value: 'top', label: 'Arriba' },
  { value: 'bottom', label: 'Abajo' },
  { value: 'dress', label: 'Vestido' },
  { value: 'outerwear', label: 'Abrigo' },
  { value: 'shoes', label: 'Calzado' },
  { value: 'accessory', label: 'Accesorio' },
];

export const SEASONS: readonly Option<Season>[] = [
  { value: 'summer', label: 'Verano' },
  { value: 'mid', label: 'Media estación' },
  { value: 'winter', label: 'Invierno' },
];

export const FORMALITIES: readonly Option<Formality>[] = [
  { value: 1, label: 'Relajada' },
  { value: 2, label: 'Casual arreglada' },
  { value: 3, label: 'Elegante' },
];

/** The value is the name saved with the garment, and the swatch its color. */
export const COLORS: readonly (Option<string> & { swatch: string })[] = [
  ['Negro', '#1C1C1E'],
  ['Blanco', '#FFFFFF'],
  ['Gris', '#9A9A9E'],
  ['Beige', '#DCC9A9'],
  ['Marrón', '#7A4E2D'],
  ['Azul', '#2F4B8F'],
  ['Celeste', '#9CC4E4'],
  ['Verde', '#4C7A4F'],
  ['Amarillo', '#F0C94A'],
  ['Naranja', '#E0803A'],
  ['Rojo', '#C5282F'],
  ['Rosa', '#EFA3B8'],
  ['Violeta', '#7B5AA6'],
].map(([name, swatch]) => ({ value: name!, label: name!, swatch: swatch! }));
