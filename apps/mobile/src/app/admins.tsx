import { Redirect, router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { StackScreen } from '@/components/stack-screen';
import { AdminDashboard } from '@/features/admin/admin-dashboard';
import { useIsAdmin } from '@/features/admin/dashboard';
import { colors, fonts } from '@/lib/theme';

export default function AdminsScreen() {
  const { data: isAdmin, isError, isFetching, refetch } = useIsAdmin();
  // For everyone else this address doesn't exist.
  if (isAdmin === false) return <Redirect href="/" />;

  // Opened from its own address, there is no screen to go back to.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <StackScreen isWide onBack={goBack}>
      <Text role="heading" aria-level={1} style={styles.title}>
        Panel de administración
      </Text>
      {isAdmin ? (
        <AdminDashboard />
      ) : isError ? (
        <>
          <FormMessage text="No pude abrir el panel. Fijate la conexión y probá de nuevo." />
          <Button label="Reintentar" variant="secondary" isLoading={isFetching} onPress={refetch} />
        </>
      ) : (
        <ActivityIndicator color={colors.cherry} />
      )}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, color: colors.wine },
});
