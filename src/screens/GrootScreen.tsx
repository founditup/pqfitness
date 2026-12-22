import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {ArrowLeft, ArrowUp, Bell, ShieldCheck, Sparkles} from 'lucide-react-native';
import {useFitnessTheme, typography} from '../themes';
import {grootReply, type GrootFacts, type GrootRole} from '../data/grootBriefing';

type Identity = {userId:string;role:GrootRole;gymId?:string;gymName?:string};
type Props = {identity:Identity;client:any;onBack:()=>void;demo?:boolean};
type Exchange = {question:string;answer:string};

export default function GrootScreen({identity,client,onBack,demo=false}:Props) {
  const {theme:c}=useFitnessTheme();
  const [facts,setFacts]=useState<GrootFacts>({role:identity.role});
  const [messages,setMessages]=useState<Exchange[]>([]);
  const [question,setQuestion]=useState('');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notifications,setNotifications]=useState<any[]>([]);
  const load=useCallback(async()=>{
    if(demo || !client || !identity.gymId){setLoading(false);return;}
    try {
      const next:GrootFacts={role:identity.role};
      if(identity.role==='member'){
        const [progress,character,prescriptions,plans,bookings,slots]=await Promise.all([
          client.from('member_pq_summary').select('main_pq,eligible_days_28').eq('gym_id',identity.gymId).eq('member_id',identity.userId).maybeSingle(),
          client.from('member_character_progress').select('character_name,total_verified_exercises').eq('gym_id',identity.gymId).eq('member_id',identity.userId).maybeSingle(),
          client.from('member_workout_assignments').select('plan_id,completed_at').eq('gym_id',identity.gymId).eq('member_id',identity.userId).is('completed_at',null).order('assigned_at',{ascending:false}).limit(1),
          client.from('workout_plans').select('id,title,is_published').eq('gym_id',identity.gymId).eq('is_published',true).limit(50),
          client.from('slot_bookings').select('slot_id,status').eq('gym_id',identity.gymId).eq('user_id',identity.userId).eq('status','confirmed').limit(20),
          client.from('gym_slots').select('id,starts_at').eq('gym_id',identity.gymId).gte('starts_at',new Date().toISOString()).order('starts_at').limit(50),
        ]);
        if(progress.error)throw progress.error;
        if(progress.data?.main_pq!=null){next.score=Number(progress.data.main_pq);next.eligibleDays=Number(progress.data.eligible_days_28||0);}
        if(!character.error&&character.data){next.characterName=character.data.character_name;next.verifiedExercises=Number(character.data.total_verified_exercises);}
        if(!prescriptions.error&&!plans.error){const plan=plans.data?.find((p:any)=>p.id===prescriptions.data?.[0]?.plan_id);next.nextWorkout=plan?.title;}
        if(!bookings.error&&!slots.error){const slot=slots.data?.find((s:any)=>bookings.data?.some((b:any)=>b.slot_id===s.id));if(slot)next.booking=new Date(slot.starts_at).toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});}
      } else if(identity.role==='trainer'){
        const roster=await client.from('trainer_assignments').select('member_id').eq('gym_id',identity.gymId).eq('trainer_id',identity.userId);
        if(roster.error)throw roster.error;
        next.assignedAthletes=roster.data?.length||0;
      } else if(identity.role==='owner'){
        const summary=await client.rpc('get_gym_owner_summary',{p_gym_id:identity.gymId});
        if(summary.error)throw summary.error;
        const row=summary.data?.[0]||summary.data||{};
        next.activeMembers=Number(row.active_members||0);
        next.reservationsToday=Number(row.reservations_today||0);
        next.checkinsToday=Number(row.checkins_today||0);
        next.paidRevenueMinor=Number(row.paid_minor||0);
      }
      const inbox=await client.from('groot_notifications').select('id,category,title,body,created_at,opened_at').eq('user_id',identity.userId).order('created_at',{ascending:false}).limit(20);
      if(!inbox.error)setNotifications(inbox.data||[]);
      setFacts(next);setError('');
    } catch(e:any){setError(e?.message||'GROOT could not load verified records.');}
    finally{setLoading(false);}
  },[client,demo,identity.gymId,identity.role,identity.userId]);
  useEffect(()=>{void load()},[load]);
  function ask(value:string){const text=value.trim();if(!text)return;setMessages(old=>[...old,{question:text,answer:grootReply(text,facts)}]);setQuestion('');}
  const prompts=identity.role==='member'?['What is my next workout?','Explain my PQ Score','How does my character evolve?','Do I have a booking?']:identity.role==='trainer'?['Show my athlete roster','What can I review?']:['Give me today’s briefing','What is verified revenue?','How many active members?'];
  return <View style={[s.root,{backgroundColor:c.background}]}>
    <View style={[s.top,{borderBottomColor:c.border}]}><Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={s.back}><ArrowLeft color={c.text} size={21}/></Pressable><View style={{flex:1}}><Text style={[s.title,{color:c.text}]}>GROOT</Text><Text style={[s.subtitle,{color:c.muted}]}>Verified gym briefing</Text></View><View style={[s.mark,{backgroundColor:c.accentWash}]}><Sparkles color={c.accent} size={21}/></View></View>
    <ScrollView contentContainerStyle={s.content}>
      <View style={[s.hero,{backgroundColor:c.surface,borderColor:c.border}]}><Text style={[s.eyebrow,{color:c.accent}]}>YOUR FIT COMPANION</Text><Text style={[s.heroTitle,{color:c.text}]}>{identity.role==='member'?'Stay clear on your next move.':identity.role==='trainer'?'Coach with the full picture.':'Run the gym with clarity.'}</Text><Text style={[s.body,{color:c.muted}]}>GROOT answers from your authorised PQ FIT records. It does not change plans or replace your trainer or clinician.</Text></View>
      {loading?<ActivityIndicator color={c.accent}/>:error?<Text style={[s.body,{color:c.danger}]}>{error}</Text>:<View style={[s.card,{backgroundColor:c.surface,borderColor:c.border}]}><ShieldCheck size={20} color={c.accent}/><View style={{flex:1}}><Text style={[s.cardTitle,{color:c.text}]}>Live, source-based summary</Text><Text style={[s.body,{color:c.muted}]}>{grootReply(identity.role==='member'?'What is my next workout?':identity.role==='trainer'?'Show my athlete roster':'Give me today’s briefing',facts)}</Text></View></View>}
      <Text style={[s.section,{color:c.text}]}>Ask GROOT</Text><View style={s.prompts}>{prompts.map(p=><Pressable key={p} onPress={()=>ask(p)} accessibilityRole="button" style={[s.chip,{borderColor:c.border,backgroundColor:c.surface}]}><Text style={[s.chipText,{color:c.text}]}>{p}</Text></Pressable>)}</View>
      {messages.map((m,i)=><View key={i}><View style={[s.question,{backgroundColor:c.accentWash}]}><Text style={[s.body,{color:c.text}]}>{m.question}</Text></View><View style={[s.answer,{backgroundColor:c.surface,borderColor:c.border}]}><Text style={[s.body,{color:c.text}]}>{m.answer}</Text></View></View>)}
      <View style={[s.card,{backgroundColor:c.surface,borderColor:c.border}]}><Bell size={20} color={c.accent}/><View style={{flex:1}}><Text style={[s.cardTitle,{color:c.text}]}>Notification inbox</Text><Text style={[s.body,{color:c.muted}]}>{notifications.length?`${notifications.length} recent updates`:'No notifications yet. Push delivery requires device registration and an explicit opt-in; it is not active in this build.'}</Text></View></View>
      {notifications.map(n=><View key={n.id} style={[s.answer,{backgroundColor:c.surface,borderColor:c.border}]}><Text style={[s.cardTitle,{color:c.text}]}>{n.title}</Text><Text style={[s.body,{color:c.muted}]}>{n.body}</Text></View>)}
    </ScrollView>
    <View style={[s.composer,{borderTopColor:c.border,backgroundColor:c.background}]}><TextInput value={question} onChangeText={setQuestion} placeholder="Ask about your gym journey" placeholderTextColor={c.muted} maxLength={240} style={[s.input,{backgroundColor:c.surface,color:c.text,borderColor:c.border}]} onSubmitEditing={()=>ask(question)} returnKeyType="send"/><Pressable onPress={()=>ask(question)} accessibilityRole="button" accessibilityLabel="Ask GROOT" style={[s.send,{backgroundColor:c.accent}]}><ArrowUp color={c.ink} size={22}/></Pressable></View>
  </View>;
}

const s=StyleSheet.create({root:{flex:1},top:{paddingTop:14,paddingHorizontal:18,paddingBottom:14,borderBottomWidth:1,flexDirection:'row',alignItems:'center',gap:12},back:{width:38,height:38,justifyContent:'center'},title:{fontFamily:typography.title,fontSize:22},subtitle:{fontFamily:typography.caption,fontSize:11},mark:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center'},content:{padding:18,paddingBottom:28,gap:14},hero:{padding:20,borderWidth:1,borderRadius:22,gap:9},eyebrow:{fontFamily:typography.label,fontSize:10,letterSpacing:1.5},heroTitle:{fontFamily:typography.title,fontSize:25,lineHeight:32},body:{fontFamily:typography.body,fontSize:13,lineHeight:20},card:{padding:16,borderWidth:1,borderRadius:18,flexDirection:'row',gap:12},cardTitle:{fontFamily:typography.label,fontSize:14,marginBottom:4},section:{fontFamily:typography.title,fontSize:20,marginTop:6},prompts:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{borderWidth:1,borderRadius:100,paddingVertical:10,paddingHorizontal:13},chipText:{fontFamily:typography.label,fontSize:11},question:{alignSelf:'flex-end',maxWidth:'88%',padding:14,borderRadius:17,marginTop:8},answer:{alignSelf:'flex-start',maxWidth:'92%',padding:14,borderRadius:17,borderWidth:1,marginTop:8},composer:{borderTopWidth:1,padding:12,flexDirection:'row',gap:8,alignItems:'center'},input:{flex:1,minHeight:46,borderWidth:1,borderRadius:15,paddingHorizontal:14,fontFamily:typography.body,fontSize:13},send:{width:46,height:46,borderRadius:15,alignItems:'center',justifyContent:'center'}});
