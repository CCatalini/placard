import { Redirect } from 'expo-router';

/** Old or mistyped addresses open the app instead of an error page. */
export default function NotFoundScreen() {
  return <Redirect href="/" />;
}
