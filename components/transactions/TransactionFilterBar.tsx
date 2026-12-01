import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useColorScheme } from 'nativewind';
import { PLACEHOLDER_COLORS } from '@/lib/theme';
import { Calendar, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react-native';

interface TransactionFilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  dateLabel: string;
  onDatePress: () => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  hasActiveFilter: boolean;
  onFilterToggle: () => void;
  isFilterOpen: boolean;
  activeFilterCount: number;
  fontFamily?: string;
}

const controlWidth = 44;
const rowGap = 8;
const iconButton = 'h-11 w-11 shrink-0 rounded-xl px-0 shadow-none';

export default function TransactionFilterBar({
  searchQuery,
  onSearchChange,
  dateLabel,
  onDatePress,
  onPrevMonth,
  onNextMonth,
  hasActiveFilter,
  onFilterToggle,
  isFilterOpen,
  activeFilterCount,
  fontFamily,
}: TransactionFilterBarProps) {
  const { colorScheme } = useColorScheme();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [rowWidth, setRowWidth] = useState(0);
  const searchInput = useRef<TextInput>(null);
  const showSearchField = isSearchOpen || searchQuery.length > 0;
  const placeholderColor = colorScheme === 'dark' ? PLACEHOLDER_COLORS.dark : PLACEHOLDER_COLORS.light;
  const filterHighlighted = isFilterOpen || hasActiveFilter;
  const dateAccessibilityLabel = `Choose date range, ${dateLabel}`;

  const expandedWidth = Math.max(controlWidth, rowWidth - 2 * (controlWidth + rowGap));
  const progress = useSharedValue(showSearchField ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(showSearchField ? 1 : 0, {
      duration: 200,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [progress, showSearchField]);

  const searchWidth = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [controlWidth, expandedWidth]),
  }));
  const searchContents = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.25, 0.85], [0, 1], Extrapolation.CLAMP),
  }));
  const expandedDateContents = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.55], [1, 0], Extrapolation.CLAMP),
  }));
  const collapsedContents = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.3], [1, 0], Extrapolation.CLAMP),
  }));
  const compactDateContents = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.55, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const openSearch = () => {
    setIsSearchOpen(true);
    if (Platform.OS === 'web') {
      (searchInput.current as unknown as HTMLInputElement | null)?.focus({ preventScroll: true });
    } else {
      searchInput.current?.focus();
    }
  };

  const closeSearch = () => {
    searchInput.current?.blur();
    onSearchChange('');
    setIsSearchOpen(false);
  };

  return (
    <View
      className="mb-4 flex-row items-center"
      style={{ gap: rowGap }}
      onLayout={({ nativeEvent }) => setRowWidth(nativeEvent.layout.width)}>
      <Animated.View style={searchWidth}>
        <View className="h-[46px] overflow-hidden rounded-xl border border-border bg-surface">
          <Animated.View
            aria-hidden={showSearchField}
            pointerEvents={showSearchField ? 'none' : 'auto'}
            style={[StyleSheet.absoluteFill, collapsedContents]}>
            <Button
              variant="ghost"
              disabled={showSearchField}
              accessibilityLabel={showSearchField ? undefined : 'Open transaction search'}
              onPress={openSearch}
              className="h-11 flex-1 rounded-xl px-0 opacity-100">
              <Icon as={Search} size={17} className="text-foreground" />
            </Button>
          </Animated.View>

          <Animated.View
            aria-hidden={!showSearchField}
            pointerEvents={showSearchField ? 'auto' : 'none'}
            style={[styles.searchContents, { width: expandedWidth }, searchContents]}>
            <Icon as={Search} size={16} className="shrink-0 text-muted" />
            <TextInput
              ref={searchInput}
              accessibilityLabel={showSearchField ? 'Search transactions' : undefined}
              accessibilityElementsHidden={!showSearchField}
              importantForAccessibility={showSearchField ? 'auto' : 'no'}
              tabIndex={showSearchField ? 0 : -1}
              value={searchQuery}
              onChangeText={onSearchChange}
              placeholder="Search transactions"
              placeholderTextColor={placeholderColor}
              returnKeyType="search"
              autoCorrect={false}
              className="min-h-11 min-w-0 flex-1 py-2 text-sm text-foreground outline-none"
              style={{ fontFamily }}
            />
            <Button
              variant="ghost"
              disabled={!showSearchField}
              accessibilityLabel={searchQuery ? 'Clear search' : 'Close search'}
              onPress={closeSearch}
              className="h-9 w-9 rounded-lg px-0 opacity-100">
              <Icon as={X} size={16} className="text-muted" />
            </Button>
          </Animated.View>
        </View>
      </Animated.View>

      <View className="h-[46px] min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-surface">
        <Animated.View
          aria-hidden={showSearchField}
          pointerEvents={showSearchField ? 'none' : 'auto'}
          style={[StyleSheet.absoluteFill, styles.monthControls, expandedDateContents]}>
          <Button
            variant="ghost"
            disabled={showSearchField}
            accessibilityLabel={showSearchField ? undefined : 'Previous month'}
            onPress={onPrevMonth}
            className="h-11 w-10 rounded-xl px-0 opacity-100">
            <Icon as={ChevronLeft} size={18} className="text-foreground" />
          </Button>
          <Button
            variant="ghost"
            disabled={showSearchField}
            accessibilityLabel={showSearchField ? undefined : dateAccessibilityLabel}
            onPress={onDatePress}
            className="h-11 min-w-0 flex-1 gap-1.5 rounded-lg px-1 opacity-100">
            <Icon as={Calendar} size={14} className="shrink-0 text-muted" />
            <Text className="min-w-0 text-sm font-bold text-foreground" numberOfLines={1}>
              {dateLabel}
            </Text>
          </Button>
          <Button
            variant="ghost"
            disabled={showSearchField}
            accessibilityLabel={showSearchField ? undefined : 'Next month'}
            onPress={onNextMonth}
            className="h-11 w-10 rounded-xl px-0 opacity-100">
            <Icon as={ChevronRight} size={18} className="text-foreground" />
          </Button>
        </Animated.View>

        <Animated.View
          aria-hidden={!showSearchField}
          pointerEvents={showSearchField ? 'auto' : 'none'}
          style={[StyleSheet.absoluteFill, compactDateContents]}>
          <Button
            variant="ghost"
            disabled={!showSearchField}
            accessibilityLabel={showSearchField ? dateAccessibilityLabel : undefined}
            onPress={onDatePress}
            className="h-11 flex-1 rounded-xl px-0 opacity-100">
            <Icon as={Calendar} size={17} className="text-foreground" />
          </Button>
        </Animated.View>
      </View>

      <Button
        variant="outline"
        accessibilityLabel={activeFilterCount ? `Filters, ${activeFilterCount} selected` : 'Filters'}
        accessibilityState={{ expanded: isFilterOpen }}
        onPress={onFilterToggle}
        className={`${iconButton} relative ${filterHighlighted ? 'border-[#202024] bg-[#202024] hover:bg-[#2c2c32] dark:border-[#55555c] dark:bg-[#252529]' : ''}`}>
        <Icon
          as={SlidersHorizontal}
          size={17}
          className={filterHighlighted ? 'text-white' : 'text-foreground'}
        />
        {activeFilterCount > 0 && (
          <View className="absolute right-1 top-1 min-w-3.5 items-center rounded-md bg-white px-0.5">
            <Text className="text-[9px] font-bold leading-3 text-[#202024]">{activeFilterCount}</Text>
          </View>
        )}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  searchContents: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 6,
    gap: 8,
  },
  monthControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
