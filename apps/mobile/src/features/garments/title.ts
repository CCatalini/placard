import { CATEGORIES, type Category } from './options';

type Titled = { name: string | null; category: Category; color_name: string | null };

/** The name, or the type and color ("Abrigo · Azul") when it has none. */
export function getGarmentTitle({ name, category, color_name }: Titled): string {
  if (name) return name;
  const type = CATEGORIES.find(({ value }) => value === category)?.label;
  return [type, color_name].filter(Boolean).join(' · ');
}
