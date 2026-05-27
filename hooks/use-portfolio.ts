import useSWR from 'swr';

export interface AssetBreakdown {
  id?: string;
  name: string;
  type: string;
  value: number;
  investedAmount: number;
  percentage: number;
}

export interface RecentEntry {
  id: string;
  date: string;
  investmentName: string;
  investmentType: string;
  value: number;
  description: string | null;
}

export interface ChartDataPoint {
  date: string;
  totalValue: number;
  totalInvested: number;
}

export interface PortfolioSummary {
  totalPortfolioValue: number;
  numberOfInvestments: number;
  latestIRR: number | null;
  lastUpdated: string | null;
  assetBreakdown: AssetBreakdown[];
  recentEntries: RecentEntry[];
  chartData: ChartDataPoint[];
  latestStrategy: string | null;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function usePortfolio() {
  const { data, error, isLoading, mutate } = useSWR<PortfolioSummary>(
    '/api/portfolio-summary',
    fetcher,
    {
      revalidateOnFocus: true,
      dedupingInterval: 2000,
    }
  );

  return {
    portfolio: data,
    isLoading,
    error,
    mutate,
  };
}

export function useInvestments() {
  const { data, error, isLoading, mutate } = useSWR(
    '/api/investments',
    fetcher,
    {
      revalidateOnFocus: true,
      dedupingInterval: 2000,
    }
  );

  return {
    investments: data,
    isLoading,
    error,
    mutate,
  };
}

export function useEntries(investmentId?: string) {
  const url = investmentId
    ? `/api/entries?investment_id=${investmentId}`
    : '/api/entries';

  const { data, error, isLoading, mutate } = useSWR(url, fetcher, {
    revalidateOnFocus: true,
    dedupingInterval: 2000,
  });

  return {
    entries: data,
    isLoading,
    error,
    mutate,
  };
}
