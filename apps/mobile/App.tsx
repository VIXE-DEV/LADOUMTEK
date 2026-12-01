import { StatusBar } from 'expo-status-bar';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {
  AccountRole,
  PublicPost,
  PublicPostStatus,
  RegisterAccountInput,
  SessionInfo,
  SessionType,
} from '@ladoumtek/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from './src/api-error';
import { apiRequest } from './src/api';

const TOKEN_KEY = 'ladoumtek.session-token';
const MOBILE_LOCK_MS = 10 * 60 * 1000;

type Screen = 'login' | 'register' | 'verify' | 'feed';

const EMPTY_REGISTRATION: RegisterAccountInput = {
  username: '',
  password: '',
  name: '',
  firstNames: '',
  address: '',
  phone: '',
  email: '',
  professionalSituation: '',
  breederStatus: 'NON_BREEDER',
};

const ADMIN_ROLES: AccountRole[] = [
  'ADMIN_TECHNICAL',
  'ADMIN_LEVEL_1',
  'ADMIN_LEVEL_2',
  'ADMIN_LEVEL_3',
];

function Field({
  label,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType = 'default',
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoCapitalize="none"
        keyboardType={keyboardType}
        maxLength={maxLength}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, secondary && styles.secondaryButton]}
    >
      <Text
        style={[styles.buttonText, secondary && styles.secondaryButtonText]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('login');
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [sessionType, setSessionType] = useState<SessionType>('GENERIC');
  const [verificationCode, setVerificationCode] = useState('');
  const [registration, setRegistration] =
    useState<RegisterAccountInput>(EMPTY_REGISTRATION);
  const [posts, setPosts] = useState<PublicPost[]>([]);
  const [pendingPosts, setPendingPosts] = useState<PublicPost[]>([]);
  const [postText, setPostText] = useState('');
  const lastActivity = useRef(Date.now());
  const [activityVersion, setActivityVersion] = useState(0);

  const refreshSession = useCallback(async (sessionToken: string) => {
    const response = await apiRequest<{ session: SessionInfo }>(
      '/auth/session',
      sessionToken,
    );
    setSession(response.session);
    setScreen('feed');
    setError(null);
    return response.session;
  }, []);

  useEffect(() => {
    let mounted = true;
    void SecureStore.getItemAsync(TOKEN_KEY)
      .then(async (storedToken) => {
        if (!mounted) {
          return;
        }
        if (storedToken) {
          setToken(storedToken);
          setLocked(true);
          setScreen('feed');
        }
      })
      .catch((storageError: unknown) => {
        if (mounted) {
          setError(
            storageError instanceof Error
              ? storageError.message
              : 'Le stockage sécurisé est indisponible.',
          );
        }
      })
      .finally(() => {
        if (mounted) {
          setBooting(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!token || locked) {
      return;
    }
    const timer = setTimeout(() => setLocked(true), MOBILE_LOCK_MS);
    return () => clearTimeout(timer);
  }, [activityVersion, locked, token]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (
        state === 'active' &&
        token &&
        Date.now() - lastActivity.current >= MOBILE_LOCK_MS
      ) {
        setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [token]);

  const loadFeed = useCallback(async () => {
    if (!token || locked) {
      return;
    }
    try {
      const feed = await apiRequest<PublicPost[]>('/feed', token);
      setPosts(feed);
      const isModerator =
        session?.type === 'ADMINISTRATOR' &&
        session.account?.roles.some((role) => ADMIN_ROLES.includes(role));
      setPendingPosts(
        isModerator
          ? await apiRequest<PublicPost[]>('/feed/moderation/pending', token)
          : [],
      );
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        await clearLocalSession();
        return;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Le fil n’a pas pu être chargé.',
      );
    }
  }, [locked, session, token]);

  useEffect(() => {
    if (screen === 'feed' && token && !locked) {
      void loadFeed();
    }
  }, [loadFeed, locked, screen, token]);

  async function clearLocalSession() {
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch (storageError) {
      setError(
        storageError instanceof Error
          ? `La session reste verrouillée, mais le jeton n’a pas pu être effacé du stockage sécurisé : ${storageError.message}`
          : 'La session reste verrouillée, mais le jeton n’a pas pu être effacé du stockage sécurisé.',
      );
      setLocked(Boolean(token));
      return;
    }
    setToken(null);
    setSession(null);
    setLocked(false);
    setScreen('login');
  }

  function recordActivity() {
    if (locked || !token) {
      return;
    }
    lastActivity.current = Date.now();
    setActivityVersion((version) => version + 1);
  }

  async function unlock() {
    setError(null);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Déverrouiller LADOUMTEK',
        cancelLabel: 'Annuler',
        disableDeviceFallback: false,
      });
      if (!result.success) {
        setError('Déverrouillage annulé. La session reste verrouillée.');
        return;
      }
      if (!token) {
        await clearLocalSession();
        return;
      }
      try {
        await refreshSession(token);
      } catch (requestError) {
        if (requestError instanceof ApiError && requestError.status === 401) {
          await clearLocalSession();
          setError('La session a expiré. Reconnectez-vous.');
          return;
        }
        throw requestError;
      }
      lastActivity.current = Date.now();
      setActivityVersion((version) => version + 1);
      setLocked(false);
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : 'Le déverrouillage a échoué.',
      );
    }
  }

  async function createSession(path: string, body?: object) {
    setError(null);
    setMessage(null);
    try {
      const response = await apiRequest<{
        sessionToken: string;
        session: SessionInfo;
      }>(path, undefined, {
        method: 'POST',
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      await SecureStore.setItemAsync(TOKEN_KEY, response.sessionToken);
      setToken(response.sessionToken);
      setSession(response.session);
      setScreen('feed');
      setLocked(false);
      lastActivity.current = Date.now();
      setActivityVersion((version) => version + 1);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La session n’a pas pu être créée.',
      );
    }
  }

  async function login() {
    await createSession('/auth/sessions/mobile', {
      username,
      password,
      sessionType,
    });
  }

  async function register() {
    setError(null);
    setMessage(null);
    try {
      const result = await apiRequest<{ message: string }>(
        '/auth/accounts',
        undefined,
        { method: 'POST', body: JSON.stringify(registration) },
      );
      setUsername(registration.username);
      setMessage(result.message);
      setScreen('verify');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La création du compte a échoué.',
      );
    }
  }

  async function verifyEmail() {
    setError(null);
    setMessage(null);
    try {
      const result = await apiRequest<{ message: string }>(
        '/auth/email-verification',
        undefined,
        {
          method: 'POST',
          body: JSON.stringify({ username, code: verificationCode }),
        },
      );
      setMessage(result.message);
      setScreen('login');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La vérification a échoué.',
      );
    }
  }

  async function logout() {
    const currentToken = token;
    setError(null);
    try {
      if (currentToken) {
        await apiRequest<void>('/auth/session', currentToken, {
          method: 'DELETE',
        });
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? `Déconnexion locale effectuée; révocation serveur impossible : ${requestError.message}`
          : 'Déconnexion locale effectuée; révocation serveur impossible.',
      );
    } finally {
      await clearLocalSession();
    }
  }

  async function submitPost() {
    setError(null);
    setMessage(null);
    try {
      await apiRequest('/feed/posts', token ?? undefined, {
        method: 'POST',
        body: JSON.stringify({ content: postText }),
      });
      setPostText('');
      setMessage('Votre proposition sera visible après modération.');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La publication a échoué.',
      );
    }
  }

  async function moderatePost(id: string, status: PublicPostStatus) {
    setError(null);
    try {
      await apiRequest(`/feed/moderation/${id}`, token ?? undefined, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadFeed();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La modération a échoué.',
      );
    }
  }

  function updateRegistration<K extends keyof RegisterAccountInput>(
    key: K,
    value: RegisterAccountInput[K],
  ) {
    setRegistration((current) => ({ ...current, [key]: value }));
  }

  if (booting) {
    return (
      <View style={styles.container}>
        <Text>Chargement de la session sécurisée…</Text>
      </View>
    );
  }

  if (locked && token) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>LADOUMTEK verrouillé</Text>
        <Text>
          Déverrouillez avec la sécurité configurée sur votre téléphone.
        </Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <ActionButton label="Déverrouiller" onPress={() => void unlock()} />
        <ActionButton
          label="Se déconnecter"
          onPress={() => void logout()}
          secondary
        />
        <StatusBar style="auto" />
      </View>
    );
  }

  return (
    <View style={styles.container} onTouchStart={recordActivity}>
      <StatusBar style="auto" />
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {message && (
        <Text accessibilityRole="status" style={styles.success}>
          {message}
        </Text>
      )}

      {screen === 'login' && (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>LADOUMTEK</Text>
          <Text style={styles.subtitle}>Connexion</Text>
          <Field
            label="Nom d’utilisateur"
            value={username}
            onChangeText={setUsername}
          />
          <Field
            label="Mot de passe à 6 chiffres"
            value={password}
            onChangeText={setPassword}
            keyboardType="numeric"
            maxLength={6}
            secureTextEntry
          />
          <Text style={styles.label}>Profil de session</Text>
          <View style={styles.row}>
            <ActionButton
              label={sessionType === 'GENERIC' ? '✓ Générique' : 'Générique'}
              onPress={() => setSessionType('GENERIC')}
              secondary={sessionType !== 'GENERIC'}
            />
            <ActionButton
              label={
                sessionType === 'ADMINISTRATOR'
                  ? '✓ Administrateur'
                  : 'Administrateur'
              }
              onPress={() => setSessionType('ADMINISTRATOR')}
              secondary={sessionType !== 'ADMINISTRATOR'}
            />
            <ActionButton
              label={sessionType === 'SUBSCRIBER' ? '✓ Abonné' : 'Abonné'}
              onPress={() => setSessionType('SUBSCRIBER')}
              secondary={sessionType !== 'SUBSCRIBER'}
            />
          </View>
          <ActionButton label="Se connecter" onPress={() => void login()} />
          <ActionButton
            label="Continuer comme visiteur"
            onPress={() => void createSession('/auth/guest-sessions/mobile')}
            secondary
          />
          <ActionButton
            label="Créer un compte"
            onPress={() => setScreen('register')}
            secondary
          />
          <ActionButton
            label="Vérifier mon email"
            onPress={() => setScreen('verify')}
            secondary
          />
        </ScrollView>
      )}

      {screen === 'register' && (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Créer un compte</Text>
          <Field
            label="Nom d’utilisateur"
            value={registration.username}
            onChangeText={(value) => updateRegistration('username', value)}
            maxLength={32}
          />
          <Field
            label="Mot de passe à 6 chiffres"
            value={registration.password}
            onChangeText={(value) => updateRegistration('password', value)}
            keyboardType="numeric"
            maxLength={6}
            secureTextEntry
          />
          <Field
            label="Nom"
            value={registration.name}
            onChangeText={(value) => updateRegistration('name', value)}
            maxLength={120}
          />
          <Field
            label="Prénom(s)"
            value={registration.firstNames}
            onChangeText={(value) => updateRegistration('firstNames', value)}
            maxLength={160}
          />
          <Field
            label="Adresse"
            value={registration.address}
            onChangeText={(value) => updateRegistration('address', value)}
            maxLength={500}
          />
          <Field
            label="Téléphone"
            value={registration.phone}
            onChangeText={(value) => updateRegistration('phone', value)}
            keyboardType="phone-pad"
            maxLength={32}
          />
          <Field
            label="Email"
            value={registration.email}
            onChangeText={(value) => updateRegistration('email', value)}
            keyboardType="email-address"
            maxLength={254}
          />
          <Field
            label="Situation professionnelle"
            value={registration.professionalSituation}
            onChangeText={(value) =>
              updateRegistration('professionalSituation', value)
            }
            maxLength={120}
          />
          <Text style={styles.label}>Statut éleveur</Text>
          <View style={styles.row}>
            {(
              [
                ['NON_BREEDER', 'Non éleveur'],
                ['PROFESSIONAL', 'Professionnel'],
                ['AMATEUR', 'Amateur'],
              ] as const
            ).map(([value, label]) => (
              <ActionButton
                key={value}
                label={label}
                onPress={() => updateRegistration('breederStatus', value)}
                secondary={registration.breederStatus !== value}
              />
            ))}
          </View>
          <ActionButton
            label="Créer le compte"
            onPress={() => void register()}
          />
          <ActionButton
            label="Retour à la connexion"
            onPress={() => setScreen('login')}
            secondary
          />
        </ScrollView>
      )}

      {screen === 'verify' && (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Vérifier l’email</Text>
          <Field
            label="Nom d’utilisateur"
            value={username}
            onChangeText={setUsername}
          />
          <Field
            label="Code à 6 chiffres"
            value={verificationCode}
            onChangeText={setVerificationCode}
            keyboardType="numeric"
            maxLength={6}
          />
          <ActionButton label="Vérifier" onPress={() => void verifyEmail()} />
          <ActionButton
            label="Renvoyer le code"
            onPress={() => {
              setError(null);
              void apiRequest<{ message: string }>(
                '/auth/email-verification/resend',
                undefined,
                { method: 'POST', body: JSON.stringify({ username }) },
              )
                .then((result) => setMessage(result.message))
                .catch((requestError: unknown) =>
                  setError(
                    requestError instanceof Error
                      ? requestError.message
                      : 'Le renvoi du code a échoué.',
                  ),
                );
            }}
            secondary
          />
          <ActionButton
            label="Retour à la connexion"
            onPress={() => setScreen('login')}
            secondary
          />
        </ScrollView>
      )}

      {screen === 'feed' && (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Fil public</Text>
          <Text style={styles.subtitle}>
            {session?.account
              ? `${session.account.username} · session ${session.type.toLowerCase()}`
              : 'Session visiteur'}
          </Text>
          {session?.account?.roles.includes('USER_GENERIC') && (
            <>
              <Field
                label="Proposer un contenu (modéré avant publication)"
                value={postText}
                onChangeText={setPostText}
              />
              <ActionButton
                label="Envoyer à la modération"
                onPress={() => void submitPost()}
              />
            </>
          )}
          {pendingPosts.map((post) => (
            <View key={post.id} style={styles.pendingPost}>
              <Text style={styles.postText}>{post.content}</Text>
              <Text style={styles.smallText}>
                Proposé par {post.author.username}
              </Text>
              <View style={styles.row}>
                <ActionButton
                  label="Publier"
                  onPress={() => void moderatePost(post.id, 'PUBLISHED')}
                />
                <ActionButton
                  label="Rejeter"
                  onPress={() => void moderatePost(post.id, 'REJECTED')}
                  secondary
                />
              </View>
            </View>
          ))}
          {posts.map((post) => (
            <View key={post.id} style={styles.post}>
              <Text style={styles.postText}>{post.content}</Text>
              <Text style={styles.smallText}>{post.author.username}</Text>
            </View>
          ))}
          {posts.length === 0 && (
            <Text>Aucune publication pour le moment.</Text>
          )}
          <ActionButton
            label="Actualiser le fil"
            onPress={() => void loadFeed()}
            secondary
          />
          {session?.account && (
            <Text style={styles.smallText}>
              Profil : {session.account.name} {session.account.firstNames}
            </Text>
          )}
          <ActionButton
            label="Déconnexion"
            onPress={() => void logout()}
            secondary
          />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7f2',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 14,
    padding: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#315b37',
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1d2b20',
  },
  field: {
    gap: 5,
  },
  label: {
    color: '#26392a',
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#b8c5b8',
    borderRadius: 8,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  button: {
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#315b37',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#315b37',
    backgroundColor: 'transparent',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
  },
  secondaryButtonText: {
    color: '#315b37',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  error: {
    color: '#9b1c1c',
    backgroundColor: '#fee2e2',
    padding: 12,
    margin: 20,
    borderRadius: 8,
  },
  success: {
    color: '#14532d',
    backgroundColor: '#dcfce7',
    padding: 12,
    margin: 20,
    borderRadius: 8,
  },
  post: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dce8d9',
    borderRadius: 10,
    padding: 16,
    gap: 8,
  },
  pendingPost: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 10,
    padding: 16,
    gap: 8,
  },
  postText: {
    color: '#1d2b20',
    fontSize: 16,
  },
  smallText: {
    color: '#647067',
    fontSize: 12,
  },
});
