import { useFonts } from 'expo-font';

const dmSans = { regular: 'DMSansRegular', bold: 'DMSansBold' };
const fontAssets = {
  [dmSans.regular]: require('../assets/fonts/DMSans-Regular.ttf'),
  [dmSans.bold]: require('../assets/fonts/DMSans-Bold.ttf'),
};

export function useDMSans() {
  const [loaded] = useFonts(fontAssets);
  return loaded ? dmSans : undefined;
}
