import { appAlert } from '@/shared/services/alerts/appAlert';
import Button from "@/components/Button/Button";
import {
  InputField } from "@/components/AddWallet/InputField";
import TextMalet from "@/components/TextMalet/TextMalet";
import { UserPrimitives } from "@/shared/entities/User";
import { formatList } from "@/shared/i18n/format";
import { useAuthStore } from "@/shared/stores/useAuthStore";
import IconAt from "@/svgs/dashboard/IconAt";
import { router } from "expo-router";
import type { TFunction } from 'i18next';
import { useEffect,
  useState } from "react";
import { useTranslation } from 'react-i18next';
import { ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View
} from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";

type RegisterPayload = Pick<UserPrimitives, 'name' | 'username' | 'email' | 'password'>;

type FieldErrors = Partial<
  Record<'name' | 'username' | 'email' | 'password' | 'confirmPassword', string>
>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Campos que se validan en cada paso del registro. */
const STEP_FIELDS: Record<number, (keyof FieldErrors)[]> = {
  1: ['name', 'username'],
  2: ['email'],
  3: ['password', 'confirmPassword'],
};

/** Reglas de registro validadas en el cliente antes de enviar al backend. */
function validateRegistration(
  data: RegisterPayload,
  confirmPassword: string,
  t: TFunction<'auth'>
): FieldErrors {
  const errors: FieldErrors = {};
  const name = data.name.trim();
  const username = data.username.trim();
  const email = data.email.trim();
  const password = data.password.trim();
  const confirmation = confirmPassword.trim();

  if (!name) errors.name = t('register.validation.nameRequired');
  if (!username) errors.username = t('register.validation.usernameRequired');

  if (!email) errors.email = t('register.validation.emailRequired');
  else if (!EMAIL_PATTERN.test(email))
    errors.email = t('register.validation.emailInvalid');

  if (!password) errors.password = t('register.validation.passwordRequired');
  else {
    const missing: string[] = [];
    if (password.length < 8)
      missing.push(t('register.validation.passwordTooShort'));
    if (!/[A-Z]/.test(password))
      missing.push(t('register.validation.passwordUppercase'));
    if (!/[a-z]/.test(password))
      missing.push(t('register.validation.passwordLowercase'));
    if (!/\d/.test(password))
      missing.push(t('register.validation.passwordNumber'));
    if (missing.length > 0)
      errors.password = t('register.validation.passwordMissing', {
        requirements: formatList(missing),
      });
  }

  if (!confirmation)
    errors.confirmPassword = t('register.validation.confirmRequired');
  else if (confirmation !== password)
    errors.confirmPassword = t('register.validation.passwordMismatch');

  return errors;
}

export default function Register() {
  const { t } = useTranslation('auth');
  const [step, setStep] = useState(1);
  const [userData, setUserData] = useState<RegisterPayload>({
    name: '',
    username: '',
    email: '',
    password: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const register = useAuthStore(s => s.register);
  const loading = useAuthStore(s => s.loading);
  const error = useAuthStore(s => s.error);

  const handleNext = () => {
    if (step >= 3) return;

    const stepErrors = validateRegistration(userData, confirmPassword, t);
    const visibleErrors = STEP_FIELDS[step].reduce<FieldErrors>((acc, field) => {
      if (stepErrors[field]) acc[field] = stepErrors[field];
      return acc;
    }, {});

    if (Object.keys(visibleErrors).length > 0) {
      setErrors(visibleErrors);
      return;
    }

    setErrors({});
    setStep(step + 1);
  };

  useEffect(() => {
    if (error) {
      appAlert.alert(t('login.errorTitle'), error);
    }
  }, [error, t]);

  const handlePrevious = () => {
    if (step > 1) {
      setErrors({});
      setStep(step - 1);
    }
  };

  const handleInputChange = (field: keyof RegisterPayload, value: string) => {
    setUserData(prev => ({
      ...prev,
      [field]: value
    }));
    setErrors(prev => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleConfirmChange = (value: string) => {
    setConfirmPassword(value);
    setErrors(prev => {
      if (!prev.confirmPassword) return prev;
      const next = { ...prev };
      delete next.confirmPassword;
      return next;
    });
  };

  const handleSubmit = async () => {
    const validation = validateRegistration(userData, confirmPassword, t);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      // Lleva al usuario al primer paso con un campo inválido.
      const firstInvalidStep = [1, 2, 3].find((s) =>
        STEP_FIELDS[s].some((field) => !!validation[field])
      );
      if (firstInvalidStep) setStep(firstInvalidStep);
      return;
    }

    const dataTrimmed = {
      name: userData.name.trim(),
      username: userData.username.trim(),
      email: userData.email.trim(),
      password: userData.password.trim(),
    }

    const r = await register(dataTrimmed);
    if (r) {
      appAlert.alert(
        t('register.successTitle'),
        t('register.successMessage', { name: dataTrimmed.name })
      );
      setUserData({
        name: '',
        username: '',
        email: '',
        password: '',
      });
      setConfirmPassword('');
      setErrors({});
      setStep(1);
      router.replace('/');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <IconAt style={styles.logo} />
            <TextMalet style={styles.title}>{t('register.title')}</TextMalet>
          </View>

          <View style={styles.steps}>
            {[1, 2, 3].map((s) => (
              <View
                key={s}
                style={[styles.dot, step === s && styles.dotActive]}
              />
            ))}
          </View>

          <View style={styles.form}>
            {step === 1 && (
              <View style={{ gap: 16 }}>
                <InputField
                  label={t('register.fields.name.label')}
                  placeholder={t('register.fields.name.placeholder')}
                  value={userData.name}
                  onChangeText={(text) => handleInputChange('name', text)}
                  error={errors.name}
                />
                <InputField
                  label={t('register.fields.username.label')}
                  placeholder={t('register.fields.username.placeholder')}
                  value={userData.username}
                  onChangeText={(text) => handleInputChange('username', text.toLowerCase().trim())}
                  error={errors.username}
                />
              </View>
            )}

            {step === 2 && (
              <InputField
                label={t('register.fields.email.label')}
                placeholder={t('register.fields.email.placeholder')}
                value={userData.email}
                onChangeText={(text) => handleInputChange('email', text)}
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email}
              />
            )}

            {step === 3 && (
              <View style={{ gap: 16 }}>
                <InputField
                  label={t('register.fields.password.label')}
                  placeholder={t('register.fields.password.placeholder')}
                  value={userData.password}
                  onChangeText={(text) => handleInputChange('password', text)}
                  secureTextEntry
                  autoCapitalize="none"
                  error={errors.password}
                />
                <InputField
                  label={t('register.fields.confirmPassword.label')}
                  placeholder={t('register.fields.confirmPassword.placeholder')}
                  value={confirmPassword}
                  onChangeText={handleConfirmChange}
                  secureTextEntry
                  autoCapitalize="none"
                  error={errors.confirmPassword}
                />
                <TextMalet style={styles.passwordHint}>
                  {t('register.passwordHint')}
                </TextMalet>
              </View>
            )}
          </View>

          <View style={styles.buttons}>
            {loading ? (
              <ActivityIndicator size="small" color="#007AFF" />
            ) : (
              <Button
                text={step === 3 ? t('register.submit') : t('common:actions.next')}
                onPress={step === 3 ? handleSubmit : handleNext}
              />
            )}

            {step > 1 && !loading && (
              <Button
                text={t('common:actions.previous')}
                onPress={handlePrevious}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    width: 48,
    height: 48,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  steps: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 32,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e5e7eb',
  },
  dotActive: {
    backgroundColor: '#1a1a1a',
    width: 24,
  },
  form: {
    gap: 16,
    marginBottom: 32,
  },
  buttons: {
    gap: 12,
  },
  passwordHint: {
    fontSize: 12,
    lineHeight: 17,
    color: '#6b7280',
  },
});
