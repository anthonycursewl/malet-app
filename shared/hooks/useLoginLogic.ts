import { appAlert } from '@/shared/services/alerts/appAlert';
import { useGoogleAuth } from "@/shared/hooks/useGoogleAuth";
import { BiometricService } from "@/shared/services/auth/biometric.service";
import { useAuthStore } from "@/shared/stores/useAuthStore";
import { router } from "expo-router";
import { useEffect, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";


const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const useLoginLogic = () => {
  const { t } = useTranslation('auth');
  const [credentials, setCredentials] = useState<{ email: string; password: string }>({
    email: '',
    password: '',
  });
  const [validationErrors, setValidationErrors] = useState<{ email?: string; password?: string }>({});

  const { login, loading, setError, verifySession, loginWithBiometrics, error } = useAuthStore();
  const { signInWithGoogle, request } = useGoogleAuth();
  const [showBiometric, setShowBiometric] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      const isValid = await verifySession();
      if (isValid) {
        router.replace('/dashboard/dashboard');
        return;
      }

      const canShow = await BiometricService.isSupported() && await BiometricService.hasStoredToken();
      setShowBiometric(canShow);
    };

    checkAuth();

    return () => {
      setError(null);
    };
  }, [setError, verifySession]);

  useEffect(() => {
    if (error) {
      appAlert.alert(t('login.errorTitle'), error);
    }
  }, [error, t])

  const validate = useCallback((): boolean => {
    const errors: { email?: string; password?: string } = {};
    const email = credentials.email.trim();

    if (!email) {
      errors.email = t('validation.emailRequired');
    } else if (!EMAIL_PATTERN.test(email)) {
      errors.email = t('validation.emailInvalid');
    }

    if (!credentials.password) {
      errors.password = t('validation.passwordRequired');
    } else if (credentials.password.length < 6) {
      errors.password = t('validation.passwordMin', { count: 6 });
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }, [credentials.email, credentials.password, t]);

  const handleSubmit = async () => {
    if (!validate()) {
      return;
    }

    const r = await login(credentials);
    if (r) {
      router.replace('/dashboard/dashboard');
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const success = await signInWithGoogle();
      if (success) {
        router.replace('/dashboard/dashboard');
      }
    } catch (error) {
      console.error('--- Google Login Error:', error);
    }
  };

  const handleBiometricLogin = async () => {
    const success = await loginWithBiometrics();
    if (success) {
      router.replace('/dashboard/dashboard');
    }
  };

  const handleEmailChange = (text: string) => {
    setCredentials(prev => ({ ...prev, email: text }));
  };

  const handlePasswordChange = (text: string) => {
    setCredentials(prev => ({ ...prev, password: text }));
  };

  return {
    credentials,
    validationErrors,
    loading,
    showBiometric,
    request,
    handleSubmit,
    handleGoogleLogin,
    handleBiometricLogin,
    handleEmailChange,
    handlePasswordChange,
  };
};
