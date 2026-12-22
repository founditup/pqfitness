import RoleArtwork from '../RoleArtwork';
import React, {useState} from 'react';
import {ActivityIndicator,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ArrowRight,RotateCcw} from 'lucide-react-native';
import {useFitnessTheme} from '../themes';
import {createDemoAccount,DEMO_ACCOUNTS,DEMO_PASSWORD,resetDemo,signInDemo} from '../data/demoClient';
import type {LiveIdentity,LiveRole} from './LiveWorkspaceScreen';

type Props={onEnter:(identity:LiveIdentity)=>void;onBack:()=>void};
export default function DemoAccessScreen({onEnter,onBack}:Props){
  const {theme:c}=useFitnessTheme();const [mode,setMode]=useState<'signIn'|'signUp'>('signIn');const [role,setRole]=useState<LiveRole>('member');
  const [email,setEmail]=useState(DEMO_ACCOUNTS[0].email);const [password,setPassword]=useState(DEMO_PASSWORD);const [name,setName]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
  async function submit(){setBusy(true);setError('');try{const identity=mode==='signIn'?await signInDemo(email,password):await createDemoAccount(name,role);if(identity.role==='admin')throw new Error('Super admin is available in the separate web console.');onEnter(identity);}catch(e){setError(e instanceof Error?e.message:'Could not open demo.');}finally{setBusy(false);}}
  const field=(label:string,value:string,change:(v:string)=>void,secure=false)=><View style={s.field}><Text style={[s.label,{color:c.text}]}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={change} autoCapitalize={label==='Your name'?'words':'none'} autoCorrect={false} secureTextEntry={secure} style={[s.input,{color:c.text,borderColor:c.border,backgroundColor:c.surface}]} /></View>;
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:c.background}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" accessibilityLabel="Back to live sign in" onPress={onBack} style={s.back}><ArrowLeft size={20} color={c.text}/><Text style={[s.label,{color:c.text}]}>Live sign in</Text></Pressable>
    <View style={[s.badge,{backgroundColor:c.accentWash}]}><Text style={[s.label,{color:c.accent}]}>Interactive demo</Text></View>
    <Text style={[s.heading,{color:c.text}]}>Make yourself at home.</Text><Text style={[s.body,{color:c.muted}]}>Explore a populated gym as a member, trainer or owner. Everything here is saved only on this device.</Text>
    <View style={[s.tabs,{borderColor:c.border}]}>{(['signIn','signUp'] as const).map(m=><Pressable key={m} accessibilityRole="tab" accessibilityState={{selected:mode===m}} onPress={()=>{setMode(m);setError('');}} style={[s.tab,{borderBottomColor:mode===m?c.accent:'transparent'}]}><Text style={[s.label,{color:mode===m?c.text:c.muted}]}>{m==='signIn'?'Demo sign in':'Create demo profile'}</Text></Pressable>)}</View>
    <Text style={[s.label,{color:c.text}]}>Choose a workspace</Text><View style={s.roles}>{DEMO_ACCOUNTS.filter(a=>a.role!=='admin').map(a=><Pressable key={a.role} accessibilityRole="button" accessibilityLabel={'Demo '+a.role} accessibilityState={{selected:role===a.role}} onPress={()=>{setRole(a.role);setEmail(a.email);setPassword(DEMO_PASSWORD);setError('');}} style={[s.role,{backgroundColor:role===a.role?c.accent:c.surface,borderColor:role===a.role?c.accent:c.border}]}><RoleArtwork role={a.role} size={40}/><Text style={[s.label,{color:role===a.role?c.ink:c.text}]}>{a.role==='owner'?'Gym owner':a.role==='admin'?'Super admin':a.role[0].toUpperCase()+a.role.slice(1)}</Text></Pressable>)}</View>
    {mode==='signIn'?<>{field('Demo email',email,setEmail)}{field('Demo password',password,setPassword,true)}<Text selectable style={[s.caption,{color:c.muted}]}>Password for every sample account: {DEMO_PASSWORD}</Text></>:<>{field('Your name',name,setName)}<Text style={[s.body,{color:c.muted}]}>Creates a local practice profile with a generated demo email. No real account, email verification or personal password is needed.</Text></>}
    {!!error&&<Text accessibilityRole="alert" style={[s.body,{color:c.danger}]}>{error}</Text>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={[s.primary,{backgroundColor:c.accent,opacity:busy?.6:1}]}><Text style={[s.label,{color:c.ink}]}>{mode==='signIn'?'Enter demo':'Create & explore'}</Text>{busy?<ActivityIndicator color={c.ink}/>:<ArrowRight size={18} color={c.ink}/>}</Pressable>
    <View style={[s.note,{backgroundColor:c.surfaceRaised,borderColor:c.border}]}><Text style={[s.label,{color:c.text}]}>Explore the sample gym</Text><Text style={[s.body,{color:c.muted}]}>Preview the member, trainer and owner workspaces, booking, coaching, progression and analytics. New verified workout, meal evidence and membership actions require a connected gym account.</Text><Text style={[s.caption,{color:c.muted}]}>Demo data stays on this device. Live gym, membership and payment records are never changed.</Text></View>
    <Pressable accessibilityRole="button" disabled={busy} onPress={async()=>{setBusy(true);try{await resetDemo();setNotice('Sample data restored. Choose a workspace to start again.');}catch{setError('Could not reset the demo. Please try again.');}finally{setBusy(false);}}} style={s.reset}><RotateCcw size={16} color={c.muted}/><Text style={[s.label,{color:c.muted}]}>Reset sample data</Text></Pressable>{!!notice&&<Text accessibilityLiveRegion="polite" style={[s.caption,{color:c.muted}]}>{notice}</Text>}
  </ScrollView></KeyboardAvoidingView>;
}
const s=StyleSheet.create({
  scroll:{padding:24,paddingTop:28,paddingBottom:40,gap:18,width:'100%',maxWidth:480,alignSelf:'center'},
  back:{flexDirection:'row',alignItems:'center',gap:10,minHeight:44},badge:{alignSelf:'flex-start',paddingHorizontal:12,paddingVertical:8,borderRadius:10},
  heading:{fontFamily:'Orbitron_700Bold',fontSize:26,lineHeight:35,letterSpacing:-.4},body:{fontFamily:'Poppins_400Regular',fontSize:14,lineHeight:23},label:{fontFamily:'Montserrat_600SemiBold',fontSize:13,lineHeight:19},caption:{fontFamily:'DMSans_400Regular',fontSize:12,lineHeight:19},
  tabs:{flexDirection:'row',borderBottomWidth:1},tab:{flex:1,minHeight:48,justifyContent:'center',alignItems:'center',borderBottomWidth:2},
  roles:{flexDirection:'row',flexWrap:'wrap',gap:8},role:{flexDirection:'row',alignItems:'center',gap:8,minHeight:64,paddingHorizontal:13,borderWidth:1,borderRadius:12,justifyContent:'center'},field:{gap:8},input:{height:54,paddingHorizontal:14,borderRadius:12,borderWidth:1,fontFamily:'Poppins_400Regular',fontSize:15},
  primary:{minHeight:54,borderRadius:27,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:12},note:{padding:16,borderWidth:1,borderRadius:18,gap:10},reset:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,minHeight:48},
});
