import React from 'react';
import {
  Building2,
  Stethoscope,
  ShoppingBag,
  Scissors,
  UtensilsCrossed,
  Dumbbell,
  GraduationCap,
  Laptop,
  Wrench,
  Car,
  Sparkles,
  HeartHandshake,
  Store,
  Hotel,
  Briefcase,
  Layers,
  Croissant,
  Coffee,
  Cookie
} from 'lucide-react';

export function getNicheIcon(iconName: string, className: string = 'w-5 h-5') {
  switch (iconName) {
    case 'Croissant':
      return <Croissant className={className} />;
    case 'Coffee':
      return <Coffee className={className} />;
    case 'Cookie':
      return <Cookie className={className} />;
    case 'Stethoscope':
      return <Stethoscope className={className} />;
    case 'Building2':
      return <Building2 className={className} />;
    case 'ShoppingBag':
      return <ShoppingBag className={className} />;
    case 'Scissors':
      return <Scissors className={className} />;
    case 'UtensilsCrossed':
      return <UtensilsCrossed className={className} />;
    case 'Dumbbell':
      return <Dumbbell className={className} />;
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'Laptop':
      return <Laptop className={className} />;
    case 'Wrench':
      return <Wrench className={className} />;
    case 'Car':
      return <Car className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    case 'HeartHandshake':
      return <HeartHandshake className={className} />;
    case 'Hotel':
      return <Hotel className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    default:
      return <Store className={className} />;
  }
}
