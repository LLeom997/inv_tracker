'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MetricsCards } from './components/MetricsCards';
import { AssetAllocationChart } from './components/AssetAllocationChart';
import { PortfolioTrendChart } from './components/PortfolioTrendChart';
import { RecentActivity } from './components/RecentActivity';
import { HistoryTable } from './components/HistoryTable';
import { StrategyView } from './components/StrategyView';
import { AddInvestmentForm } from './components/AddInvestmentForm';
import { AddEntryForm } from './components/AddEntryForm';
import { VoiceInvestmentButton } from './components/VoiceInvestmentButton';
import { BulkImportButton } from './components/BulkImportButton';
import { AIAdvisor } from './components/AIAdvisor';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showAddInvestment, setShowAddInvestment] = useState(false);
  const [showAddEntry, setShowAddEntry] = useState(false);

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-4xl font-bold">Portfolio Tracker</h1>
              <p className="text-muted-foreground mt-2">
                Track your investments and generate AI-powered investment strategies
              </p>
            </div>

            <div className="flex gap-3 flex-wrap">
              <VoiceInvestmentButton />
              <BulkImportButton />

              <Sheet open={showAddInvestment} onOpenChange={setShowAddInvestment}>
                <SheetTrigger asChild>
                  <Button variant="outline">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Investment
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-full md:w-96">
                  <SheetHeader>
                    <SheetTitle>Add New Investment</SheetTitle>
                  </SheetHeader>
                  <div className="mt-6">
                    <AddInvestmentForm
                      onSuccess={() => setShowAddInvestment(false)}
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <Sheet open={showAddEntry} onOpenChange={setShowAddEntry}>
                <SheetTrigger asChild>
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Log Entry
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-full md:w-96">
                  <SheetHeader>
                    <SheetTitle>Log Portfolio Entry</SheetTitle>
                  </SheetHeader>
                  <div className="mt-6">
                    <AddEntryForm
                      onSuccess={() => setShowAddEntry(false)}
                    />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-8">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="strategy">Strategy</TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            <MetricsCards />

            <div className="grid grid-cols-1 gap-6">
              <PortfolioTrendChart />
              <AssetAllocationChart />
            </div>

            <AIAdvisor />
            <RecentActivity />
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-6">
            <HistoryTable />
          </TabsContent>

          {/* Strategy Tab */}
          <TabsContent value="strategy" className="space-y-6">
            <StrategyView />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
