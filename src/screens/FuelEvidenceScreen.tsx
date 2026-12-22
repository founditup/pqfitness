import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, Pressable, Text, TextInput, View} from 'react-native';
import {CameraView, useCameraPermissions} from 'expo-camera';
import * as Crypto from 'expo-crypto';
import {decode} from 'base64-arraybuffer';
import {typography, useFitnessTheme} from '../themes';
import {ActivityButton,ActivityFeedback,ActivityQuest} from '../game/ActivityQuest';

type Row = Record<string, any>;
type Props = {client:any; gymId:string; memberId:string; onChanged?:()=>void; demo?:boolean;characterRank?:number};
const BUCKET='pq-meal-evidence';
const mealNames:Record<string,string>={early_morning:'Early morning',breakfast:'Breakfast',mid_morning:'Mid-morning',lunch:'Lunch',pre_workout:'Pre-workout',post_workout:'Post-workout',dinner:'Dinner',bedtime:'Bedtime',snack:'Snack'};
const mealOrder=Object.keys(mealNames);

/** Member food and water evidence. Meal points enter PQ only after staff accepts a camera capture. */
export function FuelEvidenceScreen({client,gymId,memberId,onChanged,demo=false,characterRank=0}:Props) {
  const {theme:c}=useFitnessTheme();
  const [permission,requestPermission]=useCameraPermissions();
  const camera=useRef<CameraView>(null);
  const [ready,setReady]=useState(false);
  const [cameraFor,setCameraFor]=useState<Row|null>(null);
  const [preview,setPreview]=useState<{uri:string;base64:string}|null>(null);
  const [assignments,setAssignments]=useState<Row[]>([]);
  const [captures,setCaptures]=useState<Row[]>([]);
  const [entries,setEntries]=useState<Row[]>([]);
  const [dietType,setDietType]=useState<'vegetarian'|'non_vegetarian'>('vegetarian');
  const [target,setTarget]=useState<number|null>(null);
  const [today,setToday]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);
    const gym=await client.from('gyms').select('timezone').eq('id',gymId).maybeSingle();
    if(gym.error){setError(gym.error.message);setLoading(false);return;}
    const localDay=new Date().toLocaleDateString('sv-SE',{timeZone:gym.data?.timezone||'Asia/Kolkata'});
    if(!demo){const prepared=await client.rpc('prepare_member_meals',{p_gym_id:gymId});if(prepared.error){setError(prepared.error.message);setLoading(false);return;}}
    const results=await Promise.all([
      client.from('member_meal_assignments').select('id,meal_type,meal_reference,scheduled_date').eq('gym_id',gymId).eq('member_id',memberId).eq('scheduled_date',localDay),
      client.from('member_meal_captures').select('id,assignment_id,review_status,rejection_reason,received_at').eq('gym_id',gymId).eq('member_id',memberId).order('received_at',{ascending:false}),
      client.from('member_hydration_targets').select('target_ml').eq('gym_id',gymId).eq('member_id',memberId).maybeSingle(),
      client.from('member_hydration_entries').select('id,amount_ml,status,local_date,received_at').eq('gym_id',gymId).eq('member_id',memberId).eq('local_date',localDay).order('received_at',{ascending:false}),
      client.from('member_diet_preferences').select('diet_type').eq('gym_id',gymId).eq('member_id',memberId).maybeSingle(),
    ]);
    const failure=results.find(r=>r.error);
    if(failure)setError(failure.error.message);
    else {
      setToday(localDay);setAssignments((results[0].data??[]).sort((a:Row,b:Row)=>mealOrder.indexOf(a.meal_type)-mealOrder.indexOf(b.meal_type)));setCaptures(results[1].data??[]);
      setTarget(results[2].data?.target_ml??null);setEntries(results[3].data??[]);setError('');
      setDietType(results[4].data?.diet_type==='non_vegetarian'?'non_vegetarian':'vegetarian');
    }
    setLoading(false);
  },[client,gymId,memberId]);
  useEffect(()=>{void load()},[load]);

  const panel={backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:20,padding:17,marginBottom:12} as const;
  const label={color:c.muted,fontFamily:typography.label,fontSize:11,letterSpacing:1.1,textTransform:'uppercase' as const};
  const title={color:c.text,fontFamily:typography.title,fontSize:21};
  const body={color:c.muted,fontFamily:typography.body,fontSize:13,lineHeight:19};
  const button={backgroundColor:c.accent,borderRadius:12,paddingVertical:12,paddingHorizontal:15,alignItems:'center' as const,marginTop:11};
  const buttonText={color:c.ink,fontFamily:typography.label,fontSize:12};
  const water=entries.filter(x=>x.status==='valid').reduce((sum,x)=>sum+(x.amount_ml||0),0);
  const verifiedMeals=assignments.filter(a=>captures.find(x=>x.assignment_id===a.id)?.review_status==='accepted').length;

  async function addWater(ml:number){
    setBusy(true);setError('');setNotice('');
    try{
      const result=await client.from('member_hydration_entries').insert({gym_id:gymId,member_id:memberId,amount_ml:ml,client_created_at:new Date().toISOString(),idempotency_key:Crypto.randomUUID()});
      if(result.error)throw result.error;
      setNotice(`${ml} ml logged.`);await load();onChanged?.();
    }catch(e:any){setError(e.message||'Could not log water.');}
    finally{setBusy(false);}
  }
  async function changeDietType(next:'vegetarian'|'non_vegetarian'){
    setBusy(true);setError('');
    try{const result=await client.from('member_diet_preferences').upsert({gym_id:gymId,member_id:memberId,diet_type:next,updated_at:new Date().toISOString()},{onConflict:'gym_id,member_id'});
      if(result.error)throw result.error;setDietType(next);setNotice('Food preference saved. New daily plans use this choice.');}
    catch(e:any){setError(e.message||'Could not save food preference.');}
    finally{setBusy(false);}
  }

  async function openCamera(assignment:Row){
    setError('');setNotice('');setPreview(null);setReady(false);
    if(!permission?.granted){
      const response=await requestPermission();
      if(!response.granted){setError('Camera access is needed to capture a live meal photo.');return;}
    }
    setCameraFor(assignment);
  }
  async function takePhoto(){
    if(!ready||!camera.current)return;
    setBusy(true);setError('');
    try{
      const photo=await camera.current.takePictureAsync({base64:true,quality:0.65});
      if(!photo?.base64)throw new Error('Camera did not return an image. Try again.');
      setPreview({uri:photo.uri,base64:photo.base64});
    }catch(e:any){setError(e.message||'Could not take photo.');}
    finally{setBusy(false);}
  }
  async function submitPhoto(){
    if(!preview||!cameraFor)return;
    setBusy(true);setError('');setNotice('');
    try{
      const id=Crypto.randomUUID(),path=`${memberId}/${id}.jpg`;
      const upload=await client.storage.from(BUCKET).upload(path,decode(preview.base64),{contentType:'image/jpeg',upsert:false});
      if(upload.error)throw upload.error;
      const result=await client.from('member_meal_captures').insert({
        assignment_id:cameraFor.id,gym_id:gymId,member_id:memberId,storage_key:path,
        submission_id:id,captured_at:new Date().toISOString(),
      });
      if(result.error)throw result.error;
      setPreview(null);setCameraFor(null);setNotice('Meal photo sent for trainer review.');
      await load();onChanged?.();
    }catch(e:any){setError(e.message||'Could not submit meal photo.');}
    finally{setBusy(false);}
  }

  if(loading&&!today)return <ActivityIndicator color={c.accent} style={{marginVertical:24}}/>;
  if(cameraFor&&!preview)return <View style={panel}>
    <Text style={label}>Live meal photo</Text><Text style={[title,{marginVertical:7}]}>{mealNames[cameraFor.meal_type]||cameraFor.meal_type}</Text>
    <Text style={[body,{marginBottom:12}]}>Capture your meal now. Your trainer reviews it before points are awarded.</Text>
    <CameraView ref={camera} facing="back" onCameraReady={()=>setReady(true)} style={{height:310,borderRadius:16,overflow:'hidden'}}/>
    <ActivityButton accessibilityRole="button" accessibilityState={{disabled:!ready||busy}} disabled={!ready||busy} onPress={()=>void takePhoto()} style={[button,(!ready||busy)&&{opacity:.5}]}><Text style={buttonText}>{ready?'Take photo':'Opening camera…'}</Text></ActivityButton>
    <ActivityButton accessibilityRole="button" onPress={()=>setCameraFor(null)} style={[button,{backgroundColor:c.surfaceRaised}]}><Text style={[buttonText,{color:c.text}]}>Cancel</Text></ActivityButton>
    {!!error&&<Text style={[body,{color:c.danger,marginTop:10}]}>{error}</Text>}
  </View>;
  if(preview&&cameraFor)return <View style={panel}>
    <Text style={label}>Review photo</Text><Image source={{uri:preview.uri}} style={{width:'100%',height:310,borderRadius:16,marginTop:12}} resizeMode="cover"/>
    <ActivityButton accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>void submitPhoto()} style={[button,busy&&{opacity:.5}]}><Text style={buttonText}>{busy?'Sending…':'Send for review'}</Text></ActivityButton>
    <ActivityButton accessibilityRole="button" disabled={busy} onPress={()=>{setPreview(null);setReady(false)}} style={[button,{backgroundColor:c.surfaceRaised}]}><Text style={[buttonText,{color:c.text}]}>Retake</Text></ActivityButton>
    {!!error&&<Text style={[body,{color:c.danger,marginTop:10}]}>{error}</Text>}
  </View>;
  return <View>
    <ActivityFeedback message={notice}/>
    <ActivityQuest rank={characterRank} title="Fuel your next level" subtitle="Capture your planned meals for coach review. Only accepted meals count toward this quest." completed={verifiedMeals} total={assignments.length} unit="verified meals" pose={verifiedMeals&&verifiedMeals===assignments.length?6:1}/>
    <View style={panel}>
      <Text style={label}>Fuel · {today}</Text><Text style={[title,{marginTop:7,marginBottom:5}]}>Meals on your plan</Text>
      <Text style={body}>{demo?'This is a preview. Sign in to a connected gym account to capture meal evidence.':'Your fitness goal selects a seven-day Indian meal template. A coach may adjust it. Live photos require coach verification for PQ points.'}</Text>
      <View style={{flexDirection:'row',gap:8,marginTop:12}}>{([['vegetarian','Vegetarian'],['non_vegetarian','Non-vegetarian']] as const).map(([key,name])=><ActivityButton key={key} accessibilityRole="button" accessibilityState={{selected:dietType===key,disabled:busy||demo}} disabled={busy||demo} onPress={()=>void changeDietType(key)} style={{flex:1,padding:10,borderRadius:10,borderWidth:1,borderColor:dietType===key?c.accent:c.border,backgroundColor:dietType===key?c.accentWash:c.surfaceRaised}}><Text style={[buttonText,{color:dietType===key?c.accent:c.text,textAlign:'center'}]}>{name}</Text></ActivityButton>)}</View>
      <Text style={[body,{fontSize:11,marginTop:8}]}>Food preference changes apply from the next daily plan. Portions and calorie needs should be reviewed by your dietician.</Text>
      {!assignments.length&&<Text style={[body,{marginTop:15}]}>Your daily plan will appear after fitness onboarding. Contact your coach if it remains empty.</Text>}
      {assignments.map(a=>{
        const latest=captures.find(x=>x.assignment_id===a.id);
        const status=latest?.review_status;
        return <View key={a.id} style={{borderTopColor:c.border,borderTopWidth:1,paddingTop:12,marginTop:12}}>
          <Text style={[label,{color:c.accent}]}>{mealNames[a.meal_type]||a.meal_type}</Text>
          <Text style={[body,{color:c.text,fontFamily:typography.label,marginTop:4}]}>{a.meal_reference}</Text>
          <Text style={[body,{marginTop:4,color:status==='rejected'?c.danger:c.muted}]}>{status==='accepted'?'Verified by coach':status==='pending'?'Awaiting coach review':status==='needs_review'?'Coach requested a closer review':status==='rejected'?`Needs a new photo${latest?.rejection_reason?': '+latest.rejection_reason:''}`:'No photo yet'}</Text>
          {(!status||status==='rejected')&&<ActivityButton accessibilityRole="button" disabled={demo} accessibilityState={{disabled:demo}} onPress={()=>void openCamera(a)} style={[button,demo&&{opacity:.45}]}><Text style={buttonText}>Capture {mealNames[a.meal_type]||'meal'}</Text></ActivityButton>}
        </View>;
      })}
    </View>
    <View style={panel}>
      <Text style={label}>Hydration</Text><Text style={[title,{marginTop:7}]}>{(water/1000).toFixed(1)} L <Text style={{fontSize:14,color:c.muted}}> / {target?`${(target/1000).toFixed(1)} L`:'target pending'}</Text></Text>
      <View style={{marginTop:14}}><ActivityQuest rank={characterRank} title="Hydration quest" subtitle={target&&water>=target?'Daily target reached. Keep following your coach’s guidance.':'Log the water you actually drink. Your coach sets your daily target.'} completed={water} total={target||0} unit="ml logged" pose={target&&water>=target?6:5}/></View>
      <Text style={[body,{marginTop:9}]}>{target?'Your coach-set daily water target helps track hydration.':'Your trainer will set a daily water target.'}</Text>
      <View style={{flexDirection:'row',gap:8,marginTop:5}}>{[250,500,750].map(ml=><ActivityButton key={ml} accessibilityRole="button" accessibilityState={{disabled:busy||!target||demo}} disabled={busy||!target||demo} onPress={()=>void addWater(ml)} style={[button,{flex:1,backgroundColor:c.surfaceRaised,borderColor:c.border,borderWidth:1},(busy||!target||demo)&&{opacity:.5}]}><Text style={[buttonText,{color:c.text}]}>+{ml} ml</Text></ActivityButton>)}</View>
    </View>

    {!!error&&<Text style={[body,{color:c.danger,marginBottom:8}]}>{error}</Text>}
    <ActivityButton accessibilityRole="button" disabled={busy} onPress={()=>void load()} style={[button,{backgroundColor:c.surfaceRaised,marginBottom:18}]}><Text style={[buttonText,{color:c.text}]}>Refresh fuel</Text></ActivityButton>
  </View>;
}

/** A gym owner sees every member; a trainer sees only their assigned members. */
export function StaffFuelScreen({client,gymId,staffId,role,onChanged}: {client:any;gymId:string;staffId:string;role:'trainer'|'owner';onChanged?:()=>void}) {
  const {theme:c}=useFitnessTheme();
  const [members,setMembers]=useState<Row[]>([]),[profiles,setProfiles]=useState<Row[]>([]);
  const [assignments,setAssignments]=useState<Row[]>([]),[captures,setCaptures]=useState<Row[]>([]);
  const [targets,setTargets]=useState<Row[]>([]),[selected,setSelected]=useState('');
  const [mealType,setMealType]=useState('breakfast'),[mealReference,setMealReference]=useState('');
  const [editingMealId,setEditingMealId]=useState('');
  const [targetInput,setTargetInput]=useState('2500'),[rejectReason,setRejectReason]=useState<Record<string,string>>({});
  const [photoUrls,setPhotoUrls]=useState<Record<string,string>>({});
  const [today,setToday]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const load=useCallback(async()=>{
    setLoading(true);
    const gym=await client.from('gyms').select('timezone').eq('id',gymId).maybeSingle();
    if(gym.error){setError(gym.error.message);setLoading(false);return;}
    const localDay=new Date().toLocaleDateString('sv-SE',{timeZone:gym.data?.timezone||'Asia/Kolkata'});
    const scope=role==='trainer'
      ? await client.from('trainer_assignments').select('member_id').eq('gym_id',gymId).eq('trainer_id',staffId)
      : await client.from('gym_memberships').select('user_id').eq('gym_id',gymId).eq('role','member').eq('status','active');
    if(scope.error){setError(scope.error.message);setLoading(false);return;}
    const ids=(scope.data??[]).map((r:Row)=>r.member_id||r.user_id);
    const results=await Promise.all([
      ids.length?client.from('profiles').select('id,display_name').in('id',ids):Promise.resolve({data:[],error:null}),
      client.from('member_meal_assignments').select('id,member_id,meal_type,meal_reference,scheduled_date').eq('gym_id',gymId).eq('scheduled_date',localDay),
      client.from('member_meal_captures').select('id,assignment_id,member_id,storage_key,review_status,rejection_reason,received_at').eq('gym_id',gymId).in('review_status',['pending','needs_review']).order('received_at',{ascending:false}),
      client.from('member_hydration_targets').select('member_id,target_ml').eq('gym_id',gymId),
    ]);
    const failure=results.find(r=>r.error);
    if(failure)setError(failure.error.message);
    else {
      setMembers(ids.map((id:string)=>({id})));setProfiles(results[0].data??[]);
      setAssignments(results[1].data??[]);setCaptures(results[2].data??[]);
      setTargets(results[3].data??[]);setToday(localDay);setError('');
      setSelected(old=>ids.includes(old)?old:(ids[0]||''));
    }
    setLoading(false);
  },[client,gymId,staffId,role]);
  useEffect(()=>{void load()},[load]);
  const memberName=(id:string)=>profiles.find(p=>p.id===id)?.display_name||'Member';
  const panel={backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:20,padding:17,marginBottom:12} as const;
  const label={color:c.muted,fontFamily:typography.label,fontSize:11,letterSpacing:1.1,textTransform:'uppercase' as const};
  const body={color:c.muted,fontFamily:typography.body,fontSize:13,lineHeight:19};
  const title={color:c.text,fontFamily:typography.title,fontSize:21};
  const button={backgroundColor:c.accent,borderRadius:12,paddingVertical:12,paddingHorizontal:15,alignItems:'center' as const,marginTop:10};
  const buttonText={color:c.ink,fontFamily:typography.label,fontSize:12};
  const input={color:c.text,backgroundColor:c.surfaceRaised,borderColor:c.border,borderWidth:1,borderRadius:12,paddingHorizontal:12,paddingVertical:10,fontFamily:typography.body,fontSize:13,marginTop:9} as const;
  async function run(ok:string,request:()=>Promise<any>){
    setBusy(true);setError('');setNotice('');
    try{const result=await request();if(result.error)throw result.error;setNotice(ok);await load();onChanged?.();}
    catch(e:any){setError(e.message||'Could not save.');}
    finally{setBusy(false);}
  }
  async function showPhoto(capture:Row){
    setError('');
    const result=await client.storage.from(BUCKET).createSignedUrl(capture.storage_key,300);
    if(result.error)setError(result.error.message);
    else setPhotoUrls(old=>({...old,[capture.id]:result.data.signedUrl}));
  }
  const memberAssignments=assignments.filter(a=>a.member_id===selected);
  const memberCaptures=captures.filter(x=>x.member_id===selected);
  const currentTarget=targets.find(x=>x.member_id===selected)?.target_ml;
  if(loading&&!today)return <ActivityIndicator color={c.accent} style={{marginVertical:24}}/>;
  return <View>
    <View style={panel}>
      <Text style={label}>Coach fuel desk · {today}</Text><Text style={[title,{marginTop:7,marginBottom:6}]}>Meals & hydration</Text>
      <Text style={body}>Assign a meal and water target. Accept a live capture only when the food matches the plan.</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:13}}>{members.map(m=><ActivityButton key={m.id} accessibilityRole="button" accessibilityState={{selected:selected===m.id}} onPress={()=>{setSelected(m.id);setTargetInput(String(targets.find(t=>t.member_id===m.id)?.target_ml||2500))}} style={{paddingHorizontal:11,paddingVertical:9,borderRadius:10,borderWidth:1,borderColor:selected===m.id?c.accent:c.border,backgroundColor:selected===m.id?c.accentWash:c.surfaceRaised}}><Text style={[body,{color:selected===m.id?c.accent:c.text,fontFamily:typography.label}]}>{memberName(m.id)}</Text></ActivityButton>)}</View>
      {!members.length&&<Text style={[body,{marginTop:12}]}>No members in your roster.</Text>}
    </View>
    {!!selected&&<View style={panel}>
      <Text style={label}>Assign today's meal</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:11}}>{Object.keys(mealNames).map(type=><ActivityButton key={type} onPress={()=>setMealType(type)} style={{paddingHorizontal:10,paddingVertical:8,borderRadius:9,borderWidth:1,borderColor:mealType===type?c.accent:c.border}}><Text style={[body,{color:mealType===type?c.accent:c.text}]}>{mealNames[type]}</Text></ActivityButton>)}</View>
      <TextInput value={mealReference} onChangeText={setMealReference} placeholder="Meal plan, e.g. chicken, rice & greens" placeholderTextColor={c.muted} accessibilityLabel="Meal description" style={input}/>
      <ActivityButton accessibilityRole="button" accessibilityState={{disabled:busy||mealReference.trim().length<2||memberAssignments.some(a=>a.meal_type===mealType)}} disabled={busy||mealReference.trim().length<2||memberAssignments.some(a=>a.meal_type===mealType)} onPress={()=>void run('Meal assigned.',()=>client.from('member_meal_assignments').insert({gym_id:gymId,member_id:selected,scheduled_date:today,meal_type:mealType,meal_reference:mealReference.trim()}))} style={[button,(busy||mealReference.trim().length<2||memberAssignments.some(a=>a.meal_type===mealType))&&{opacity:.5}]}><Text style={buttonText}>Assign {mealNames[mealType]}</Text></ActivityButton>
      {memberAssignments.sort((a,b)=>mealOrder.indexOf(a.meal_type)-mealOrder.indexOf(b.meal_type)).map(a=><View key={a.id} style={{borderTopColor:c.border,borderTopWidth:1,marginTop:10,paddingTop:10}}><Text style={[body,{color:c.text}]}>{mealNames[a.meal_type]} · {a.meal_reference}</Text><ActivityButton accessibilityRole="button" onPress={()=>{setEditingMealId(a.id);setMealType(a.meal_type);setMealReference(a.meal_reference)}} style={{alignSelf:'flex-start',paddingTop:6}}><Text style={[body,{color:c.accent}]}>Edit meal</Text></ActivityButton></View>)}
      {!!editingMealId&&<ActivityButton accessibilityRole="button" accessibilityState={{disabled:busy||mealReference.trim().length<2}} disabled={busy||mealReference.trim().length<2} onPress={()=>void run('Meal updated.',async()=>{const result=await client.from('member_meal_assignments').update({meal_reference:mealReference.trim()}).eq('id',editingMealId);if(!result.error){setEditingMealId('');setMealReference('')}return result})} style={[button,busy&&{opacity:.5}]}><Text style={buttonText}>Save meal change</Text></ActivityButton>}
    </View>}
    {!!selected&&<View style={panel}>
      <Text style={label}>Daily water target</Text><Text style={[body,{marginTop:8}]}>Current: {currentTarget?`${currentTarget} ml`:'Not set'}</Text>
      <TextInput keyboardType="numeric" value={targetInput} onChangeText={setTargetInput} accessibilityLabel="Water target in millilitres" placeholder="Daily ml (250–10,000)" placeholderTextColor={c.muted} style={input}/>
      <ActivityButton accessibilityRole="button" accessibilityState={{disabled:busy||!Number.isInteger(Number(targetInput))||Number(targetInput)<250||Number(targetInput)>10000}} disabled={busy||!Number.isInteger(Number(targetInput))||Number(targetInput)<250||Number(targetInput)>10000} onPress={()=>void run('Water target saved.',()=>client.from('member_hydration_targets').upsert({gym_id:gymId,member_id:selected,target_ml:Number(targetInput)},{onConflict:'gym_id,member_id'}))} style={[button,busy&&{opacity:.5}]}><Text style={buttonText}>Save target</Text></ActivityButton>
    </View>}
    {!!selected&&<View style={panel}>
      <Text style={label}>Meal photos awaiting review</Text>
      {!memberCaptures.length&&<Text style={[body,{marginTop:10}]}>No photos are waiting for review.</Text>}
      {memberCaptures.map(cap=>{
        const meal=assignments.find(a=>a.id===cap.assignment_id);
        return <View key={cap.id} style={{borderTopColor:c.border,borderTopWidth:1,paddingTop:12,marginTop:12}}>
          <Text style={[body,{color:c.text,fontFamily:typography.label}]}>{meal?`${mealNames[meal.meal_type]} · ${meal.meal_reference}`:'Meal assignment'} · {cap.review_status.replaceAll('_',' ')}</Text>
          {photoUrls[cap.id]?<Image source={{uri:photoUrls[cap.id]}} style={{width:'100%',height:220,borderRadius:12,marginTop:10}} resizeMode="cover"/>:<ActivityButton accessibilityRole="button" onPress={()=>void showPhoto(cap)} style={[button,{backgroundColor:c.surfaceRaised}]}><Text style={[buttonText,{color:c.text}]}>View private photo</Text></ActivityButton>}
          <ActivityButton accessibilityRole="button" accessibilityState={{disabled:busy||!photoUrls[cap.id]}} disabled={busy||!photoUrls[cap.id]} onPress={()=>void run('Meal accepted. PQ will update.',()=>client.from('member_meal_captures').update({review_status:'accepted'}).eq('id',cap.id))} style={[button,(!photoUrls[cap.id]||busy)&&{opacity:.5}]}><Text style={buttonText}>Accept meal</Text></ActivityButton>
          <TextInput value={rejectReason[cap.id]||''} onChangeText={value=>setRejectReason(old=>({...old,[cap.id]:value}))} placeholder="Reason for a new photo" placeholderTextColor={c.muted} accessibilityLabel="Rejection reason" style={input}/>
          <ActivityButton accessibilityRole="button" accessibilityState={{disabled:busy||!photoUrls[cap.id]||!rejectReason[cap.id]?.trim()}} disabled={busy||!photoUrls[cap.id]||!rejectReason[cap.id]?.trim()} onPress={()=>void run('Meal photo rejected with reason.',()=>client.from('member_meal_captures').update({review_status:'rejected',rejection_reason:rejectReason[cap.id].trim()}).eq('id',cap.id))} style={[button,{backgroundColor:c.surfaceRaised},(busy||!photoUrls[cap.id]||!rejectReason[cap.id]?.trim())&&{opacity:.5}]}><Text style={[buttonText,{color:c.text}]}>Request new photo</Text></ActivityButton>
        </View>;
      })}
    </View>}

    {!!error&&<Text style={[body,{color:c.danger,marginBottom:8}]}>{error}</Text>}
    <ActivityButton accessibilityRole="button" disabled={busy} onPress={()=>void load()} style={[button,{backgroundColor:c.surfaceRaised,marginBottom:18}]}><Text style={[buttonText,{color:c.text}]}>Refresh fuel desk</Text></ActivityButton>
  </View>;
}
