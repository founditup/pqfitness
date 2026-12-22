import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Sparkles, Trophy } from 'lucide-react-native';
import { characterIndex, characters, nextCharacter } from '../characters';
import { useFitnessTheme, type FitnessTheme } from '../themes';
import CharacterArtwork, {type CharacterStyle} from '../CharacterArtwork';
import ScoreCelebration from '../stickman/ScoreCelebration';
import CharacterStudio from '../stickman/CharacterStudio';
import ProgressSnapshot from '../ProgressSnapshot';
import CharacterLevelDialog from '../progression/CharacterLevelDialog';
import {GamePressable} from '../game/GameMotion';

const RANKS = [
  { name: 'Pawn', skill: 'Consistency & growth', color: '#43C2E2', wash: '#D8F5FF', cue: 'Build your training rhythm' },
  { name: 'Knight', skill: 'Agility & stamina', color: '#5BCF92', wash: '#D9F8E8', cue: 'Keep moving, go further' },
  { name: 'Bishop', skill: 'Focus & mobility', color: '#9184D9', wash: '#E9E5FF', cue: 'Move with purpose' },
  { name: 'Rook', skill: 'Endurance & power', color: '#E4AF4F', wash: '#FFF2D3', cue: 'Get stronger each week' },
  { name: 'Minister', skill: 'Strategy & balance', color: '#EE8CA5', wash: '#FFE4ED', cue: 'Train with intention' },
  { name: 'King', skill: 'Leadership & discipline', color: '#60BFD1', wash: '#DBF8F7', cue: 'Lead by example' },
] as const;
const STAGES = ['Foundation', 'Momentum', 'Elite'] as const;
const PREVIEW_SCORES = [185, 520, 880] as const;

function RankCard({ index, current, selected, onPress, compact, characterStyle, score, exercises }: { exercises:number; score:number; index: number; current: number; selected: boolean; onPress: () => void; compact: boolean; characterStyle:CharacterStyle }) {
  const {theme: c} = useFitnessTheme();
  const s = makeStyles(c);
  const rank = RANKS[index];
  const unlocked = index <= current;
  const threshold = characters[index].threshold;
  const nextThreshold = characters[Math.min(index + 1, 5)].threshold;
  const completion = index < current ? 1 : index > current ? Math.min(1, exercises / threshold) : index === 5 ? 1 : Math.max(0, Math.min(1, (exercises-threshold)/(nextThreshold-threshold)));
  return <GamePressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Level ${index + 1} ${rank.name}, ${unlocked ? 'unlocked' : `unlocks at ${characters[index].threshold} verified exercises`}`} style={[s.rankCard, selected && { borderColor: c.accent, borderWidth: 2, backgroundColor: c.surfaceRaised }]}>
    <View style={s.rankHead}>
      <View style={[s.shield, { backgroundColor: c.accent }]}><Text style={s.shieldLevel}>LEVEL</Text><Text style={s.shieldNumber}>{index + 1}</Text></View>
      <View style={{ flex: 1 }}><Text style={s.rankName}>{rank.name}</Text><Text style={s.rankSkill}>{rank.skill}</Text></View>
      {unlocked ? <View style={[s.stateDot, { backgroundColor: c.accentWash }]}><Check size={16} color={c.text} strokeWidth={3} /></View> : <LockKeyhole size={17} color={c.muted} />}
    </View>
    <View style={[s.poseRow,{gap:12}]}>
      <CharacterArtwork rankIndex={index} styleChoice={characterStyle} stageIndex={index < current ? 2 : index===current ? score>=700?2:score>=300?1:0 : 0} size={compact ? 158 : 182} motion/>
      <View style={{flex:1,gap:8}}><Text style={[s.poseLabel,{color:index===current?c.accent:c.muted}]}>{index===current?'CURRENT LEVEL':unlocked?'COMPLETED':'NEXT CHAPTER'}</Text><Text style={s.rankSkill}>{characters[index].threshold.toLocaleString()} verified exercises</Text><Text style={s.rankSkill}>{rank.cue}</Text><Text style={[s.poseLabel,{color:c.accent}]}>Enter level →</Text></View>
    </View>
    <View style={s.rankProgress}><View style={[s.rankProgressFill,{width:`${completion*100}%`}]} /></View>
    <Text style={[s.rankSkill,{marginTop:7,fontSize:11}]}>{index<current?'Level unlocked · keep building your PQ':index>current?`${Math.max(0,threshold-exercises).toLocaleString()} verified exercises until unlock`:index===5?'All six ranks unlocked':`${Math.max(0,nextThreshold-exercises).toLocaleString()} verified exercises to ${RANKS[index+1].name}`}</Text>
  </GamePressable>;
}

type PQDay = {local_date:string;workout_points:number;attendance_points:number;diet_points:number;steps_points:number;normalized_daily_pq:number|null;status:string};
export default function ProgressionScreen({ eligibleDays=0, score = 0, scorePending = false, exerciseCount = 0, progressPercent = 0, characterStyle = 'pq_stickman', dailyRows = [], onBack, onAnalytics }: { eligibleDays?:number; score?: number; scorePending?:boolean; exerciseCount?: number; progressPercent?:number; characterStyle?:CharacterStyle; dailyRows?: PQDay[]; onBack?: () => void; onAnalytics?: () => void }) {
  const {theme: c} = useFitnessTheme();
  const s = makeStyles(c);
  const { width } = useWindowDimensions();
  const current = characterIndex(exerciseCount);
  const next = nextCharacter(exerciseCount);
  const [selected, setSelected] = useState(current);
  const [heroStage, setHeroStage] = useState(0);
  const [preview,setPreview]=useState(false);
  const [studioOpen,setStudioOpen]=useState(false);
  const [detailRank,setDetailRank]=useState<number|null>(null);
  useEffect(() => setSelected(current), [current]);
  const rank = RANKS[selected];
  const compact = width < 375;
  const inspectRank = (index:number) => {setSelected(index);setHeroStage(0);setPreview(false);setDetailRank(index);};
  const wide = width >= 850;
  const start = characters[current].threshold;
  const nextProgress = current === 5 ? 1 : Math.max(0, Math.min(1, (exerciseCount - start) / Math.max(1, next.threshold - start)));
  const heroProgress = selected > current ? Math.max(0, Math.min(1, exerciseCount / characters[selected].threshold)) : selected < current ? 1 : nextProgress;
  const status = selected > current ? `${Math.max(0, characters[selected].threshold - exerciseCount)} verified exercises to unlock ${rank.name}` : selected < current ? 'Character unlocked' : current === 5 ? 'Highest rank reached' : `${Math.max(0, next.threshold - exerciseCount)} verified exercises to ${next.name}`;
  const target = selected > current ? `${characters[selected].threshold} exercises` : selected < current ? 'Unlocked' : current === 5 ? '5,000 exercise mastery' : `${next.threshold} exercises`;
  return <><ScrollView style={s.shell} contentContainerStyle={s.outer} showsVerticalScrollIndicator={false}>
    <View style={[s.content, { width: wide ? Math.min(width - 52, 1180) : Math.min(width, 570) }]}>
      <View style={s.top}><View><Text style={s.brand}><Text style={{ color: c.text }}>PQ</Text> FIT</Text><Text style={s.brandSub}>CONSISTENCY CLUB</Text></View>{onBack && <Pressable onPress={onBack} accessibilityRole="button" style={s.back}><ArrowLeft size={17} color={c.text} /><Text style={s.backText}>Back</Text></Pressable>}</View>
      <View style={s.banner}><Text style={s.bannerText}>Character progression</Text></View>
      <Text style={s.intro}>Train  <Text style={s.introArrow}>▸</Text>  Show up  <Text style={s.introArrow}>▸</Text>  Progress  <Text style={s.introArrow}>▸</Text>  Evolve</Text>
      <View style={s.squadHead}><View><Text style={s.sectionKicker}>YOUR SIX-LEVEL CAMPAIGN</Text><Text style={s.sectionTitle}>Meet your evolution</Text></View><View style={s.squadCount}><Text style={s.backText}>{current+1} / 6</Text></View></View>
      <Text style={s.sectionHint}>Every character is here. Tap any rank to enter its world and explore your next unlock.</Text>
      <View style={s.squadGrid}>{RANKS.map((item,index)=><GamePressable key={item.name} accessibilityRole="button" accessibilityLabel={`Explore ${item.name}, ${index===current?'current level':index<current?'unlocked':'locked level'}`} onPress={()=>inspectRank(index)} style={[s.squadCard,index===current&&{borderColor:c.accent,backgroundColor:c.accentWash}]}>
        <View style={s.squadTop}><Text style={s.squadNumber}>0{index+1}</Text>{index>current?<LockKeyhole size={12} color={c.muted}/>:index<current?<Check size={12} color={c.accent}/>:<Sparkles size={13} color={c.accent}/>}</View>
        <CharacterArtwork rankIndex={index} size={Math.min(132,(Math.min(width,570)-64)/3)} score={score} motion/>
        <Text style={s.squadName}>{item.name}</Text><Text style={[s.squadState,{color:index===current?c.accent:c.muted}]}>{index===current?'YOU ARE HERE':index<current?'UNLOCKED':`${characters[index].threshold.toLocaleString()} EXERCISES`}</Text>
      </GamePressable>)}</View>
      <View style={[s.rankCard,{marginBottom:18,gap:8,borderColor:c.accent}]}><Text style={s.sectionKicker}>YOUR JOURNEY · LEVEL {current+1} OF 6</Text><Text style={s.sectionTitle}>{RANKS[current].name} · {scorePending?'Building PQ':STAGES[score>=700?2:score>=300?1:0]}</Text><Text style={s.rankSkill}>{exerciseCount.toLocaleString()} verified exercises · {current===5?'All six ranks unlocked':`${Math.max(0,next.threshold-exerciseCount).toLocaleString()} more to ${next.name}`}</Text><Text style={s.rankSkill}>Complete your assigned exercises and have your trainer verify them to advance.</Text></View>
      <ProgressSnapshot score={score} pending={scorePending} exercises={exerciseCount} eligibleDays={eligibleDays}/>
      <View style={{flexDirection:'row',gap:6,marginBottom:18}}>{STAGES.map((stage,i)=><View key={stage} style={{flex:1,padding:10,borderRadius:14,borderWidth:1,borderColor:!scorePending&&i===(score>=700?2:score>=300?1:0)?c.accent:c.border,backgroundColor:c.surface}}><Text style={[s.poseLabel,{fontSize:10}]}>{stage}</Text><Text style={[s.rankSkill,{fontSize:10}]}>{['0–299','300–699','700–1000'][i]}</Text>{!scorePending&&i===(score>=700?2:score>=300?1:0)&&<Text style={[s.poseLabel,{fontSize:9,color:c.accent}]}>CURRENT STAGE</Text>}</View>)}</View>
      <View style={wide ? s.wideBody : undefined}>
        <View style={[s.hero, wide && s.wideHero]}>
          <LinearGradient colors={[c.accentWash, c.surface, c.background]} style={StyleSheet.absoluteFill} />
          <View style={s.heroTop}><View style={[s.heroLevel, { backgroundColor: c.accent }]}>{selected > current && <LockKeyhole size={12} color={c.text} />}<Text style={s.heroLevelText}>LEVEL {selected + 1} · {rank.name}</Text></View><Text style={s.score}>{exerciseCount}<Text style={s.scoreUnit}> VERIFIED</Text></Text></View>
          <View style={s.heroArt}><View style={[s.heroDisc, { backgroundColor: c.accentWash, borderColor: c.accent }]} /><ScoreCelebration score={preview?PREVIEW_SCORES[heroStage]:scorePending?undefined:score}><CharacterArtwork rankIndex={selected} styleChoice={characterStyle} progressPercent={selected===current?progressPercent:0} score={score} stageIndex={preview||selected!==current?heroStage:undefined} size={Math.min(wide?320:350,width-76)} onPress={()=>setDetailRank(selected)}/></ScoreCelebration></View>
          <View style={s.heroFooter}><View><Text style={s.heroName}>{rank.name}</Text><Text style={s.heroCue}>{rank.cue}</Text></View><View style={[s.stagePill, { backgroundColor: c.accentWash }]}><Text style={s.stagePillText}>{STAGES[preview||selected!==current?heroStage:score>=700?2:score>=300?1:0]}</Text></View></View>
          <View style={{marginTop:16,gap:10}}><Text style={[s.sectionHint,{marginBottom:0}]}>{preview||selected!==current?'Preview · '+PREVIEW_SCORES[heroStage]+' PQ':scorePending?'Your PQ score is building':'Your live score · '+score+' PQ'}</Text><View style={{flexDirection:'row',gap:6}}>{PREVIEW_SCORES.map((value,index)=><Pressable key={value} accessibilityRole="button" accessibilityLabel={'Preview '+value+' PQ'} accessibilityState={{selected:preview&&heroStage===index}} onPress={()=>{setPreview(true);setHeroStage(index);}} style={[s.back,{flex:1,justifyContent:'center',borderColor:preview&&heroStage===index?c.accent:c.border,paddingHorizontal:6}]}><Text style={s.backText}>{value} PQ</Text></Pressable>)}</View>{preview&&<Pressable accessibilityRole="button" onPress={()=>{setPreview(false);setSelected(current);}} style={{padding:10,alignItems:'center'}}><Text style={s.backText}>Return to my live character</Text></Pressable>}</View>
          <View style={s.track}><View style={[s.trackFill, { width: `${heroProgress * 100}%`, backgroundColor: c.accent }]} /></View><View style={s.scoreMeta}><Text style={s.metaText}>{status}</Text><Text style={s.metaText}>{target}</Text></View>
        </View>
        <View style={wide ? s.widePath : undefined}>
          <View style={s.sectionHead}><View><Text style={s.sectionKicker}>Build consistency, unlock more</Text><Text style={s.sectionTitle}>Your evolution path</Text></View><Trophy size={24} color={c.text} /></View>
          <Text style={s.sectionHint}>Your verified exercises unlock the six ranks. Within each rank, your live PQ score determines Foundation (red), Momentum (orange), or Elite (blue/green). Tap a level to inspect it; previews never change your progress.</Text>
          <View style={s.rankList}>{RANKS.map((_, index) => <React.Fragment key={index}><RankCard index={index} current={current} selected={selected === index} onPress={() => inspectRank(index)} compact={compact} characterStyle={characterStyle} score={score} exercises={exerciseCount}/>{index < 5 && <View style={s.connector}><Text style={s.connectorText}>↓</Text></View>}</React.Fragment>)}</View>
        </View>
      </View>
      <View style={{marginTop:24,gap:10}}><Text style={s.sectionTitle}>Performance score</Text><Text style={s.sectionHint}>{scorePending?'Your PQ score appears after seven finalized selected workout days.':'Your rolling PQ is '+score+' / 1000.'} Character rank only uses trainer-verified exercises.</Text>{onAnalytics&&<Pressable onPress={onAnalytics} accessibilityRole="button" style={[s.back,{alignSelf:'flex-start'}]}><Text style={s.backText}>Open analytics and challenges</Text><ArrowRight size={17} color={c.text}/></Pressable>}{dailyRows.slice(0,7).map(day=><View key={day.local_date} style={{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:13,padding:13,gap:5}}><View style={{flexDirection:'row',justifyContent:'space-between'}}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold'}}>{day.local_date} · {day.status}</Text><Text style={{color:c.accent,fontFamily:'Orbitron_700Bold'}}>{day.normalized_daily_pq??'—'} PQ</Text></View><Text style={{color:c.muted,fontFamily:'DMSans_400Regular',fontSize:11}}>Workout {day.workout_points} · Attendance {day.attendance_points} · Meals {day.diet_points} · Steps {day.steps_points}</Text></View>)}{!dailyRows.length&&<Text style={s.sectionHint}>Selected workout days and verified evidence will appear here after onboarding.</Text>}</View>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:studioOpen}} onPress={()=>setStudioOpen(!studioOpen)} style={[s.back,{marginTop:20,justifyContent:'center'}]}><Text style={s.backText}>{studioOpen?'Close character playground':'Open character playground'}</Text></Pressable>
      {studioOpen&&<CharacterStudio rank={selected} score={score} pending={scorePending}/>}
      <Text style={s.footer}>Build rank through verified exercise completion and PQ through daily attendance, workouts, meals, and steps.</Text>
    </View>
  </ScrollView>{detailRank!==null&&<CharacterLevelDialog rank={detailRank} score={score} pending={scorePending} exercises={exerciseCount} onClose={()=>setDetailRank(null)}/>}</>;
}

const makeStyles = (c: FitnessTheme) => StyleSheet.create({
  shell: { flex: 1, backgroundColor: c.background }, outer: { alignItems: 'center', paddingBottom: 30 }, content: { paddingHorizontal: 18 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 22 }, brand: { color: c.text, fontSize: 23, fontFamily: 'Orbitron_600SemiBold', letterSpacing: -.8 }, brandSub: { color: c.muted, fontSize: 9, fontFamily: 'Poppins_500Medium', letterSpacing: 1.1, marginTop: 0 }, back: { flexDirection: 'row', gap: 5, alignItems: 'center', borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 12, minHeight: 44, backgroundColor: c.surface }, backText: { color: c.text, fontSize: 12, fontFamily: 'Montserrat_600SemiBold' },
  banner: { marginTop: 28, minHeight: 40, justifyContent: 'center' }, bannerText: { color: c.text, fontSize: 23, fontFamily: 'Orbitron_600SemiBold', letterSpacing: -.7 }, intro: { color: c.text, fontSize: 12, fontFamily: 'Poppins_500Medium', marginTop: 11, marginBottom: 18 }, introArrow: { color: c.muted },
  wideBody: { flexDirection: 'row', alignItems: 'flex-start', gap: 22 }, wideHero: { width: 350 }, widePath: { flex: 1 },
  hero: { borderRadius: 23, borderWidth: 1, borderColor: c.border, padding: 17, overflow: 'hidden', backgroundColor: c.surface }, heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, heroLevel: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 }, heroLevelText: { color: c.ink, fontSize: 11, fontFamily: 'Montserrat_600SemiBold' }, score: { color: c.text, fontSize: 25, fontFamily: 'Orbitron_700Bold' }, scoreUnit: { color: c.muted, fontSize: 11, fontFamily: 'Montserrat_600SemiBold' },
  heroArt: { height: 350, alignItems: 'center', justifyContent: 'center' }, heroDisc: { position: 'absolute', width: 210, height: 210, borderRadius: 110, borderWidth: 0 }, heroImage: { width: 230, height: 230 }, heroFooter: { gap: 8, flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, heroName: { color: c.text, fontSize: 24, fontFamily: 'Orbitron_600SemiBold' }, heroCue: { color: c.muted, fontFamily: 'Poppins_400Regular', fontSize: 14, marginTop: 2 }, stagePill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7 }, stagePillText: { color: c.text, fontSize: 10, fontFamily: 'Montserrat_600SemiBold' }, track: { height: 9, borderRadius: 10, backgroundColor: c.border, overflow: 'hidden', marginTop: 17 }, trackFill: { height: 9, borderRadius: 10 }, scoreMeta: { gap: 5, flexWrap: 'wrap', flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 }, metaText: { color: c.text, fontSize: 10, fontFamily: 'Montserrat_600SemiBold' },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 26 }, sectionKicker: { color: c.muted, fontSize: 12, fontFamily: 'Poppins_500Medium' }, sectionTitle: { color: c.text, fontSize: 19, fontFamily: 'Orbitron_600SemiBold', marginTop: 3 }, sectionHint: { color: c.muted, fontFamily: 'Poppins_400Regular', fontSize: 14, marginTop: 3, marginBottom: 14 }, rankList: {},
  squadHead: {flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:6}, squadCount:{padding:10,borderRadius:12,backgroundColor:c.accentWash},
  squadGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:20}, squadCard:{width:'31.7%',flexGrow:1,alignItems:'center',borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,paddingVertical:8,overflow:'hidden'}, squadTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',alignSelf:'stretch',paddingHorizontal:9}, squadNumber:{color:c.muted,fontSize:10,fontFamily:'Orbitron_600SemiBold'}, squadName:{color:c.text,fontSize:11,fontFamily:'Montserrat_600SemiBold'}, squadState:{fontSize:9,lineHeight:13,textAlign:'center',minHeight:26,paddingHorizontal:5,fontFamily:'Montserrat_600SemiBold',marginTop:4,marginBottom:4}, rankProgress:{height:5,borderRadius:4,backgroundColor:c.border,overflow:'hidden'},rankProgressFill:{height:5,borderRadius:4,backgroundColor:c.accent},
  rankCard: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 18, padding: 11 }, rankHead: { flexDirection: 'row', alignItems: 'center', gap: 10 }, shield: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderBottomLeftRadius: 17, borderBottomRightRadius: 17 }, shieldLevel: { color: c.ink, fontSize: 7, fontFamily: 'Montserrat_600SemiBold', marginBottom: -4 }, shieldNumber: { color: c.ink, fontSize: 23, fontFamily: 'Orbitron_700Bold' }, rankName: { color: c.text, fontSize: 16, fontFamily: 'Orbitron_600SemiBold' }, rankSkill: { color: c.muted, fontSize: 12, fontFamily: 'Poppins_400Regular' }, stateDot: { width: 24, height: 24, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  poseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 7 }, poseCell: { flex: 1, alignItems: 'center' }, poseBubble: { alignItems: 'center', justifyContent: 'center' }, poseLabel: { color: c.text, fontSize: 11, fontFamily: 'Montserrat_600SemiBold', letterSpacing: .5, marginTop: 2 }, poseArrow: { marginTop: -10 }, cardFoot: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 9 }, cardFootText: { color: c.text, fontSize: 11, fontFamily: 'Montserrat_600SemiBold' }, connector: { height: 20, alignItems: 'center', justifyContent: 'center' }, connectorText: { color: c.accent, fontSize: 19, fontFamily: 'Montserrat_600SemiBold', lineHeight: 20 }, footer: { color: c.muted, fontSize: 12, lineHeight: 18, fontFamily: 'DMSans_400Regular', textAlign: 'center', marginTop: 25 },
});
