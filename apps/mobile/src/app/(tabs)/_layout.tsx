import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function tabIcon(name: IconName, focusedName: IconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return (
      <Ionicons
        name={focused ? focusedName : name}
        size={24}
        color={focused ? colors.cherry : colors.wine}
      />
    );
  };
}

// Icon and label don't fit in the default height with the brand font.
const TAB_BAR_HEIGHT = 60;

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.blush },
        tabBarActiveTintColor: colors.cherry,
        tabBarInactiveTintColor: colors.wine,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontFamily: fonts.bodyStrong, fontSize: 12 },
        tabBarStyle: {
          height: TAB_BAR_HEIGHT + bottom,
          backgroundColor: colors.white,
          borderTopColor: colors.pink,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Placard', tabBarIcon: tabIcon('shirt-outline', 'shirt') }}
      />
      <Tabs.Screen
        name="outfits"
        options={{ title: 'Outfits', tabBarIcon: tabIcon('sparkles-outline', 'sparkles') }}
      />
      <Tabs.Screen
        name="nearby"
        options={{ title: 'Cerca', tabBarIcon: tabIcon('location-outline', 'location') }}
      />
      <Tabs.Screen
        name="summary"
        options={{ title: 'Resumen', tabBarIcon: tabIcon('stats-chart-outline', 'stats-chart') }}
      />
    </Tabs>
  );
}
