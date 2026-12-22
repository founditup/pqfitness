import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, Linking, Platform, Pressable, Text, TextInput, View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {typography, useFitnessTheme} from '../themes';

type Row = Record<string, any>;
type Base = {client:any; gymId:string; onChanged?:()=>void};
type Owner = Base & {ownerId:string;demo?:boolean};
type Member = Base & {memberId:string;demo?:boolean};
const money=(minor:number)=>'₹'+((minor||0)/100).toLocaleString('en-IN',{maximumFractionDigits:2});
const required=(value:string)=>value.trim().length>0;
const paymentApiBase=()=>Platform.OS==='web'?(globalThis as any).location?.origin:(process.env.EXPO_PUBLIC_PAYMENT_API_URL||'https://www.pqfit.club');

function useStyles(){
  const {theme:c}=useFitnessTheme();
  const s={
    card:{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:20,padding:18,marginBottom:12} as const,
    title:{color:c.text,fontFamily:typography.title,fontSize:20,marginBottom:6} as const,
    body:{color:c.muted,fontFamily:typography.body,fontSize:13,lineHeight:20} as const,
    label:{color:c.accent,fontFamily:typography.label,fontSize:11,letterSpacing:1.2,textTransform:'uppercase' as const,marginBottom:8},
    input:{color:c.text,backgroundColor:c.surfaceRaised,borderColor:c.border,borderWidth:1,borderRadius:12,paddingHorizontal:13,paddingVertical:11,fontFamily:typography.body,fontSize:14,marginBottom:9} as const,
    button:{backgroundColor:c.accent,borderRadius:12,paddingVertical:12,paddingHorizontal:14,alignItems:'center' as const,marginTop:8} as const,
    buttonText:{color:c.ink,fontFamily:typography.label,fontSize:12} as const,
    row:{flexDirection:'row' as const,alignItems:'center' as const,flexWrap:'wrap' as const,gap:8},
  };
  return {c,s};
}
function Button({label,onPress,disabled=false,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}){
  const {c,s}=useStyles();
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} onPress={onPress} disabled={disabled} style={[s.button,secondary&&{backgroundColor:c.surfaceRaised,borderWidth:1,borderColor:c.border},disabled&&{opacity:.45}]}><Text style={[s.buttonText,secondary&&{color:c.text}]}>{label}</Text></Pressable>;
}
function Banner({message,error=false}:{message:string;error?:boolean}){
  const {c,s}=useStyles();return message?<View style={[s.card,{borderColor:error?c.danger:c.accent}]}><Text style={[s.body,{color:error?c.danger:c.text}]}>{message}</Text></View>:null;
}
function parseCsv(text:string):string[][]{
  const rows:string[][]=[];let row:string[]=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
    else if(ch===','&&!quoted){row.push(field.trim());field='';}
    else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field.trim());if(row.some(Boolean))rows.push(row);row=[];field='';}
    else field+=ch;
  }
  if(quoted)throw new Error('CSV contains an unclosed quoted value.');
  row.push(field.trim());if(row.some(Boolean))rows.push(row);
  return rows;
}
function importRows(csv:string,gymId:string,batchId:string){
  const parsed=parseCsv(csv);if(parsed.length<2)throw new Error('Add a header row and at least one member.');
  const header=parsed[0].map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,''));
  const read=(r:string[],name:string)=>r[header.indexOf(name)]?.trim()||'';
  for(const name of ['fullname','planname','startdate','expirydate'])if(!header.includes(name))throw new Error('Missing CSV column: '+name);
  if(parsed.length>501)throw new Error('Import at most 500 members per batch.');
  return parsed.slice(1).map((r,i)=>{
    const start=read(r,'startdate'),end=read(r,'expirydate'),amount=read(r,'amountpaid');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end)throw new Error('Row '+(i+2)+': use YYYY-MM-DD dates with expiry after start.');
    const paid=amount?Number(amount):null;if(paid!==null&&(!Number.isFinite(paid)||paid<0))throw new Error('Row '+(i+2)+': amount paid must be a positive number.');
    return {batch_id:batchId,gym_id:gymId,row_number:i+2,legacy_member_id:read(r,'legacymemberid')||null,full_name:read(r,'fullname'),email:read(r,'email')||null,phone:read(r,'phone')||null,plan_name:read(r,'planname'),start_date:start,expiry_date:end,amount_paid_minor:paid===null?null:Math.round(paid*100),payment_status:read(r,'paymentstatus')||'unknown',membership_status:read(r,'membershipstatus')||'active'};
  });
}

/** Gym owner controls plan versions and explicitly approves imported historical coverage. */
export function OwnerMembershipScreen({client,gymId,ownerId,onChanged,demo=false}:Owner){
  const {c,s}=useStyles();
  const [plans,setPlans]=useState<Row[]>([]),[versions,setVersions]=useState<Row[]>([]),[batches,setBatches]=useState<Row[]>([]),[members,setMembers]=useState<Row[]>([]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [name,setName]=useState(''),[description,setDescription]=useState(''),[planId,setPlanId]=useState(''),[price,setPrice]=useState(''),[duration,setDuration]=useState('1'),[unit,setUnit]=useState('months'),[benefits,setBenefits]=useState(''),[terms,setTerms]=useState('');
  const [csv,setCsv]=useState(''),[preview,setPreview]=useState<Row[]>([]);
  const load=useCallback(async()=>{
    setLoading(true);
    const results=await Promise.all([
      client.from('membership_plans').select('*').eq('gym_id',gymId).order('created_at',{ascending:false}),
      client.from('membership_plan_versions').select('*').eq('gym_id',gymId).order('created_at',{ascending:false}),
      client.from('membership_import_batches').select('*').eq('gym_id',gymId).order('created_at',{ascending:false}),
      client.from('gym_member_records').select('id,full_name,email,phone,claim_status').eq('gym_id',gymId).order('created_at',{ascending:false}).limit(100),
    ]);
    const failed=results.find(r=>r.error);
    if(failed)setError(failed.error.message);
    else{setPlans(results[0].data||[]);setVersions(results[1].data||[]);setBatches(results[2].data||[]);setMembers(results[3].data||[]);setError('');}
    setLoading(false);
  },[client,gymId]);
  useEffect(()=>{void load()},[load]);
  async function run(label:string,request:()=>Promise<any>){
    setBusy(true);setError('');setNotice('');
    try{const result=await request();if(result?.error)throw result.error;setNotice(label);await load();onChanged?.();return result;}
    catch(e:any){setError(e?.message||'Could not save.');return null;}
    finally{setBusy(false);}
  }
  if(loading&&!plans.length&&!batches.length)return <ActivityIndicator color={c.accent}/>;
  const selected=planId||plans.find(p=>p.status==='draft')?.id||plans[0]?.id||'';
  return <View>
    <OwnerPlatformBillingScreen client={client} gymId={gymId}/>
    <OwnerRouteScreen client={client} gymId={gymId} demo={demo}/>
    <Banner message={error} error/><Banner message={notice}/>
    <View style={s.card}><Text style={s.label}>Membership studio</Text><Text style={s.title}>Plans your members can trust</Text><Text style={s.body}>Publish an immutable price and duration version. Every published plan appears to members linked to this gym.</Text></View>
    {plans.map(p=>{const v=versions.find(v=>v.id===p.current_version_id);return <View key={p.id} style={s.card}><Text style={s.label}>{p.status} · {v?'Version '+v.version_no:'No live version'}</Text><Text style={s.title}>{p.name}</Text><Text style={s.body}>{p.description}</Text>{v&&<Text style={[s.body,{color:c.text,marginTop:5}]}>{money(v.price_minor)} / {v.duration_value} {v.duration_unit} · {v.benefits.join(' · ')}</Text>}
      <View style={s.row}>
        {p.status!=='archived'&&<Button label={p.status==='published'?'Pause plan':'Publish plan'} secondary disabled={busy||(!p.current_version_id&&p.status!=='published')} onPress={()=>{void run('Plan updated.',()=>client.from('membership_plans').update({status:p.status==='published'?'paused':'published'}).eq('id',p.id));}}/>}
        {p.status!=='archived'&&<Button label="Archive" secondary disabled={busy} onPress={()=>{void run('Plan archived.',()=>client.from('membership_plans').update({status:'archived'}).eq('id',p.id));}}/>}
      </View>
    </View>})}
    <View style={s.card}><Text style={s.label}>New gym plan</Text><TextInput value={name} onChangeText={setName} placeholder="Plan name" placeholderTextColor={c.muted} accessibilityLabel="Plan name" style={s.input}/><TextInput value={description} onChangeText={setDescription} placeholder="What is included" placeholderTextColor={c.muted} accessibilityLabel="Plan description" style={s.input}/><Button label="Create draft plan" disabled={busy||name.trim().length<2} onPress={()=>run('Draft created. Add a price version to publish it.',()=>client.from('membership_plans').insert({gym_id:gymId,name:name.trim(),description:description.trim(),created_by:ownerId}).select('id')).then(r=>{if(r?.data?.[0]?.id){setPlanId(r.data[0].id);setName('');setDescription('');}})}/></View>
    <View style={s.card}><Text style={s.label}>Immutable plan version</Text><Text style={s.body}>Select a plan, then set the price and terms. Existing purchases keep the version they used.</Text><View style={[s.row,{marginTop:10}]}>{plans.filter(p=>p.status!=='archived').map(p=><Button key={p.id} label={(selected===p.id?'● ':'')+p.name} secondary onPress={()=>setPlanId(p.id)}/>)}</View>
      <TextInput value={price} onChangeText={setPrice} placeholder="Price in INR" keyboardType="decimal-pad" placeholderTextColor={c.muted} accessibilityLabel="Price in INR" style={[s.input,{marginTop:12}]}/><View style={s.row}><TextInput value={duration} onChangeText={setDuration} placeholder="Duration" keyboardType="numeric" placeholderTextColor={c.muted} accessibilityLabel="Duration" style={[s.input,{flex:1,minWidth:100}]}/>{['days','months','years'].map(x=><Button key={x} label={(unit===x?'● ':'')+x} secondary onPress={()=>setUnit(x)}/>)}</View>
      <TextInput value={benefits} onChangeText={setBenefits} placeholder="Benefits, separated by commas" placeholderTextColor={c.muted} accessibilityLabel="Benefits" style={s.input}/><TextInput value={terms} onChangeText={setTerms} placeholder="Summary of gym membership terms" placeholderTextColor={c.muted} accessibilityLabel="Membership terms" multiline style={s.input}/>
      <Button label="Save new version" disabled={busy||!selected||!Number.isFinite(Number(price))||Number(price)<0||!Number.isInteger(Number(duration))||Number(duration)<1||!required(terms)} onPress={()=>run('Version saved. Publish the plan when ready.',async()=>{const r=await client.from('membership_plan_versions').insert({gym_id:gymId,plan_id:selected,price_minor:Math.round(Number(price)*100),currency:'INR',duration_value:Number(duration),duration_unit:unit,benefits:benefits.split(',').map(x=>x.trim()).filter(Boolean),terms_summary:terms.trim(),terms_version:new Date().toISOString()}).select('id').single();if(r.error)return r;return client.from('membership_plans').update({current_version_id:r.data.id}).eq('id',selected);})}/>
    </View>
    <View style={s.card}><Text style={s.label}>Legacy membership import</Text><Text style={s.title}>Review before adding</Text><Text style={s.body}>Paste CSV with headers: full_name, email or phone, plan_name, start_date, expiry_date. Optional: legacy_member_id, amount_paid, payment_status, membership_status. Dates use YYYY-MM-DD. Imported paid coverage never charges a member again.</Text>
      <TextInput value={csv} onChangeText={setCsv} placeholder="Paste CSV here" placeholderTextColor={c.muted} accessibilityLabel="Membership import CSV" multiline style={[s.input,{minHeight:130,textAlignVertical:'top',marginTop:12}]}/>
      <Button label="Preview CSV" secondary disabled={busy||!csv.trim()} onPress={()=>{try{setPreview(importRows(csv,gymId,'preview'));setError('');}catch(e:any){setError(e.message);setPreview([]);}}}/>
      {preview.length>0&&<><Text style={[s.body,{color:c.text,marginTop:14}]}>{preview.length} records ready for owner review</Text>{preview.slice(0,8).map((r,i)=><Text key={i} style={s.body}>{r.full_name} · {r.plan_name} · {r.start_date}–{r.expiry_date} · {r.payment_status}</Text>)}{preview.length>8&&<Text style={s.body}>+{preview.length-8} more rows</Text>}
        <Button label="Confirm and import reviewed records" disabled={busy} onPress={()=>run('Historical memberships imported.',async()=>{const digest=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,csv);const batch=await client.from('membership_import_batches').insert({gym_id:gymId,file_name:'pasted-memberships.csv',file_checksum:digest}).select('id').single();if(batch.error)return batch;const rows=importRows(csv,gymId,batch.data.id);const inserted=await client.from('membership_import_rows').insert(rows);if(inserted.error)return inserted;const confirmed=await client.from('membership_import_batches').update({status:'confirmed'}).eq('id',batch.data.id);if(!confirmed.error){setCsv('');setPreview([]);}return confirmed;})}/></>}
    </View>
    <View style={s.card}><Text style={s.label}>Imported records</Text><Text style={s.body}>{batches.filter(b=>b.status==='confirmed').length} confirmed batches · {members.length} gym member records</Text>{members.slice(0,8).map(m=><Text key={m.id} style={[s.body,{marginTop:6}]}>{m.full_name} · {m.claim_status}</Text>)}</View>
    <Button label="Refresh memberships" secondary disabled={busy} onPress={()=>void load()}/>
  </View>;
}

/** Route setup is owner-only; bank and PAN details go directly to the server and are never saved in app storage. */
function OwnerRouteScreen({client,gymId,demo}:Base&{demo:boolean}){
  const {c,s}=useStyles();
  const [route,setRoute]=useState<Row|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [legalBusinessName,setLegalBusinessName]=useState(''),[businessType,setBusinessType]=useState('proprietorship'),[contactName,setContactName]=useState(''),[email,setEmail]=useState(''),[phone,setPhone]=useState(''),[pan,setPan]=useState(''),[beneficiaryName,setBeneficiaryName]=useState(''),[accountNumber,setAccountNumber]=useState(''),[ifsc,setIfsc]=useState(''),[accepted,setAccepted]=useState(false);
  const call=useCallback(async(action?:'create'|'refresh')=>{
    const {data:{session},error:sessionError}=await client.auth.getSession();if(sessionError||!session?.access_token)throw new Error('Sign in again to manage payments.');
    const response=await fetch(`${paymentApiBase()}/api/payments/route-account${action?'':`?gymId=${encodeURIComponent(gymId)}`}`,{method:action?'POST':'GET',headers:{Authorization:`Bearer ${session.access_token}`,...(action?{'Content-Type':'application/json'}:{})},...(action?{body:JSON.stringify(action==='create'?{action,gymId,legalBusinessName,businessType,contactName,email,phone,pan,beneficiaryName,accountNumber,ifsc,tncAccepted:accepted}:{action,gymId})}:{})});
    const result=await response.json();if(!response.ok)throw new Error(result.error||'Route setup is unavailable.');return result;
  },[client,gymId,legalBusinessName,businessType,contactName,email,phone,pan,beneficiaryName,accountNumber,ifsc,accepted]);
  useEffect(()=>{if(demo){setLoading(false);return}let active=true;setLoading(true);void call().then(result=>{if(active){setRoute(result);setError('');}}).catch(e=>{if(active)setError(e.message||'Unable to load payment setup.');}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[gymId,client,demo]);
  const save=async(action:'create'|'refresh')=>{setBusy(true);setError('');setNotice('');try{const result=await call(action);setRoute(result);setNotice(result.message|| (result.ready?'Gym payments are ready.':'Razorpay verification is still pending.'));if(action==='create'){setPan('');setAccountNumber('');setIfsc('');setAccepted(false)}}catch(e:any){setError(e?.message||'Unable to update payment setup.')}finally{setBusy(false)}};
  const field=(label:string,value:string,change:(value:string)=>void,options?:{secure?:boolean;keyboardType?:'email-address'|'phone-pad'|'default'})=><TextInput value={value} onChangeText={change} placeholder={label} placeholderTextColor={c.muted} accessibilityLabel={label} secureTextEntry={options?.secure} keyboardType={options?.keyboardType||'default'} autoCapitalize={options?.keyboardType==='email-address'?'none':'sentences'} style={s.input}/>;
  return <View style={s.card}><Text style={s.label}>Member payment gateway</Text><Text style={s.title}>Razorpay Route</Text><Text style={s.body}>Connect a verified gym bank account so membership checkout can send this gym’s share through Razorpay.</Text>
    {demo?<Text style={[s.body,{marginTop:12}]}>Connect payments from a live gym account. Demo mode never creates a linked account.</Text>:<>{loading&&<ActivityIndicator color={c.accent}/>}<Banner message={error} error/><Banner message={notice}/>
    {route?.connected?<><Text style={[s.body,{color:c.text,marginTop:12}]}>Linked account {route.accountId} · {route.ready?'Ready for checkout':'Verification pending'}</Text><Text style={s.body}>Route product: {route.activationStatus||'pending'} · Last checked: {route.lastVerifiedAt?new Date(route.lastVerifiedAt).toLocaleString():'not yet'}</Text><Button label="Refresh Razorpay verification" secondary disabled={busy||!route.platformConfigured} onPress={()=>void save('refresh')}/></>
    :route?.platformConfigured?<><Text style={[s.body,{marginTop:14,marginBottom:10}]}>Provide your legal business and settlement details. PQ FIT sends these to Razorpay for verification; it does not store your PAN or bank number.</Text>
      {field('Legal business name',legalBusinessName,setLegalBusinessName)}<View style={s.row}>{(['individual','proprietorship','partnership','llp','private_limited'] as const).map(type=><Button key={type} label={(businessType===type?'● ':'')+type.replace('_',' ')} secondary onPress={()=>setBusinessType(type)}/>)}</View>
      {field('Contact name',contactName,setContactName)}{field('Business email',email,setEmail,{keyboardType:'email-address'})}{field('Business phone',phone,setPhone,{keyboardType:'phone-pad'})}{field('Business PAN',pan,setPan,{secure:true})}{field('Bank beneficiary name',beneficiaryName,setBeneficiaryName)}{field('Bank account number',accountNumber,setAccountNumber,{secure:true})}{field('IFSC',ifsc,setIfsc)}
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted}} onPress={()=>setAccepted(value=>!value)} style={[s.row,{marginTop:8,marginBottom:8}]}><Text style={[s.body,{color:c.text}]}>{accepted?'☑':'□'} I am authorized to submit this gym’s details and accept Razorpay’s applicable terms.</Text></Pressable><Button label="Read Razorpay terms" secondary onPress={()=>void Linking.openURL('https://razorpay.com/terms/')}/>
      <Button label={busy?'Creating linked account…':'Create gym linked account'} disabled={busy||!accepted||!legalBusinessName.trim()||!email.trim()||!pan.trim()||!accountNumber.trim()||!ifsc.trim()} onPress={()=>void save('create')}/>
    </>:!loading&&<Text style={[s.body,{marginTop:12}]}>PQ FIT is waiting for live Razorpay API access. Gym setup will open here once the merchant account is approved.</Text>}</>}
  </View>;
}

/** Server-priced SaaS estimates; never confuses prepaid equivalents with actual charges. */
export function OwnerPlatformBillingScreen({client,gymId}:Base){
  const {c,s}=useStyles();const [months,setMonths]=useState(1),[quote,setQuote]=useState<Row|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{let active=true;setBusy(true);setError('');setQuote(null);
    Promise.resolve().then(()=>client.rpc('owner_platform_quote',{p_gym_id:gymId,p_months:months})).then((r:any)=>{
      if(!active)return;if(r.error)setError(r.error.message);else setQuote(r.data);
    }).catch((e:any)=>{if(active)setError(e.message||'Unable to load platform pricing.');}).finally(()=>{if(active)setBusy(false)});
    return()=>{active=false};
  },[client,gymId,months]);
  const rupees=(n:number)=>'₹'+n.toLocaleString('en-IN');
  return <View>
    <View style={s.card}><Text style={s.label}>PQ FIT for your business</Text><Text style={s.title}>Your platform plan</Text><Text style={s.body}>One feature set. Choose capacity for your active members. These are your gym’s software costs; member gym memberships are managed separately below.</Text><View style={[s.row,{marginTop:10}]}>{[1,3,6,12].map(m=><Button key={m} label={(months===m?'● ':'')+m+' month'+(m>1?'s':'')+(m===12?' · Best value':'')} secondary onPress={()=>setMonths(m)}/>)}</View></View>
    {busy&&<ActivityIndicator color={c.accent}/>}<Banner error message={error}/>
    {quote&&<><Text style={[s.body,{marginBottom:12}]}>{quote.active_members} active, non-frozen members · Server estimate</Text>{quote.plans.map((p:Row)=><View key={p.code} style={[s.card,p.recommended&&{borderColor:c.accent}]}>
      <Text style={s.label}>{p.recommended?'Recommended for your gym':p.member_max?`${p.member_min}–${p.member_max} members`:'351+ members'}</Text><Text style={s.title}>{p.name}</Text><Text style={s.body}>{p.member_max?`${p.member_min}–${p.member_max} active members`:'351+ active members'} · {rupees(p.monthly_rupees)} / month</Text>
      {quote.discount_percent>0&&<><Text style={[s.body,{textDecorationLine:'line-through',marginTop:12}]}>{rupees(p.regular_rupees)}</Text><Text style={[s.label,{marginTop:6}]}>YOU SAVE {rupees(p.savings_rupees)} · {quote.discount_percent}% OFF</Text></>}
      <Text style={[s.title,{fontSize:30,color:c.accent,marginTop:8}]}>{rupees(p.payable_rupees)}</Text><Text style={s.body}>{months===1?'Billed monthly':`One payment for ${months} months · Equivalent to ${rupees(p.effective_monthly_rupees)}/month`}</Text>
    </View>)}<View style={s.card}><Text style={s.label}>Before subscribing</Text><Text style={s.body}>{quote.tax_status}. Checkout is not enabled. No subscription, trial or charge is created by viewing these estimates.</Text><Text style={[s.body,{marginTop:8}]}>A 14-day trial is available once per verified business after activation. Trial expiry requires your plan confirmation and successful payment. Renewal, tax and cancellation terms must be shown before purchase.</Text></View></>}
  </View>;
}

/** Members can compare every live gym plan without creating an unverified payment. */
export function MemberMembershipScreen({client,gymId,memberId,demo=false}:Member){
  const {c,s}=useStyles();const [plans,setPlans]=useState<Row[]>([]),[versions,setVersions]=useState<Row[]>([]),[records,setRecords]=useState<Row[]>([]),[claimable,setClaimable]=useState<Row[]>([]),[entitlements,setEntitlements]=useState<Row[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[intents,setIntents]=useState<Row[]>([]),[payReady,setPayReady]=useState(false);
  const load=useCallback(async()=>{setLoading(true);const r=await Promise.all([
    client.from('membership_plans').select('*').eq('gym_id',gymId).eq('status','published').order('name'),
    client.from('membership_plan_versions').select('*').eq('gym_id',gymId),
    client.from('gym_member_records').select('id,full_name').eq('gym_id',gymId).eq('claim_user_id',memberId),
    client.from('member_entitlements').select('*').eq('gym_id',gymId).order('expiry_date',{ascending:false}),
    client.from('gym_member_records').select('id,full_name,email').eq('gym_id',gymId).eq('claim_status','unclaimed'),
    ...(demo?[]:[client.from('payment_checkout_intents').select('reference_id,plan_version_id,status,created_at').eq('member_id',memberId).eq('gym_id',gymId).order('created_at',{ascending:false}).limit(20)]),
  ]);const failed=r.find(x=>x.error);if(failed)setError(failed.error.message);else{setPlans(r[0].data||[]);setVersions(r[1].data||[]);setRecords(r[2].data||[]);setEntitlements(r[3].data||[]);setClaimable(r[4].data||[]);setIntents(r[5]?.data||[]);setError('');}setLoading(false);},[client,gymId,memberId,demo]);
  useEffect(()=>{if(demo)return;let active=true;void (async()=>{try{const {data:{session}}=await client.auth.getSession();if(!session?.access_token)return;const response=await fetch(`${paymentApiBase()}/api/payments/availability?gymId=${encodeURIComponent(gymId)}`,{headers:{Authorization:`Bearer ${session.access_token}`}});const result=await response.json();if(active)setPayReady(Boolean(response.ok&&result.ready));}catch{if(active)setPayReady(false)}})();return()=>{active=false}},[client,gymId,demo]);
  const pendingReferences=intents.filter(i=>i.status==='created').map(i=>i.reference_id).join(',');
  useEffect(()=>{if(demo||!pendingReferences)return;let active=true;void (async()=>{try{const {data:{session}}=await client.auth.getSession();if(!session?.access_token)return;for(const reference of pendingReferences.split(',')){const response=await fetch(`${paymentApiBase()}/api/payments/status?reference=${encodeURIComponent(reference)}`,{headers:{Authorization:`Bearer ${session.access_token}`}});const result=await response.json();if(active&&response.ok&&result.status!=='created'){await load();break}}}catch{}})();return()=>{active=false}},[client,demo,pendingReferences,load]);
  const checkout=async(planVersionId:string)=>{setBusy(true);setError('');setNotice('');try{
    const {data:{session},error:sessionError}=await client.auth.getSession();if(sessionError||!session?.access_token)throw new Error('Sign in again to pay.');
    const response=await fetch(`${paymentApiBase()}/api/payments/checkout`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({planVersionId})});
    const result=await response.json();if(!response.ok)throw new Error(result.error||'Checkout is unavailable.');
    if(!/^https:\/\//.test(result.checkoutUrl||''))throw new Error('Checkout link is invalid.');
    await Linking.openURL(result.checkoutUrl);setNotice('Complete payment on Razorpay. Your status updates after confirmation from the payment gateway.');await load();
  }catch(e:any){setError(e?.message||'Checkout is unavailable.')}finally{setBusy(false)}};
  useEffect(()=>{void load()},[load]);if(loading)return <ActivityIndicator color={c.accent}/>;
  const mine=entitlements.filter(e=>records.some(r=>r.id===e.gym_member_id));
  return <View><Banner message={error} error/><Banner message={notice}/><View style={s.card}><Text style={s.label}>Your club membership</Text><Text style={s.title}>{mine.length?'Coverage at a glance':'Explore your gym plans'}</Text><Text style={s.body}>Your plan activates after Razorpay confirms payment. Existing gym coverage remains visible here.</Text></View>
    {claimable.length===1&&<View style={s.card}><Text style={s.label}>Existing gym membership found</Text><Text style={s.title}>{claimable[0].full_name}</Text><Text style={s.body}>This imported record matches your verified account email. Confirm to link its existing coverage. No new charge or membership is created.</Text><Button label="Link my existing membership" disabled={busy} onPress={()=>{setBusy(true);setError('');void client.from('gym_member_records').update({claim_user_id:memberId,claim_status:'claimed'}).eq('id',claimable[0].id).then(async(r:any)=>{if(r.error)setError(r.error.message);else{setNotice('Existing gym coverage linked to your account.');await load();}setBusy(false);});}}/></View>}
    {mine.map(e=><View key={e.id} style={s.card}><Text style={s.label}>{e.status} · {e.source}</Text><Text style={s.title}>{e.plan_name_snapshot}</Text><Text style={s.body}>{e.start_date} to {e.expiry_date} · {e.payment_status==='paid'?'Paid coverage':'Payment status '+e.payment_status}</Text></View>)}
    {plans.map(p=>{const v=versions.find(v=>v.id===p.current_version_id);return <View key={p.id} style={s.card}><Text style={s.label}>Available at your gym</Text><Text style={s.title}>{p.name}</Text><Text style={s.body}>{p.description}</Text>{v&&<><Text style={[s.title,{color:c.accent,marginTop:12}]}>{money(v.price_minor)} <Text style={s.body}>/ {v.duration_value} {v.duration_unit}</Text></Text>{v.benefits.map((b:string,i:number)=><Text key={i} style={s.body}>• {b}</Text>)}<Text style={[s.body,{marginTop:8}]}>{v.terms_summary}</Text></>}
      {v&&!demo&&payReady&&<Button label={busy?'Preparing checkout…':'Pay securely with Razorpay'} disabled={busy} onPress={()=>void checkout(v.id)}/>}
      {v&&intents.find(i=>i.plan_version_id===v.id)&&<Text style={[s.body,{marginTop:10}]}>Latest checkout: {intents.find(i=>i.plan_version_id===v.id)?.status}. Payment is confirmed only after gateway verification.</Text>}
      <Text style={[s.body,{marginTop:14}]}>{demo?'Demo mode does not charge your account.':payReady?'Coverage activates after verified payment.':'Online checkout is not connected for this gym. Ask the gym desk for payment options.'}</Text></View>})}
    {!plans.length&&<Banner message="Your gym has not published a membership plan yet."/>}<Button label="Refresh plans" secondary onPress={()=>void load()}/>
  </View>;
}
