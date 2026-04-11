import { Redirect } from 'expo-router';
import { useAuth } from '@/hooks/use-auth';

export default function Index() {
  const { isLoggedIn } = useAuth();

  if (isLoggedIn) {
    return <Redirect href={'/(tabs)' as any} />;
  }

  return <Redirect href={'/auth/login' as any} />;
}