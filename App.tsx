import React, { useEffect, useState, useCallback } from 'react';
import { ActivityIndicator, StatusBar, View, Text, Pressable, Linking, Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { Syne_600SemiBold } from '@expo-google-fonts/syne/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import DemoAccessScreen from './src/screens/DemoAccessScreen';
import {demoClient} from './src/data/demoClient';
import AccessScreen from './src/screens/AccessScreen';
import LiveWorkspaceScreen, { type LiveIdentity } from './src/screens/LiveWorkspaceScreen';
import { supabase, type VerifiedAccess, type VerifiedPlatformAccess } from './src/data/auth';
import { ThemeProvider, useFitnessTheme } from './src/themes';

import BrandBackground from './src/BrandBackground';
import StartupVideo from './src/StartupVideo';
import MemberEntryGate from './src/screens/MemberEntryGate';

function AppContent() {
  const { theme } = useFitnessTheme();
  const [launch, setLaunch] = useState(true);
  const finishLaunch = useCallback(() => setLaunch(false), []);
  const [demoMode, setDemoMode] = useState(false);
  const [adminNotice, setAdminNotice] = useState(false);
  const [identity, setIdentity] = useState<LiveIdentity | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !demoMode) setIdentity(null);
    });
    return () => data.subscription.unsubscribe();
  }, [demoMode]);

  function enterGym(access: VerifiedAccess) {
    setIdentity({
      userId: access.userId,
      email: access.email,
      displayName: access.displayName,
      role: access.membership.role,
      gymId: access.membership.gymId,
      gymName: access.membership.gymName,
    });
  }

  function enterPlatform(_access: VerifiedPlatformAccess) {
    setAdminNotice(true);
  }

  async function signOut() {
    if (!demoMode) await supabase?.auth.signOut();
    setAdminNotice(false);
    setIdentity(null);
  }

  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <StatusBar barStyle={theme.dark ? "light-content" : "dark-content"} backgroundColor={theme.background} />
    {demoMode && <View style={{backgroundColor:theme.accentWash,paddingHorizontal:16,paddingVertical:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><Text style={{fontFamily:'Montserrat_600SemiBold',fontSize:11,color:theme.text,flex:1}}>Demo · Sample data on this device</Text><Pressable accessibilityRole="button" onPress={()=>{setIdentity(null);setDemoMode(false);}} style={{minHeight:32,justifyContent:'center'}}><Text style={{fontFamily:'Montserrat_600SemiBold',fontSize:12,color:theme.accent}}>Exit demo</Text></Pressable></View>}
    {adminNotice ? <View style={{flex:1,justifyContent:'center',padding:28,gap:18,backgroundColor:theme.background}}><Text style={{fontFamily:'Orbitron_700Bold',fontSize:24,color:theme.text}}>Super admin lives on the web</Text><Text style={{fontFamily:'Poppins_400Regular',fontSize:15,color:theme.muted}}>Open the separate PQ FIT admin console in a browser and sign in with your platform account.</Text><Pressable accessibilityRole="button" onPress={()=>Linking.openURL(process.env.EXPO_PUBLIC_ADMIN_URL || 'https://pqfit-admin.vercel.app')} style={{backgroundColor:theme.accent,padding:16,borderRadius:24}}><Text style={{fontFamily:'Montserrat_600SemiBold',color:theme.ink,textAlign:'center'}}>Open admin console</Text></Pressable><Pressable accessibilityRole="button" onPress={signOut}><Text style={{fontFamily:'Montserrat_600SemiBold',color:theme.text,textAlign:'center'}}>Sign out</Text></Pressable></View> : identity
      ? <MemberEntryGate key={identity.userId + identity.gymId} identity={identity} onSignOut={signOut} client={demoMode ? demoClient : supabase} demo={demoMode} />
      : demoMode ? <DemoAccessScreen onEnter={setIdentity} onBack={()=>setDemoMode(false)}/> : <AccessScreen onAuthenticated={enterGym} onSuperAdmin={enterPlatform} onDemo={()=>setDemoMode(true)} />}
    <BrandBackground />
    {launch && <StartupVideo onDone={finishLaunch}/>}
  </View>;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Syne_600SemiBold, SpaceGrotesk_700Bold,
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
    // Existing screens retain their font-family keys while adopting the new type system.
    Orbitron_600SemiBold: Syne_600SemiBold, Orbitron_700Bold: SpaceGrotesk_700Bold,
    Poppins_400Regular: PlusJakartaSans_400Regular, Poppins_500Medium: PlusJakartaSans_500Medium,
    Montserrat_600SemiBold: PlusJakartaSans_600SemiBold, DMSans_400Regular: PlusJakartaSans_400Regular,
  });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: '#0A0B0E', alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#00F5D4" /></View>;
  return <ThemeProvider><AppContent /></ThemeProvider>;
}
