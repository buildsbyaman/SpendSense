import { LinearGradient } from 'expo-linear-gradient';
import { useColorScheme } from 'nativewind';
import { StyleSheet } from 'react-native';

export function PastelBackground({ intensity = 1 }: { intensity?: number }) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const gradientStyle = [StyleSheet.absoluteFill, { opacity: intensity }];

  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={isDark ? ['#19171d', '#151c26', '#1c1824'] : ['#fcf9f5', '#edf6fc', '#fbf8fd']}
        locations={[0.12, 0.49, 0.83]}
        start={{ x: 0.25, y: 0 }}
        end={{ x: 0.65, y: 1 }}
        style={gradientStyle}
      />
      {!isDark && (
        <LinearGradient
          pointerEvents="none"
          colors={['#f5eafb00', '#f5eafb00', '#f5eafb80']}
          locations={[0, 0.42, 1]}
          start={{ x: 0, y: 0.65 }}
          end={{ x: 1, y: 0.35 }}
          style={gradientStyle}
        />
      )}
    </>
  );
}
