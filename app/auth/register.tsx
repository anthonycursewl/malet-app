import Button from "@/components/Button/Button";
import { InputField } from "@/components/AddWallet/InputField";
import TextMalet from "@/components/TextMalet/TextMalet";
import { UserPrimitives } from "@/shared/entities/User";
import { useAuthStore } from "@/shared/stores/useAuthStore";
import IconAt from "@/svgs/dashboard/IconAt";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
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
  confirmPassword: string
): FieldErrors {
  const errors: FieldErrors = {};
  const name = data.name.trim();
  const username = data.username.trim();
  const email = data.email.trim();
  const password = data.password.trim();
  const confirmation = confirmPassword.trim();

  if (!name) errors.name = 'Escribe tu nombre.';
  if (!username) errors.username = 'Elige un nombre de usuario.';

  if (!email) errors.email = 'Escribe tu correo electrónico.';
  else if (!EMAIL_PATTERN.test(email))
    errors.email = 'Escribe un correo válido (ej: tucorreo@ejemplo.com).';

  if (!password) errors.password = 'Crea una contraseña.';
  else {
    const missing: string[] = [];
    if (password.length < 8) missing.push('mínimo 8 caracteres');
    if (!/[A-Z]/.test(password)) missing.push('una mayúscula');
    if (!/[a-z]/.test(password)) missing.push('una minúscula');
    if (!/\d/.test(password)) missing.push('un número');
    if (missing.length > 0)
      errors.password = `La contraseña debe incluir ${missing.join(', ')}.`;
  }

  if (!confirmation) errors.confirmPassword = 'Confirma tu contraseña.';
  else if (confirmation !== password)
    errors.confirmPassword = 'Las contraseñas no coinciden.';

  return errors;
}

export default function Register() {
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

    const stepErrors = validateRegistration(userData, confirmPassword);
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
      Alert.alert('Malet | Error', error);
    }
  }, [error]);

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
    const validation = validateRegistration(userData, confirmPassword);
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
      Alert.alert('Malet | Éxito', `¡Te has registrado correctamente ${dataTrimmed.name}, Inicia sesión!`);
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
            <TextMalet style={styles.title}>Crear cuenta</TextMalet>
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
                  label="Nombres"
                  placeholder="Tu nombre completo..."
                  value={userData.name}
                  onChangeText={(text) => handleInputChange('name', text)}
                  error={errors.name}
                />
                <InputField
                  label="Nombre de Usuario"
                  placeholder="Elige un @username..."
                  value={userData.username}
                  onChangeText={(text) => handleInputChange('username', text.toLowerCase().trim())}
                  error={errors.username}
                />
              </View>
            )}

            {step === 2 && (
              <InputField
                label="Correo Electrónico"
                placeholder="tucorreo@ejemplo.com"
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
                  label="Contraseña"
                  placeholder="Crea una contraseña segura"
                  value={userData.password}
                  onChangeText={(text) => handleInputChange('password', text)}
                  secureTextEntry
                  autoCapitalize="none"
                  error={errors.password}
                />
                <InputField
                  label="Confirmar contraseña"
                  placeholder="Repite tu contraseña"
                  value={confirmPassword}
                  onChangeText={handleConfirmChange}
                  secureTextEntry
                  autoCapitalize="none"
                  error={errors.confirmPassword}
                />
                <TextMalet style={styles.passwordHint}>
                  Mínimo 8 caracteres con una mayúscula, una minúscula y un número.
                </TextMalet>
              </View>
            )}
          </View>

          <View style={styles.buttons}>
            {loading ? (
              <ActivityIndicator size="small" color="#007AFF" />
            ) : (
              <Button
                text={step === 3 ? 'Registrarse' : 'Siguiente'}
                onPress={step === 3 ? handleSubmit : handleNext}
              />
            )}

            {step > 1 && !loading && (
              <Button
                text="Volver atrás"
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
