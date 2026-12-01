import { View, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextFontContext } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useAppActions, useAppSelector } from '@/context/store';
import {
  ArrowRight,
  Receipt,
  Wallet,
  Tags,
  PiggyBank,
  Repeat,
  TrendingUp,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { parseBalance, formatNumber } from '@/utils/wallet';
import { useTabNavigation } from '@/context/TabNavigationContext';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { TransactionItem } from '@/components/transactions/TransactionItem';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import Toast from 'react-native-toast-message';
import { PastelBackground } from '@/components/layout/pastel-background';
import { useDMSans } from '@/hooks/useDMSans';

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';

const shortcuts = [
  { tab: 'categories', label: 'Categories', icon: Tags },
  { tab: 'analytics', label: 'Analytics', icon: TrendingUp },
  { tab: 'budgets', label: 'Budgets', icon: PiggyBank },
  { tab: 'subscriptions', label: 'Subscriptions', icon: Repeat },
] as const;

export default function HomeScreen({ isActive = true }: { isActive?: boolean }) {
  const insets = useSafeAreaInsets();
  const fonts = useDMSans();
  const { navigate: navigateTab, addListener } = useTabNavigation();
  const { deleteTransaction } = useAppActions();
  const accounts = useAppSelector((state) => state.accounts);
  const transactions = useAppSelector((state) => state.transactions);
  const customCategories = useAppSelector((state) => state.customCategories);
  const userName = useAppSelector((state) => state.userProfile.name);
  const userAvatar = useAppSelector((state) => state.userProfile.avatar);
  const currencySymbol = useAppSelector((state) => state.userProfile.currencySymbol);
  const [firstInitial = 'U'] = userName.trim();
  const hasWallets = accounts.length > 0;

  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    return addListener((tabName) => {
      if (tabName === 'index') {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      }
    });
  }, [addListener]);

  // Calculate Net Worth
  const totalBalance = useMemo(
    () => accounts.reduce((sum, acc) => sum + parseBalance(acc.balance), 0),
    [accounts]
  );

  // Recent 20 transactions
  const recentTransactions = useMemo(() => transactions.slice(0, 20), [transactions]);
  const [expandedTransactionId, setExpandedTransactionId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    if (!isActive) {
      setExpandedTransactionId(null);
    }
  }, [isActive]);

  const toggleTransactionExpand = useCallback((id: string) => {
    setExpandedTransactionId((prev) => (prev === id ? null : id));
  }, []);

  const handleDeleteTransaction = useCallback((id: string, title: string) => {
    setPendingDelete({ id, title });
  }, []);

  const now = useMemo(() => {
    const d = new Date();
    return { month: d.getMonth(), year: d.getFullYear() };
  }, []);

  const currentMonthTransactions = useMemo(
    () =>
      transactions.filter((t) => {
        const d = new Date(t.date);
        return d.getMonth() === now.month && d.getFullYear() === now.year;
      }),
    [transactions, now.month, now.year]
  );

  const totalIncome = useMemo(
    () =>
      currentMonthTransactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0),
    [currentMonthTransactions]
  );

  const totalExpense = useMemo(
    () =>
      currentMonthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0),
    [currentMonthTransactions]
  );

  // One lookup table instead of scanning `accounts` per row.
  const walletNames = useMemo(
    () => new Map(accounts.map((account) => [account.id, account.name] as const)),
    [accounts]
  );
  const walletMap = useMemo(
    () => new Map(accounts.map((account) => [account.id, account] as const)),
    [accounts]
  );

  return (
    <TextFontContext.Provider value={fonts}>
      <View className="flex-1 bg-background">
        <PastelBackground intensity={0.3} />
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: insets.top + 20,
            paddingBottom: 104 + insets.bottom,
          }}>
          <View className="mx-auto w-full max-w-md gap-5 px-5">
            <View className="flex-row items-center gap-3">
              <Avatar name={firstInitial} avatar={userAvatar} size={36} />
              <Text
                variant="h1"
                className="flex-1 text-left text-xl font-normal leading-7 tracking-tight">
                Hey, <Text className="text-xl font-bold">{userName}</Text>
              </Text>
            </View>

            <View className="rounded-2xl border border-border bg-surface">
              <View className="gap-1 px-4 py-4">
                <Text className="text-sm text-muted">Total Balance</Text>
                <Text className="text-[30px] font-bold leading-9 tracking-tight text-foreground">
                  {currencySymbol}
                  {formatNumber(totalBalance)}
                </Text>
              </View>

              <View className="flex-row border-y border-divider py-3">
                <View className="flex-1 gap-1 px-4">
                  <Text className="text-xs text-muted">Income</Text>
                  <Text className="text-sm font-bold text-income">
                    {currencySymbol}
                    {formatNumber(totalIncome)}
                  </Text>
                </View>
                <View className="flex-1 gap-1 border-l border-divider px-4">
                  <Text className="text-xs text-muted">Expenses</Text>
                  <Text className="text-sm font-bold text-expense">
                    {currencySymbol}
                    {formatNumber(totalExpense)}
                  </Text>
                </View>
              </View>

              <View className="flex-row flex-wrap px-4 py-2">
                {shortcuts.map(({ tab, label, icon }) => (
                  <TouchableOpacity
                    key={tab}
                    accessibilityRole="button"
                    onPress={() => navigateTab(tab, { referrer: 'home' })}
                    activeOpacity={0.7}
                    className="min-h-11 w-1/2 flex-row items-center gap-2 pr-2">
                    <View className="h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
                      <Icon as={icon} size={14} className="text-foreground" />
                    </View>
                    <Text
                      className="min-w-0 flex-1 text-sm text-foreground"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View className="gap-4">
              <View className="flex-row items-center justify-between gap-3">
                <Text
                  accessibilityRole="header"
                  className="flex-1 text-[17px] font-bold leading-6 text-foreground">
                  Recent Activity
                </Text>
                {transactions.length > 0 && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => navigateTab('transactions')}
                    className="min-h-11 flex-row items-center gap-1.5 px-1"
                    activeOpacity={0.7}>
                    <Text className="text-sm font-semibold text-foreground">View All</Text>
                    <Icon as={ArrowRight} size={14} className="text-foreground" />
                  </TouchableOpacity>
                )}
              </View>

              {recentTransactions.length === 0 ? (
                <EmptyState
                  icon={hasWallets ? Receipt : Wallet}
                  title={hasWallets ? 'No Activity Yet' : 'Create Your First Wallet'}
                  description={
                    hasWallets
                      ? "You haven't logged any transactions. Add your first transaction to get started."
                      : 'Add a wallet to start tracking your balances and transactions.'
                  }
                  buttonText={hasWallets ? 'Add Your First Transaction' : 'Add Wallet'}
                  onButtonPress={() => router.push(hasWallets ? '/add-transaction' : '/add-wallet')}
                  className="items-center justify-center px-4"
                  compact
                />
              ) : (
                <>
                  <View className="overflow-hidden rounded-2xl border border-border bg-surface py-1">
                    {recentTransactions.map((tx, idx) => (
                      <TransactionItem
                        key={tx.id}
                        transaction={tx}
                        walletNames={walletNames}
                        wallets={walletMap}
                        unknownWalletLabel="Wallet"
                        isExpanded={expandedTransactionId === tx.id}
                        onToggleExpand={toggleTransactionExpand}
                        onDelete={handleDeleteTransaction}
                        isLast={idx === recentTransactions.length - 1}
                        currencySymbol={currencySymbol}
                        customCategories={customCategories}
                        showSubtitle={false}
                      />
                    ))}
                  </View>
                  <Text className="text-center text-xs text-muted">
                    {transactions.length > 20
                      ? 'Showing up to 20 recent transactions'
                      : 'Reached the end of recent activity'}
                  </Text>
                </>
              )}
            </View>
          </View>
        </ScrollView>

        <ConfirmDialog
          visible={pendingDelete !== null}
          title="Delete Transaction"
          message={`Are you sure you want to delete "${pendingDelete?.title}"? This will reverse the wallet balance adjustment.`}
          confirmText="Delete"
          destructive
          onConfirm={async () => {
            if (pendingDelete) {
              try {
                await deleteTransaction(pendingDelete.id);
                Toast.show({
                  type: 'success',
                  text1: 'Transaction Deleted',
                  text2: 'Wallet balance has been reverted.',
                });
              } catch {
                Toast.show({
                  type: 'error',
                  text1: 'Delete Failed',
                  text2: 'Your transaction could not be deleted. Please try again.',
                });
              }
            }
            setPendingDelete(null);
          }}
          onCancel={() => setPendingDelete(null)}
        />
      </View>
    </TextFontContext.Provider>
  );
}
