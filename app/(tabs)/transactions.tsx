import { View, BackHandler, Keyboard, Pressable, ScrollView, StyleSheet } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text, TextFontContext } from '@/components/ui/text';
import { useAppActions, useAppSelector, selectSortedCategories } from '@/context/store';
import {
  type TransactionDayGroup,
  searchTransactions,
  filterTransactionsByDateRange,
  formatDatePickerDate,
  getCategoryIcon,
  getCategoryColor,
  groupTransactionsByDay,
} from '@/utils/transaction';
import { useState, useCallback, useRef, useEffect, useMemo, useDeferredValue } from 'react';
import { ChevronLeft, X, type LucideIcon } from 'lucide-react-native';
import { useTabNavigation } from '@/context/TabNavigationContext';
import Toast from 'react-native-toast-message';
import TransactionFilterBar from '@/components/transactions/TransactionFilterBar';
import TransactionDatePickerModal from '@/components/transactions/TransactionDatePickerModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { InAppModal } from '@/components/ui/InAppModal';
import {
  TransactionDayGroupView,
  TransactionHistoryEmptyState,
} from '@/components/transactions/TransactionListSection';
import HistoryTypeFilter from '@/components/transactions/HistoryTypeFilter';
import { HistoryFilterChips } from '@/components/transactions/HistoryFilterChips';
import { PastelBackground } from '@/components/layout/pastel-background';
import { getWalletTypeColor, getWalletTypeIcon } from '@/utils/wallet';
import { perfLog, perfNow } from '@/lib/perf';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useDMSans } from '@/hooks/useDMSans';
import { useModalAnimation } from '@/hooks/useModalAnimation';
import Animated from 'react-native-reanimated';

const keyExtractor = (group: TransactionDayGroup) => group.key;

const DayGroupSeparator = () => <View className="h-4" />;

export default function TransactionsScreen({ isActive = true }: { isActive?: boolean }) {
  const insets = useSafeAreaInsets();
  const fonts = useDMSans();
  const { navigate: navigateTab, addListener } = useTabNavigation();
  const { deleteTransaction } = useAppActions();
  const transactions = useAppSelector((state) => state.transactions);
  const accounts = useAppSelector((state) => state.accounts);
  const currencySymbol = useAppSelector((state) => state.userProfile.currencySymbol);
  const customCategories = useAppSelector((state) => state.customCategories);
  const deletedDefaultCategories = useAppSelector((state) => state.deletedDefaultCategories);
  const categoryOrder = useAppSelector((state) => state.categoryOrder);
  const scrollRef = useRef<FlashListRef<TransactionDayGroup>>(null);

  const [referrer, setReferrer] = useState<string | null>(null);

  useEffect(() => {
    return addListener((tabName, params) => {
      if (tabName === 'transactions') {
        scrollRef.current?.scrollToOffset({ offset: 0, animated: false });
        setReferrer(params?.referrer || null);
        if (params?.category) {
          setCategoryFilter(params.category);
          if (params.type === 'expense' || params.type === 'income') {
            setFilter(params.type);
          }
        }
        if (params?.wallet) {
          setWalletFilter(params.wallet);
        }
        if (params?.from && params?.to) {
          const from = new Date(params.from);
          const to = new Date(params.to);
          if (!isNaN(from.getTime()) && !isNaN(to.getTime())) {
            setDateFrom(from);
            setDateTo(to);
            setCalendarMonth(new Date(from.getFullYear(), from.getMonth(), 1));
          }
        }
      } else {
        setReferrer(null);
      }
    });
  }, [addListener]);

  const handleGoBack = useCallback(() => {
    if (referrer) {
      const target = referrer === 'home' ? 'index' : referrer;
      setReferrer(null);
      navigateTab(target);
    }
  }, [referrer, navigateTab]);

  useEffect(() => {
    if (!referrer || !isActive) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleGoBack();
      return true;
    });
    return () => sub.remove();
  }, [referrer, isActive, handleGoBack]);
  const [filter, setFilter] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [walletFilter, setWalletFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  // The TextInput value stays on `searchQuery` so typing is never blocked.
  // Filtering waits for the text to settle (debounce) and, if React is busy,
  // finishes the previous render first (deferred value).
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 200);
  const deferredSearchQuery = useDeferredValue(debouncedSearchQuery);
  // Clearing the box should clear results immediately, not 200 ms later.
  const filterQuery = searchQuery === '' ? '' : deferredSearchQuery;
  const [dateFrom, setDateFrom] = useState<Date | null>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [dateTo, setDateTo] = useState<Date | null>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
  });
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [expandedTransactionId, setExpandedTransactionId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const {
    isRendered: isFilterSheetRendered,
    animatedStyle: filterSheetStyle,
    backdropStyle: filterBackdropStyle,
  } = useModalAnimation({ visible: isFilterOpen, type: 'slide' });

  const toggleTransactionExpand = useCallback((id: string) => {
    setExpandedTransactionId((prev) => (prev === id ? null : id));
  }, []);

  // Close date picker when leaving this tab
  useEffect(() => {
    if (!isActive) {
      setIsDatePickerOpen(false);
      setExpandedTransactionId(null);
      setIsFilterOpen(false);
    }
  }, [isActive]);

  // One lookup table instead of scanning `accounts` for every row (and for
  // every row the search predicate evaluates).
  const walletNames = useMemo(
    () => new Map(accounts.map((account) => [account.id, account.name] as const)),
    [accounts]
  );
  const walletMap = useMemo(
    () => new Map(accounts.map((account) => [account.id, account] as const)),
    [accounts]
  );

  // The whole filter → category → date → search → group pipeline is memoized so
  // it only re-runs when its inputs actually change, not on every keystroke/render.
  const visibleTransactions = useMemo(() => {
    const startedAt = perfNow();
    // 1. Type filter
    const typeFiltered = transactions.filter((tx) => {
      if (filter === 'all') return true;
      return tx.type === filter;
    });
    // 2. Category filter
    const categoryFiltered = categoryFilter
      ? typeFiltered.filter((tx) => tx.category === categoryFilter)
      : typeFiltered;
    // 3. Wallet filter
    const walletFiltered = walletFilter
      ? categoryFiltered.filter((tx) => tx.walletId === walletFilter)
      : categoryFiltered;
    // 4. Date filter
    const dateFiltered = filterTransactionsByDateRange(walletFiltered, dateFrom, dateTo);
    // 5. Search filter
    const searched = searchTransactions(
      dateFiltered,
      filterQuery,
      (walletId) => walletNames.get(walletId) || 'Unknown Wallet'
    );
    perfLog(
      'history.filter',
      startedAt,
      `in=${transactions.length} out=${searched.length} q=${filterQuery.length}`
    );
    return searched;
  }, [
    transactions,
    filter,
    categoryFilter,
    walletFilter,
    dateFrom,
    dateTo,
    filterQuery,
    walletNames,
  ]);

  // Category chips shown under the type segment. Reflects the active type filter
  // so users only ever pick categories that exist for that type.
  const filterCategories = useMemo(() => {
    if (filter === 'transfer') return [];
    const types: ('expense' | 'income')[] = filter === 'all' ? ['expense', 'income'] : [filter];
    const seen = new Set<string>();
    const items: { key: string; label: string; icon: LucideIcon; color: string }[] = [];
    for (const type of types) {
      for (const cat of selectSortedCategories(
        type,
        customCategories,
        deletedDefaultCategories,
        categoryOrder
      )) {
        if (seen.has(cat.name)) continue;
        seen.add(cat.name);
        items.push({
          key: cat.name,
          label: cat.name,
          icon: getCategoryIcon(cat.name, undefined, 'icon' in cat ? cat.icon : undefined),
          color: getCategoryColor(cat.name, 'color' in cat ? cat.color : undefined),
        });
      }
    }
    return items;
  }, [filter, customCategories, deletedDefaultCategories, categoryOrder]);

  // Group transactions by local day, formatting each day label once.
  const grouped = useMemo(() => groupTransactionsByDay(visibleTransactions), [visibleTransactions]);

  const handleDelete = useCallback((id: string, title: string) => {
    setPendingDelete({ id, title });
  }, []);

  const renderDayGroup = useCallback(
    ({ item }: { item: TransactionDayGroup }) => (
      <TransactionDayGroupView
        group={item}
        expandedTransactionId={expandedTransactionId}
        onToggleExpand={toggleTransactionExpand}
        onDelete={handleDelete}
        walletNames={walletNames}
        wallets={walletMap}
        currencySymbol={currencySymbol}
        customCategories={customCategories}
      />
    ),
    [
      customCategories,
      currencySymbol,
      expandedTransactionId,
      handleDelete,
      toggleTransactionExpand,
      walletNames,
      walletMap,
    ]
  );

  const isDefaultDate = useCallback(() => {
    if (!dateFrom || !dateTo) return false;
    const d = new Date();
    const firstDay = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
    return dateFrom.getTime() === firstDay && dateTo.getTime() === lastDay;
  }, [dateFrom, dateTo]);

  const hasActiveFilter = useMemo(
    () =>
      filter !== 'all' ||
      categoryFilter !== null ||
      walletFilter !== null ||
      searchQuery.length > 0 ||
      (!isDefaultDate() && (dateFrom !== null || dateTo !== null)),
    [filter, categoryFilter, walletFilter, searchQuery, dateFrom, dateTo, isDefaultDate]
  );

  const handleClearAll = useCallback(() => {
    setFilter('all');
    setCategoryFilter(null);
    setWalletFilter(null);
    setSearchQuery('');
    const d = new Date();
    setDateFrom(new Date(d.getFullYear(), d.getMonth(), 1));
    setDateTo(new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999));
  }, []);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filter !== 'all') count++;
    if (categoryFilter !== null) count++;
    if (walletFilter !== null) count++;
    return count;
  }, [filter, categoryFilter, walletFilter]);

  const handlePrevMonth = useCallback(() => {
    const base = dateFrom ?? calendarMonth;
    const prevMonthDate = new Date(base.getFullYear(), base.getMonth() - 1, 1);
    const from = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 1);
    const to = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth() + 1, 0, 23, 59, 59, 999);
    setDateFrom(from);
    setDateTo(to);
    setCalendarMonth(from);
  }, [dateFrom, calendarMonth]);

  const handleNextMonth = useCallback(() => {
    const base = dateFrom ?? calendarMonth;
    const nextMonthDate = new Date(base.getFullYear(), base.getMonth() + 1, 1);
    const from = new Date(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), 1);
    const to = new Date(nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1, 0, 23, 59, 59, 999);
    setDateFrom(from);
    setDateTo(to);
    setCalendarMonth(from);
  }, [dateFrom, calendarMonth]);

  const dateLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      const isStart = dateFrom.getDate() === 1;
      const lastDay = new Date(dateFrom.getFullYear(), dateFrom.getMonth() + 1, 0).getDate();
      const isEnd = dateTo.getDate() === lastDay;
      const sameMonth =
        dateFrom.getMonth() === dateTo.getMonth() &&
        dateFrom.getFullYear() === dateTo.getFullYear();

      // Full month selected: e.g. "Oct '26"
      if (isStart && isEnd && sameMonth) {
        const monthShort = dateFrom.toLocaleDateString('en-US', { month: 'short' });
        const yearShort = String(dateFrom.getFullYear()).slice(-2);
        return `${monthShort} '${yearShort}`;
      }

      if (dateFrom.toDateString() === dateTo.toDateString()) {
        return formatDatePickerDate(dateFrom, true);
      }
      const sameYear = dateFrom.getFullYear() === dateTo.getFullYear();
      return `${formatDatePickerDate(dateFrom, !sameYear)} - ${formatDatePickerDate(dateTo, true)}`;
    } else if (dateFrom) {
      return `From ${formatDatePickerDate(dateFrom, true)}`;
    } else if (dateTo) {
      return `Until ${formatDatePickerDate(dateTo, true)}`;
    }
    return 'Any Date';
  }, [dateFrom, dateTo]);

  return (
    <TextFontContext.Provider value={fonts}>
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 20 }}>
        <PastelBackground intensity={0.3} />
        <View className="mx-auto w-full max-w-md flex-1 px-5">
          <View className="mb-5 min-h-9 flex-row items-center gap-3">
            {referrer && (
              <Button
                variant="outline"
                accessibilityLabel="Go back"
                onPress={handleGoBack}
                className="min-h-11 w-11 rounded-xl px-0 shadow-none">
                <Icon as={ChevronLeft} size={20} className="text-foreground" />
              </Button>
            )}
            <Text variant="h1" className="text-left text-xl font-bold leading-7 tracking-tight">
              History
            </Text>
          </View>

          <FlashList
            ref={scrollRef}
            data={grouped}
            keyExtractor={keyExtractor}
            renderItem={renderDayGroup}
            ItemSeparatorComponent={DayGroupSeparator}
            ListHeaderComponent={
              transactions.length > 0 ? (
                <TransactionFilterBar
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  dateLabel={dateLabel}
                  onDatePress={() => {
                    Keyboard.dismiss();
                    setIsDatePickerOpen(true);
                  }}
                  onPrevMonth={handlePrevMonth}
                  onNextMonth={handleNextMonth}
                  hasActiveFilter={hasActiveFilter}
                  onFilterToggle={() => {
                    Keyboard.dismiss();
                    setIsFilterOpen(true);
                  }}
                  isFilterOpen={isFilterOpen}
                  activeFilterCount={activeFilterCount}
                  fontFamily={fonts?.regular}
                />
              ) : null
            }
            ListEmptyComponent={
              <TransactionHistoryEmptyState
                hasTransactions={transactions.length > 0}
                hasAccounts={accounts.length > 0}
                onClearFilters={handleClearAll}
              />
            }
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 104 + insets.bottom }}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
          />
        </View>

        <InAppModal visible={isFilterSheetRendered} onRequestClose={() => setIsFilterOpen(false)}>
          <TextFontContext.Provider value={fonts}>
            <View className="flex-1 justify-end">
              <Animated.View style={[StyleSheet.absoluteFill, filterBackdropStyle]}>
                <Pressable
                  className="absolute inset-0 bg-black/30"
                  onPress={() => setIsFilterOpen(false)}
                  accessible={false}
                />
              </Animated.View>
              <Animated.View style={[styles.filterSheet, filterSheetStyle]}>
                <View
                  accessibilityViewIsModal
                  role="dialog"
                  accessibilityLabel="History filters"
                  className="shrink overflow-hidden rounded-t-3xl border border-border bg-background px-5 pt-2"
                  style={{ paddingBottom: insets.bottom + 16 }}>
                  <PastelBackground intensity={0.3} />
                  <View className="mb-1 flex-row items-end gap-3">
                    <Text
                      accessibilityRole="header"
                      className="flex-1 text-sm font-normal tracking-wide text-[#62626b] dark:text-[#acacb5]">
                      Transaction type
                    </Text>
                    <Button
                      variant="ghost"
                      accessibilityLabel="Close filters"
                      onPress={() => setIsFilterOpen(false)}
                      className="h-11 w-11 rounded-full px-0">
                      <Icon as={X} size={17} className="text-foreground" />
                    </Button>
                  </View>
                  <ScrollView
                    bounces={false}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ gap: 16 }}
                    keyboardShouldPersistTaps="handled">
                    <HistoryTypeFilter
                      value={filter}
                      onChange={(value) => {
                        setFilter(value);
                        if (value !== filter) setCategoryFilter(null);
                      }}
                    />
                    {filterCategories.length > 0 && (
                      <HistoryFilterChips
                        label="Category"
                        options={filterCategories}
                        value={categoryFilter}
                        onChange={setCategoryFilter}
                      />
                    )}
                    {accounts.length > 1 && (
                      <HistoryFilterChips
                        label="Wallet"
                        options={accounts.map((wallet) => ({
                          key: wallet.id,
                          label: wallet.name,
                          icon: wallet.icon || getWalletTypeIcon(wallet.type),
                          color: getWalletTypeColor(wallet.type),
                        }))}
                        value={walletFilter}
                        onChange={setWalletFilter}
                      />
                    )}
                  </ScrollView>
                  <View className="mt-4 flex-row gap-2 border-t border-divider pt-3">
                    {hasActiveFilter && (
                      <Button
                        variant="outline"
                        accessibilityLabel="Reset all filters"
                        onPress={handleClearAll}
                        className="min-h-11 rounded-xl shadow-none">
                        <Text className="text-sm font-bold text-foreground">Reset</Text>
                      </Button>
                    )}
                    <Button
                      onPress={() => setIsFilterOpen(false)}
                      className="min-h-11 flex-1 rounded-xl bg-[#202024] dark:border dark:border-[#55555c] dark:bg-[#252529]">
                      <Text className="text-sm font-bold text-white">Done</Text>
                    </Button>
                  </View>
                </View>
              </Animated.View>
            </View>
          </TextFontContext.Provider>
        </InAppModal>

        <TransactionDatePickerModal
          visible={isDatePickerOpen}
          onClose={() => setIsDatePickerOpen(false)}
          mode="range"
          animationType="slide"
          initialFrom={dateFrom}
          initialTo={dateTo}
          onSelectRange={({ from, to }) => {
            setDateFrom(from);
            setDateTo(to);
          }}
          calendarMonth={calendarMonth}
          onChangeMonth={setCalendarMonth}
          onNavigateMonth={(direction) => {
            const newMonth = new Date(calendarMonth);
            if (direction === 'prev') {
              newMonth.setMonth(newMonth.getMonth() - 1);
            } else {
              newMonth.setMonth(newMonth.getMonth() + 1);
            }
            setCalendarMonth(newMonth);
          }}
        />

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

const styles = StyleSheet.create({
  filterSheet: {
    alignSelf: 'center',
    maxHeight: '80%',
    maxWidth: 448,
    width: '100%',
  },
});
