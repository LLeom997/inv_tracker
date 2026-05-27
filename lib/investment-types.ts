export const INVESTMENT_TYPES = [
  { value: 'Bank Account', label: 'Bank Account', color: 'bg-blue-100 text-blue-800' },
  { value: 'Mutual Fund', label: 'Mutual Fund', color: 'bg-purple-100 text-purple-800' },
  { value: 'Equity', label: 'Equity/Stock', color: 'bg-green-100 text-green-800' },
  { value: 'Crypto', label: 'Cryptocurrency', color: 'bg-orange-100 text-orange-800' },
  { value: 'Real Estate', label: 'Real Estate', color: 'bg-amber-100 text-amber-800' },
  { value: 'Custom', label: 'Custom', color: 'bg-gray-100 text-gray-800' },
];

export function getInvestmentTypeColor(type: string): string {
  const investmentType = INVESTMENT_TYPES.find(
    (t) => t.value.toLowerCase() === type.toLowerCase()
  );
  return investmentType?.color || 'bg-gray-100 text-gray-800';
}

export function getInvestmentTypeLabel(type: string): string {
  const investmentType = INVESTMENT_TYPES.find(
    (t) => t.value.toLowerCase() === type.toLowerCase()
  );
  return investmentType?.label || type;
}
