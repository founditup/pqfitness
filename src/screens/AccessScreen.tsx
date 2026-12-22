import RoleArtwork from '../RoleArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowRight, BarChart3, Dumbbell, Eye, EyeOff, ShieldCheck, Users } from 'lucide-react-native';
import { getVerifiedAccess, getVerifiedPlatformAccess, supabase, type GymRole, type VerifiedAccess, type VerifiedPlatformAccess } from '../data/auth';
import { getAuthErrorFeedback, type AuthOperation } from '../data/authErrors';
import { FITNESS_THEMES, useFitnessTheme, type FitnessThemeKey } from '../themes';

type Props = {
  onDemo?: () => void;
  onAuthenticated: (access: VerifiedAccess) => void;
  onSuperAdmin?: (access: VerifiedPlatformAccess) => void;
};

type Mode = 'signIn' | 'signUp';
type RoleInfo = { role: GymRole; title: string; summary: string; icon: typeof Dumbbell };

const ROLES: RoleInfo[] = [
  { role: 'member', title: 'Member', summary: 'Train, track, progress', icon: Dumbbell },
  { role: 'trainer', title: 'Trainer', summary: 'Coach your athletes', icon: Users },
  { role: 'owner', title: 'Gym owner', summary: 'Run your club', icon: BarChart3 },
];

const authCallbackUrl = (recovery = false) => {
  const base = Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.origin}/auth/callback`
    : 'pqfit://auth/callback';
  return recovery ? `${base}?type=recovery` : base;
};

export default function AccessScreen({ onAuthenticated, onSuperAdmin, onDemo }: Props) {
  const { theme, themeKey, setThemeKey } = useFitnessTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [role, setRole] = useState<GymRole>('member');
  const [mode, setMode] = useState<Mode>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const signupInFlight = useRef(false);
  const [emailRetryAt, setEmailRetryAt] = useState(0);
  const [signInRetryAt, setSignInRetryAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const emailRetrySeconds = Math.max(0, Math.ceil((emailRetryAt - now) / 1000));
  const signInRetrySeconds = Math.max(0, Math.ceil((signInRetryAt - now) / 1000));
  const [successMessage, setSuccessMessage] = useState('');
  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem('pqfit:auth-email-retry-at').then(value => {
      const saved = Number(value);
      if (mounted && Number.isFinite(saved) && saved > Date.now()) setEmailRetryAt(current => Math.max(current, saved));
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (Math.max(emailRetryAt, signInRetryAt) <= Date.now()) return;
    const timer = setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);
      if (currentTime >= Math.max(emailRetryAt, signInRetryAt)) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [emailRetryAt, signInRetryAt]);
  function emailCooldown(seconds: number) {
    const until = Date.now() + seconds * 1000;
    setNow(Date.now());
    setEmailRetryAt(until);
    void AsyncStorage.setItem('pqfit:auth-email-retry-at', String(until)).catch(() => {});
  }
  function authFailure(error: unknown, operation: AuthOperation) {
    const feedback = getAuthErrorFeedback(error, operation);
    setSuccessMessage('');
    setMessage(feedback.message);
    if (feedback.cooldownSeconds > 0) {
      if (operation === 'signIn') { setNow(Date.now()); setSignInRetryAt(Date.now() + feedback.cooldownSeconds * 1000); }
      else emailCooldown(feedback.cooldownSeconds);
    }
  }
  const [message, setMessage] = useState('');
  const [gymName, setGymName] = useState('');
  const [gymSlug, setGymSlug] = useState('');
  const [gymCity, setGymCity] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [roleReady, setRoleReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('pqfit:preferred-role').then(saved => {
      if (saved === 'member' || saved === 'trainer' || saved === 'owner') setRole(saved);
    }).catch(() => {}).finally(() => setRoleReady(true));
  }, []);

  function chooseRole(nextRole: GymRole) {
    setRole(nextRole);
    void AsyncStorage.setItem('pqfit:preferred-role', nextRole).catch(() => {});
  }

  async function handleAuthCallback(url: string): Promise<boolean> {
    if (!supabase) return false;
    const parsed = new URL(url);
    const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const code = parsed.searchParams.get('code');
    const accessToken = hash.get('access_token') || parsed.searchParams.get('access_token');
    const refreshToken = hash.get('refresh_token') || parsed.searchParams.get('refresh_token');
    const errorDescription = parsed.searchParams.get('error_description') || hash.get('error_description');
    if (errorDescription) { setMessage(decodeURIComponent(errorDescription)); return false; }
    if (!code && !(accessToken && refreshToken)) return false;
    try {
      const result = code
        ? await supabase.auth.exchangeCodeForSession(code)
        : await supabase.auth.setSession({ access_token: accessToken!, refresh_token: refreshToken! });
      if (result.error) throw result.error;
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.history.replaceState({}, '', '/');
      if (parsed.searchParams.get('type') === 'recovery' || hash.get('type') === 'recovery') {
        setRecovery(true);
        return true;
      }
    } catch (error) { setMessage(humanError(error)); return true; }
    return false;
  }

  useEffect(() => {
    if (!roleReady) return;
    let mounted = true;
    async function restore() {
      if (!supabase) { setChecking(false); return; }
      try {
        const initialUrl = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : await Linking.getInitialURL();
        if (initialUrl && await handleAuthCallback(initialUrl)) return;
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) return;
        const { data, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (data.user) {
          const admin = onSuperAdmin ? await getVerifiedPlatformAccess(data.user) : null;
          if (!mounted || signupInFlight.current) return;
          if (admin) onSuperAdmin?.(admin);
          else {
            const access = await getVerifiedAccess(data.user, role);
            if (!mounted || signupInFlight.current) return;
            if (access) onAuthenticated(access);
            else setPending(true);
          }
        }
      } catch (error) {
        if (mounted) setMessage(humanError(error));
      } finally {
        if (mounted) setChecking(false);
      }
    }
    void restore();
    return () => { mounted = false; };
    // Role is restored before the one-time auth check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleReady]);

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (!url.includes('auth/callback')) return;
      void handleAuthCallback(url).then((needsPassword) => {
        if (!needsPassword) void refreshMembership();
      });
    });
    return () => subscription.remove();
  }, [role]);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (signupInFlight.current) return;
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit() {
    if (busy || inFlight.current) return;
    if (mode === 'signUp' && emailRetryAt > Date.now()) return;
    if (mode === 'signIn' && signInRetryAt > Date.now()) return;
    setMessage('');
    setSuccessMessage('');
    if (!supabase) { setMessage('Sign-in is not configured. Check the app environment settings.'); return; }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) { setMessage('Enter a valid email address.'); return; }
    if (!password) { setMessage('Enter your password.'); return; }
    if (mode === 'signUp' && password.length < 8) { setMessage('Password must have at least 8 characters.'); return; }
    if (mode === 'signUp' && !name.trim()) { setMessage('Enter your name.'); return; }

    inFlight.current = true;
    signupInFlight.current = mode === 'signUp';
    setBusy(true);
    try {
      if (mode === 'signUp') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: authCallbackUrl() },
        });
        if (error) throw error;
        if (!data.user) throw new Error('Account creation could not be confirmed. Please try signing in.');
        // Signup must never route into a gym: sign in is an explicit next step.
        if (data.session) {
          const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
          if (signOutError) throw signOutError;
        }
        setPending(false);
        setRecovery(false);
        setEmail(cleanEmail);
        setPassword('');
        setPasswordVisible(false);
        setMode('signIn');
        setSuccessMessage(data.session
          ? 'Account created. Sign in with your email and password to continue.'
          : 'Signup request accepted. If confirmation is required, open the original email in your inbox before signing in. If you already have an account, sign in with your existing password.');
        if (!data.session) emailCooldown(60);
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) throw error;
      const admin = onSuperAdmin ? await getVerifiedPlatformAccess(data.user) : null;
      if (admin) onSuperAdmin?.(admin);
      else {
        const access = await getVerifiedAccess(data.user, role);
        if (access) onAuthenticated(access);
        else setPending(true);
      }
    } catch (error) {
      authFailure(error, mode);
    } finally {
      inFlight.current = false;
      signupInFlight.current = false;
      setBusy(false);
    }
  }

  async function refreshMembership() {
    if (!supabase || signupInFlight.current) return;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) { setPending(false); setMessage('Your session expired. Sign in again.'); return; }
      const admin = onSuperAdmin ? await getVerifiedPlatformAccess(data.user) : null;
      if (admin) onSuperAdmin?.(admin);
      else {
        const access = await getVerifiedAccess(data.user, role);
        if (access) onAuthenticated(access);
        else {
          setPending(true);
          setMessage('Set up your gym access to continue.');
        }
      }
    } catch (error) {
      setMessage(humanError(error));
    } finally {
      setBusy(false);
    }
  }

  async function createGym() {
    if (!supabase) return;
    if (gymName.trim().length < 2 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(gymSlug)) {
      setMessage('Enter a gym name and a lowercase URL name such as peak-performance.');
      return;
    }
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.rpc('create_my_gym', {
        p_name: gymName.trim(), p_slug: gymSlug, p_city: gymCity.trim() || undefined,
        p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
      });
      if (error) throw error;
      await refreshMembership();
    } catch (error) { setMessage(humanError(error)); }
    finally { setBusy(false); }
  }

  async function joinGym() {
    if (!supabase) return;
    if (inviteCode.trim().length < 8) { setMessage('Enter the invite code from your gym.'); return; }
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.rpc('accept_gym_invite', { p_code: inviteCode.trim() });
      if (error) throw error;
      await refreshMembership();
    } catch (error) { setMessage(humanError(error)); }
    finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    try { await supabase?.auth.signOut(); }
    finally { setPending(false); setRecovery(false); setMode('signIn'); setMessage(''); setBusy(false); setPassword(''); }
  }

  async function changePassword() {
    if (!supabase) return;
    if (newPassword.length < 8) { setMessage('Use a password with at least 8 characters.'); return; }
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setRecovery(false); setNewPassword('');
      setMessage('Password updated. Continue to your gym.');
      await refreshMembership();
    } catch (error) { setMessage(humanError(error)); }
    finally { setBusy(false); }
  }

  async function resetPassword() {
    if (busy || inFlight.current || emailRetryAt > Date.now()) return;
    if (!supabase) { setMessage('Live sign-in is not configured.'); return; }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) { setMessage('Enter your email first.'); return; }
    inFlight.current = true;
    setBusy(true); setMessage(''); setSuccessMessage('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: authCallbackUrl(true) });
      if (error) throw error;
      emailCooldown(60);
      setSuccessMessage('If this email has an account, a password reset was requested. Check your inbox and spam folder.');
    } catch (error) { authFailure(error, 'resetPassword'); }
    finally { inFlight.current = false; setBusy(false); }
  }

  const notice = role === 'owner'
    ? 'Create your gym to start your club.'
    : 'Enter the invite code from your gym to join your team.';
  const submitCooldown = mode === 'signUp' ? emailRetrySeconds : signInRetrySeconds;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={styles.topRow}>
            <View style={styles.brand}><Text style={styles.brandPQ}>PQ</Text><Text style={styles.brandFit}> FIT</Text></View>
            <Text style={styles.brandSub}>CONSISTENCY CLUB</Text>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.themeOptions} accessibilityLabel="Choose your theme">
            {(Object.keys(FITNESS_THEMES) as FitnessThemeKey[]).map(key => { const option = FITNESS_THEMES[key]; return <Pressable key={key} accessibilityRole="button" accessibilityLabel={option.name + ' theme'} accessibilityState={{selected: themeKey === key}} onPress={() => setThemeKey(key)} style={[styles.themeOption, {backgroundColor: option.background, borderColor: themeKey === key ? option.accent : theme.border}]}><View style={{width:12,height:12,borderRadius:6,backgroundColor:option.accent}}/><Text style={[styles.themeOptionText,{color:option.text}]}>{option.name}</Text></Pressable>; })}
          </View>
          <Text style={[styles.formTitle,{fontSize:30,lineHeight:36,marginBottom:8}]}>Show up daily.
Level up consistently.</Text><Text style={[styles.formIntro,{marginBottom:22}]}>Your training, your progress, your community.</Text><Text style={styles.sectionEyebrow}>Choose your role</Text>
          <View style={styles.roleRow}>
            {ROLES.map(({ role: itemRole, title, icon: Icon }) => {
              const selected = role === itemRole;
              return <Pressable key={itemRole} accessibilityLabel={title} accessibilityRole="button" disabled={busy} accessibilityState={{ selected }} onPress={() => chooseRole(itemRole)} style={[styles.roleCard, selected && styles.roleCardSelected]}>
                <View style={[styles.roleIcon, selected && styles.roleIconSelected]}><RoleArtwork role={itemRole} size={52}/></View>
                <Text style={[styles.roleTitle, selected && styles.roleTitleSelected]}>{title}</Text>
              </Pressable>;
            })}
          </View>

          <View style={styles.formCard}>
            {checking ? <View style={styles.loading}><ActivityIndicator color={theme.accent} /><Text style={styles.muted}>Checking your session…</Text></View> : recovery ? <>
              <View style={styles.stateIcon}><ShieldCheck size={27} color={theme.accent} /></View>
              <Text style={styles.formTitle}>Set a new password</Text>
              <Text style={styles.stateText}>Choose a password with at least 8 characters.</Text>
              <View style={styles.field}><Text style={styles.label}>New password</Text><TextInput editable={!busy} accessibilityLabel="New password" secureTextEntry value={newPassword} onChangeText={setNewPassword} placeholder="New password" placeholderTextColor={theme.muted} style={styles.input} /></View>
              {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
              <Pressable accessibilityRole="button" disabled={busy} style={styles.primaryButton} onPress={changePassword}><Text style={styles.primaryButtonText}>{busy ? 'Saving…' : 'Save password'}</Text><ArrowRight size={18} color={theme.ink} /></Pressable>
            </> : pending ? <>
              <View style={styles.stateIcon}><ShieldCheck size={27} color={theme.accent} /></View>
              <Text style={styles.formTitle}>{role === 'owner' ? 'Create your gym' : 'Join your gym'}</Text>
              <Text style={styles.stateText}>{notice}</Text>
              {pending && role === 'owner' ? <>
                <View style={styles.field}><Text style={styles.label}>Gym name</Text><TextInput editable={!busy} accessibilityLabel="Gym name" value={gymName} onChangeText={value => { setGymName(value); setGymSlug(value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')); }} placeholder="Peak Performance Gym" placeholderTextColor={theme.muted} style={styles.input} /></View>
                <View style={styles.field}><Text style={styles.label}>Gym URL name</Text><TextInput editable={!busy} accessibilityLabel="Gym URL name" autoCapitalize="none" value={gymSlug} onChangeText={setGymSlug} placeholder="peak-performance" placeholderTextColor={theme.muted} style={styles.input} /></View>
                <View style={styles.field}><Text style={styles.label}>City</Text><TextInput editable={!busy} accessibilityLabel="Gym city" value={gymCity} onChangeText={setGymCity} placeholder="Bengaluru" placeholderTextColor={theme.muted} style={styles.input} /></View>
              </> : null}
              {pending && role !== 'owner' ? <View style={styles.field}><Text style={styles.label}>Invite code</Text><TextInput editable={!busy} accessibilityLabel="Gym invite code" autoCapitalize="none" autoCorrect={false} value={inviteCode} onChangeText={setInviteCode} placeholder="Code from your gym owner" placeholderTextColor={theme.muted} style={styles.input} /></View> : null}
              {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
              {pending ? <Pressable accessibilityRole="button" disabled={busy} style={styles.primaryButton} onPress={role === 'owner' ? createGym : joinGym}><Text style={styles.primaryButtonText}>{busy ? 'Working…' : role === 'owner' ? 'Create gym' : 'Join gym'}</Text><ArrowRight size={18} color={theme.ink} /></Pressable> : null}
              {pending ? <Pressable accessibilityRole="button" disabled={busy} style={styles.textButton} onPress={refreshMembership}><Text style={styles.textButtonLabel}>I already have access · Check again</Text></Pressable> : null}
              <Pressable accessibilityRole="button" disabled={busy} style={styles.textButton} onPress={signOut}><Text style={styles.textButtonLabel}>Use a different account</Text></Pressable>
            </> : <>
              <View style={styles.tabs}>
                <Pressable accessibilityRole="tab" accessibilityState={{ selected: mode === 'signIn' }} disabled={busy} onPress={() => { setMode('signIn'); setMessage(''); setSuccessMessage(''); }} style={[styles.tab, mode === 'signIn' && styles.activeTab]}><Text style={[styles.tabText, mode === 'signIn' && styles.activeTabText]}>Sign in</Text></Pressable>
                <Pressable accessibilityRole="tab" accessibilityState={{ selected: mode === 'signUp' }} disabled={busy} onPress={() => { setMode('signUp'); setMessage(''); setSuccessMessage(''); }} style={[styles.tab, mode === 'signUp' && styles.activeTab]}><Text style={[styles.tabText, mode === 'signUp' && styles.activeTabText]}>Create account</Text></Pressable>
              </View>
              <Text style={styles.formTitle}>{mode === 'signIn' ? 'Welcome back' : 'Create your account'}</Text>
              <Text style={styles.formIntro}>{mode === 'signIn' ? role === 'owner' ? 'Your gym, all in one place.' : role === 'trainer' ? 'Great coaching starts here.' : 'A little stronger, every day.' : role === 'owner' ? 'Create your account, then sign in to set up your gym.' : 'Create your account, then sign in to join your gym.'}</Text>
              {mode === 'signUp' ? <View style={styles.field}><Text style={styles.label}>Full name</Text><TextInput editable={!busy} accessibilityLabel="Full name" autoCapitalize="words" autoComplete="name" value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={theme.muted} style={styles.input} /></View> : null}
              <View style={styles.field}><Text style={styles.label}>Email address</Text><TextInput editable={!busy} accessibilityLabel="Email address" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={theme.muted} style={styles.input} /></View>
              <View style={styles.field}><Text style={styles.label}>Password</Text><View style={styles.passwordRow}><TextInput editable={!busy} accessibilityLabel="Password" autoCapitalize="none" autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'} secureTextEntry={!passwordVisible} value={password} onChangeText={setPassword} placeholder={mode === 'signIn' ? 'Enter your password' : 'At least 8 characters'} placeholderTextColor={theme.muted} style={styles.passwordInput} /><Pressable accessibilityRole="button" accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'} onPress={() => setPasswordVisible(!passwordVisible)} hitSlop={10}>{passwordVisible ? <EyeOff size={19} color={theme.muted} /> : <Eye size={19} color={theme.muted} />}</Pressable></View></View>
              {mode === 'signIn' ? <Pressable accessibilityRole="button" disabled={busy || emailRetrySeconds > 0} style={[styles.forgot, (busy || emailRetrySeconds > 0) && styles.disabled]} onPress={resetPassword}><Text style={styles.forgotText}>{emailRetrySeconds > 0 ? `Password reset available in ${emailRetrySeconds}s` : 'Forgot password?'}</Text></Pressable> : null}
              {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
              {successMessage ? <Text accessibilityRole="text" accessibilityLiveRegion="polite" style={[styles.message,{color:theme.accent}]}>{successMessage}</Text> : null}
              {submitCooldown > 0 ? <Text accessibilityLiveRegion="polite" style={styles.message}>Please wait {submitCooldown}s before another attempt. Service limits may take longer to clear.</Text> : null}
              <Pressable accessibilityRole="button" disabled={busy || submitCooldown > 0} style={[styles.primaryButton, (busy || submitCooldown > 0) && styles.disabled]} onPress={submit}><Text style={styles.primaryButtonText}>{busy ? 'Please wait…' : submitCooldown > 0 ? `Try again in ${submitCooldown}s` : mode === 'signIn' ? 'Sign in' : 'Create account'}</Text>{busy ? <ActivityIndicator color={theme.ink} size="small" /> : <ArrowRight size={18} color={theme.ink} />}</Pressable>
              <Text style={styles.securityNote}><ShieldCheck size={12} color={theme.muted} /> Gym roles are verified through your membership.</Text>
            </>}
          </View>

          {onDemo && <Pressable accessibilityRole="button" disabled={busy} onPress={onDemo} style={[styles.primaryButton,{backgroundColor:theme.surfaceRaised,borderWidth:1,borderColor:theme.border,marginTop:24}]}><Text style={[styles.primaryButtonText,{color:theme.text}]}>Try the interactive demo</Text><ArrowRight size={18} color={theme.text}/></Pressable>}
          <Text style={styles.footer}>Train with purpose. Grow with consistency.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function humanError(error: unknown): string {
  const raw = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  if (/invalid login credentials/i.test(raw)) return 'Email or password is incorrect.';
  if (/email not confirmed/i.test(raw)) return 'Confirm your email before signing in.';
  if (/network|fetch/i.test(raw)) return 'Connection failed. Check your internet and try again.';
  return raw;
}

function makeStyles(t: ReturnType<typeof useFitnessTheme>['theme']) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.background },
    scroll: { flexGrow: 1, paddingTop: 36, paddingBottom: 32 },
    hero: { paddingHorizontal: 24, width: '100%', maxWidth: 440, alignSelf: 'center' },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
    brand: { flexDirection: 'row', alignItems: 'baseline' },
    brandPQ: { fontSize: 28, fontFamily: 'Orbitron_600SemiBold', letterSpacing: -0.6, color: t.accent },
    brandFit: { fontSize: 22, fontFamily: 'Orbitron_600SemiBold', letterSpacing: -0.6, color: t.text },
    brandSub: { color: t.muted, fontFamily: 'DMSans_400Regular', fontSize: 11, flexShrink: 1, textAlign: 'right' },
    content: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 24, marginTop: 24 },
    sectionEyebrow: { color: t.muted, fontFamily: 'Montserrat_600SemiBold', fontSize: 13, marginBottom: 12 },
    themeOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 25 },
    themeOption: { width: '48%', minHeight: 46, borderWidth: 1.5, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 },
    themeOptionText: { fontFamily: 'Montserrat_600SemiBold', fontSize: 10 },
    roleRow: { flexDirection: 'row', gap: 8 },
    roleCard: { flex: 1, minWidth: 0, minHeight: 76, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border },
    roleCardSelected: { borderColor: t.accent, backgroundColor: t.accent },
    roleIcon: { alignItems: 'center', justifyContent: 'center' },
    roleIconSelected: {},
    roleTitle: { color: t.text, fontFamily: 'Montserrat_600SemiBold', fontSize: 12 },
    roleTitleSelected: { color: t.ink },
    formCard: { marginTop: 30 },
    loading: { minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: 12 },
    muted: { color: t.muted, fontFamily: 'Poppins_400Regular', fontSize: 14 },
    tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: t.border, marginBottom: 28 },
    tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
    activeTab: { borderBottomColor: t.text },
    tabText: { color: t.muted, fontSize: 14, fontFamily: 'Montserrat_600SemiBold' },
    activeTabText: { color: t.text, fontFamily: 'Montserrat_600SemiBold' },
    formTitle: { color: t.text, fontFamily: 'Orbitron_600SemiBold', fontSize: 24, lineHeight: 33, letterSpacing: -0.5 },
    formIntro: { color: t.muted, fontFamily: 'Poppins_400Regular', fontSize: 15, lineHeight: 22, marginTop: 7, marginBottom: 26 },
    field: { marginBottom: 18 },
    label: { color: t.text, fontSize: 14, fontFamily: 'Montserrat_600SemiBold', marginBottom: 9 },
    input: { height: 54, borderRadius: 12, paddingHorizontal: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, color: t.text, fontFamily: 'Poppins_400Regular', fontSize: 16 },
    passwordRow: { height: 54, borderRadius: 12, paddingHorizontal: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center' },
    passwordInput: { flex: 1, height: '100%', color: t.text, fontFamily: 'Poppins_400Regular', fontSize: 16, minWidth: 0 },
    forgot: { alignSelf: 'flex-end', marginTop: -3, marginBottom: 24, minHeight: 32, justifyContent: 'center' },
    forgotText: { color: t.text, fontSize: 13, fontFamily: 'Montserrat_600SemiBold', textDecorationLine: 'underline' },
    message: { color: t.danger, fontSize: 13, lineHeight: 19, marginBottom: 16, fontFamily: 'Poppins_400Regular' },
    primaryButton: { height: 54, borderRadius: 27, backgroundColor: t.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 2 },
    primaryButtonText: { color: t.ink, fontFamily: 'Montserrat_600SemiBold', fontSize: 16 },
    disabled: { opacity: 0.65 },
    securityNote: { color: t.muted, fontFamily: 'DMSans_400Regular', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 18 },
    stateIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: t.surfaceRaised, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
    stateText: { color: t.muted, fontFamily: 'Poppins_400Regular', fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 24 },
    textButton: { alignItems: 'center', paddingVertical: 16 },
    textButtonLabel: { color: t.text, fontSize: 13, fontFamily: 'Montserrat_600SemiBold' },
    footer: { color: t.muted, fontFamily: 'DMSans_400Regular', fontSize: 11, textAlign: 'center', marginTop: 32 },
  });
}
