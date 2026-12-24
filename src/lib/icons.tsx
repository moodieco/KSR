import type { FC } from 'react';
import {
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Flame,
  Leaf,
  Package,
  Sandwich,
  ShoppingBag,
  Soup,
  Utensils,
} from 'lucide-react';
import type { ProductIconKey } from '../types/pos';

export const PRODUCT_ICON_OPTIONS: Array<{ key: ProductIconKey; label: string }> = [
  { key: 'coffee', label: 'Kopi' },
  { key: 'cup-soda', label: 'Minuman' },
  { key: 'leaf', label: 'Teh / Herbal' },
  { key: 'utensils', label: 'Makanan' },
  { key: 'soup', label: 'Berkuah' },
  { key: 'sandwich', label: 'Roti Isi' },
  { key: 'croissant', label: 'Pastry' },
  { key: 'cookie', label: 'Camilan' },
  { key: 'flame', label: 'Pedas' },
  { key: 'package', label: 'Kemasan' },
  { key: 'shopping-bag', label: 'Ritel' },
];

export const ProductIcon: FC<{ icon: ProductIconKey; className?: string }> = ({
  icon,
  className = 'w-5 h-5',
}) => {
  switch (icon) {
    case 'coffee':
      return <Coffee className={className} strokeWidth={1.75} />;
    case 'cup-soda':
      return <CupSoda className={className} strokeWidth={1.75} />;
    case 'leaf':
      return <Leaf className={className} strokeWidth={1.75} />;
    case 'utensils':
      return <Utensils className={className} strokeWidth={1.75} />;
    case 'soup':
      return <Soup className={className} strokeWidth={1.75} />;
    case 'sandwich':
      return <Sandwich className={className} strokeWidth={1.75} />;
    case 'croissant':
      return <Croissant className={className} strokeWidth={1.75} />;
    case 'cookie':
      return <Cookie className={className} strokeWidth={1.75} />;
    case 'flame':
      return <Flame className={className} strokeWidth={1.75} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} strokeWidth={1.75} />;
    case 'package':
    default:
      return <Package className={className} strokeWidth={1.75} />;
  }
};
