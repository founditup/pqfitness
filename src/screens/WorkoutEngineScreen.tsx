import TrainingTimer from '../TrainingTimer';
import {ActivityButton,ActivityFeedback,ActivityQuest} from '../game/ActivityQuest';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {AppState,ActivityIndicator, Linking, Pressable, Text, TextInput, View} from 'react-native';
import {useFitnessTheme, typography} from '../themes';

type Row = Record<string, any>;
type BaseProps = {client:any; gymId:string; onChanged?:()=>void};
type MemberProps = BaseProps & {memberId:string;characterRank?:number;demo?:boolean};
type TrainerProps = BaseProps & {trainerId:string; role?:'owner'|'trainer'};
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const fmt = (date:string|null|undefined) => date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}) : 'Date pending';
const num = (value:string) => Number(value.replace(/[^0-9.]/g,''));

function useWorkoutUI() {
  const {theme:c}=useFitnessTheme();
  const styles={
    panel:{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:20,padding:17,marginBottom:12} as const,
    title:{color:c.text,fontFamily:typography.title,fontSize:21,marginBottom:6} as const,
    body:{color:c.muted,fontFamily:typography.body,fontSize:13,lineHeight:20} as const,
    label:{color:c.accent,fontFamily:typography.label,fontSize:11,letterSpacing:1.2,textTransform:'uppercase' as const,marginBottom:8},
    input:{color:c.text,backgroundColor:c.surfaceRaised,borderColor:c.border,borderWidth:1,borderRadius:12,paddingHorizontal:13,paddingVertical:10,fontFamily:typography.body,fontSize:13,marginBottom:9} as const,
    row:{flexDirection:'row' as const,alignItems:'center' as const,gap:9,flexWrap:'wrap' as const},
    button:{backgroundColor:c.accent,borderRadius:12,paddingHorizontal:15,paddingVertical:12,alignItems:'center' as const,marginTop:10} as const,
    buttonText:{color:c.ink,fontFamily:typography.label,fontSize:12} as const,
    chip:{backgroundColor:c.surfaceRaised,borderColor:c.border,borderWidth:1,borderRadius:10,paddingHorizontal:11,paddingVertical:9,marginBottom:6} as const,
  };
  return {c,styles};
}
function Action({label,onPress,disabled=false,secondary=false}: {label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}) {
  const {c,styles}=useWorkoutUI();
  return <ActivityButton accessibilityRole="button" accessibilityState={{disabled}} onPress={onPress} disabled={disabled} style={[styles.button,secondary&&{backgroundColor:c.surfaceRaised,borderColor:c.border,borderWidth:1},disabled&&{opacity:.45}]}><Text style={[styles.buttonText,secondary&&{color:c.text}]}>{label}</Text></ActivityButton>;
}
function Notice({message,error=false}: {message:string;error?:boolean}) {
  const {c,styles}=useWorkoutUI();
  return message?<View style={[styles.panel,{borderColor:error?c.danger:c.accent}]}><Text style={[styles.body,{color:error?c.danger:c.text}]}>{message}</Text></View>:null;
}
function DayPicker({selected,onChange,disabled=false}: {selected:number[];onChange:(value:number[])=>void;disabled?:boolean}) {
  const {c,styles}=useWorkoutUI();
  return <View style={styles.row}>{days.map((name,i)=>{const day=i+1,active=selected.includes(day);return <Pressable key={day} accessibilityRole="button" accessibilityState={{selected:active,disabled}} disabled={disabled} onPress={()=>onChange(active?selected.filter(x=>x!==day):[...selected,day].sort())} style={[styles.chip,active&&{borderColor:c.accent,backgroundColor:c.accentWash}]}><Text style={[styles.body,{color:active?c.accent:c.text,fontFamily:typography.label}]}>{name}</Text></Pressable>})}</View>;
}

/** Member owns preferences and performance input; trainer owns verification. */
export function MemberWorkoutScreen({client,gymId,memberId,onChanged,characterRank=0,demo=false}:MemberProps) {
  const {c,styles}=useWorkoutUI();
  const [data,setData]=useState<Record<string,Row[]>>({});
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [weekdays,setWeekdays]=useState<number[]>([1,3,5]);
  const [goal,setGoal]=useState('stay_fit'),[experience,setExperience]=useState('beginner'),[minutes,setMinutes]=useState('45');
  const [setInput,setSetInput]=useState<Record<string,{reps:string;load:string}>>({});
  const [tutorial,setTutorial]=useState<string|null>(null);
  const load=useCallback(async(silent=false)=>{
    if(!silent)setLoading(true);
    const generation=silent||demo?{error:null}:await client.rpc('ensure_member_training_week',{p_gym_id:gymId});
    const fetches:Record<string,any>={
      gym:client.from('gyms').select('id,timezone').eq('id',gymId),
      profile:client.from('member_fitness_profiles').select('*').eq('gym_id',gymId).eq('member_id',memberId),
      assignments:client.from('member_workout_assignments').select('id,plan_id,plan_version_id,scheduled_date,completed_at').eq('gym_id',gymId).eq('member_id',memberId).order('scheduled_date',{ascending:false}).limit(30),
      recommendations:client.from('member_workout_recommendations').select('id,plan_id,planned_date,status,focus_label').eq('gym_id',gymId).eq('member_id',memberId).order('planned_date').limit(30),
      plans:client.from('workout_plans').select('id,title,description,duration_minutes').eq('gym_id',gymId),
      versions:client.from('workout_plan_versions').select('id,plan_id,version_no,status').eq('gym_id',gymId),
      exercises:client.from('workout_plan_exercises').select('id,version_id,exercise_id,sequence,sets_target,reps_target,load_target,rest_seconds,instructions').eq('gym_id',gymId),
      library:client.from('exercise_library').select('id,name,instructions,demo_url').eq('is_active',true),
      sessions:client.from('workout_sessions').select('id,plan_id,plan_version_id,status,started_at,scheduled_date').eq('gym_id',gymId).eq('member_id',memberId).order('started_at',{ascending:false}).limit(20),
      instances:client.from('exercise_instances').select('id,session_id,exercise_name_snapshot,sequence,planned_sets,verified_sets,reps_target,load_target,rest_seconds,instructions,status,member_feedback').eq('gym_id',gymId).eq('member_id',memberId).order('sequence'),
      sets:client.from('exercise_set_records').select('id,instance_id,set_number,actual_reps,actual_load,load_unit,verification_status').eq('gym_id',gymId).order('created_at'),
    };
    const results=await Promise.all(Object.entries(fetches).map(async([key,q])=>[key,await q] as const));
    const failed=results.find(([,r])=>r.error);
    if(failed)setError(failed[1].error.message);
    else {setData(Object.fromEntries(results.map(([key,r])=>[key,r.data??[]])));setError(generation.error?.message||'');}
    setLoading(false);
  },[client,gymId,memberId]);
  useEffect(()=>{void load(); const timer=setInterval(()=>{if(AppState.currentState==='active')void load(true)},15000);const sub=AppState.addEventListener('change',state=>{if(state==='active')void load(true)});return()=>{clearInterval(timer);sub.remove();}},[load]);
  const rows=(key:string)=>data[key]??[];
  const profile=rows('profile')[0];
  const active=rows('sessions').find(s=>s.status==='in_progress');
  const gymDay=new Date().toLocaleDateString('sv-SE',{timeZone:rows('gym')[0]?.timezone||'Asia/Kolkata'});
  const openAssignments=rows('assignments').filter(a=>!a.completed_at);
  const rawDue=openAssignments.filter(a=>a.scheduled_date>=gymDay).sort((a,b)=>a.scheduled_date.localeCompare(b.scheduled_date))[0];
  const preview=rows('recommendations').filter(r=>r.status==='awaiting_review'&&r.planned_date>=gymDay).sort((a,b)=>a.planned_date.localeCompare(b.planned_date))[0];
  const due=rawDue&&(!preview||rawDue.scheduled_date<=preview.planned_date)?rawDue:undefined;
  const missedCount=openAssignments.filter(a=>a.scheduled_date<gymDay).length;
  const plan=rows('plans').find(p=>p.id===(active?.plan_id||due?.plan_id||preview?.plan_id));
  const versionId=active?.plan_version_id||due?.plan_version_id||rows('versions').find(v=>v.plan_id===preview?.plan_id&&v.status==='draft')?.id;
  const planExercises=rows('exercises').filter(e=>e.version_id===versionId).sort((a,b)=>a.sequence-b.sequence);
  const instances=rows('instances').filter(e=>e.session_id===active?.id).sort((a,b)=>a.sequence-b.sequence);
  const questSession=active||rows('sessions').find(s=>s.scheduled_date===gymDay&&['completed','partially_completed'].includes(s.status));
  const questInstances=rows('instances').filter(e=>e.session_id===questSession?.id);
  async function run(label:string,request:()=>Promise<any>) {
    setBusy(true);setError('');setNotice('');
    try{const result=await request();if(result.error)throw result.error;setNotice(label);await load();onChanged?.();}
    catch(e:any){setError(e?.message||'Could not save this change.');}
    finally{setBusy(false);}
  }
  if(loading&&!Object.keys(data).length)return <ActivityIndicator color={c.accent}/>;
  return <View>
    <Notice message={error} error/><ActivityFeedback message={notice}/>
    <ActivityQuest rank={characterRank} title={active?'Training in progress':questSession?.status==='completed'?'Training quest complete':questSession?'Training reviewed':due?'Your next training quest':'Build your training rhythm'} subtitle={active?'Log each set, then send it to your trainer. Verified exercises move your character forward.':questSession?'Your trainer has reviewed this session. The verified exercises below count toward your character journey.':due?'Your trainer’s assigned exercises are your next steps. Start on your scheduled training day.':'Choose your training days. Your trainer will build the next challenge for you.'} completed={questInstances.filter(e=>e.status==='verified_completed').length} total={questSession?questInstances.length:planExercises.length} unit="verified exercises" pose={questSession?.status==='completed'?6:active?3:1}/>
    {!profile?<View style={styles.panel}>
      <Text style={styles.label}>Your training profile</Text><Text style={styles.title}>Choose your workout days</Text>
      <Text style={styles.body}>These selected days set your weekly schedule and PQ scoring window. Your trainer approves later changes.</Text>
      <View style={{height:12}}/><DayPicker selected={weekdays} onChange={setWeekdays}/>
      <Text style={styles.label}>Your main goal</Text><View style={styles.row}>{[['stay_fit','Stay fit'],['muscle_gain','Build muscle'],['fat_loss','Lose fat'],['strength','Strength'],['endurance','Endurance']].map(([key,label])=><Pressable key={key} onPress={()=>setGoal(key)} style={[styles.chip,goal===key&&{borderColor:c.accent,backgroundColor:c.accentWash}]}><Text style={[styles.body,{color:goal===key?c.accent:c.text}]}>{label}</Text></Pressable>)}</View>
      <Text style={styles.label}>Experience</Text><View style={styles.row}>{['beginner','intermediate','advanced'].map(x=><Pressable key={x} onPress={()=>setExperience(x)} style={[styles.chip,experience===x&&{borderColor:c.accent}]}><Text style={[styles.body,{color:experience===x?c.accent:c.text,textTransform:'capitalize'}]}>{x}</Text></Pressable>)}</View>
      <TextInput value={minutes} onChangeText={setMinutes} keyboardType="numeric" accessibilityLabel="Session minutes" placeholder="Minutes per session" placeholderTextColor={c.muted} style={styles.input}/>
      <Action label="Save training days" disabled={busy||weekdays.length===0||!Number.isInteger(num(minutes))||num(minutes)<15||num(minutes)>180} onPress={()=>run('Training days saved.',()=>client.from('member_fitness_profiles').insert({gym_id:gymId,member_id:memberId,goal,experience,days_per_week:weekdays.length,workout_weekdays:weekdays,preferred_weekdays:weekdays,session_minutes:num(minutes)}))}/>
    </View>:<View style={styles.panel}><Text style={styles.label}>Your training days</Text><DayPicker selected={profile.workout_weekdays} onChange={()=>{}} disabled/><Text style={styles.body}>Your coach approves schedule changes. {profile.days_per_week} planned days per week · {profile.session_minutes} min per session.</Text></View>}
    <View style={styles.panel}><Text style={styles.label}>{due?'Coach-approved training':'Your personalised preview'}</Text><Text style={styles.title}>{plan?.title||'Your plan is being prepared'}</Text>
      {due&&<Text style={styles.body}>Scheduled {fmt(due.scheduled_date)} · {plan?.duration_minutes??45} min</Text>}
      {!due&&preview&&<Text style={styles.body}>Planned {fmt(preview.planned_date)} · {plan?.duration_minutes??45} min · Awaiting trainer review before you can start.</Text>}
      {missedCount>0&&<Text style={styles.body}>{missedCount} earlier assigned workout{missedCount===1?'':'s'} missed. Your trainer can reschedule these.</Text>}
      {!due&&!active&&!preview&&<Text style={styles.body}>Your trainer will prescribe a workout after reviewing your training days.</Text>}
      {due&&!versionId&&<Text style={styles.body}>Your trainer is adding exercise details before this workout can start.</Text>}
      {planExercises.map(e=>{const library=rows('library').find(x=>x.id===e.exercise_id);return <View key={e.id} style={{borderTopWidth:1,borderColor:c.border,paddingVertical:9}}><Text style={[styles.body,{color:c.text,fontFamily:typography.label}]}>{e.sequence}. {library?.name||'Exercise'} · {e.sets_target} sets × {e.reps_target}</Text><Text style={styles.body}>{e.load_target||'Trainer to assess load'} · Rest {e.rest_seconds}s</Text><Pressable accessibilityRole="button" onPress={()=>setTutorial(tutorial===e.id?null:e.id)}><Text style={[styles.body,{color:c.accent,marginTop:5}]}>{tutorial===e.id?'Hide technique guide':'View technique guide'}</Text></Pressable>{tutorial===e.id&&<><Text style={[styles.body,{marginTop:6}]}>{e.instructions||library?.instructions||'Ask your trainer to demonstrate this exercise before you start.'}</Text>{typeof library?.demo_url==='string'&&/^https:\/\//.test(library.demo_url)&&<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(library.demo_url)}><Text style={[styles.body,{color:c.accent,marginTop:5}]}>Watch approved tutorial ↗</Text></Pressable>}</>}</View>})}
      <Text style={[styles.label,{marginTop:16}]}>Your next training days</Text>{rows('recommendations').filter(r=>r.planned_date>=gymDay).slice(0,7).map(r=>{const p=rows('plans').find(x=>x.id===r.plan_id);return <Text key={r.id} style={[styles.body,{paddingVertical:4}]}>{fmt(r.planned_date)} · {p?.title||r.focus_label} · {r.status==='approved'?'Coach approved':'Awaiting review'}</Text>})}
      {!active&&due&&profile&&versionId&&planExercises.length>0&&<Action label={due.scheduled_date===gymDay?'Start assigned workout':'Workout opens on assigned day'} disabled={busy||due.scheduled_date!==gymDay} onPress={()=>run('Workout started. Record each set for trainer review.',()=>client.from('workout_sessions').insert({gym_id:gymId,member_id:memberId,plan_id:due.plan_id,status:'in_progress'}))}/>}
    </View>
    {active&&<View><TrainingTimer startedAt={active.started_at} targetMinutes={plan?.duration_minutes??45}/><Text style={[styles.title,{marginVertical:12}]}>Today's exercises</Text><Text style={[styles.body,{marginBottom:12}]}>Record your work. Your assigned trainer verifies every set and exercise before it counts.</Text>
      {instances.map(e=>{const sets=rows('sets').filter(s=>s.instance_id===e.id);const input=setInput[e.id]||{reps:'',load:''};return <View key={e.id} style={styles.panel}><Text style={styles.label}>{e.status.replaceAll('_',' ')}</Text><Text style={styles.title}>{e.exercise_name_snapshot}</Text><Text style={styles.body}>{e.planned_sets} sets × {e.reps_target} · {e.load_target||'Trainer to assess load'} · {e.rest_seconds}s rest</Text>{e.instructions&&<Text style={[styles.body,{marginTop:5}]}>{e.instructions}</Text>}
        {sets.map(s=><Text key={s.id} style={[styles.body,{marginTop:6}]}>Set {s.set_number}: {s.actual_reps??'—'} reps {s.actual_load!=null?'· '+s.actual_load+' '+(s.load_unit||'kg'):''} · {s.verification_status}</Text>)}
        {!e.status.startsWith('verified')&&e.status!=='not_completed'&&e.status!=='skipped'&&<><View style={[styles.row,{marginTop:10}]}><TextInput value={input.reps} onChangeText={value=>setSetInput(old=>({...old,[e.id]:{...input,reps:value}}))} keyboardType="numeric" accessibilityLabel={'Reps for '+e.exercise_name_snapshot} placeholder="Reps" placeholderTextColor={c.muted} style={[styles.input,{flex:1,minWidth:80}]}/><TextInput value={input.load} onChangeText={value=>setSetInput(old=>({...old,[e.id]:{...input,load:value}}))} keyboardType="numeric" accessibilityLabel={'Load for '+e.exercise_name_snapshot} placeholder="Load kg (optional)" placeholderTextColor={c.muted} style={[styles.input,{flex:1,minWidth:140}]}/></View>
          <Action label="Record set" secondary disabled={busy||!input.reps||!Number.isInteger(num(input.reps))} onPress={()=>run('Set recorded for coach review.',()=>client.from('exercise_set_records').insert({gym_id:gymId,instance_id:e.id,set_number:sets.length+1,actual_reps:num(input.reps),actual_load:input.load?num(input.load):null,load_unit:input.load?'kg':null}))}/>
          <Action label={e.status==='awaiting_trainer'?'Awaiting trainer verification':'Send exercise for trainer review'} disabled={busy||sets.length===0||e.status==='awaiting_trainer'} onPress={()=>run('Exercise sent to your trainer.',()=>client.from('exercise_instances').update({status:'awaiting_trainer'}).eq('id',e.id))}/>
        </>}
      </View>})}
      {!instances.length&&<Notice message="This session has no exercise snapshot. Ask your trainer to publish a new plan version." error/>}
    </View>}
    <Action label="Refresh workout" secondary disabled={busy} onPress={()=>void load()}/>
  </View>;
}

/** Trainer edits draft versions, verifies actuals and finalizes sessions. */
export function TrainerVerificationScreen({client,gymId,trainerId,onChanged,role='trainer'}:TrainerProps) {
  const {c,styles}=useWorkoutUI();
  const [data,setData]=useState<Record<string,Row[]>>({}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [newTitle,setNewTitle]=useState('');
  const [planId,setPlanId]=useState(''),[draftId,setDraftId]=useState(''),[exerciseId,setExerciseId]=useState(''),[setsTarget,setSetsTarget]=useState('3'),[repsTarget,setRepsTarget]=useState('8-12'),[reason,setReason]=useState<Record<string,string>>({});
  const [exerciseEdits,setExerciseEdits]=useState<Record<string,{sets:string;reps:string}>>({});
  const load=useCallback(async(silent=false)=>{
    if(!silent)setLoading(true);
    const fetches:Record<string,any>={
      assignments:role==='owner'?client.from('gym_memberships').select('user_id').eq('gym_id',gymId).eq('role','member').eq('status','active'):client.from('trainer_assignments').select('member_id').eq('gym_id',gymId).eq('trainer_id',trainerId),
      fitnessProfiles:client.from('member_fitness_profiles').select('member_id,workout_weekdays,goal,focus_parts,limitations').eq('gym_id',gymId),
      recommendations:client.from('member_workout_recommendations').select('id,member_id,planned_date,plan_id,status,focus_label').eq('gym_id',gymId).order('planned_date').limit(150),
      gym:client.from('gyms').select('timezone').eq('id',gymId),
      slots:client.from('gym_slots').select('id,starts_at,ends_at').eq('gym_id',gymId).gte('ends_at',new Date().toISOString()).limit(100),
      bookings:client.from('slot_bookings').select('id,slot_id,user_id,status').eq('gym_id',gymId).eq('status','confirmed').limit(200),
      profiles:client.from('profiles').select('id,display_name'),
      plans:client.from('workout_plans').select('id,title').eq('gym_id',gymId),
      versions:client.from('workout_plan_versions').select('id,plan_id,version_no,status,created_by').eq('gym_id',gymId).order('created_at',{ascending:false}),
      library:client.from('exercise_library').select('id,name,exercise_type,equipment').eq('is_active',true).order('name'),
      planExercises:client.from('workout_plan_exercises').select('id,version_id,sequence,sets_target,reps_target,exercise_id,rest_seconds').eq('gym_id',gymId).order('sequence'),
      instances:client.from('exercise_instances').select('id,member_id,session_id,exercise_name_snapshot,sequence,planned_sets,verified_sets,status,created_at').eq('gym_id',gymId).order('created_at',{ascending:false}).limit(100),
      sets:client.from('exercise_set_records').select('id,instance_id,set_number,actual_reps,actual_load,load_unit,verification_status').eq('gym_id',gymId).order('created_at').limit(500),
      sessions:client.from('workout_sessions').select('id,member_id,status,started_at').eq('gym_id',gymId).order('started_at',{ascending:false}).limit(50),
      prescribed:client.from('member_workout_assignments').select('id,member_id,plan_id,scheduled_date,completed_at').eq('gym_id',gymId).order('scheduled_date'),
    };
    const results=await Promise.all(Object.entries(fetches).map(async([key,q])=>[key,await q] as const));
    const failed=results.find(([,r])=>r.error);
    if(failed)setError(failed[1].error.message);
    else {setData(Object.fromEntries(results.map(([key,r])=>[key,r.data??[]])));setError('');}
    setLoading(false);
  },[client,gymId,trainerId,role]);
  useEffect(()=>{void load(); const timer=setInterval(()=>{if(AppState.currentState==='active')void load(true)},15000);const sub=AppState.addEventListener('change',state=>{if(state==='active')void load(true)});return()=>{clearInterval(timer);sub.remove();}},[load]);
  const rows=(key:string)=>data[key]??[];
  const selectedPlan=planId||rows('plans')[0]?.id||'';
  const draft=rows('versions').find(v=>v.id===draftId)||rows('versions').find(v=>v.plan_id===selectedPlan&&v.status==='draft');
  const chosenExercise=exerciseId||rows('library')[0]?.id||'';
  const members=rows('assignments').map(a=>a.member_id||a.user_id);
  const nameOf=(id:string)=>rows('profiles').find(p=>p.id===id)?.display_name||'Member';
  const queue=rows('instances').filter(e=>role==='trainer'&&members.includes(e.member_id)&&!['verified_completed','verified_partial','not_completed','skipped','replaced'].includes(e.status));
  const gymDay=new Date().toLocaleDateString('sv-SE',{timeZone:rows('gym')[0]?.timezone||'Asia/Kolkata'});
  const pendingDrafts=rows('recommendations').filter(r=>members.includes(r.member_id)&&r.status==='awaiting_review'&&r.planned_date>=gymDay);
  async function run(label:string,request:()=>Promise<any>) {
    setBusy(true);setError('');setNotice('');
    try{const result=await request();if(result.error)throw result.error;setNotice(label);await load();onChanged?.();return result;}
    catch(e:any){setError(e?.message||'Could not save this change.');return null;}
    finally{setBusy(false);}
  }
  if(loading&&!Object.keys(data).length)return <ActivityIndicator color={c.accent}/>;
  return <View>
    <Notice message={error} error/><ActivityFeedback message={notice}/>
    <View style={styles.panel}><Text style={styles.label}>Coach's studio</Text><Text style={styles.title}>Exercise review</Text><Text style={styles.body}>{queue.length} exercise{queue.length===1?'':'s'} awaiting a trainer result. A member's entry never counts until verified.</Text></View>
    <View style={styles.panel}><Text style={styles.label}>Booked members today</Text><Text style={styles.title}>Session briefing</Text>{rows('bookings').filter(b=>members.includes(b.user_id)&&rows('slots').some(s=>s.id===b.slot_id&&new Date(s.starts_at).toLocaleDateString('sv-SE',{timeZone:rows('gym')[0]?.timezone||'Asia/Kolkata'})===gymDay)).map(b=>{const slot=rows('slots').find(s=>s.id===b.slot_id);const assignment=rows('prescribed').find(a=>a.member_id===b.user_id&&a.scheduled_date===gymDay&&!a.completed_at);const recommendation=rows('recommendations').find(r=>r.member_id===b.user_id&&r.planned_date===gymDay);const p=rows('plans').find(x=>x.id===(assignment?.plan_id||recommendation?.plan_id));return <View key={b.id} style={{borderTopWidth:1,borderColor:c.border,paddingVertical:9}}><Text style={[styles.body,{color:c.text,fontFamily:typography.label}]}>{nameOf(b.user_id)} · {slot?new Date(slot.starts_at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):'Booked'}</Text><Text style={styles.body}>{p?.title||'Workout draft pending'} · {assignment?'Approved':recommendation?'Needs review':'Not yet assigned'}</Text>{recommendation&&<Action label="Open today's draft" secondary onPress={()=>{setPlanId(recommendation.plan_id);setDraftId('')}}/>}</View>})}{!rows('bookings').some(b=>members.includes(b.user_id)&&rows('slots').some(s=>s.id===b.slot_id&&new Date(s.starts_at).toLocaleDateString('sv-SE',{timeZone:rows('gym')[0]?.timezone||'Asia/Kolkata'})===gymDay))&&<Text style={styles.body}>No assigned members have a confirmed slot today.</Text>}</View>
    <View style={styles.panel}><Text style={styles.label}>System-generated plans</Text><Text style={styles.title}>Review before publishing</Text><Text style={styles.body}>These drafts use the member's selected days, goal and focus. Check limitations and adjust exercises before approval. Loads are left for trainer assessment.</Text>{pendingDrafts.slice(0,20).map(r=>{const p=rows('plans').find(x=>x.id===r.plan_id);return <View key={r.id} style={{borderTopWidth:1,borderColor:c.border,paddingVertical:9}}><Text style={[styles.body,{color:c.text,fontFamily:typography.label}]}>{nameOf(r.member_id)} · {fmt(r.planned_date)}</Text><Text style={styles.body}>{p?.title||r.focus_label}</Text>{rows('fitnessProfiles').find(f=>f.member_id===r.member_id)?.limitations&&<Text style={[styles.body,{color:c.danger}]}>Trainer review: {rows('fitnessProfiles').find(f=>f.member_id===r.member_id)?.limitations}</Text>}<Action label="Review exercises" secondary onPress={()=>{setPlanId(r.plan_id);setDraftId('')}}/></View>})}{!pendingDrafts.length&&<Text style={styles.body}>No generated plans need approval.</Text>}</View>
    {queue.map(e=>{const sets=rows('sets').filter(s=>s.instance_id===e.id),verified=sets.filter(s=>s.verification_status==='verified').length;return <View key={e.id} style={styles.panel}><Text style={styles.label}>{nameOf(e.member_id)} · {e.status.replaceAll('_',' ')}</Text><Text style={styles.title}>{e.exercise_name_snapshot}</Text><Text style={styles.body}>Target {e.planned_sets} sets · {verified} verified</Text>
      {sets.map(s=><View key={s.id} style={{borderTopWidth:1,borderColor:c.border,paddingTop:8,marginTop:8}}><Text style={styles.body}>Set {s.set_number}: {s.actual_reps??'—'} reps {s.actual_load!=null?'· '+s.actual_load+' '+(s.load_unit||'kg'):''} · {s.verification_status}</Text>{s.verification_status==='pending'&&<View style={styles.row}><Action label="Verify set" disabled={busy} onPress={()=>run('Set verified.',()=>client.from('exercise_set_records').update({verification_status:'verified'}).eq('id',s.id))}/><Action label="Reject set" secondary disabled={busy} onPress={()=>run('Set rejected.',()=>client.from('exercise_set_records').update({verification_status:'rejected'}).eq('id',s.id))}/></View>}</View>)}
      <TextInput value={reason[e.id]||''} onChangeText={value=>setReason(old=>({...old,[e.id]:value}))} accessibilityLabel={'Verification reason for '+e.exercise_name_snapshot} placeholder="Reason for partial / not done" placeholderTextColor={c.muted} style={[styles.input,{marginTop:12}]}/>
      <Action label="Verify exercise complete" disabled={busy||verified<e.planned_sets} onPress={()=>run('Exercise verified complete.',()=>client.from('exercise_instances').update({status:'verified_completed'}).eq('id',e.id))}/>
      <View style={styles.row}><Action label="Partial" secondary disabled={busy||!(reason[e.id]||'').trim()} onPress={()=>run('Partial result recorded.',()=>client.from('exercise_instances').update({status:'verified_partial',verification_reason:reason[e.id].trim()}).eq('id',e.id))}/><Action label="Not done" secondary disabled={busy||!(reason[e.id]||'').trim()} onPress={()=>run('Exercise marked not done.',()=>client.from('exercise_instances').update({status:'not_completed',verification_reason:reason[e.id].trim()}).eq('id',e.id))}/></View>
    </View>})}
    {!queue.length&&<Notice message="No exercises need review. Assign a published version and ask members to log their sets."/>}
    {rows('sessions').filter(s=>role==='trainer'&&members.includes(s.member_id)&&s.status==='in_progress').map(s=>{const instances=rows('instances').filter(e=>e.session_id===s.id),allReviewed=instances.length>0&&instances.every(e=>['verified_completed','verified_partial','not_completed','skipped','replaced'].includes(e.status));return <View key={s.id} style={styles.panel}><Text style={styles.label}>Session · {nameOf(s.member_id)}</Text><Text style={styles.body}>{instances.length} exercises · Started {new Date(s.started_at).toLocaleString()}</Text><Action label="Finalize reviewed workout" disabled={busy||!allReviewed} onPress={()=>run('Workout finalized.',()=>client.rpc('finalize_verified_workout',{p_session_id:s.id}))}/>{!allReviewed&&<Text style={styles.body}>Verify each exercise before finalizing. The server enforces ten minutes of training.</Text>}</View>})}
    <View style={styles.panel}><Text style={styles.title}>Create a workout</Text><TextInput accessibilityLabel="Workout title" value={newTitle} onChangeText={setNewTitle} placeholder="e.g. Upper body strength" placeholderTextColor={c.muted} maxLength={100} style={styles.input}/><Action label="Create workout plan" disabled={busy||!newTitle.trim()} onPress={()=>run('Plan created. Add exercises, publish the version, then assign it.',()=>client.from('workout_plans').insert({gym_id:gymId,title:newTitle.trim(),created_by:trainerId,is_published:true,duration_minutes:45}).select('id')).then(result=>{if(result?.data?.[0]){setPlanId(result.data[0].id);setDraftId('');setNewTitle('');}})}/></View>
    <View style={styles.panel}><Text style={styles.label}>Versioned training plan</Text><Text style={styles.title}>Build exercise details</Text><Text style={styles.body}>New versions preserve the exercises and targets used by earlier completed sessions.</Text>
      <View style={[styles.row,{marginTop:10}]}>{rows('plans').map(p=><Pressable key={p.id} onPress={()=>{setPlanId(p.id);setDraftId('')}} style={[styles.chip,selectedPlan===p.id&&{borderColor:c.accent}]}><Text style={[styles.body,{color:selectedPlan===p.id?c.accent:c.text}]}>{p.title}</Text></Pressable>)}</View>
      {!rows('plans').length&&<Text style={styles.body}>Create your first workout above, then add its exercises here.</Text>}
      {selectedPlan&&!draft&&<Action label="Create editable version" disabled={busy} onPress={()=>run('Draft version created.',()=>client.from('workout_plan_versions').insert({gym_id:gymId,plan_id:selectedPlan}).select('id')).then(r=>{if(r?.data?.[0]?.id)setDraftId(r.data[0].id)})}/>}
      {draft&&<><Text style={[styles.body,{marginTop:12}]}>Draft version {draft.version_no}</Text>{rows('planExercises').filter(e=>e.version_id===draft.id).map(e=>{const edit=exerciseEdits[e.id]||{sets:String(e.sets_target),reps:e.reps_target};return <View key={e.id} style={{paddingVertical:7,borderTopWidth:1,borderColor:c.border}}><Text style={styles.body}>{e.sequence}. {rows('library').find(x=>x.id===e.exercise_id)?.name||'Exercise'}</Text><View style={styles.row}><TextInput accessibilityLabel="Edited sets" value={edit.sets} onChangeText={sets=>setExerciseEdits(old=>({...old,[e.id]:{...edit,sets}}))} keyboardType="number-pad" style={[styles.input,{width:72}]} placeholderTextColor={c.muted}/><TextInput accessibilityLabel="Edited reps" value={edit.reps} onChangeText={reps=>setExerciseEdits(old=>({...old,[e.id]:{...edit,reps}}))} style={[styles.input,{width:120}]} placeholderTextColor={c.muted}/><Action label="Save target" secondary disabled={busy||!Number.isInteger(num(edit.sets))||num(edit.sets)<1||num(edit.sets)>20||!edit.reps.trim()} onPress={()=>run('Target updated.',()=>client.from('workout_plan_exercises').update({sets_target:num(edit.sets),reps_target:edit.reps.trim()}).eq('id',e.id))}/></View></View>})}
        <Text style={[styles.label,{marginTop:13}]}>Approved exercise</Text><View style={styles.row}>{rows('library').slice(0,14).map(e=><Pressable key={e.id} onPress={()=>setExerciseId(e.id)} style={[styles.chip,chosenExercise===e.id&&{borderColor:c.accent}]}><Text style={[styles.body,{color:chosenExercise===e.id?c.accent:c.text}]}>{e.name}</Text></Pressable>)}</View>
        <View style={styles.row}><TextInput value={setsTarget} onChangeText={setSetsTarget} keyboardType="numeric" accessibilityLabel="Target sets" placeholder="Sets" placeholderTextColor={c.muted} style={[styles.input,{flex:1,minWidth:90}]}/><TextInput value={repsTarget} onChangeText={setRepsTarget} accessibilityLabel="Target reps" placeholder="Reps or time" placeholderTextColor={c.muted} style={[styles.input,{flex:1,minWidth:110}]}/></View>
        <Action label="Add exercise to draft" disabled={busy||!chosenExercise||!Number.isInteger(num(setsTarget))||num(setsTarget)<1} onPress={()=>run('Exercise added to draft.',()=>client.from('workout_plan_exercises').insert({gym_id:gymId,version_id:draft.id,exercise_id:chosenExercise,sequence:rows('planExercises').filter(e=>e.version_id===draft.id).length+1,sets_target:num(setsTarget),reps_target:repsTarget||'8-12',rest_seconds:90,pq_eligible:true}))}/>
        {rows('recommendations').some(r=>r.plan_id===draft.plan_id)&&<Action label="Approve reviewed plan and assign" disabled={busy||!rows('planExercises').some(e=>e.version_id===draft.id)} onPress={()=>{const recommendation=rows('recommendations').find(r=>r.plan_id===draft.plan_id&&r.status==='awaiting_review');if(recommendation)void run('Workout approved and assigned.',()=>client.rpc('approve_member_workout',{p_recommendation_id:recommendation.id})).then(()=>{setDraftId('');setPlanId('')});}}/>}
        {!rows('recommendations').some(r=>r.plan_id===draft.plan_id)&&<Action label="Publish reviewed version" secondary disabled={busy||!rows('planExercises').some(e=>e.version_id===draft.id)} onPress={()=>run('Exercise plan published.',()=>client.from('workout_plan_versions').update({status:'published'}).eq('id',draft.id)).then(()=>setDraftId(''))}/>}
      </>}
    </View>
    <View style={styles.panel}><Text style={styles.label}>Assign a training day</Text><Text style={styles.body}>Select a published workout and athlete. The server picks the next day in their approved schedule.</Text>
      {members.map(id=><View key={id}><Text style={[styles.body,{color:c.text,marginTop:9}]}>{nameOf(id)}</Text>{!rows('fitnessProfiles').some(p=>p.member_id===id)&&<Text style={styles.body}>Waiting for this member to choose training days.</Text>}{rows('plans').filter(p=>rows('versions').some(v=>v.plan_id===p.id&&v.status==='published')).map(p=><Action key={p.id} label={'Assign '+p.title} secondary disabled={busy||!rows('fitnessProfiles').some(x=>x.member_id===id)||rows('prescribed').some(a=>a.member_id===id&&a.plan_id===p.id&&!a.completed_at)} onPress={()=>run('Workout assigned to '+nameOf(id)+'.',()=>client.from('member_workout_assignments').insert({gym_id:gymId,member_id:id,plan_id:p.id}))}/>)}</View>)}
    </View>
    <Action label="Refresh coaching queue" secondary disabled={busy} onPress={()=>void load()}/>
  </View>;
}
