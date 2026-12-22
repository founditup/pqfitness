import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';
import { Bell, CalendarDays, ChartNoAxesColumn, ChevronRight, CirclePlus, Clock3, Dumbbell, HeartHandshake, House, SignalHigh, Sun, UserCircle2, Zap } from 'lucide-react-native';
import { LivingBuddy } from '../FlowUI';
import { MemberView } from '../demo';
import { useFitnessTheme } from '../themes';

const GREEN = '#29F45A';
const BG = '#030A08';
const PANEL = '#0A1711';
const WHITE = '#F5F8F6';

function CoreRing({energy,onPress,compact=false}:{energy:number;onPress:()=>void;compact?:boolean}) {
  const {theme}=useFitnessTheme();
  const spin=useRef(new Animated.Value(0)).current;
  useEffect(()=>{const loop=Animated.loop(Animated.timing(spin,{toValue:1,duration:16000,useNativeDriver:true}));loop.start();return()=>loop.stop()},[spin]);
  const rotate=spin.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
  return <Pressable style={[s.coreWrap,compact&&s.compactCore]} onPress={onPress} accessibilityRole="button" accessibilityLabel="Open your progress">
    <View style={[s.coreGlow,{backgroundColor:theme.accentWash,shadowColor:theme.glow},compact&&s.compactGlow]}/>
    <Svg width={compact?390:500} height={compact?280:360} viewBox="0 0 500 360" style={s.orbitTrail}><Ellipse cx="250" cy="180" rx="225" ry="65" rotation="-13" origin="250,180" stroke={theme.accent} strokeWidth="1.5" strokeDasharray="5 6" opacity=".48" fill="none"/></Svg>
    <Animated.Image source={require('../../assets/buddy-orb-v2.png')} resizeMode="contain" style={[s.orbImage,{width:compact?500:620,height:compact?333:413,tintColor:theme.accent,transform:[{rotate}]}]}/>
    <View style={[s.coreCenter,compact&&s.compactCenter]}><Text style={[s.coreLabel,{color:theme.accent}]}>BUDY CORE</Text><Text style={[s.coreNumber,{color:theme.text,textShadowColor:theme.glow},compact&&s.compactNumber]}>{energy}</Text><Text style={[s.stars,{color:theme.accent}]}>★★★★★</Text></View>
    <View style={[s.orbitIcon,{borderColor:theme.border,backgroundColor:theme.accentWash},compact&&s.compactOrbit]}><Dumbbell color={theme.accent} size={23}/></View>
  </Pressable>;
}

function TopBar({mobile=false}:{mobile?:boolean}) { return <View style={[s.status,mobile&&s.mobileStatus]}><Text style={s.statusText}>9:41 AM  Tue May 7</Text><View style={s.statusRight}><Text style={s.statusText}>◉ 100%</Text><View style={s.battery}/></View></View>; }

function Nav({onNavigate,mobile=false}:{onNavigate:(view:MemberView)=>void;mobile?:boolean}) {
  const {theme}=useFitnessTheme();
  const tabs = [{icon:House,label:'Today',active:true},{icon:ChartNoAxesColumn,label:'Progress'},{icon:CirclePlus,label:'Workouts'},{icon:HeartHandshake,label:'Coach'},{icon:UserCircle2,label:'You'}];
  return <View style={[s.nav,{backgroundColor:theme.background,borderColor:theme.border},mobile&&s.mobileNav]}>{tabs.map(({icon:Icon,label,active})=><Pressable key={label} onPress={()=>onNavigate(label as MemberView)} style={[s.navItem,mobile&&s.mobileNavItem]} accessibilityRole="tab" accessibilityState={{selected:!!active}}><Icon color={active?theme.accent:theme.muted} size={mobile?20:23} fill={active?theme.accent:'none'} strokeWidth={1.7}/><Text style={[s.navText,{color:active?theme.accent:theme.muted}]}>{label}</Text></Pressable>)}</View>;
}

function NextMove({onNavigate}:{onNavigate:(view:MemberView)=>void}){const {theme}=useFitnessTheme();return <View style={[s.moveCard,{backgroundColor:theme.surface,borderColor:theme.border}]}>
  <View style={s.eyebrowRow}><Sun color={theme.accent} size={15}/><Text style={[s.eyebrow,{color:theme.accent}]}>NEXT BEST MOVE</Text></View>
  <Text style={s.moveTitle}>Push Day</Text>
  <View style={s.tags}><View style={s.tag}><Dumbbell size={15} color={theme.accent}/><Text style={s.tagText}>Today’s Workout</Text></View><View style={s.tag}><CalendarDays size={15} color={theme.muted}/><Text style={s.tagText}>Week 3</Text></View><View style={s.tag}><Clock3 size={15} color={theme.muted}/><Text style={s.tagText}>55 min</Text></View><View style={s.tag}><SignalHigh size={15} color={theme.accent}/><Text style={s.tagText}>Hard</Text></View></View>
  <Pressable accessibilityRole="button" onPress={()=>onNavigate('Session')} style={[s.startButton,{backgroundColor:theme.accent}]}><Zap color={theme.ink} size={24} fill={theme.ink}/><Text style={[s.startText,{color:theme.ink}]}>Start workout</Text></Pressable>
</View>}

function BuddyBrief({score,onNavigate}:{score:number;onNavigate:(view:MemberView)=>void}){const {theme}=useFitnessTheme();return <View style={[s.briefCard,{backgroundColor:theme.surface,borderColor:theme.border}]}>
  <View style={s.buddyFrame}><LivingBuddy size={165} excited={score>=800} onPress={()=>onNavigate('Coach')}/></View>
  <View style={s.briefCopy}><Text style={[s.eyebrow,{color:theme.accent}]}>BUDY BRIEF</Text><Text style={[s.briefText,{color:theme.muted}]}>{score>=800?'Your workout lifted you into a new character tier. Nice work. Keep the momentum going.':'You’re on a 4-week strength streak and progressing well. Today’s focus: push power and upper body volume. Let’s keep building.'}</Text><Pressable onPress={()=>onNavigate('Coach')} accessibilityRole="button" style={[s.learn,{borderColor:theme.border}]}><Text style={[s.learnText,{color:theme.accent}]}>Learn more</Text><ChevronRight color={theme.accent} size={18}/></Pressable></View>
</View>}

export default function BuddyScreen({energy=12,score=768,onNavigate=()=>{}}:{energy?:number;score?:number;onNavigate?:(view:MemberView)=>void}){
  const {width}=useWindowDimensions();
  const {theme}=useFitnessTheme();
  if(width<700)return <View style={[s.mobileScreen,{backgroundColor:theme.background}]}>
    <ScrollView style={{flex:1}} contentContainerStyle={s.mobileScroll} showsVerticalScrollIndicator={false}>
      <TopBar mobile/>
      <View style={s.mobileGreeting}><View style={s.greeting}><Sun color={theme.accent} size={25}/><Text style={[s.goodMorning,{color:theme.muted}]}>Good morning,</Text></View><Text style={[s.name,{color:theme.text}]}>Alex</Text></View>
      <View style={s.mobileCoreStage}><CoreRing energy={energy} onPress={()=>onNavigate('Progress')} compact/><View style={[s.mobileFloorHalo,{backgroundColor:theme.accent}]}/><View style={[s.mobileFloorGlow,{backgroundColor:theme.accent,shadowColor:theme.glow}]}/></View>
      <View style={s.mobileCards}><NextMove onNavigate={onNavigate}/><BuddyBrief score={score} onNavigate={onNavigate}/></View>
    </ScrollView><Nav onNavigate={onNavigate} mobile/>
  </View>;
  return <ScrollView horizontal={width<950} showsHorizontalScrollIndicator={false} style={{backgroundColor:theme.background}} contentContainerStyle={{flexGrow:1}}>
    <View style={[s.canvas,{width:Math.max(width,1050),backgroundColor:theme.background}]}>
      <TopBar/>
      <View style={s.body}>
        <View style={s.left}>
          <View style={s.greeting}><Sun color={theme.accent} size={29} strokeWidth={1.7}/><Text style={[s.goodMorning,{color:theme.muted}]}>Good morning,</Text></View>
          <Text style={[s.name,{color:theme.text}]}>Alex</Text>
          <CoreRing energy={energy} onPress={()=>onNavigate('Progress')}/>
          <View style={[s.floorHalo,{backgroundColor:theme.accent}]}/><View style={[s.floorGlow,{backgroundColor:theme.accent,shadowColor:theme.glow}]}/>
        </View>
        <View style={s.right}>
          <View style={[s.bell,{borderColor:theme.border}]}><Bell color={theme.text} size={22}/><View style={[s.bellDot,{backgroundColor:theme.accent}]}/></View>
          <NextMove onNavigate={onNavigate}/><BuddyBrief score={score} onNavigate={onNavigate}/>
        </View>
      </View>
      <Nav onNavigate={onNavigate}/>
      <View style={s.homeIndicator}/>
    </View>
  </ScrollView>;
}

const s=StyleSheet.create({
  mobileScreen:{flex:1,backgroundColor:BG},mobileScroll:{paddingBottom:24},mobileStatus:{height:42,paddingHorizontal:20},mobileGreeting:{paddingHorizontal:22,paddingTop:18},mobileCoreStage:{height:330,alignItems:'center',justifyContent:'center'},mobileCards:{paddingHorizontal:16,gap:12},compactCore:{position:'relative',left:0,top:0,width:330,height:320},compactGlow:{width:225,height:225,borderRadius:113},compactCenter:{top:109},compactNumber:{fontSize:68,lineHeight:76},compactOrbit:{right:0,top:133,width:39,height:39,borderRadius:20},mobileFloorHalo:{position:'absolute',bottom:-8,width:260,height:52,borderRadius:130,backgroundColor:'#0C9B34',opacity:.23},mobileFloorGlow:{position:'absolute',bottom:5,width:190,height:7,borderRadius:100,backgroundColor:'#52FF75',opacity:.82,shadowColor:GREEN,shadowOpacity:1,shadowRadius:28},mobileNav:{paddingHorizontal:3,height:65},mobileNavItem:{flexDirection:'column',gap:2},
  canvas:{minHeight:685,backgroundColor:BG,overflow:'hidden'},status:{height:58,paddingHorizontal:60,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},statusText:{color:WHITE,fontSize:13,fontWeight:'600'},statusRight:{flexDirection:'row',alignItems:'center',gap:6},battery:{width:21,height:10,backgroundColor:WHITE,borderRadius:2},body:{flex:1,flexDirection:'row',paddingHorizontal:56,gap:30,paddingTop:26},left:{flex:1.17,position:'relative',minWidth:440},right:{flex:1,position:'relative',paddingTop:25,maxWidth:450},greeting:{flexDirection:'row',alignItems:'center',gap:11},goodMorning:{color:'#B5BFB9',fontSize:16},name:{color:WHITE,fontSize:43,fontWeight:'800',letterSpacing:-2,marginTop:0},coreWrap:{position:'absolute',left:12,top:73,width:440,height:420,alignItems:'center',justifyContent:'center'},coreGlow:{position:'absolute',width:290,height:290,borderRadius:145,backgroundColor:'#071A0D',shadowColor:GREEN,shadowOpacity:.4,shadowRadius:38,shadowOffset:{width:0,height:0}},orbImage:{position:'absolute'},orbitTrail:{position:'absolute',opacity:.8},coreCenter:{position:'absolute',alignItems:'center',top:146},coreLabel:{color:GREEN,fontWeight:'700',fontSize:14},coreNumber:{color:WHITE,fontSize:89,fontWeight:'900',lineHeight:98,letterSpacing:-4,textShadowColor:'#23D953',textShadowRadius:10},stars:{color:GREEN,fontSize:22,letterSpacing:3,marginTop:-7},orbitIcon:{position:'absolute',right:12,top:158,width:48,height:48,borderRadius:24,borderWidth:1,borderColor:'#226A3B',backgroundColor:'#0C2818',alignItems:'center',justifyContent:'center'},floorHalo:{position:'absolute',left:126,bottom:7,width:260,height:62,borderRadius:130,backgroundColor:'#0C9B34',opacity:.25},floorGlow:{position:'absolute',left:135,bottom:35,width:240,height:9,borderRadius:150,backgroundColor:'#52FF75',opacity:.82,shadowColor:GREEN,shadowOpacity:1,shadowRadius:38},bell:{position:'absolute',right:2,top:-21,width:45,height:45,borderWidth:1,borderColor:'#395145',borderRadius:23,alignItems:'center',justifyContent:'center'},bellDot:{position:'absolute',right:7,top:3,width:7,height:7,borderRadius:4,backgroundColor:GREEN},moveCard:{backgroundColor:PANEL,borderWidth:1,borderColor:'#234331',borderRadius:18,padding:22,minHeight:229},eyebrowRow:{flexDirection:'row',alignItems:'center',gap:8},eyebrow:{color:GREEN,fontSize:13,fontWeight:'800',letterSpacing:.3},moveTitle:{color:WHITE,fontSize:31,fontWeight:'800',letterSpacing:-1,marginTop:8,marginBottom:11},tags:{flexDirection:'row',gap:6,flexWrap:'wrap'},tag:{borderWidth:1,borderColor:'#1F3C2B',backgroundColor:'#112218',paddingHorizontal:8,height:33,borderRadius:7,flexDirection:'row',alignItems:'center',gap:4},tagText:{color:'#CFD8D0',fontSize:11},startButton:{height:57,backgroundColor:GREEN,borderRadius:12,marginTop:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},startText:{color:BG,fontSize:18,fontWeight:'800'},briefCard:{backgroundColor:'#0B1711',borderWidth:1,borderColor:'#234331',borderRadius:18,padding:20,marginTop:13,flexDirection:'row',gap:18,minHeight:204},buddyFrame:{width:125,height:151,borderRadius:13,backgroundColor:'#10271A',borderWidth:1,borderColor:'#16452A',alignItems:'center',justifyContent:'center',overflow:'hidden'},buddy:{width:165,height:165},briefCopy:{flex:1},briefText:{color:'#B5BFB8',fontSize:14,lineHeight:20,marginTop:10},learn:{height:35,borderWidth:1,borderColor:'#246B3B',borderRadius:9,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:12},learnText:{color:GREEN,fontSize:14,fontWeight:'600'},nav:{height:66,borderTopWidth:1,borderColor:'#14201A',flexDirection:'row',paddingHorizontal:48,alignItems:'center'},navItem:{flex:1,alignItems:'center',justifyContent:'center',gap:3,flexDirection:'row'},navText:{color:'#8B9690',fontSize:11},homeIndicator:{height:4,width:337,borderRadius:4,backgroundColor:WHITE,alignSelf:'center',marginBottom:17},
});
