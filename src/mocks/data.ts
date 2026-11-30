export interface SampleData {
  id: string;
  name: string;
  value: number;
  status: 'good' | 'warning' | 'danger';
  createdAt: string;
}

export const sampleData: SampleData[] = [
  { id: '1', name: 'Item A', value: 120, status: 'good', createdAt: '2024-01-15' },
  { id: '2', name: 'Item B', value: 85, status: 'warning', createdAt: '2024-02-20' },
  { id: '3', name: 'Item C', value: 200, status: 'good', createdAt: '2024-03-10' },
  { id: '4', name: 'Item D', value: 45, status: 'danger', createdAt: '2024-01-25' },
  { id: '5', name: 'Item E', value: 300, status: 'good', createdAt: '2024-04-05' },
];