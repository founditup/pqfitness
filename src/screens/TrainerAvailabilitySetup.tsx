import React,{useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Switch,Text,TextInput,View} from 'react-native';
import {useFitnessTheme} from '../themes';

const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
type Session={weekday:number;start:string;end:string;capacity:number};
const timePattern=/^([01]\d|2[0-3]):[0-5]\d$/;

/** Trainer's first-run availability setup. Parent gate decides when to display it. */
export function TrainerAvailabilitySetup({client,gymId,onDone,onSignOut}:{client:any;gymId:string;onDone:()=>void;onSignOut:()=>void}){
 const {theme:c}=useFitnessTheme();
 const [day,setDay]=useState(new Date().getDay()),[start,setStart]=useState('07:00'),[end,setEnd]=useState('08:00');
 const [capacity,setCapacity]=useState('4'),[sessions,setSessions]=useState<Session[]>([]),[activeToday,setActiveToday]=useState(true);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const input={borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceRaised,color:c.text,borderRadius:12,padding:12,flex:1,minWidth:80} as const;
 const add=()=>{
  const count=Number(capacity);
  if(!timePattern.test(start)||!timePattern.test(end)||start>=end||!Number.isInteger(count)||count<1||count>25){setError('Enter valid 24-hour times and a capacity from 1 to 25.');return;}
  if(sessions.some(s=>s.weekday===day&&s.start<end&&s.end>start)){setError('This session overlaps another on the same day.');return;}
  setSessions(current=>[...current,{weekday:day,start,end,capacity:count}].sort((a,b)=>a.weekday-b.weekday||a.start.localeCompare(b.start)));setError('');
 };
 const save=async()=>{
  if(!sessions.length){setError('Add at least one weekly session.');return;}
  setBusy(true);setError('');
  const {error:failure}=await client.rpc('complete_trainer_availability_onboarding',{p_gym_id:gymId,p_slots:sessions,p_active_today:activeToday});
  setBusy(false);if(failure){setError(failure.message||'Could not save availability.');return;}onDone();
 };
 return <ScrollView style={{flex:1,backgroundColor:c.background}} contentContainerStyle={{padding:24,paddingTop:54,paddingBottom:70}} keyboardShouldPersistTaps="handled">
  <Text style={{color:c.accent,fontSize:13,fontWeight:'800',letterSpacing:2}}>TRAINER SETUP</Text>
  <Text style={{color:c.text,fontSize:30,fontWeight:'800',marginTop:10}}>When can you coach?</Text>
  <Text style={{color:c.muted,fontSize:15,lineHeight:23,marginTop:8,marginBottom:24}}>Set the sessions you can monitor and verify each week. Members can reserve only the places you make available.</Text>
  <Text style={{color:c.text,fontSize:16,fontWeight:'700',marginBottom:10}}>Choose a day</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{days.map((label,index)=><Pressable key={label} accessibilityRole="button" accessibilityState={{selected:day===index}} onPress={()=>setDay(index)} style={{borderColor:day===index?c.accent:c.border,borderWidth:1,backgroundColor:day===index?c.accentWash:c.surface,borderRadius:12,paddingHorizontal:12,paddingVertical:10}}><Text style={{color:day===index?c.accent:c.text,fontSize:13,fontWeight:'700'}}>{label.slice(0,3)}</Text></Pressable>)}</View>
  <Text style={{color:c.text,fontSize:16,fontWeight:'700',marginTop:24,marginBottom:10}}>Session time and capacity</Text>
  <View style={{flexDirection:'row',gap:8}}><TextInput value={start} onChangeText={setStart} style={input} keyboardType="numbers-and-punctuation" maxLength={5} placeholder="07:00" placeholderTextColor={c.muted} accessibilityLabel="Session start time"/><TextInput value={end} onChangeText={setEnd} style={input} keyboardType="numbers-and-punctuation" maxLength={5} placeholder="08:00" placeholderTextColor={c.muted} accessibilityLabel="Session end time"/><TextInput value={capacity} onChangeText={setCapacity} style={input} keyboardType="number-pad" maxLength={2} placeholder="4" placeholderTextColor={c.muted} accessibilityLabel="Members per session"/></View>
  <Text style={{color:c.muted,fontSize:12,marginTop:7}}>Times use 24-hour format. Capacity is the maximum members you can monitor in this session.</Text>
  <Pressable accessibilityRole="button" onPress={add} style={{borderRadius:13,borderWidth:1,borderColor:c.accent,padding:13,alignItems:'center',marginTop:16}}><Text style={{color:c.accent,fontWeight:'800'}}>Add weekly session</Text></Pressable>
  {!!sessions.length&&<View style={{marginTop:22}}><Text style={{color:c.text,fontWeight:'800',fontSize:16,marginBottom:10}}>Your weekly schedule</Text>{sessions.map((item,index)=><View key={`${item.weekday}-${item.start}-${index}`} style={{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:12,padding:13,marginBottom:7,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><View><Text style={{color:c.text,fontWeight:'700'}}>{days[item.weekday]} · {item.start}–{item.end}</Text><Text style={{color:c.muted,fontSize:12}}>{item.capacity} members per session</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Remove ${days[item.weekday]} ${item.start}`} onPress={()=>setSessions(current=>current.filter((_,i)=>i!==index))}><Text style={{color:c.danger,fontWeight:'700'}}>Remove</Text></Pressable></View>)}</View>}
  <View style={{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:14,padding:16,marginTop:24,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><View style={{flex:1,marginRight:12}}><Text style={{color:c.text,fontWeight:'700',fontSize:15}}>Active today</Text><Text style={{color:c.muted,fontSize:12,marginTop:3}}>Turn off if you are unavailable today. Your weekly schedule stays saved.</Text></View><Switch value={activeToday} onValueChange={setActiveToday} trackColor={{true:c.accent}}/></View>
  {!!error&&<Text accessibilityRole="alert" style={{color:c.danger,marginTop:16}}>{error}</Text>}
  <Pressable accessibilityRole="button" disabled={busy||!sessions.length} onPress={()=>void save()} style={{backgroundColor:c.accent,borderRadius:16,padding:16,alignItems:'center',marginTop:24,opacity:busy||!sessions.length?.5:1}}>{busy?<ActivityIndicator color={c.ink}/>:<Text style={{color:c.ink,fontWeight:'800',fontSize:15}}>Save availability and continue</Text>}</Pressable>
  <Pressable accessibilityRole="button" onPress={onSignOut} style={{padding:16,alignItems:'center'}}><Text style={{color:c.muted}}>Sign out</Text></Pressable>
 </ScrollView>;
}

/** Display this in the trainer Slots page to control the current gym-local day. */
export function TrainerDayStatusControl({client,gymId,trainerId,onChanged}:{client:any;gymId:string;trainerId:string;onChanged?:()=>void}){
 const {theme:c}=useFitnessTheme();const [active,setActive]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=useCallback(async()=>{
  const {data,error:failure}=await client.rpc('get_trainer_today_status',{p_gym_id:gymId});
  if(failure)setError(failure.message);else{setActive(data===null?true:Boolean(data));setError('');}
 },[client,gymId]);
 useEffect(()=>{void load()},[load]);
 const update=async(value:boolean)=>{setBusy(true);setError('');const {error:failure}=await client.rpc('set_trainer_day_active',{p_gym_id:gymId,p_active:value});setBusy(false);if(failure)setError(failure.message);else{setActive(value);onChanged?.();}};
 return <View style={{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:16,padding:16,marginBottom:12,flexDirection:'row',alignItems:'center'}}><View style={{flex:1}}><Text style={{color:c.text,fontWeight:'800',fontSize:16}}>Active today</Text><Text style={{color:c.muted,fontSize:12,marginTop:3}}>Off blocks new bookings for today's sessions.</Text>{!!error&&<Text style={{color:c.danger,fontSize:12}}>{error}</Text>}</View>{active===null?<ActivityIndicator color={c.accent}/>:<Switch accessibilityLabel="Active today" disabled={busy} value={active} onValueChange={value=>void update(value)} trackColor={{true:c.accent}}/>}</View>;
}
