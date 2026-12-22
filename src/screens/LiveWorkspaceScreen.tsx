import {LegalAcceptanceScreen} from './LegalAcceptanceScreen';
import CommunityScreen from './CommunityScreen';
import AttendancePanel from '../AttendancePanel';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Image, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, CalendarCheck2, CalendarDays, ChartNoAxesCombined, Check, ChevronRight, Dumbbell, Flame, House, LogOut, RefreshCw, ShieldCheck, Sparkles, Target, UserRound, UsersRound, Utensils, WalletCards } from 'lucide-react-native';
import { supabase as liveSupabase } from '../data/auth';
import { FITNESS_THEMES, useFitnessTheme, type FitnessTheme, type FitnessThemeKey } from '../themes';
import { characterIndex, characters } from '../characters';
import CharacterArtwork, {CHARACTER_STYLE_OPTIONS, characterStyleFrom, type CharacterStyle} from '../CharacterArtwork';
import RoleArtwork from '../RoleArtwork';
import NavArtwork, {type NavArtName} from '../NavArtwork';
import ProgressionScreen from './ProgressionScreen';
import ScoreOrbit from '../ScoreOrbit';
import ProgressSnapshot from '../ProgressSnapshot';
import {GameEntrance,GamePressable,GameSuccess,GameTabIcon} from '../game/GameMotion';
import GrootScreen from './GrootScreen';
import ProgressAnalyticsScreen from './ProgressAnalyticsScreen';
import { MemberWorkoutScreen, TrainerVerificationScreen } from './WorkoutEngineScreen';
import { FuelEvidenceScreen, StaffFuelScreen } from './FuelEvidenceScreen';
import { OwnerMembershipScreen, MemberMembershipScreen } from './MembershipScreen';
import {OwnerCashMembershipScreen,TrainerPtSlotsScreen} from './CashAndPtScreen';
import {TrainerDayStatusControl} from './TrainerAvailabilitySetup';
import useAutomaticSteps from '../useAutomaticSteps';

export type LiveRole = 'member' | 'trainer' | 'owner' | 'admin';
export type LiveIdentity = { userId: string; displayName: string; email: string; role: LiveRole; gymId?: string; gymName?: string };
type Row = Record<string, any>;
type Tab = 'Community' | 'People' | 'Bookings' | 'Revenue' | 'More' | 'Today' | 'Train' | 'Book' | 'Fuel' | 'Progress' | 'Profile' | 'Overview' | 'Athletes' | 'Plans' | 'Slots' | 'Invites' | 'Membership' | 'Gyms' | 'Access';

const dateLabel = (value: string) => new Date(value).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const today = (timeZone: string) => {
  try { return new Date().toLocaleDateString('sv-SE', { timeZone }); }
  catch { return new Date().toISOString().slice(0, 10); }
};
const asNumber = (value: unknown) => Number(value ?? 0);

function Eyebrow({ children, c }: { children: React.ReactNode; c: FitnessTheme }) { return <Text style={[v.eyebrow, { color: c.accent }]}>{typeof children === 'string' ? children.charAt(0).toUpperCase() + children.slice(1).toLowerCase() : children}</Text>; }
function Heading({ children, c }: { children: React.ReactNode; c: FitnessTheme }) { return <Text style={[v.heading, { color: c.text }]}>{children}</Text>; }
function Copy({ children, c }: { children: React.ReactNode; c: FitnessTheme }) { return <Text style={[v.copy, { color: c.muted }]}>{children}</Text>; }
function Card({ children, c, style }: { children: React.ReactNode; c: FitnessTheme; style?: any }) { return <View style={[v.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>; }
function Empty({ icon: Icon, title, description, c }: { icon: any; title: string; description: string; c: FitnessTheme }) { return <View style={[v.empty, { borderColor: c.border, backgroundColor: c.surface }]}><View style={[v.emptyIcon, { backgroundColor: c.accentWash }]}><Icon size={26} color={c.accent}/></View><Text style={[v.emptyTitle, { color: c.text }]}>{title}</Text><Copy c={c}>{description}</Copy></View>; }
function CTA({ label, onPress, c, secondary=false, disabled=false, icon: Icon=ArrowRight }: { label:string;onPress:()=>void;c:FitnessTheme;secondary?:boolean;disabled?:boolean;icon?:any }) { return <GamePressable onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityRole="button" style={[v.cta,{backgroundColor:secondary?c.surfaceRaised:c.accent,borderColor:secondary?c.border:c.accent,opacity:disabled?.5:1}]}><Text style={[v.ctaText,{color:secondary?c.text:c.ink}]}>{label}</Text><Icon size={17} color={secondary?c.accent:c.ink}/></GamePressable>; }
function Metric({ icon:Icon, value, label, c }: { icon:any;value:string;label:string;c:FitnessTheme }) { return <View style={[v.metric,{backgroundColor:c.surface,borderColor:c.border}]}><View style={v.row}><Icon color={c.muted} size={18}/><Text style={[v.metricLabel,{color:c.muted,flex:1}]}>{label}</Text></View><Text numberOfLines={1} adjustsFontSizeToFit style={[v.metricValue,{color:c.text}]}>{value}</Text></View>; }

function RankHeroMascot({index,size=135,styleChoice='pq_stickman',progressPercent=0,score=0,onPress}: {onPress?:()=>void;index:number;size?:number;styleChoice?:CharacterStyle;progressPercent?:number;score?:number}) {
  return <CharacterArtwork rankIndex={index} size={size} styleChoice={styleChoice} progressPercent={progressPercent} score={score} onPress={onPress}/>;
}

export default function LiveWorkspaceScreen({ identity, onSignOut, client = liveSupabase, demo = false }: { identity: LiveIdentity; onSignOut: () => void; client?: any; demo?: boolean }) {
  const supabase = client;
  const { theme: c, themeKey, setThemeKey } = useFitnessTheme();
  const {width:viewportWidth}=useWindowDimensions();
  const compact=viewportWidth<360;
  const [tab, setTab] = useState<Tab>(identity.role === 'member' ? 'Today' : 'Overview');
  const [grootOpen, setGrootOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsMemberId, setAnalyticsMemberId] = useState<string | undefined>();
  const [data, setData] = useState<Record<string, Row[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const activitySession = React.useRef('session-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 14)).current;
  const [clock, setClock] = useState(Date.now());
  const [form, setForm] = useState<Record<string, string>>({});
  const [invite, setInvite] = useState<{invite_id:string;invite_code:string;expires_at:string}|null>(null);
  const gymId = identity.gymId ?? '';
  const isAdmin = identity.role === 'admin';
  const tabs: Tab[] = identity.role === 'member' ? ['Today'] : isAdmin ? ['Overview', 'Gyms', 'Access'] : identity.role === 'owner' ? ['Overview', 'People', 'Bookings', 'Revenue', 'Community', 'More'] : ['Overview', 'Athletes', 'Plans', 'Slots', 'Fuel', 'Community'];

  const load = useCallback(async (silent = false) => {
    if (!supabase) { setError('Supabase is not configured.'); setLoadFailed(true); setLoading(false); return; }
    if (!silent) { setLoading(true); setError(''); setLoadFailed(false); }
    try {
      if(identity.role==='member'&&gymId&&!demo&&!silent){
        const [workout,meals]=await Promise.all([supabase.rpc('ensure_member_training_week',{p_gym_id:gymId}),supabase.rpc('prepare_member_meals',{p_gym_id:gymId})]);
        if(workout.error)throw workout.error;
        if(meals.error)throw meals.error;
      }
      const queries: Record<string, any> = {};
      if (isAdmin) {
        queries.gyms = supabase.from('gyms').select('id,name,slug,city,created_at').order('created_at', { ascending: false }).limit(100);
        queries.memberships = supabase.from('gym_memberships').select('id,gym_id,user_id,role,status').limit(500);
        queries.profiles = supabase.from('profiles').select('id,display_name').limit(500);
      } else if (gymId) {
        queries.gym = supabase.from('gyms').select('id,timezone').eq('id', gymId).limit(1);
        queries.memberships = supabase.from('gym_memberships').select('id,gym_id,user_id,role,status').eq('gym_id', gymId).limit(500);
        queries.plans = supabase.from('workout_plans').select('id,title,description,duration_minutes,difficulty,is_published,created_by').eq('gym_id', gymId).order('created_at', { ascending: false }).limit(100);
        queries.slots = supabase.from('gym_slots').select('id,starts_at,ends_at,capacity,status').eq('gym_id', gymId).gte('ends_at', new Date().toISOString()).order('starts_at').limit(50);
        queries.bookings = supabase.from('slot_bookings').select('id,slot_id,user_id,status,created_at').eq('gym_id', gymId).order('created_at', { ascending: false }).limit(500);
        queries.progress = supabase.from('member_progress_with_rank').select('member_id,score,level,character_name').eq('gym_id', gymId).limit(500);
        queries.character = supabase.from('member_character_progress').select('member_id,total_verified_exercises,rank_level,character_name,progress_percent,remaining_exercises').eq('gym_id',gymId).limit(500);
        queries.pqSummary = supabase.from('member_pq_summary').select('member_id,main_pq,eligible_days_28,status').eq('gym_id',gymId).limit(500);
        queries.prescriptions = supabase.from('member_workout_assignments').select('id,member_id,plan_id,scheduled_date,assigned_by,assigned_at,completed_at').eq('gym_id',gymId).order('assigned_at',{ascending:false}).limit(500);
        if (identity.role === 'member') {
          queries.memberDraftPlans = supabase.from('workout_plans').select('id,title,duration_minutes,difficulty').eq('gym_id',gymId).eq('created_by',identity.userId).order('created_at',{ascending:false}).limit(30);
          queries.recommendations = supabase.from('member_workout_recommendations').select('id,plan_id,planned_date,status,focus_label').eq('gym_id',gymId).eq('member_id',identity.userId).order('planned_date').limit(30);
          queries.mealAssignments = supabase.from('member_meal_assignments').select('id,scheduled_date,meal_type,meal_reference').eq('gym_id',gymId).eq('member_id',identity.userId).order('scheduled_date',{ascending:false}).limit(40);
          queries.availability = supabase.rpc('get_slot_availability', { p_gym_id: gymId });
          queries.sessions = supabase.from('workout_sessions').select('id,plan_id,status,started_at').eq('gym_id', gymId).eq('member_id', identity.userId).order('started_at', { ascending: false }).limit(20);
          queries.meals = supabase.from('nutrition_logs').select('id,title,meal_type,calories,protein_g,logged_on').eq('gym_id', gymId).eq('member_id', identity.userId).order('created_at', { ascending: false }).limit(20);
          queries.events = supabase.from('score_events').select('id,source,points,occurred_at').eq('gym_id', gymId).eq('member_id', identity.userId).order('occurred_at', { ascending: false }).limit(20);
          queries.stepCounts = supabase.from('member_step_counts').select('local_date,steps').eq('gym_id',gymId).eq('member_id',identity.userId).order('local_date',{ascending:false}).limit(7);
          queries.pqDays = supabase.from('pq_daily_breakdown').select('local_date,workout_points,attendance_points,diet_points,steps_points,normalized_daily_pq,status').eq('gym_id',gymId).eq('member_id',identity.userId).order('local_date',{ascending:false}).limit(14);
        }
        if (identity.role === 'trainer') queries.assignments = supabase.from('trainer_assignments').select('member_id,trainer_id').eq('gym_id', gymId).eq('trainer_id', identity.userId);
        if (identity.role === 'owner') queries.assignments = supabase.from('trainer_assignments').select('member_id,trainer_id').eq('gym_id', gymId);
        if (identity.role === 'owner') { queries.recentSlots = supabase.from('gym_slots').select('id,starts_at,ends_at,capacity,status').eq('gym_id',gymId).gte('starts_at',new Date(Date.now()-24*3600000).toISOString()).lt('starts_at',new Date().toISOString()).order('starts_at',{ascending:false}).limit(50); queries.payments = supabase.from('membership_payments').select('id,member_id,amount_minor,refunded_minor,status,currency,paid_at,created_at,external_reference').eq('gym_id', gymId).order('created_at', { ascending: false }).limit(50); queries.summary = supabase.rpc('get_gym_owner_summary', { p_gym_id: gymId }); }
        if (identity.role === 'owner') queries.invites = supabase.rpc('list_gym_invites', { p_gym_id: gymId });
        if (identity.role === 'owner' || identity.role === 'trainer') { queries.staffEvents = supabase.from('score_events').select('id,member_id,source,points,occurred_at').eq('gym_id',gymId).order('occurred_at',{ascending:false}).limit(500); queries.staffSessions = supabase.from('workout_sessions').select('id,member_id,plan_id,status,started_at,completed_at').eq('gym_id',gymId).order('started_at',{ascending:false}).limit(500); queries.checkins = supabase.from('gym_checkins').select('id,member_id,booking_id,checked_in_on,checked_in_at').eq('gym_id',gymId).order('checked_in_at',{ascending:false}).limit(100); queries.notes = supabase.from('trainer_notes').select('id,member_id,trainer_id,note,created_at').eq('gym_id',gymId).order('created_at',{ascending:false}).limit(100); }
        if (identity.role !== 'member') queries.profiles = supabase.from('profiles').select('id,display_name').limit(500);
      }
      const pairs = await Promise.all(Object.entries(queries).map(async ([key, query]) => {
        const result = await query;
        if (result.error) throw result.error;
        return [key, result.data ?? []] as const;
      }));
      setData(Object.fromEntries(pairs)); setError('');
    } catch (e: any) { setError(e?.message || 'Could not load this workspace.'); if (!silent) setLoadFailed(true); }
    finally { if (!silent) setLoading(false); }
  }, [gymId, identity.role, identity.userId, isAdmin, supabase,demo]);
  useEffect(() => { void load(); const timer=setInterval(()=>{void load(true)},45000); return ()=>clearInterval(timer); }, [load]);
  useEffect(() => {const subscription=AppState.addEventListener('change',state=>{if(state==='active')void load(true);});return()=>subscription.remove();},[load]);
  useEffect(() => { const timer = setInterval(() => setClock(Date.now()), 30000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    const telemetryClient = liveSupabase;
    if (demo || !telemetryClient) return;
    const pulse = () => { void telemetryClient.rpc('record_app_activity' as any, {p_session_id: activitySession,p_screen:tab,p_platform:Platform.OS === 'web' ? 'web' : Platform.OS === 'ios' ? 'ios' : 'android'} as any); };
    pulse(); const timer = setInterval(pulse,60000); return () => clearInterval(timer);
  },[demo,tab,activitySession]);

  async function act(label: string, request: () => PromiseLike<{ error: any } | any>) {
    setBusy(true); setError(''); setNotice('');
    try { const result = await request(); if (result?.error) throw result.error; setNotice(label); await load(); return true; }
    catch (e: any) { setError(e?.message || 'Could not save this change.'); return false; }
    finally { setBusy(false); }
  }
  async function shareInviteCode(code: string) {
    const message = `Join ${identity.gymName || 'my gym'} on PQ FIT with invite code: ${code}`;
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(message);
          setNotice('Invite details copied. Share them with your teammate.');
        } else setNotice('Select and copy the invite code above.');
      } else await Share.share({ message });
    } catch { setError('Could not open sharing. Select and copy the code above.'); }
  }
  const rows = (name: string) => data[name] ?? [];
  const automaticSteps = useAutomaticSteps({client:supabase,gymId,memberId:identity.userId,timezone:rows('gym')[0]?.timezone||'Asia/Kolkata',enabled:identity.role==='member'&&!demo,onSynced:()=>{void load(true)}});
  const memberProgress = rows('progress').find(p => p.member_id === identity.userId);
  const pqSummary = rows('pqSummary').find(p => p.member_id === identity.userId);
  const scorePending = pqSummary?.main_pq == null;
  const score = scorePending ? 0 : asNumber(pqSummary.main_pq);
  const characterProgress = rows('character').find(p => p.member_id === identity.userId);
  const characterStyle=characterStyleFrom(rows('characterStyles').find(p=>p.member_id===identity.userId)?.character_style);
  const exerciseCount = asNumber(characterProgress?.total_verified_exercises);
  const rankLevel = characterIndex(exerciseCount);
  const rank = characters[rankLevel];
  const activeBooking = rows('bookings').find(b => b.user_id === identity.userId && b.status === 'confirmed' && rows('slots').some(slot => slot.id === b.slot_id && new Date(slot.ends_at)>new Date()));
  const activeSession = rows('sessions').find(s => s.status === 'in_progress');
  const currentSession = activeSession?.id;
  const workoutReady = activeSession && (demo || clock - new Date(activeSession.started_at).getTime() >= 10 * 60 * 1000);
  const workoutWait = activeSession ? Math.max(0, Math.ceil((10 * 60 * 1000 - (clock - new Date(activeSession.started_at).getTime())) / 60000)) : 0;
  const summary = rows('summary')[0] || {};
  const paid = asNumber(summary.paid_minor);
  const activeMembers = identity.role === 'owner' ? asNumber(summary.active_members) : rows('memberships').filter(m => m.role === 'member' && m.status === 'active').length;
  const confirmed = identity.role === 'owner' ? asNumber(summary.reservations_today) : rows('bookings').filter(b => b.status === 'confirmed').length;
  const availablePlans = rows('plans').filter(p => p.is_published);
  const activePrescriptions = rows('prescriptions').filter(a => a.member_id === identity.userId && !a.completed_at && (!a.scheduled_date||a.scheduled_date>=today(rows('gym')[0]?.timezone||'Asia/Kolkata'))).sort((a,b)=>(a.scheduled_date||'').localeCompare(b.scheduled_date||''));
  const orderedPlans = [...availablePlans].sort((a,b)=>Number(activePrescriptions.some(x=>x.plan_id===b.id))-Number(activePrescriptions.some(x=>x.plan_id===a.id)));
  const assigned = rows('assignments').length;
  const input = (key: string, placeholder: string, numeric = false) => <TextInput value={form[key] ?? ''} onChangeText={value => setForm(old => ({...old, [key]: value}))} placeholder={placeholder} placeholderTextColor={c.muted} keyboardType={numeric ? 'numeric' : 'default'} accessibilityLabel={placeholder} style={[v.input,{color:c.text,backgroundColor:c.surfaceRaised,borderColor:c.border}]}/>;
  const section = (eyebrow: string, heading: string, copy?: string) => <View style={v.sectionHead}><Eyebrow c={c}>{eyebrow}</Eyebrow><Heading c={c}>{heading}</Heading>{copy ? <Copy c={c}>{copy}</Copy> : null}</View>;
  const visibleMembers = rows('memberships').filter(m => m.role === 'member' && m.status === 'active' && (identity.role !== 'trainer' || rows('assignments').some(a => a.member_id === m.user_id)));
  const activeBookingSlot = rows('slots').find(s => s.id === activeBooking?.slot_id);
  const nextPlan = availablePlans.find(p=>p.id===activeSession?.plan_id) || availablePlans.find(p=>p.id===activePrescriptions[0]?.plan_id);
  const nextPreviewRow=rows('recommendations').filter(r=>r.status==='awaiting_review'&&r.planned_date>=today(rows('gym')[0]?.timezone||'Asia/Kolkata')).sort((a,b)=>a.planned_date.localeCompare(b.planned_date))[0];
  const nextPreview=rows('memberDraftPlans').find(p=>p.id===nextPreviewRow?.plan_id)||rows('plans').find(p=>p.id===nextPreviewRow?.plan_id);
  const approvedNext=!!activeSession||!!activePrescriptions[0]&&(!nextPreviewRow||activePrescriptions[0].scheduled_date<=nextPreviewRow.planned_date);
  const displayPlan=approvedNext?nextPlan||nextPreview:nextPreview||nextPlan;
  const nextRank = characters[Math.min(rankLevel+1,characters.length-1)];
  const rankStart = rank.threshold;
  const rankSpan = Math.max(1,nextRank.threshold-rankStart);
  const rankProgress = rankLevel === characters.length-1 ? 100 : Math.min(100,Math.max(0,Math.round((exerciseCount-rankStart)/rankSpan*100)));
  const buddyTarget: Tab = activeSession ? 'Train' : !activeBookingSlot && rows('slots').some(s => s.status === 'open' && new Date(s.starts_at)>new Date()) ? 'Book' : nextPlan ? 'Train' : 'Progress';
  const buddyMessage = activeSession ? workoutReady ? 'You have put in the time. Finish your workout when you are done.' : 'Your session is active. Keep your movement steady.' : !activeBookingSlot && rows('slots').some(s => s.status === 'open' && new Date(s.starts_at)>new Date()) ? 'A gym slot is open. Book a time to protect your routine.' : approvedNext&&nextPlan ? 'Your next workout is ready. Show up and build your PQ score.' : nextPreview ? 'Your weekly training preview is ready. Your coach is reviewing it.' : 'Your journey starts with consistency. Your gym will publish a plan soon.';

  const todaySteps = automaticSteps.steps ?? rows('stepCounts').find(row => row.local_date === today(rows('gym')[0]?.timezone || 'Asia/Kolkata'))?.steps ?? 0;
  const memberHome = <>
    <LinearGradient colors={[c.accentWash,c.surface,c.background]} style={[v.hero,{borderColor:c.border}]}>
      <View style={v.heroTop}><Eyebrow c={c}>YOUR PQ SCORE</Eyebrow><View style={[v.heroBadge,{backgroundColor:c.surface,borderColor:c.border}]}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold',fontSize:10}}>LEVEL {rankLevel+1} / 6</Text></View></View>
      <View style={{alignItems:'center',justifyContent:'center'}}><ScoreOrbit score={score} pending={scorePending} onPress={()=>setTab('Progress')} accessibilityLabel="Open PQ score and character progression" characterFirst size={Math.min(360,viewportWidth-76)} renderMascot={celebrating=><CharacterArtwork rankIndex={rankLevel} size={Math.min(332,(viewportWidth-76)*.92)} score={score} stageIndex={celebrating?2:undefined}/>} /></View>
      <Text style={{color:c.text,fontFamily:'Syne_600SemiBold',fontSize:20,textAlign:'center'}}>{rank.name} <Text style={{color:c.muted,fontFamily:'PlusJakartaSans_400Regular',fontSize:13}}>{rank.subtitle}</Text></Text>
      <View style={v.rankProgressRow}><Text style={{color:c.text,fontSize:11,fontFamily:'Montserrat_600SemiBold'}}>{rankLevel===5?'Champion unlocked':'Next: '+nextRank.name}</Text><Text style={{color:c.muted,fontSize:11}}>{rankLevel===5?'Highest level':Math.max(0,nextRank.threshold-exerciseCount)+' verified exercises to go'}</Text></View><View style={[v.rankTrack,{backgroundColor:c.surface,borderColor:c.border}]}><View style={{width:(rankProgress+'%') as `${number}%`,height:'100%',backgroundColor:c.accent,borderRadius:8}}/></View>
      <ProgressSnapshot score={score} pending={scorePending} exercises={exerciseCount} eligibleDays={asNumber(pqSummary?.eligible_days_28)}/>
    </LinearGradient>
    <Card c={c}><Eyebrow c={c}>TODAY’S STEPS</Eyebrow><Text style={[v.metricValue,{color:c.text}]}>{Number(todaySteps).toLocaleString()} <Text style={{fontSize:14,color:c.muted}}> / 8,000</Text></Text><View style={[v.rankTrack,{backgroundColor:c.surfaceRaised,borderColor:c.border,marginTop:12}]}><View style={{width:(Math.min(100,Number(todaySteps)/80)+'%') as `${number}%`,height:'100%',backgroundColor:c.accent,borderRadius:8}}/></View><Copy c={c}>Daily movement counts toward your PQ score. Steps sync automatically on your phone.</Copy><Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:12,marginTop:8}}>{demo?'Sample step count in this demo. Automatic sync runs in the installed app.':automaticSteps.message}</Text>{!demo&&automaticSteps.status==='permission_required'&&<CTA c={c} label="Enable automatic steps" onPress={()=>{void automaticSteps.requestAccess()}}/>}{!demo&&automaticSteps.status==='error'&&<CTA c={c} secondary label="Retry step sync" onPress={()=>{void automaticSteps.refresh()}}/>}</Card>
    <GamePressable onPress={() => setGrootOpen(true)} accessibilityRole="button" accessibilityLabel="Open GROOT suggestion" style={[v.buddyCard,{backgroundColor:c.surfaceRaised,borderColor:c.border}]}><View style={[v.buddyArt,{backgroundColor:c.surface,borderColor:c.border}]}><RankHeroMascot index={rankLevel} size={83} styleChoice={characterStyle} score={score} progressPercent={asNumber(characterProgress?.progress_percent)}/></View><View style={{flex:1}}><Eyebrow c={c}>GROOT BRIEF</Eyebrow><Text style={[v.buddyMessage,{color:c.text}]}>{buddyMessage}</Text></View><ChevronRight size={18} color={c.accent}/></GamePressable>
    <GamePressable onPress={()=>setTab('Book')} accessibilityRole="button" accessibilityLabel="Book your gym slot" style={{height:140,borderRadius:22,overflow:'hidden',backgroundColor:c.surface}}><Image source={require('../../assets/gym-background.png')} style={{position:'absolute',width:'100%',height:'100%',opacity:.45}}/><LinearGradient colors={['#070C0900','#070C09EE']} style={{flex:1,padding:20,justifyContent:'flex-end'}}><Text style={{color:'#FFFFFF',fontFamily:'Orbitron_700Bold',fontSize:23}}>Book your gym slot</Text><Text style={{color:'#FFFFFF',fontFamily:'Poppins_400Regular',fontSize:12,marginTop:6}}>{activeBookingSlot?dateLabel(activeBookingSlot.starts_at):'A little planning. A stronger tomorrow.'} →</Text></LinearGradient></GamePressable>
    <GamePressable onPress={()=>setTab('Community')} accessibilityRole="button" accessibilityLabel="Open gym community" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><UsersRound color={c.accent} size={24}/></View><View style={{flex:1}}><Text style={[v.quickTitle,{color:c.text}]}>Community</Text><Copy c={c}>Share progress, tips and milestones with your gym.</Copy></View><ChevronRight color={c.accent} size={18}/></GamePressable>
    {section('NEXT BEST MOVE','Your workout')}
    {displayPlan ? <GamePressable onPress={() => setTab('Train')} accessibilityRole="button" style={[v.featureCard,{backgroundColor:c.surfaceRaised,borderColor:c.border}]}><View style={{flex:1}}><Eyebrow c={c}>{activeSession?'IN PROGRESS':approvedNext?'COACH APPROVED':'YOUR WEEKLY PREVIEW'}</Eyebrow><Text style={[v.featureTitle,{color:c.text}]}>{displayPlan.title}</Text><Copy c={c}>{(displayPlan.duration_minutes ?? 45) + ' min · ' + (approvedNext?'Ready to train':'Trainer review pending')}</Copy><View style={[v.featureTag,{backgroundColor:c.surface,borderColor:c.border}]}><Text style={{color:c.accent,fontSize:11,fontFamily:'Montserrat_600SemiBold'}}>{activeSession?'Continue workout →':approvedNext?'Open workout →':'See exercises →'}</Text></View></View><View style={[v.featureArt,{backgroundColor:c.surface,borderColor:c.border}]}><Image source={require('../../assets/workout-card.png')} style={{width:104,height:112,borderRadius:16}} resizeMode="cover"/></View></GamePressable> : <Card c={c}><Text style={[v.cardTitle,{color:c.text}]}>Your training plan is being prepared</Text><Copy c={c}>Choose your workout days and body focus. Your trainer will approve the suggested exercises.</Copy><CTA c={c} secondary label="Open training" onPress={()=>setTab('Train')}/></Card>}
    <AttendancePanel client={supabase} gymId={gymId} memberId={identity.userId}/>
    {section('FUEL YOUR PROGRESS','Nutrition')}
    <GamePressable onPress={() => setTab('Fuel')} accessibilityRole="button" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><Utensils color={c.accent} size={25}/></View><View style={{flex:1}}><Text style={[v.quickTitle,{color:c.text}]}>Today's meal plan</Text><Copy c={c}>{rows('mealAssignments').filter(m=>m.scheduled_date===today(rows('gym')[0]?.timezone||'Asia/Kolkata')).length} meals planned · Capture each meal with a live photo.</Copy></View><ChevronRight color={c.accent} size={18}/></GamePressable>
  </>;

  const memberBook = <>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderRadius:22,backgroundColor:c.accentWash}}><CharacterArtwork rankIndex={rankLevel} size={106} score={score}/><View style={{flex:1,gap:6}}><Text style={{color:c.text,fontFamily:'Syne_600SemiBold',fontSize:21}}>{activeBookingSlot?'Visit planned':'Your next gym visit'}</Text><Copy c={c}>{activeBookingSlot?'Reservation saved. Check in when you arrive at your gym.':'Choose a slot, reserve your place, then show up. Attendance counts after a valid check-in.'}</Copy></View></View>
    {section('SHOW UP','Book your slot','Reserve a gym time that fits your day. Capacity is checked when you book.')}
    {activeBookingSlot && <Card c={c} style={{borderColor:c.accent}}><Eyebrow c={c}>YOUR RESERVATION</Eyebrow><Text style={[v.cardTitle,{color:c.text}]}>{dateLabel(activeBookingSlot.starts_at)}</Text><Copy c={c}>You are confirmed for this gym slot.</Copy></Card>}
    {rows('slots').filter(s => s.status === 'open' && new Date(s.starts_at)>new Date()).map(s => {const booking = rows('bookings').find(b => b.slot_id === s.id && b.user_id === identity.userId); const availability = rows('availability').find(a => a.slot_id === s.id); const reserved = asNumber(availability?.confirmed_count); return <Card c={c} key={s.id}><View style={v.row}><View style={[v.iconSquare,{backgroundColor:c.accentWash}]}><CalendarDays color={c.accent} size={23}/></View><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{dateLabel(s.starts_at)}</Text><Copy c={c}>{reserved + ' of ' + s.capacity + ' places booked'}</Copy></View></View><View style={[v.capacityTrack,{backgroundColor:c.surfaceRaised}]}><View style={{width:(Math.min(100,(reserved/Math.max(1,s.capacity))*100)+'%') as `${number}%`,height:'100%',backgroundColor:c.accent,borderRadius:5}}/></View><CTA c={c} secondary={booking?.status === 'confirmed'} disabled={busy || !availability || (availability?.available === 0 && booking?.status !== 'confirmed')} label={!availability ? 'Checking availability' : booking?.status === 'confirmed' ? 'Cancel reservation' : availability?.available === 0 ? 'Slot full' : booking?.status === 'cancelled' ? 'Rebook slot' : 'Reserve slot'} onPress={() => act(booking?.status === 'confirmed' ? 'Reservation cancelled.' : 'Your gym slot is booked.', () => booking ? supabase!.from('slot_bookings').update({status:booking.status === 'confirmed' ? 'cancelled' : 'confirmed'}).eq('id',booking.id) : supabase!.from('slot_bookings').insert({gym_id:gymId,slot_id:s.id,user_id:identity.userId}))}/></Card>;})}
    {!rows('slots').some(s => s.status === 'open' && new Date(s.starts_at)>new Date()) && <Empty icon={CalendarDays} title="No open slots" description="Your gym has not published upcoming slots yet." c={c}/>}
  </>;

  const nameOf = (userId:string) => rows('profiles').find(p => p.id === userId)?.display_name || 'Member';

  const staffOverview = <>
    <LinearGradient colors={[c.accentWash,c.surface]} style={[v.staffHero,{borderColor:c.border}]}><View style={{zIndex:1,maxWidth:'72%'}}><Eyebrow c={c}>{identity.role === 'trainer' ? 'TRAINER STUDIO' : 'OWNER DASHBOARD'}</Eyebrow><Text style={[v.staffHeroTitle,{color:c.text}]}>{identity.gymName || 'Your gym'}</Text><Copy c={c}>{identity.role === 'trainer' ? 'Coach your assigned athletes.' : 'Your gym, at a glance.'}</Copy></View><View style={[v.staffDecor,{borderColor:c.border,backgroundColor:c.surface}]}><RoleArtwork role={identity.role} size={64}/></View></LinearGradient>
    <View style={v.metricGrid}><Metric c={c} icon={UsersRound} value={String(identity.role === 'trainer' ? assigned : activeMembers)} label={identity.role === 'trainer' ? 'Assigned athletes' : 'Active members'}/><Metric c={c} icon={Dumbbell} value={String(rows('plans').length)} label="Workout plans"/>{identity.role === 'owner' && <><Metric c={c} icon={CalendarCheck2} value={String(confirmed)} label="Reservations"/><Metric c={c} icon={WalletCards} value={'₹' + Math.round(paid/100).toLocaleString()} label="Paid revenue"/><Metric c={c} icon={Dumbbell} value={String(summary.active_trainers ?? 0)} label="Active trainers"/><Metric c={c} icon={UsersRound} value={String(summary.checkins_today ?? 0)} label="Checked in today"/></>}</View>
    {section('YOUR NEXT MOVE',identity.role === 'trainer' ? 'Coach your athletes' : 'Keep the gym moving')}
    <GamePressable onPress={() => setTab(identity.role === 'owner' ? 'People' : 'Athletes')} accessibilityRole="button" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><UsersRound size={24} color={c.accent}/></View><View style={{flex:1}}><Text style={[v.quickTitle,{color:c.text}]}>Member roster</Text><Copy c={c}>{visibleMembers.length ? visibleMembers.length + (visibleMembers.length === 1 ? ' athlete to support' : ' athletes to support') : 'Members will appear after they join.'}</Copy></View><ChevronRight size={19} color={c.accent}/></GamePressable>
    <GamePressable onPress={() => setTab('Plans')} accessibilityRole="button" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><Dumbbell size={24} color={c.accent}/></View><View style={{flex:1}}><Text style={[v.quickTitle,{color:c.text}]}>Workout plans</Text><Copy c={c}>Publish training for your gym.</Copy></View><ChevronRight size={19} color={c.accent}/></GamePressable>
    <GamePressable onPress={() => setTab('Fuel')} accessibilityRole="button" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><Utensils size={24} color={c.accent}/></View><View style={{flex:1}}><Text style={[v.quickTitle,{color:c.text}]}>Meal evidence</Text><Copy c={c}>Assign meals and review live captures.</Copy></View><ChevronRight size={19} color={c.accent}/></GamePressable>
  </>;

  const staffAthletes = <>
    {section('COACHING ROSTER',identity.role === 'trainer' ? 'Your students' : 'Gym members',identity.role === 'trainer' ? 'Workout prescriptions and PQ credits for your assigned members.' : 'Review member training and connect each member with a trainer.')}
    {visibleMembers.map(m => {
      const progress=rows('character').find(p=>p.member_id===m.user_id);
      const memberScore=rows('pqSummary').find(p=>p.member_id===m.user_id)?.main_pq;
      const credits=rows('staffEvents').filter(e=>e.member_id===m.user_id);
      const completed=rows('staffSessions').filter(s=>s.member_id===m.user_id&&s.status==='completed');
      const prescriptions=rows('prescriptions').filter(a=>a.member_id===m.user_id);
      const checked=rows('checkins').some(x=>x.member_id===m.user_id&&x.checked_in_on===today(rows('gym')[0]?.timezone||'Asia/Kolkata'));
      return <Card c={c} key={m.id}>
        <View style={v.row}><View style={[v.avatar,{backgroundColor:c.accentWash}]}><RankHeroMascot index={Math.max(0,asNumber(progress?.rank_level)-1)} size={46} styleChoice={characterStyleFrom(rows('characterStyles').find(p=>p.member_id===m.user_id)?.character_style)} progressPercent={asNumber(progress?.progress_percent)} score={asNumber(memberScore)}/></View><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{nameOf(m.user_id)}</Text><Copy c={c}>{progress?`${progress.character_name} · Level ${progress.rank_level} · ${progress.total_verified_exercises} verified`:'Progress begins after verified activity'}</Copy></View><Text style={[v.pqSmall,{color:c.accent}]}>{memberScore==null?'Building':memberScore+' PQ'}</Text></View>
        <CTA c={c} secondary label="View progress and challenges" onPress={() => {setAnalyticsMemberId(m.user_id);setAnalyticsOpen(true)}}/>
        <Copy c={c}>{completed.length} completed workouts · {credits.length} recent credit events</Copy>
        {prescriptions.slice(0,3).map(a=>{const plan=rows('plans').find(p=>p.id===a.plan_id);return <View key={a.id} style={{borderTopWidth:1,borderColor:c.border,paddingTop:8}}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold',fontSize:12}}>{plan?.title||'Workout'} · {a.completed_at?'Completed':'Assigned'}</Text><Text style={{color:c.muted,fontSize:11,marginTop:2}}>{a.completed_at?'Finished '+dateLabel(a.completed_at):'Assigned '+dateLabel(a.assigned_at)}</Text></View>})}
        {credits.slice(0,3).map(e=><View key={e.id} style={{flexDirection:'row',justifyContent:'space-between',borderTopWidth:1,borderColor:c.border,paddingTop:7}}><Text style={{color:c.muted,textTransform:'capitalize',fontSize:12}}>{e.source} · {dateLabel(e.occurred_at)}</Text><Text style={{color:c.accent,fontFamily:'Montserrat_600SemiBold',fontSize:12}}>{e.points>0?'+':''}{e.points} PQ</Text></View>)}
        {identity.role==='owner'&&rows('notes').filter(n=>n.member_id===m.user_id).length>0&&<View style={{borderTopWidth:1,borderColor:c.border,paddingTop:8}}><Eyebrow c={c}>COACH NOTES</Eyebrow>{rows('notes').filter(n=>n.member_id===m.user_id).slice(0,3).map(n=><Copy c={c} key={n.id}>{n.note}</Copy>)}</View>}
        {identity.role==='trainer'&&<CTA c={c} secondary label="Open workout programming and verification" onPress={()=>setTab('Plans')}/>}
        {identity.role==='trainer'&&<>
          <CTA c={c} secondary disabled={busy||checked} label={checked?'Checked in today':'Mark attendance'} onPress={()=>act('Attendance recorded.',()=>supabase!.from('gym_checkins').insert({gym_id:gymId,member_id:m.user_id}))}/>
          <Eyebrow c={c}>PRIVATE COACH NOTES</Eyebrow>
          {rows('notes').filter(n=>n.member_id===m.user_id).slice(0,3).map(n=><Copy c={c} key={n.id}>{n.note}</Copy>)}
          <TextInput value={form['note-'+m.user_id]||''} onChangeText={value=>setForm(old=>({...old,['note-'+m.user_id]:value}))} placeholder="Private coaching note" placeholderTextColor={c.muted} multiline maxLength={1000} style={[v.input,{color:c.text,backgroundColor:c.surfaceRaised,borderColor:c.border,minHeight:76}]} />
          <CTA c={c} secondary disabled={busy||!(form['note-'+m.user_id]||'').trim()} label="Save note" onPress={()=>{const note=(form['note-'+m.user_id]||'').trim();if(!note)return;act('Coaching note saved.',()=>supabase!.from('trainer_notes').insert({gym_id:gymId,trainer_id:identity.userId,member_id:m.user_id,note})).then(ok=>{if(ok)setForm(old=>({...old,['note-'+m.user_id]:''}))})}}/>
        </>}
      </Card>;
    })}
    {!visibleMembers.length&&<Empty icon={UsersRound} title="No students yet" description={identity.role==='trainer'?'Your gym owner can assign members to your coaching roster.':'Invite members to your gym to build your roster.'} c={c}/>}
    {identity.role==='owner'&&<Card c={c}><Eyebrow c={c}>ASSIGN A TRAINER</Eyebrow><Copy c={c}>Choose a trainer and a member from this gym.</Copy><Text style={[v.formLabel,{color:c.text}]}>Trainer</Text><View style={v.choiceRow}>{rows('memberships').filter(m=>m.role==='trainer'&&m.status==='active').map(m=><GamePressable key={m.id} onPress={()=>setForm(old=>({...old,trainerId:m.user_id}))} style={[v.choice,{borderColor:form.trainerId===m.user_id?c.accent:c.border,backgroundColor:form.trainerId===m.user_id?c.accentWash:c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12}}>{nameOf(m.user_id)}</Text></GamePressable>)}</View><Text style={[v.formLabel,{color:c.text}]}>Member</Text><View style={v.choiceRow}>{visibleMembers.map(m=><GamePressable key={m.id} onPress={()=>setForm(old=>({...old,memberId:m.user_id}))} style={[v.choice,{borderColor:form.memberId===m.user_id?c.accent:c.border,backgroundColor:form.memberId===m.user_id?c.accentWash:c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12}}>{nameOf(m.user_id)}</Text></GamePressable>)}</View><CTA c={c} label="Assign trainer" disabled={busy||!form.trainerId||!form.memberId||rows('assignments').some(a=>a.trainer_id===form.trainerId&&a.member_id===form.memberId)} onPress={()=>act('Trainer assigned.',()=>supabase!.from('trainer_assignments').insert({gym_id:gymId,trainer_id:form.trainerId,member_id:form.memberId}))}/></Card>}
    {identity.role==='owner'&&rows('assignments').map(a=><Card c={c} key={a.trainer_id+'-'+a.member_id}><Copy c={c}>{nameOf(a.trainer_id)+' coaches '+nameOf(a.member_id)}</Copy><CTA c={c} secondary disabled={busy} label="Remove assignment" onPress={()=>act('Assignment removed.',()=>supabase!.from('trainer_assignments').delete().eq('gym_id',gymId).eq('trainer_id',a.trainer_id).eq('member_id',a.member_id))}/></Card>)}
  </>;

  const staffPlans = <>
    {section('PROGRAMMING','Workout plans','Create focused sessions your members can actually complete.')}
    <Card c={c}><Eyebrow c={c}>PUBLISH A PLAN</Eyebrow>{input('planTitle','Workout name')}{input('planDuration','Duration in minutes',true)}{input('planDescription','Training focus or instructions')}<CTA c={c} label="Publish workout" disabled={busy} onPress={() => {if (!(form.planTitle ?? '').trim()) {setError('Enter a workout name.');return;} act('Workout plan published.', () => supabase!.from('workout_plans').insert({gym_id:gymId,title:form.planTitle.trim(),description:form.planDescription || null,duration_minutes:asNumber(form.planDuration) || 45,difficulty:'intermediate',is_published:true,created_by:identity.userId}));}}/></Card>
    {rows('plans').map(p => <Card c={c} key={p.id}><View style={v.row}><View style={[v.iconSquare,{backgroundColor:c.accentWash}]}><Dumbbell size={20} color={c.accent}/></View><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{p.title}</Text><Copy c={c}>{(p.duration_minutes ?? 45) + ' min · ' + (p.is_published ? 'Published' : 'Draft')}</Copy></View></View></Card>)}
    {!rows('plans').length && <Empty icon={Dumbbell} title="No plans yet" description="Publish your first workout above." c={c}/>}
  </>;

  const staffSlots = <>
    {section('SCHEDULE','Gym slots','Create capacity controlled sessions for your members.')}
    <Card c={c}><Eyebrow c={c}>ADD A SLOT</Eyebrow><Text style={[v.formLabel,{color:c.text}]}>Day</Text><View style={v.choiceRow}>{[0,1,2,3].map(offset => {const date=new Date();date.setDate(date.getDate()+offset);return <GamePressable key={offset} onPress={() => setForm(old => ({...old,slotDay:String(offset)}))} accessibilityRole="button" accessibilityState={{selected:form.slotDay === String(offset)}} style={[v.choice,{borderColor:form.slotDay === String(offset) ? c.accent : c.border,backgroundColor:form.slotDay === String(offset) ? c.accentWash : c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12}}>{offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : date.toLocaleDateString(undefined,{weekday:'short',day:'numeric'})}</Text></GamePressable>;})}</View><Text style={[v.formLabel,{color:c.text}]}>Start time</Text><View style={v.choiceRow}>{[6,7,8,17,18,19].map(hour => <GamePressable key={hour} onPress={() => setForm(old => ({...old,slotHour:String(hour)}))} accessibilityRole="button" accessibilityState={{selected:form.slotHour === String(hour)}} style={[v.choice,{borderColor:form.slotHour === String(hour) ? c.accent : c.border,backgroundColor:form.slotHour === String(hour) ? c.accentWash : c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12}}>{hour === 17 ? '5 PM' : hour === 18 ? '6 PM' : hour === 19 ? '7 PM' : hour + ' AM'}</Text></GamePressable>)}</View>{input('slotCapacity','Capacity',true)}<Copy c={c}>Times use your device time zone. Slots last one hour.</Copy><CTA c={c} label="Create slot" disabled={busy || form.slotDay == null || form.slotHour == null} onPress={() => {const start=new Date();start.setDate(start.getDate()+asNumber(form.slotDay));start.setHours(asNumber(form.slotHour),0,0,0);const cap=asNumber(form.slotCapacity);if (start <= new Date() || !Number.isInteger(cap) || cap < 1) {setError('Choose a future time and enter a valid capacity.');return;}act('Slot created.', () => supabase!.from('gym_slots').insert({gym_id:gymId,starts_at:start.toISOString(),ends_at:new Date(start.getTime()+3600000).toISOString(),capacity:cap,status:'open'}));}}/></Card>
    {rows('slots').map(s => <Card c={c} key={s.id}><View style={v.row}><CalendarDays color={c.accent} size={22}/><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{dateLabel(s.starts_at)}</Text><Copy c={c}>{s.capacity + ' places · ' + s.status}</Copy></View></View></Card>)}
    {!rows('slots').length && <Empty icon={CalendarDays} title="No upcoming slots" description="Create the first slot above." c={c}/>}
  </>;

  const ownerPeople = <>
    {section('GYM TEAM','People','Manage members, trainers and coaching assignments for this gym.')}
    <View style={v.metricGrid}><Metric c={c} icon={UsersRound} value={String(summary.active_members ?? 0)} label="Active members"/><Metric c={c} icon={Dumbbell} value={String(summary.active_trainers ?? 0)} label="Active trainers"/></View>
    <View style={v.choiceRow}>{(['member','trainer'] as const).map(role => <GamePressable key={role} onPress={() => setForm(old=>({...old,peopleRole:role}))} accessibilityRole="button" accessibilityState={{selected:(form.peopleRole || 'member')===role}} style={[v.choice,{borderColor:(form.peopleRole||'member')===role?c.accent:c.border,backgroundColor:(form.peopleRole||'member')===role?c.accentWash:c.surface}]}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold',fontSize:12}}>{role==='member'?'Members':'Trainers'}</Text></GamePressable>)}</View>
    {rows('memberships').filter(m=>m.role===(form.peopleRole||'member')).map(m=>{const progress=rows('character').find(p=>p.member_id===m.user_id);const pq=rows('pqSummary').find(p=>p.member_id===m.user_id);const assignments=rows('assignments').filter(a=>(m.role==='trainer'?a.trainer_id:a.member_id)===m.user_id);const checked=rows('checkins').some(x=>x.member_id===m.user_id&&x.checked_in_on===today(rows('gym')[0]?.timezone||'Asia/Kolkata'));return <Card c={c} key={m.id}><View style={v.row}><View style={[v.avatar,{backgroundColor:c.accentWash}]}>{m.role==='member'?<RankHeroMascot index={Math.max(0,asNumber(progress?.rank_level)-1)} size={46} styleChoice={characterStyleFrom(rows('characterStyles').find(p=>p.member_id===m.user_id)?.character_style)} progressPercent={asNumber(progress?.progress_percent)} score={asNumber(pq?.main_pq)}/>:<UserRound size={21} color={c.accent}/>}</View><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{nameOf(m.user_id)}</Text><Copy c={c}>{m.role==='trainer'?`${assignments.length} assigned members`:progress?`${pq?.main_pq??0} PQ · ${progress.character_name} · ${progress.total_verified_exercises} verified`:'No activity yet'} · {m.status}</Copy></View></View>{m.role==='member'&&m.status==='active'&&<CTA c={c} secondary disabled={busy||checked} label={checked?'Checked in today':'Mark attendance'} onPress={()=>act('Attendance recorded.',()=>supabase!.from('gym_checkins').insert({gym_id:gymId,member_id:m.user_id}))}/>}<CTA c={c} secondary disabled={busy||m.status==='ended'} label={m.status==='active'?'Suspend access':m.status==='suspended'?'Restore access':'Access ended'} onPress={()=>act(m.status==='active'?'Access suspended.':'Access restored.',()=>supabase!.from('gym_memberships').update({status:m.status==='active'?'suspended':'active'}).eq('id',m.id))}/></Card>})}
    {!rows('memberships').some(m=>m.role===(form.peopleRole||'member'))&&<Empty icon={UsersRound} title="No people yet" description="Invite a member or trainer from More." c={c}/>}
    <CTA c={c} label="Manage trainer assignments" secondary onPress={()=>setTab('Athletes')}/>
  </>;

  const ownerBookings = <>
    {section('GYM FLOOR','Reservations','Recent and upcoming slots with the members expected at your gym.')}
    <View style={v.metricGrid}><Metric c={c} icon={CalendarCheck2} value={String(summary.reservations_today??0)} label="Today’s reservations"/><Metric c={c} icon={UsersRound} value={String(summary.checkins_today??0)} label="Checked in today"/></View>
    {[...rows('recentSlots'),...rows('slots')].map(slot=>{const bookings=rows('bookings').filter(b=>b.slot_id===slot.id&&b.status==='confirmed');return <Card c={c} key={slot.id}><View style={v.row}><CalendarDays size={21} color={c.accent}/><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{dateLabel(slot.starts_at)}</Text><Copy c={c}>{bookings.length} / {slot.capacity} reserved · {slot.status}</Copy></View></View>{bookings.map(b=>{const checked=rows('checkins').some(x=>x.member_id===b.user_id&&x.checked_in_on===today(rows('gym')[0]?.timezone||'Asia/Kolkata'));return <View key={b.id} style={{gap:6,paddingTop:8,borderTopWidth:1,borderColor:c.border}}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold'}}>{nameOf(b.user_id)}</Text><CTA c={c} secondary disabled={busy||checked||new Date(slot.starts_at).toLocaleDateString('sv-SE',{timeZone:rows('gym')[0]?.timezone||'Asia/Kolkata'})!==today(rows('gym')[0]?.timezone||'Asia/Kolkata')} label={checked?'Arrived today':new Date(slot.starts_at).toLocaleDateString('sv-SE',{timeZone:rows('gym')[0]?.timezone||'Asia/Kolkata'})!==today(rows('gym')[0]?.timezone||'Asia/Kolkata')?'Check-in opens on slot day':'Mark arrived'} onPress={()=>act('Attendance recorded.',()=>supabase!.from('gym_checkins').insert({gym_id:gymId,member_id:b.user_id,booking_id:b.id}))}/></View>})}</Card>})}
    {!rows('slots').length&&!rows('recentSlots').length&&<Empty icon={CalendarDays} title="No recent reservations" description="Create gym slots in More to open booking." c={c}/>}
    <CTA c={c} label="Manage gym slots" secondary onPress={()=>setTab('Slots')}/>
  </>;

  const ownerRevenue = <>
    {section('FINANCIALS','Revenue','Amounts come from recorded membership payments. Pending payments are excluded from revenue.')}
    <View style={v.metricGrid}><Metric c={c} icon={WalletCards} value={'₹'+Math.round(asNumber(summary.paid_minor)/100).toLocaleString('en-IN')} label="Net collected"/><Metric c={c} icon={WalletCards} value={'₹'+Math.round(asNumber(summary.pending_minor)/100).toLocaleString('en-IN')} label="Pending"/><Metric c={c} icon={WalletCards} value={'₹'+Math.round(asNumber(summary.refunded_minor)/100).toLocaleString('en-IN')} label="Refunded"/></View>
    {section('LEDGER','Recent payments','Only the latest 50 recorded payments are shown below.')}
    {rows('payments').map(p=><Card c={c} key={p.id}><View style={v.row}><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{nameOf(p.member_id)}</Text><Copy c={c}>{p.status.toUpperCase()} · {dateLabel(p.paid_at||p.created_at)}</Copy></View><Text style={[v.pqSmall,{color:c.accent}]}>{p.currency==='INR'?'₹':p.currency+' '}{Math.round(asNumber(p.amount_minor)/100).toLocaleString('en-IN')}</Text></View>{asNumber(p.refunded_minor)>0&&<Copy c={c}>Refunded ₹{Math.round(asNumber(p.refunded_minor)/100).toLocaleString('en-IN')}</Copy>}<Copy c={c}>{p.external_reference}</Copy></Card>)}
    {!rows('payments').length&&<Empty icon={WalletCards} title="No payments recorded" description="Revenue will appear when verified payment records are synced to this gym." c={c}/>}
  </>;

  const ownerMore = <>
    <AttendancePanel client={supabase} gymId={gymId} memberId={identity.userId} owner/>
    {section('OPERATIONS','Run your gym','Keep training, capacity and invitations in one place.')}
    {([['Plans','Publish workout plans',Dumbbell],['Slots','Create gym slots',CalendarDays],['Fuel','Assign meals and review captures',Utensils],['Invites','Invite members and trainers',UsersRound],['Membership','Membership plans and coverage',WalletCards]] as const).map(([target,label,Icon])=><GamePressable key={target} onPress={()=>setTab(target)} accessibilityRole="button" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><Icon color={c.accent} size={22}/></View><Text style={[v.quickTitle,{color:c.text,flex:1}]}>{label}</Text><ChevronRight size={18} color={c.accent}/></GamePressable>)}
  </>;

  const staffInvites = <>
    {section('GROW YOUR GYM','Invite people','Create a one time code for a member or trainer. Share it with the person you intend to invite.')}
    <Card c={c}><Eyebrow c={c}>CREATE AN INVITE</Eyebrow><Text style={[v.formLabel,{color:c.text}]}>Access role</Text><View style={v.choiceRow}>{(['member','trainer'] as const).map(role => <GamePressable key={role} onPress={() => setForm(old => ({...old,inviteRole:role}))} accessibilityRole="button" accessibilityState={{selected:form.inviteRole === role}} style={[v.choice,{borderColor:form.inviteRole === role ? c.accent : c.border,backgroundColor:form.inviteRole === role ? c.accentWash : c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12,textTransform:'capitalize'}}>{role}</Text></GamePressable>)}</View><Text style={[v.formLabel,{color:c.text}]}>Maximum uses</Text>{input('inviteUses','1 to 100',true)}<Text style={[v.formLabel,{color:c.text}]}>Expires in hours</Text>{input('inviteHours','1 to 168',true)}<CTA c={c} label="Create invite code" disabled={busy || !form.inviteRole} onPress={async () => {const uses=asNumber(form.inviteUses || '1');const hours=asNumber(form.inviteHours || '72');if (!Number.isInteger(uses) || uses < 1 || uses > 100 || !Number.isInteger(hours) || hours < 1 || hours > 168) {setError('Uses must be 1–100 and expiry 1–168 hours.');return;}setBusy(true);setError('');setNotice('');try {const result = await supabase!.rpc('create_gym_invite',{p_gym_id:gymId,p_role:form.inviteRole,p_max_uses:uses,p_expires_hours:hours});if (result.error) throw result.error;const issued = (result.data as any)?.[0];if (!issued?.invite_code) throw new Error('The invite code was not returned.');setInvite(issued);setNotice('Invite created. Share the code now; it cannot be retrieved later.');} catch(e:any) {setError(e?.message || 'Could not create invite.');} finally {setBusy(false);}}}/></Card>
    {invite && <Card c={c} style={{borderColor:c.accent}}><Eyebrow c={c}>NEW INVITE · SAVE THIS CODE</Eyebrow><Text selectable style={{color:c.text,fontSize:15,fontFamily:'Montserrat_600SemiBold',lineHeight:24}}>{invite.invite_code}</Text><Copy c={c}>{'Expires ' + dateLabel(invite.expires_at) + '. This code is only shown during this session.'}</Copy><CTA c={c} label="Share invite code" onPress={() => { void shareInviteCode(invite.invite_code); }}/><CTA c={c} secondary label="Revoke this invite" disabled={busy} onPress={() => act('Invite revoked.', () => supabase!.rpc('revoke_gym_invite',{p_invite_id:invite.invite_id})).then(ok => {if (ok) setInvite(null);})}/></Card>}
    {section('ISSUED CODES','Invite history','Past codes stay hidden for account security. You can still revoke active invites.')}
    {rows('invites').map(i => {const active=!i.revoked_at && new Date(i.expires_at)>new Date() && asNumber(i.use_count)<asNumber(i.max_uses);return <Card c={c} key={i.id}><View style={v.row}><View style={[v.iconSquare,{backgroundColor:c.accentWash}]}><ShieldCheck color={c.accent} size={21}/></View><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text,textTransform:'capitalize'}]}>{i.role} invite</Text><Copy c={c}>{active ? 'Active' : i.revoked_at ? 'Revoked' : 'Expired or used'} · {i.use_count}/{i.max_uses} uses</Copy></View></View><Copy c={c}>{'Expires ' + dateLabel(i.expires_at)}</Copy>{active && <CTA c={c} secondary disabled={busy} label="Revoke invite" onPress={() => act('Invite revoked.', () => supabase!.rpc('revoke_gym_invite',{p_invite_id:i.id})).then(ok => {if(ok && invite?.invite_id===i.id) setInvite(null);})}/>}</Card>;})}
    {!rows('invites').length && <Empty icon={ShieldCheck} title="No invites yet" description="Create a code to invite your first member or trainer." c={c}/>}
  </>;

  const adminOverview = <>
    <LinearGradient colors={[c.accentWash,c.surface]} style={[v.adminHero,{borderColor:c.border}]}><Eyebrow c={c}>SUPER ADMIN</Eyebrow><Text style={[v.staffHeroTitle,{color:c.text}]}>PQ FIT network</Text><Copy c={c}>Live platform operations.</Copy><View style={[v.adminOrb,{backgroundColor:c.surface,borderColor:c.border}]}><ShieldCheck size={43} color={c.accent}/></View></LinearGradient>
    <View style={v.metricGrid}><Metric c={c} icon={House} value={String(rows('gyms').length)} label="Gyms"/><Metric c={c} icon={UsersRound} value={String(rows('memberships').filter(m => m.status === 'active').length)} label="Active accounts"/></View>
    {section('OPERATIONS','Manage the network')}
    <GamePressable onPress={() => setTab('Gyms')} accessibilityRole="button" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><House color={c.accent} size={24}/></View><View style={{flex:1}}><Text style={[v.quickTitle,{color:c.text}]}>Gym directory</Text><Copy c={c}>Create and review gyms.</Copy></View><ChevronRight color={c.accent} size={18}/></GamePressable>
    <GamePressable onPress={() => setTab('Access')} accessibilityRole="button" style={[v.nutritionCard,{backgroundColor:c.surface,borderColor:c.border}]}><View style={[v.nutritionIcon,{backgroundColor:c.accentWash}]}><ShieldCheck color={c.accent} size={24}/></View><View style={{flex:1}}><Text style={[v.quickTitle,{color:c.text}]}>Access control</Text><Copy c={c}>Assign signed up accounts to gyms.</Copy></View><ChevronRight color={c.accent} size={18}/></GamePressable>
  </>;

  const adminGyms = <>
    {section('NETWORK','Gyms','Create a gym, then assign its owner in Access.')}
    <Card c={c}><Eyebrow c={c}>NEW GYM</Eyebrow>{input('gymName','Gym name')}{input('gymSlug','Unique slug, e.g. apex-iron')}{input('gymCity','City')}<CTA c={c} label="Create gym" disabled={busy} onPress={() => {if (!(form.gymName ?? '').trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.gymSlug || '')) {setError('Enter a gym name and valid lowercase slug.');return;} act('Gym created.', () => supabase!.from('gyms').insert({name:form.gymName.trim(),slug:form.gymSlug,city:form.gymCity || null}));}}/></Card>
    {rows('gyms').map(g => <Card c={c} key={g.id}><Text style={[v.cardTitle,{color:c.text}]}>{g.name}</Text><Copy c={c}>{(g.city || 'Location pending') + ' · ' + g.slug}</Copy><Text selectable style={{color:c.muted,fontSize:10,marginTop:8}}>{g.id}</Text></Card>)}
    {!rows('gyms').length && <Empty icon={House} title="No gyms yet" description="Create your first gym above." c={c}/>}
  </>;

  const adminAccess = <>
    {section('SECURITY','Gym access','Choose a gym, account, and role.')}
    <Card c={c}><Eyebrow c={c}>ASSIGN ACCESS</Eyebrow><Text style={[v.formLabel,{color:c.text}]}>Gym</Text><View style={v.choiceRow}>{rows('gyms').map(g => <GamePressable key={g.id} onPress={() => setForm(old => ({...old,accessGymId:g.id}))} style={[v.choice,{borderColor:form.accessGymId === g.id ? c.accent : c.border,backgroundColor:form.accessGymId === g.id ? c.accentWash : c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12}}>{g.name}</Text></GamePressable>)}</View><Text style={[v.formLabel,{color:c.text}]}>Account</Text><View style={v.choiceRow}>{rows('profiles').map(p => <GamePressable key={p.id} onPress={() => setForm(old => ({...old,accessUserId:p.id}))} style={[v.choice,{borderColor:form.accessUserId === p.id ? c.accent : c.border,backgroundColor:form.accessUserId === p.id ? c.accentWash : c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12}}>{p.display_name || 'Account'}</Text></GamePressable>)}</View><Text style={[v.formLabel,{color:c.text}]}>Role</Text><View style={v.choiceRow}>{(['member','trainer','owner'] as const).map(role => <GamePressable key={role} onPress={() => setForm(old => ({...old,accessRole:role}))} style={[v.choice,{borderColor:form.accessRole === role ? c.accent : c.border,backgroundColor:form.accessRole === role ? c.accentWash : c.surfaceRaised}]}><Text style={{color:c.text,fontSize:12,textTransform:'capitalize'}}>{role}</Text></GamePressable>)}</View><CTA c={c} label="Assign gym access" disabled={busy || !form.accessGymId || !form.accessUserId || !form.accessRole} onPress={() => act('Gym access assigned.', () => supabase!.from('gym_memberships').insert({gym_id:form.accessGymId,user_id:form.accessUserId,role:form.accessRole,status:'active'}))}/></Card>
    {rows('profiles').length === 0 && <Empty icon={UserRound} title="No accounts yet" description="Accounts appear here after sign up." c={c}/>}
  </>;

  const profileView = <>
    {section('YOUR ACCOUNT','Profile')}
    <Card c={c}><View style={v.row}><View style={[v.avatar,{backgroundColor:c.accentWash}]}><UserRound color={c.accent} size={24}/></View><View style={{flex:1}}><Text style={[v.cardTitle,{color:c.text}]}>{identity.displayName}</Text><Copy c={c}>{identity.email}</Copy></View></View><View style={[v.profileRule,{backgroundColor:c.border}]}/><Copy c={c}>{identity.role.toUpperCase() + ' · ' + (identity.gymName || (isAdmin ? 'PQ FIT network' : 'Gym pending'))}</Copy>{identity.role === 'member' && <Text style={[v.pqSmall,{color:c.accent}]}>{(scorePending?'Building PQ':score+' PQ') + ' · ' + rank.name + ' · ' + exerciseCount + ' verified exercises · ' + (CHARACTER_STYLE_OPTIONS.find(option=>option.key===characterStyle)?.name||'PQ Stickman')}</Text>}</Card>
    {identity.role==='member'&&<CTA c={c} secondary label="Choose your character style" onPress={()=>setTab('Progress')}/>}
    {identity.role==='member'&&<LegalAcceptanceScreen client={supabase}/>}
    {identity.role==='member'&&<MemberMembershipScreen client={supabase} gymId={gymId} memberId={identity.userId} demo={demo}/>}
    {section('MAKE IT YOURS','Training theme','Choose a palette that matches your focus.')}
    <View style={v.themeGrid}>{(Object.keys(FITNESS_THEMES) as FitnessThemeKey[]).map(key => {const option=FITNESS_THEMES[key];const selected=themeKey === key;return <GamePressable key={key} onPress={() => setThemeKey(key)} accessibilityRole="button" accessibilityLabel={option.name + ' theme'} accessibilityState={{selected}} style={[v.themeChoice,{backgroundColor:option.surface,borderColor:selected?option.accent:option.border}]}><View style={[v.themeSample,{backgroundColor:option.accent}]}/><Text style={{color:option.text,fontFamily:'Montserrat_600SemiBold'}}>{option.name}</Text><Text style={{color:option.muted,fontSize:11}}>{option.description}</Text>{selected && <Check color={option.accent} size={15} style={{position:'absolute',right:11,top:11}}/>}</GamePressable>;})}</View>
    <CTA c={c} label="Sign out" icon={LogOut} secondary onPress={onSignOut}/>
  </>;

  if (grootOpen) return <GrootScreen identity={identity} client={supabase} onBack={() => setGrootOpen(false)}/>;
  if (analyticsOpen) return <ProgressAnalyticsScreen identity={identity} client={supabase} memberId={analyticsMemberId} onBack={() => {setAnalyticsOpen(false);setAnalyticsMemberId(undefined)}}/>;
  const progression = identity.role === 'member' && tab === 'Progress' && !loading && !loadFailed;
  const progressionView = <ProgressionScreen eligibleDays={asNumber(pqSummary?.eligible_days_28)} score={score} scorePending={scorePending} exerciseCount={exerciseCount} progressPercent={asNumber(characterProgress?.progress_percent)} characterStyle={characterStyle} dailyRows={rows('pqDays') as any} onAnalytics={() => setAnalyticsOpen(true)} onBack={() => setTab('Today')}/>;
  const content = tab === 'Community' ? <CommunityScreen identity={identity} client={supabase} demo={demo}/> : tab === 'Profile' ? profileView : identity.role === 'member' ? tab === 'Today' ? memberHome : tab === 'Train' ? <MemberWorkoutScreen characterRank={rankLevel} client={supabase} gymId={gymId} memberId={identity.userId} onChanged={() => load(true)} demo={demo}/> : tab === 'Book' ? memberBook : <FuelEvidenceScreen characterRank={rankLevel} client={supabase} gymId={gymId} memberId={identity.userId} onChanged={() => load(true)} demo={demo}/> : isAdmin ? tab === 'Gyms' ? adminGyms : tab === 'Access' ? adminAccess : adminOverview : tab === 'People' ? ownerPeople : tab === 'Bookings' ? ownerBookings : tab === 'Revenue' ? ownerRevenue : tab === 'More' ? ownerMore : tab === 'Membership' ? <><CTA c={c} secondary label="Back to operations" onPress={()=>setTab('More')}/><OwnerMembershipScreen client={supabase} gymId={gymId} ownerId={identity.userId} demo={demo} onChanged={() => load(true)}/><OwnerCashMembershipScreen client={supabase} gymId={gymId} demo={demo} onChanged={() => load(true)}/></> : tab === 'Fuel' ? <><CTA c={c} secondary label={identity.role==='owner'?'Back to operations':'Back to overview'} onPress={()=>setTab(identity.role==='owner'?'More':'Overview')}/><StaffFuelScreen client={supabase} gymId={gymId} staffId={identity.userId} role={identity.role==='trainer'?'trainer':'owner'} onChanged={() => load(true)}/></> : tab === 'Athletes' ? staffAthletes : tab === 'Plans' ? <TrainerVerificationScreen client={supabase} gymId={gymId} trainerId={identity.userId} role={identity.role==='owner'?'owner':'trainer'} onChanged={() => load(true)}/> : tab === 'Slots' ? identity.role==='trainer'?<>{!demo&&<TrainerDayStatusControl client={supabase} gymId={gymId} trainerId={identity.userId} onChanged={() => load(true)}/>}<TrainerPtSlotsScreen client={supabase} gymId={gymId} trainerId={identity.userId} demo={demo} onChanged={() => load(true)}/></>:staffSlots : tab === 'Invites' ? staffInvites : staffOverview;
  const navIcon = (name: Tab) => name === 'Community' ? UsersRound : name === 'Today' ? House : name === 'Train' || name === 'Plans' ? Dumbbell : name === 'Book' || name === 'Slots' ? CalendarDays : name === 'Fuel' ? Utensils : name === 'Progress' ? ChartNoAxesCombined : name === 'People' || name === 'Athletes' ? UsersRound : name === 'Bookings' ? CalendarCheck2 : name === 'Revenue' ? WalletCards : name === 'More' ? Target : name === 'Gyms' ? House : name === 'Access' || name === 'Invites' ? ShieldCheck : Target;
  return <View style={{flex:1,backgroundColor:c.background}}>
    {progression ? <GameEntrance sceneKey="Progress" style={{flex:1}}>{progressionView}</GameEntrance> : <ScrollView contentContainerStyle={v.scroll} showsVerticalScrollIndicator={false}>
      <View style={v.header}><View style={{flex:1}}><Text style={[v.brand,{color:c.text}]}><Text style={{color:c.accent}}>PQ</Text> FIT</Text><Text style={[v.brandSub,{color:c.muted}]}>CONSISTENCY CLUB</Text></View>{identity.role === 'member' && tab !== 'Today' && <GamePressable onPress={() => setTab('Today')} accessibilityRole="button" accessibilityLabel="Back to Today" style={[v.headerAction,{borderColor:c.border,backgroundColor:c.surface}]}><House size={19} color={c.text}/></GamePressable>}<GamePressable onPress={() => {void load()}} accessibilityRole="button" accessibilityLabel="Refresh live data" style={[v.headerAction,{borderColor:c.border,backgroundColor:c.surface}]}><RefreshCw size={19} color={c.text}/></GamePressable>{!isAdmin&&<GamePressable onPress={() => setGrootOpen(true)} accessibilityRole="button" accessibilityLabel="Open GROOT assistant" style={[v.headerAction,{borderColor:c.accent,backgroundColor:c.accentWash}]}><Sparkles size={19} color={c.accent}/></GamePressable>}<GamePressable onPress={() => setTab('Profile')} accessibilityRole="button" accessibilityLabel="Open profile" style={[v.headerAction,{borderColor:c.border,backgroundColor:c.surface}]}><UserRound size={19} color={c.text}/></GamePressable></View>
      <View style={v.greeting}><View style={{flex:1}}><Text style={[v.greetTitle,{color:c.text}]}>{identity.role === 'member' ? 'Hello, ' + identity.displayName : identity.role === 'trainer' ? 'Trainer workspace' : identity.role === 'owner' ? 'Owner dashboard' : 'Platform dashboard'}</Text><Copy c={c}>{identity.gymName || (isAdmin ? 'All gyms' : 'Your gym')}</Copy></View></View>
      {error ? <View style={[v.message,{backgroundColor:c.danger+'22',borderColor:c.danger}]}><Text style={{color:c.danger,fontSize:13}}>{error}</Text></View> : null}
      {notice ? <GameSuccess message={notice}/> : null}
      {loading ? <ActivityIndicator color={c.accent} size="large" style={{marginTop:60}}/> : loadFailed ? <Card c={c}><Text style={[v.cardTitle,{color:c.text}]}>Could not load your workspace</Text><Copy c={c}>Check your connection and try again.</Copy><CTA c={c} label="Retry" onPress={() => {void load()}}/></Card> : <GameEntrance sceneKey={tab}>{content}</GameEntrance>}
    </ScrollView>}
    {identity.role !== 'member' && <View style={[v.tabbar,{backgroundColor:c.surface,borderColor:c.border}]}>{tabs.map(t => {const Icon = navIcon(t); return <GamePressable key={t} onPress={() => {setTab(t);setError('');setNotice('');}} accessibilityRole="tab" accessibilityLabel={t} accessibilityState={{selected:tab === t}} style={v.tab}><GameTabIcon active={tab===t}>{identity.role === 'member' ? <NavArtwork name={t as NavArtName} size={32}/> : <Icon size={21} color={tab === t ? c.accent : c.muted} />}</GameTabIcon><Text style={[v.tabText,{color:tab === t ? c.accent : c.muted}]}>{t}</Text></GamePressable>;})}</View>}
  </View>;
}

const v = StyleSheet.create({
  scroll:{paddingHorizontal:20,paddingTop:18,paddingBottom:100,maxWidth:700,width:'100%',alignSelf:'center',gap:15},
  header:{flexDirection:'row',alignItems:'center',gap:9,marginBottom:5},
  brand:{fontSize:23,fontFamily:'Orbitron_600SemiBold',letterSpacing:-.8},
  brandSub:{fontSize:9,fontFamily:'DMSans_400Regular',letterSpacing:1.1,marginTop:0},
  headerAction:{height:44,width:44,borderRadius:22,borderWidth:1,alignItems:'center',justifyContent:'center'},
  greeting:{flexDirection:'row',alignItems:'center',gap:12,marginTop:12},
  greetingRail:{width:4,height:42,borderRadius:4},
  greetTitle:{fontSize:23,fontFamily:'Orbitron_600SemiBold',letterSpacing:-.8},
  themeRow:{flexDirection:'row',alignItems:'center',gap:13,marginBottom:3,marginLeft:2},
  themeDot:{width:22,height:22,borderRadius:11,borderWidth:2},
  message:{borderWidth:1,borderRadius:11,padding:12,flexDirection:'row',alignItems:'center',gap:8},
  eyebrow:{fontSize:12,fontFamily:'Montserrat_600SemiBold',letterSpacing:0,marginBottom:5},
  heading:{fontSize:22,fontFamily:'Orbitron_600SemiBold',letterSpacing:-.6},
  copy:{fontSize:14,lineHeight:21,fontFamily:'Poppins_400Regular'},
  sectionHead:{marginTop:9,marginBottom:2},
  card:{borderWidth:1,borderRadius:20,padding:17,gap:11,overflow:'hidden'},
  empty:{borderWidth:1,borderRadius:20,padding:25,alignItems:'center',gap:7},
  emptyIcon:{width:52,height:52,borderRadius:17,alignItems:'center',justifyContent:'center',marginBottom:4},
  emptyTitle:{fontSize:17,fontFamily:'Orbitron_600SemiBold',textAlign:'center'},
  cta:{minHeight:50,borderRadius:25,borderWidth:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,paddingHorizontal:15},
  ctaText:{fontSize:15,fontFamily:'Montserrat_600SemiBold'},
  metricGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
  metric:{width:'48%',minHeight:108,borderWidth:1,borderRadius:18,padding:13,justifyContent:'space-between'},
  metricValue:{fontSize:26,fontFamily:'Orbitron_700Bold',letterSpacing:-.6},
  metricLabel:{fontSize:12,fontFamily:'Montserrat_600SemiBold'},
  hero:{minHeight:284,borderRadius:24,borderWidth:1,overflow:'hidden',padding:19,justifyContent:'space-between',gap:7},
  heroTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  heroBadge:{flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:9,paddingVertical:6,borderRadius:8,borderWidth:1},
  heroCore:{flexDirection:'row',alignItems:'center',minHeight:146},
  heroScore:{fontSize:42,fontFamily:'Orbitron_700Bold',letterSpacing:-2},
  heroUnit:{fontSize:18,fontFamily:'Orbitron_700Bold'},
  heroRank:{fontSize:14,fontFamily:'Orbitron_600SemiBold',letterSpacing:0,marginBottom:0},
  characterDisc:{width:138,height:138,borderRadius:69,borderWidth:0,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  rankProgressRow:{flexDirection:'row',justifyContent:'space-between'},
  rankTrack:{height:9,borderRadius:8,borderWidth:1,overflow:'hidden'},
  buddyCard:{borderWidth:1,borderRadius:18,padding:8,flexDirection:'row',alignItems:'center',gap:7},
  buddyArt:{width:74,height:74,borderRadius:37,borderWidth:1.1,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  buddyMessage:{fontSize:13,lineHeight:19,fontFamily:'Poppins_500Medium'},
  twoCol:{flexDirection:'row',gap:8},
  quickCard:{flex:1,borderWidth:1,borderRadius:18,minHeight:146,padding:13,justifyContent:'space-between'},
  quickTitle:{fontSize:14,fontFamily:'Orbitron_600SemiBold',letterSpacing:-.2},
  quickCopy:{fontSize:13,lineHeight:18,fontFamily:'DMSans_400Regular'},
  featureCard:{minHeight:165,borderRadius:20,borderWidth:1,overflow:'hidden',padding:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7},
  featureTitle:{fontSize:20,fontFamily:'Orbitron_600SemiBold',marginVertical:4},
  featureTag:{marginTop:13,paddingHorizontal:10,paddingVertical:6,borderRadius:8,borderWidth:1,alignSelf:'flex-start'},
  featureArt:{width:83,height:83,borderRadius:42,borderWidth:1,alignItems:'center',justifyContent:'center'},
  roundArrow:{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center'},
  nutritionCard:{borderWidth:1,borderRadius:16,padding:12,flexDirection:'row',alignItems:'center',gap:12},
  nutritionIcon:{width:44,height:44,borderRadius:13,alignItems:'center',justifyContent:'center'},
  row:{flexDirection:'row',alignItems:'center',gap:11},
  iconSquare:{width:45,height:45,borderRadius:13,alignItems:'center',justifyContent:'center'},
  planNumber:{width:43,height:43,borderRadius:13,alignItems:'center',justifyContent:'center'},
  cardTitle:{fontSize:16,fontFamily:'Montserrat_600SemiBold',lineHeight:21},
  metaPill:{borderWidth:1,borderRadius:8,paddingHorizontal:9,paddingVertical:6,alignSelf:'flex-start'},
  capacityTrack:{height:7,borderRadius:5,overflow:'hidden'},
  fuelHero:{height:160,borderRadius:20,borderWidth:1,overflow:'hidden',padding:18,flexDirection:'row',alignItems:'center'},
  fuelArt:{height:92,width:92,borderRadius:46,borderWidth:1,alignItems:'center',justifyContent:'center'},
  input:{borderWidth:1,borderRadius:12,paddingHorizontal:14,minHeight:52,fontFamily:'Poppins_400Regular',fontSize:16,marginTop:3},
  staffHero:{minHeight:160,borderWidth:1,borderRadius:22,overflow:'hidden',padding:18,justifyContent:'flex-end'},
  staffHeroTitle:{fontSize:21,fontFamily:'Orbitron_600SemiBold',letterSpacing:-.7,marginBottom:3},
  staffDecor:{position:'absolute',right:17,top:20,width:62,height:62,borderRadius:31,borderWidth:1,alignItems:'center',justifyContent:'center'},
  avatar:{width:43,height:43,borderRadius:14,alignItems:'center',justifyContent:'center'},
  pqSmall:{fontSize:13,fontFamily:'Orbitron_700Bold'},
  formLabel:{fontSize:14,fontFamily:'Montserrat_600SemiBold',marginTop:8},
  choiceRow:{flexDirection:'row',flexWrap:'wrap',gap:7},
  choice:{minHeight:44,justifyContent:'center',paddingHorizontal:12,paddingVertical:10,borderRadius:9,borderWidth:1},
  profileRule:{height:1,width:'100%'},
  themeGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
  themeChoice:{width:'48%',minHeight:116,borderRadius:16,borderWidth:1,padding:12,gap:3},
  themeSample:{height:14,width:45,borderRadius:7,marginBottom:7},
  adminHero:{height:180,borderWidth:1,borderRadius:22,padding:18,justifyContent:'flex-end',overflow:'hidden'},
  adminOrb:{position:'absolute',right:16,top:27,width:87,height:87,borderRadius:44,borderWidth:1,alignItems:'center',justifyContent:'center'},
  tabbar:{minHeight:70,borderTopWidth:1,flexDirection:'row',paddingBottom:6},
  tab:{flex:1,alignItems:'center',justifyContent:'center',gap:3},
  tabText:{fontSize:11,fontFamily:'DMSans_400Regular'},
});
