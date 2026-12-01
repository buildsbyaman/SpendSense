import { ScrollView, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

interface ChipOption {
  key: string | null;
  label: string;
  icon?: LucideIcon;
  color?: string;
}

interface HistoryFilterChipsProps {
  label: string;
  options: ChipOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}

export function HistoryFilterChips({ label, options, value, onChange }: HistoryFilterChipsProps) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-normal tracking-wide text-[#62626b] dark:text-[#acacb5]">
        {label}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 8 }}>
        {[{ key: null, label: 'All' }, ...options].map((option: ChipOption) => {
          const selected = option.key === value;
          return (
            <Button
              key={option.key === null ? label : `option:${option.key}`}
              variant="outline"
              accessibilityLabel={`${label}: ${option.label}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(selected ? null : option.key)}
              className={`min-h-11 min-w-11 gap-1.5 rounded-xl px-3 shadow-none ${selected ? 'border-[#b8becd] bg-[#e9edf5] dark:border-[#53596a] dark:bg-[#272d3a]' : 'bg-surface'}`}>
              {option.icon && <Icon as={option.icon} size={15} color={option.color} />}
              <Text className={`text-sm text-foreground ${selected ? 'font-bold' : 'font-normal'}`}>
                {option.label}
              </Text>
            </Button>
          );
        })}
      </ScrollView>
    </View>
  );
}
