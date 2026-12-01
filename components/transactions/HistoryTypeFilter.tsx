import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';

export type HistoryType = 'all' | 'expense' | 'income' | 'transfer';

interface HistoryTypeFilterProps {
  value: HistoryType;
  onChange: (type: HistoryType) => void;
}

const options = [
  { label: 'All', value: 'all' },
  { label: 'Expense', value: 'expense' },
  { label: 'Income', value: 'income' },
  { label: 'Transfer', value: 'transfer' },
] as const;

export default function HistoryTypeFilter({ value, onChange }: HistoryTypeFilterProps) {
  const activeIndex = options.findIndex((option) => option.value === value);
  const position = useSharedValue(activeIndex);
  const trackWidth = useSharedValue(0);

  useEffect(() => {
    position.value = withTiming(activeIndex, { duration: 190, easing: Easing.out(Easing.cubic) });
  }, [activeIndex, position]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: trackWidth.value > 0 ? 1 : 0,
    transform: [{ translateX: ((position.value + 0.5) * trackWidth.value) / options.length - 12 }],
  }));

  return (
    <View
      className="relative flex-row border-b border-divider"
      onLayout={({ nativeEvent }) => {
        trackWidth.value = nativeEvent.layout.width;
      }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className="min-h-11 min-w-0 flex-1 items-center justify-center rounded-lg px-1 focus-visible:ring-2 focus-visible:ring-ring">
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              className="text-sm text-foreground">
              {option.label}
            </Text>
          </Pressable>
        );
      })}
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', bottom: 0, left: 0 }, indicatorStyle]}>
        <View className="h-0.5 w-6 rounded-full bg-foreground" />
      </Animated.View>
    </View>
  );
}
