import { Redirect } from 'expo-router';

/** App Link `https://malet.app/register` → registro existente. */
export default function RegisterRedirect() {
    return <Redirect href="/auth/register" />;
}
