import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import LiveWorkspaceScreen,{LiveIdentity} from './LiveWorkspaceScreen';
import FitnessOnboardingScreen from './FitnessOnboardingScreen';
import {TrainerAvailabilitySetup} from './TrainerAvailabilitySetup';
import {useFitnessTheme} from '../themes';
export default function MemberEntryGate({identity,client,demo,onSignOut}:{identity:LiveIdentity;client:any;demo:boolean;onSignOut:()=>void}){
 const {theme:c}=useFitnessTheme();const [state,setState]=useState<'loading'|'new'|'ready'|'error'>('loading');const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;
  if(identity.role==='trainer'&&demo){setState('ready');return;}
  if(identity.role!=='member'&&identity.role!=='trainer'){setState('ready');return;}
  if(!identity.gymId){setState('error');return;}
  const table=identity.role==='trainer'?'trainer_availability_profiles':'member_fitness_profiles';
  const idColumn=identity.role==='trainer'?'trainer_id':'member_id';
  client.from(table).select(idColumn).eq('gym_id',identity.gymId).eq(idColumn,identity.userId).maybeSingle()
   .then(({data,error}:any)=>{if(active)setState(error?'error':data?'ready':'new');})
   .catch(()=>{if(active)setState('error');});
  return()=>{active=false;};
 },[client,identity.gymId,identity.userId,identity.role,demo,retry]);
 if(state==='loading')return <View style={{flex:1,justifyContent:'center'}}><ActivityIndicator color={c.accent}/></View>;
 if(state==='error')return <View style={{flex:1,padding:28,justifyContent:'center',gap:20}}><Text style={{color:c.text}}>We couldn’t load your setup. Check your connection and try again.</Text><Pressable accessibilityRole="button" onPress={()=>{setState('loading');setRetry(x=>x+1);}}><Text style={{color:c.accent}}>Try again</Text></Pressable><Pressable onPress={onSignOut}><Text style={{color:c.muted}}>Sign out</Text></Pressable></View>;
 if(state==='new'&&identity.role==='trainer'&&identity.gymId)return <TrainerAvailabilitySetup client={client} gymId={identity.gymId} onDone={()=>setState('ready')} onSignOut={onSignOut}/>;
 if(state==='new')return <FitnessOnboardingScreen identity={identity} client={client} onDone={()=>setState('ready')} onCancel={onSignOut}/>;
 return <LiveWorkspaceScreen identity={identity} client={client} demo={demo} onSignOut={onSignOut}/>;
}
