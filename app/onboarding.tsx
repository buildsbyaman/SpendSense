import {
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Image,
  Text as NativeText,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useApp } from '@/context/AppContext';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter, Redirect } from 'expo-router';
import Toast from 'react-native-toast-message';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useColorScheme } from 'nativewind';
import { Camera, FileUp } from 'lucide-react-native';
import { Avatar } from '@/components/ui/avatar';
import { PastelBackground } from '@/components/layout/pastel-background';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { getState } from '@/context/store';
import { applyImportPlan } from '@/lib/import/apply';
import { SUPPORTED_IMPORT_MIMES } from '@/lib/import/constants';
import { buildImportPlan, type ImportPlan } from '@/lib/import/merge';
import { MAX_IMPORT_FILE_SIZE, parseDocumentFile } from '@/lib/import/parseFile';
import { formatPlanSummary, getPlanTotalRecords } from '@/lib/import/planStats';
import { sanitizeAvatarUri } from '@/utils/avatar';
import { useDMSans } from '@/hooks/useDMSans';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const fonts = useDMSans();
  const regularFont = fonts ? { fontFamily: fonts.regular } : undefined;
  const boldFont = {
    fontFamily: fonts?.bold,
    fontWeight: fonts ? ('normal' as const) : ('700' as const),
  };
  const router = useRouter();
  const { completeOnboarding, ready, refreshAllData, userProfile } = useApp();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    plan: ImportPlan;
    summary: string;
  } | null>(null);
  const [restoreStatus, setRestoreStatus] = useState<'reading' | 'restoring' | null>(null);
  const [webKeyboardInset, setWebKeyboardInset] = useState(0);
  const restoreInProgress = useRef(false);
  const canRestore = ready && !restoreStatus && !pendingRestore;
  const canContinue = canRestore && name.trim().length > 0;
  const [firstInitial = 'U'] = name.trim();

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const viewport = window.visualViewport;
    if (!viewport) return;

    // Mobile browsers can shrink the visual viewport while keeping the app layout height.
    const updateKeyboardInset = () => {
      const obscured = window.innerHeight - viewport.height - viewport.offsetTop;
      setWebKeyboardInset(viewport.scale === 1 ? Math.max(0, obscured) : 0);
    };
    updateKeyboardInset();
    viewport.addEventListener('resize', updateKeyboardInset);
    viewport.addEventListener('scroll', updateKeyboardInset);
    return () => {
      viewport.removeEventListener('resize', updateKeyboardInset);
      viewport.removeEventListener('scroll', updateKeyboardInset);
    };
  }, []);

  const handlePickBackup = async () => {
    if (!ready || restoreInProgress.current) return;
    restoreInProgress.current = true;
    setRestoreStatus('reading');
    Keyboard.dismiss();

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: SUPPORTED_IMPORT_MIMES,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets.length) return;

      const file = result.assets[0];
      if (file.size && file.size > MAX_IMPORT_FILE_SIZE) {
        throw new Error('Choose a backup file of 20 MB or less.');
      }

      const { tables, meta } = await parseDocumentFile(file.uri, file.name, file.mimeType);
      const current = getState();
      const plan = buildImportPlan(
        tables,
        {
          ...current,
          hiddenCategories: current.deletedDefaultCategories,
          walletOrder: current.walletOrder.flatMap((id) => {
            const wallet = current.accounts.find((account) => account.id === id);
            return wallet ? [wallet.name] : [];
          }),
        },
        current.userProfile.currencyCode,
        typeof meta.currency === 'string' ? meta.currency : null,
        ['alldata'],
        'merge',
        'skip',
        { deduplicateFileRows: false }
      );
      if (getPlanTotalRecords(plan) === 0) {
        throw new Error('This file has no data to restore.');
      }

      const summary = [
        formatPlanSummary(plan),
        meta.truncated ? 'This file exceeds the row limit. Extra rows will be skipped.' : null,
      ]
        .filter(Boolean)
        .join('\n\n');

      // Older or partial exports may only include the name in their metadata.
      if (!plan.profile.apply) {
        const exportedName = typeof meta.user === 'string' ? meta.user.trim() : '';
        plan.profile = {
          apply: true,
          value: {
            ...current.userProfile,
            name: exportedName || current.userProfile.name,
            hasOnboarded: true,
          },
        };
      }
      setPendingRestore({ plan, summary });
    } catch (err) {
      Toast.show({
        type: 'error',
        text1: 'Could Not Open Backup',
        text2: err instanceof Error ? err.message : 'Choose a file exported from SpendSense.',
      });
    } finally {
      restoreInProgress.current = false;
      setRestoreStatus(null);
    }
  };

  const handleRestoreBackup = async () => {
    if (!pendingRestore || restoreInProgress.current) return;
    restoreInProgress.current = true;
    setRestoreStatus('restoring');
    setPendingRestore(null);

    try {
      await applyImportPlan(pendingRestore.plan);
      await refreshAllData();
      Toast.show({ type: 'success', text1: 'Backup Restored' });
    } catch (err) {
      Toast.show({
        type: 'error',
        text1: 'Could Not Restore Backup',
        text2: err instanceof Error ? err.message : 'Something went wrong. Please try again.',
      });
    } finally {
      restoreInProgress.current = false;
      setRestoreStatus(null);
    }
  };

  const handlePickImage = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      let nextAvatar: string | null = null;
      if (asset.base64) {
        nextAvatar = sanitizeAvatarUri(`data:image/jpeg;base64,${asset.base64}`);
      }
      if (!nextAvatar && asset.uri) {
        nextAvatar = sanitizeAvatarUri(asset.uri);
      }
      if (nextAvatar) {
        setAvatar(nextAvatar);
      }
    }
  }, []);

  const handleContinue = () => {
    if (!canRestore || restoreInProgress.current) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter your name');
      return;
    }
    Keyboard.dismiss();
    completeOnboarding({ name: trimmed, avatar });

    Toast.show({
      type: 'success',
      text1: 'Welcome aboard!',
      text2: 'You have been successfully onboarded. Start using SpendSense!',
    });

    router.replace('/');
  };

  if (userProfile.hasOnboarded) return <Redirect href="/" />;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
      style={{
        paddingTop: insets.top,
        ...(Platform.OS === 'web' ? { paddingBottom: webKeyboardInset } : {}),
      }}>
      <PastelBackground />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <View className="mx-auto w-full max-w-md px-6 py-8">
          <View className="mb-6 flex-row items-center gap-2.5">
            <Image
              source={require('../assets/images/logo.png')}
              className="rounded-xl"
              style={{ width: 40, height: 40 }}
              accessible={false}
            />
            <Text className="text-sm text-foreground" style={boldFont}>
              SpendSense
            </Text>
          </View>
          <Text
            variant="h1"
            className="text-left text-[38px] font-normal leading-[46px] tracking-[-1px]"
            style={regularFont}>
            <NativeText style={boldFont}>Make sense</NativeText>
            {'\n'}of your <NativeText style={boldFont}>spending.</NativeText>
          </Text>
          <Text className="mt-4 max-w-[300px] text-base leading-6 text-muted" style={regularFont}>
            Track expenses and plan ahead. Your data stays on your device.
          </Text>
        </View>
      </ScrollView>

      <View
        className="shrink-0"
        style={{ paddingBottom: insets.bottom }}>
        <View className="mx-auto w-full max-w-md gap-3 px-6 pb-2 pt-4">
          <View className="flex-row items-end gap-3">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Choose profile photo"
              activeOpacity={0.7}
              disabled={!canRestore}
              onPress={handlePickImage}
              className="relative">
              <Avatar name={firstInitial} avatar={avatar} size={56} />
              <View className="absolute -bottom-0.5 -right-0.5 h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-primary">
                <Icon as={Camera} size={12} className="text-primary-foreground" />
              </View>
            </TouchableOpacity>
            <View className="flex-1 gap-1.5">
              <Text className="text-sm font-semibold text-foreground">
                Your full name
              </Text>
              <TextInput
                accessibilityLabel="Your full name"
                autoComplete="name"
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  if (error) setError(null);
                }}
                editable={canRestore}
                returnKeyType="done"
                submitBehavior="submit"
                onSubmitEditing={handleContinue}
                className="min-h-12 rounded-xl border border-border bg-surface px-3.5 py-3 text-base font-medium text-foreground outline-none focus:border-[#6378b7] dark:focus:border-[#9eaee3]"
                placeholder="e.g. Aman Kumar"
                placeholderTextColor={isDark ? '#a0a0a7' : '#666670'}
              />
            </View>
          </View>
          {error && <Text className="text-sm font-medium text-destructive">{error}</Text>}

          <Button
            onPress={handleContinue}
            disabled={!canContinue}
            className={`min-h-12 rounded-xl ${canContinue ? 'bg-[#202024] dark:border dark:border-[#55555c] dark:bg-[#252529]' : 'bg-[#e9e9ec] opacity-100 shadow-none dark:bg-secondary'}`}>
            <Text
              className={`text-base font-bold ${canContinue ? 'text-white' : 'text-[#606068] dark:text-[#ababaf]'}`}>
              Get Started
            </Text>
          </Button>

          <Button
            variant="ghost"
            accessibilityState={{ disabled: !canRestore, busy: restoreStatus !== null }}
            disabled={!canRestore}
            onPress={handlePickBackup}
            className="min-h-11 self-center rounded-xl">
            <Icon as={FileUp} size={16} className="text-foreground" />
            <Text className="font-semibold text-foreground">
              {restoreStatus === 'restoring'
                ? 'Restoring backup…'
                : restoreStatus === 'reading'
                  ? 'Reading backup…'
                  : 'Restore from backup'}
            </Text>
          </Button>
        </View>
      </View>
      <ConfirmDialog
        visible={pendingRestore !== null}
        icon={FileUp}
        title="Restore Backup"
        message={pendingRestore?.summary ?? ''}
        confirmText="Restore"
        onConfirm={handleRestoreBackup}
        onCancel={() => setPendingRestore(null)}
      />
    </KeyboardAvoidingView>
  );
}
