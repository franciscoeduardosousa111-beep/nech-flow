import { useState, useEffect } from 'react';
import { verticals } from '../config/verticals';

export function useVertical() {
  const [vertical, setVertical] = useState<'odontologia' | 'padaria' | 'imobiliaria'>('odontologia');

  useEffect(() => {
    // Try to load vertical from localStorage on mount
    const saved = localStorage.getItem('nech_flow_vertical');
    if (saved && Object.values(verticals).some((v) => v.id === saved)) {
      setVertical(saved as 'odontologia' | 'padaria' | 'imobiliaria');
    }
  }, []);

  const setVerticalHandler = (newVertical: 'odontologia' | 'padaria' | 'imobiliaria') => {
    setVertical(newVertical);
    localStorage.setItem('nech_flow_vertical', newVertical);
  };

  return { vertical, setVertical: setVerticalHandler };
}