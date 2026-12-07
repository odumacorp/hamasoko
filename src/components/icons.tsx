import {
  Armchair, Baby, BedDouble, BookOpen, CookingPot, Flower2, Package, Refrigerator, Search, Sofa, Tent, Tv,
  Lamp, Bike, Shirt, Wrench, type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Sofa, BedDouble, CookingPot, Refrigerator, Tv, Lamp, Flower2, Baby, BookOpen, Tent, Armchair, Bike, Shirt, Wrench, Package, Search,
};

export function CategoryIcon({ name, size = 22 }: { name: string; size?: number }) {
  const Icon = CATEGORY_ICONS[name] ?? Package;
  return <Icon size={size} aria-hidden />;
}
