import { Tabs, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, BarChart3, Home, Settings } from 'lucide-react-native';
import { createContext, useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getProfileStatsByOwner } from '../../../services/api';
import { colors } from '../../../theme/colors';
import type { ProfileStats } from '../../../types/api';

export const ProfileContext = createContext<string>('');

export function useOwnerId(): string {
  return useContext(ProfileContext);
}

function ProfileHeader({ ownerId }: { ownerId: number }) {
  const router = useRouter();
  const [stats, setStats] = useState<ProfileStats | null>(null);

  useEffect(() => {
    if (!Number.isFinite(ownerId)) return;
    getProfileStatsByOwner(ownerId)
      .then(setStats)
      .catch(() => {});
  }, [ownerId]);

  const tierLabel = stats?.hasPool
    ? stats.poolName ?? 'Active Pool'
    : 'No Pool';

  return (
    <SafeAreaView edges={['top']} style={styles.headerSafe}>
      <View style={styles.header}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.replace('/(tabs)' as never)}
          hitSlop={8}
        >
          <ArrowLeft color={colors.textPrimary} size={20} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.identity}>
          <Text style={styles.ownerName} numberOfLines={1}>
            {stats?.ownerName ?? `Profile #${ownerId}`}
          </Text>
          {stats?.phoneNumber ? (
            <Text style={styles.ownerPhone} numberOfLines={1}>
              {stats.phoneNumber}
            </Text>
          ) : null}
        </View>

        <View style={[styles.tierBadge, !stats?.hasPool && styles.tierBadgeMuted]}>
          <Text
            style={[
              styles.tierBadgeText,
              !stats?.hasPool && styles.tierBadgeTextMuted,
            ]}
          >
            {tierLabel}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

export default function ProfileTabsLayout() {
  const { ownerId } = useLocalSearchParams<{ ownerId?: string | string[] }>();
  const normalizedOwnerId = Array.isArray(ownerId)
    ? (ownerId[0] ?? '')
    : (ownerId ?? '');
  const numericOwnerId = Number(normalizedOwnerId);

  return (
    <ProfileContext.Provider value={normalizedOwnerId}>
      <Tabs
        screenOptions={{
          header: () => <ProfileHeader ownerId={numericOwnerId} />,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: colors.purple,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarLabelStyle: styles.tabLabel,
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Profile Home',
            tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="stats"
          options={{
            title: 'Profile Stats',
            tabBarIcon: ({ color, size }) => (
              <BarChart3 color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Profile Settings',
            tabBarIcon: ({ color, size }) => (
              <Settings color={color} size={size} />
            ),
          }}
        />
      </Tabs>
    </ProfileContext.Provider>
  );
}

const styles = StyleSheet.create({
  headerSafe: {
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  header: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.bg,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 4,
  },
  backText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  identity: {
    flex: 1,
  },
  ownerName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  ownerPhone: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  tierBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(234, 179, 8, 0.16)',
    borderWidth: 1,
    borderColor: colors.gold,
  },
  tierBadgeMuted: {
    backgroundColor: 'rgba(158, 152, 179, 0.12)',
    borderColor: colors.border,
  },
  tierBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.gold,
  },
  tierBadgeTextMuted: {
    color: colors.textSecondary,
  },
  tabBar: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    height: 62,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
