import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Plus } from 'lucide-react-native';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: any;
  title: string;
  description: string;
  buttonText?: string;
  buttonIcon?: any;
  onButtonPress?: () => void;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  icon,
  title,
  description,
  buttonText,
  buttonIcon,
  onButtonPress,
  className,
  compact = false,
}: EmptyStateProps) {
  const buttonTextColor = compact ? 'text-white' : 'text-primary-foreground';

  return (
    <View className={className || 'mt-20 items-center justify-center px-6'}>
      <View
        className={cn(
          'items-center justify-center rounded-full border border-border bg-[#F7F7F7] dark:bg-[#1A1A1E]',
          compact ? 'mb-3 h-12 w-12' : 'mb-5 h-20 w-20'
        )}>
        <View
          className={cn(
            'items-center justify-center',
            !compact && 'h-13 w-13 rounded-full border border-border bg-surface'
          )}>
          <Icon as={icon} size={compact ? 22 : 24} className="text-foreground" />
        </View>
      </View>
      <Text
        className={cn(
          'text-center font-semibold text-foreground',
          compact ? 'mb-1 text-base' : 'mb-1.5 text-[17px]'
        )}>
        {title}
      </Text>
      <Text className={cn('px-4 text-center text-[13px] text-muted', compact ? 'mb-4' : 'mb-6')}>
        {description}
      </Text>
      {buttonText && onButtonPress && (
        <TouchableOpacity
          accessibilityRole="button"
          className={cn(
            'flex-row items-center gap-2 px-6 py-3',
            compact
              ? 'min-h-12 rounded-xl bg-[#202024] dark:border dark:border-[#55555c] dark:bg-[#252529]'
              : 'rounded-full bg-primary'
          )}
          onPress={onButtonPress}
          activeOpacity={0.8}>
          <Icon as={buttonIcon || Plus} size={18} className={buttonTextColor} />
          <Text className={cn('text-[13px] font-semibold', buttonTextColor)}>
            {buttonText}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
