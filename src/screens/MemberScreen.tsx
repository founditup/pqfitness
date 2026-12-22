import React, { useEffect, useRef } from 'react';
import { Animated, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Ellipse } from 'react-native-svg';
import { Apple, Bell, CalendarCheck2, ChevronRight, Dumbbell, UsersRound, UserRound } from 'lucide-react-native';
import { ChessMascot } from '../FlowUI';
import { characterIndex, characters, MemberView } from '../demo';
import { useFitnessTheme } from '../themes';

const acid = '#D7FF1E';
const black = '#050704';
const panel = '#11150F';
const white = '#F6F7F3';

type TileProps = { eyebrow: string; title: string; subtitle: string; icon: React.ReactNode; onPress?: () => void; artSource: ImageSourcePropType };

function ActionTile({ eyebrow, title, subtitle, icon, onPress, artSource }: TileProps) {
  const {theme}=useFitnessTheme();
  return <Pressable onPress={onPress} style={[s.tile,{borderColor:theme.accent,shadowColor:theme.glow}]} accessibilityRole="button">
    <ImageBackground source={artSource} resizeMode="cover" style={StyleSheet.absoluteFill} imageStyle={{width:'100%',height:'100%',opacity:.85}}/>
    <LinearGradient colors={['#080C05', '#080C05ED', '#080C05AA', '#080C0533']} locations={[0,.38,.7,1]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/>
    <View style={[s.tileIcon,{borderColor:theme.accent}]}>{icon}</View>
    <View style={s.tileCopy}><Text style={s.tileEyebrow}>{eyebrow}</Text><Text style={s.tileTitle}>{title}</Text><Text numberOfLines={1} style={s.tileSub}>{subtitle}</Text></View>
    <View style={[s.tileArrow,{backgroundColor:theme.accent}]}><ChevronRight size={21} strokeWidth={3} color={theme.ink}/></View>
  </Pressable>;
}

function Brand() { const {theme}=useFitnessTheme(); return <View style={s.brand}><Text style={s.brandText}><Text style={{color:theme.accent}}>PQ</Text> FIT<Text style={s.registered}>®</Text></Text><Text style={s.brandSub}>C O N S I S T E N C Y   C L U B</Text></View>; }

export default function MemberScreen({score=768,onAction=()=>{}}:{score?:number;onAction?:(view:MemberView)=>void}) {
  const {theme}=useFitnessTheme();
  const bob=useRef(new Animated.Value(0)).current;
  useEffect(()=>{const loop=Animated.loop(Animated.sequence([Animated.timing(bob,{toValue:1,duration:1000,useNativeDriver:true}),Animated.timing(bob,{toValue:0,duration:1000,useNativeDriver:true})]));loop.start();return()=>loop.stop()},[bob]);
  const rank=characterIndex(score);
  const lift=bob.interpolate({inputRange:[0,1],outputRange:[3,-8]});
  return <View style={[s.screen,{backgroundColor:theme.background}]}>
    <ScrollView contentContainerStyle={[s.scroll,{backgroundColor:theme.background}]} showsVerticalScrollIndicator={false}>
      <View style={s.hero}>
        <ImageBackground source={require('../../assets/gym-background.png')} resizeMode="cover" style={StyleSheet.absoluteFill} imageStyle={{opacity:.82}}/>
        <LinearGradient colors={['#02040255', '#04060422', '#03050333', '#02040277']} locations={[0,.3,.72,1]} style={StyleSheet.absoluteFill}/>
        <View style={[s.gymLightLeft,{backgroundColor:theme.accent,shadowColor:theme.glow}]}/><View style={[s.gymLightRight,{backgroundColor:theme.accent,shadowColor:theme.glow}]}/>
        <View style={s.gymRackLeft}/><View style={s.gymRackRight}/>
        <View style={s.top}><Text style={s.time}>9:41</Text><View style={s.status}><View style={s.signal}><View style={[s.signalBar,{height:5}]}/><View style={[s.signalBar,{height:8}]}/><View style={[s.signalBar,{height:11}]}/></View><Text style={s.wifi}>◕</Text><View style={s.battery}/></View></View>
        <View style={s.header}><Brand/><View style={s.headerIcons}><Pressable style={s.bell}><Bell size={24} color={white} strokeWidth={1.8}/><View style={[s.notificationDot,{backgroundColor:theme.accent}]}/></Pressable><Pressable style={s.profile}><UserRound size={25} color={white} strokeWidth={1.8}/></Pressable></View></View>
        <View style={s.greeting}><View style={[s.greetRule,{backgroundColor:theme.accent,shadowColor:theme.glow}]}/><View><Text style={s.greetTitle}>Hey, Ashok!</Text><Text style={s.greetSub}>Consistency builds champions.</Text></View></View>
        <View style={s.heroStage}>
          <View style={[s.haloGlow,{backgroundColor:theme.accentWash,shadowColor:theme.glow}]}/><View style={s.haloWrap}><Svg width="100%" height="100%" viewBox="0 0 390 390"><Circle cx="195" cy="195" r="150" stroke={theme.accent} strokeWidth="4" opacity=".68" fill="none"/><Circle cx="195" cy="195" r="147" stroke={theme.accent} strokeWidth="1" opacity=".8" fill="none"/><Ellipse cx="195" cy="195" rx="155" ry="115" stroke={theme.accent} strokeWidth="2" opacity=".7" fill="none" rotation="28" origin="195,195"/><Ellipse cx="195" cy="195" rx="152" ry="125" stroke={theme.accent} strokeWidth="2" opacity=".6" fill="none" rotation="-23" origin="195,195"/></Svg></View>
          <View style={s.score}><Text style={s.scoreLabel}>PQ SCORE</Text><Text style={[s.scoreNumber,{textShadowColor:theme.glow}]}>{score}</Text></View>
          <Animated.View style={[s.knight,{transform:[{translateY:lift}]}]}>{rank===1?<Animated.Image source={require('../../assets/knight-mascot.png')} resizeMode="contain" style={{width:210,height:237}}/>:<ChessMascot index={rank} size={190}/>}</Animated.View>
          <Pressable onPress={()=>onAction('Progress')} accessibilityRole="button" style={[s.pedestal,{borderColor:theme.accent,shadowColor:theme.glow}]}><Text style={[s.pedestalHorse,{color:theme.accent}]}>{characters[rank].icon}</Text><Text style={s.pedestalName}>{characters[rank].name}</Text><Text style={[s.pedestalLevel,{color:theme.accent}]}>// Lv. {rank+1}</Text></Pressable>
          <View style={s.streak}><Text style={[s.streakComet,{color:theme.accent,textShadowColor:theme.glow}]}>☄</Text><Text style={s.streakLabel}>STREAK</Text><View style={s.streakRow}><Text style={[s.streakNumber,{color:theme.accent}]}>12</Text><Text style={s.streakDays}>DAYS</Text></View></View>
        </View>
      </View>
      <View style={s.tiles}>
        <ActionTile eyebrow="" title="BOOK YOUR SLOT" subtitle="Reserve your gym time" onPress={()=>onAction('Booking')} icon={<CalendarCheck2 size={37} color={theme.accent} strokeWidth={2}/>} artSource={require('../../assets/gym-background.png')}/>
        <ActionTile eyebrow="TODAY’S WORKOUT" title="UPPER BODY" subtitle="◷ 45 min   |   ⚊ 6 exercises" onPress={()=>onAction('Session')} icon={<Dumbbell size={39} color={theme.accent} strokeWidth={2}/>} artSource={require('../../assets/workout-card.png')}/>
        <ActionTile eyebrow="TODAY’S DIET PLAN" title="2,200 KCAL" subtitle="High Protein   |   Balanced" onPress={()=>onAction('Nutrition')} icon={<Apple size={40} color={theme.accent} strokeWidth={2}/>} artSource={require('../../assets/nutrition-card.png')}/>
        <ActionTile eyebrow="PQ COMMUNITY" title="1,24,850 KCAL" subtitle="Total calories burnt today" onPress={()=>onAction('Community')} icon={<UsersRound size={40} color={theme.accent} strokeWidth={2}/>} artSource={require('../../assets/community-card.png')}/>
      </View>
      <View style={{height:30}}/>
    </ScrollView>
  </View>;
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:black},scroll:{backgroundColor:black,paddingBottom:20},hero:{overflow:'hidden',position:'relative',height:535},
  gymLightLeft:{position:'absolute',top:'37%',left:-55,width:120,height:8,backgroundColor:acid,transform:[{rotate:'-13deg'}],opacity:.75,shadowColor:acid,shadowOpacity:1,shadowRadius:20},gymLightRight:{position:'absolute',top:'25%',right:-45,width:112,height:8,backgroundColor:acid,transform:[{rotate:'-28deg'}],opacity:.6,shadowColor:acid,shadowOpacity:1,shadowRadius:20},
  gymRackLeft:{position:'absolute',left:0,top:80,bottom:0,width:18,borderLeftWidth:10,borderColor:'#1D211A',opacity:.8},gymRackRight:{position:'absolute',right:0,top:80,bottom:0,width:20,borderRightWidth:10,borderColor:'#1A1D17',opacity:.8},
  top:{height:44,paddingHorizontal:24,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},time:{color:white,fontSize:14,fontWeight:'700'},status:{flexDirection:'row',alignItems:'center',gap:8},signal:{height:12,flexDirection:'row',alignItems:'flex-end',gap:2},signalBar:{width:3,backgroundColor:white,borderRadius:1},wifi:{color:white,fontSize:15},battery:{width:20,height:10,borderRadius:2,borderWidth:1.5,borderColor:white,backgroundColor:white},
  header:{paddingHorizontal:22,marginTop:5,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brand:{gap:1},brandText:{fontSize:31,fontWeight:'900',fontStyle:'italic',color:white,letterSpacing:-2.5},registered:{fontSize:9,letterSpacing:0},brandSub:{fontSize:7,color:white,fontWeight:'900',letterSpacing:2.3},headerIcons:{flexDirection:'row',gap:18,alignItems:'center'},bell:{position:'relative'},notificationDot:{position:'absolute',width:8,height:8,borderRadius:4,right:-1,top:-1,backgroundColor:acid},profile:{width:34,height:34,borderRadius:17,borderWidth:2,borderColor:white,alignItems:'center',justifyContent:'center'},
  greeting:{flexDirection:'row',alignItems:'center',gap:13,marginTop:24,paddingHorizontal:22},greetRule:{height:49,width:4,backgroundColor:acid,shadowColor:acid,shadowOpacity:1,shadowRadius:9},greetTitle:{fontSize:27,fontWeight:'900',fontStyle:'italic',color:white,lineHeight:31},greetSub:{color:'#CDD0CA',fontSize:13,fontStyle:'italic'},
  heroStage:{position:'relative',height:350,marginTop:0},haloGlow:{position:'absolute',height:270,width:270,borderRadius:135,left:'50%',marginLeft:-135,top:30,backgroundColor:'#0B1A02',shadowColor:acid,shadowOpacity:.45,shadowRadius:26,shadowOffset:{width:0,height:0}},haloWrap:{position:'absolute',height:310,width:310,left:'50%',marginLeft:-155,top:13},score:{position:'absolute',left:0,right:0,top:18,alignItems:'center',zIndex:3},scoreLabel:{color:white,fontSize:14,fontWeight:'900',fontStyle:'italic',textShadowColor:'#000',textShadowRadius:6},scoreNumber:{color:white,fontSize:53,fontWeight:'900',fontStyle:'italic',lineHeight:60,textShadowColor:acid,textShadowRadius:13},knight:{position:'absolute',left:'50%',marginLeft:-105,top:75,width:210,height:237,zIndex:2},pedestal:{position:'absolute',bottom:5,left:'50%',marginLeft:-130,width:260,height:50,borderWidth:1.5,borderColor:acid,backgroundColor:'#0B0E07',transform:[{skewX:'-8deg'}],flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,shadowColor:acid,shadowOpacity:.85,shadowRadius:12,zIndex:4},pedestalHorse:{color:acid,fontSize:29},pedestalName:{color:white,fontSize:23,fontWeight:'900',fontStyle:'italic'},pedestalLevel:{color:acid,fontSize:13,fontWeight:'900',fontStyle:'italic'},
  streak:{position:'absolute',right:14,top:115,zIndex:4,alignItems:'center'},streakComet:{color:acid,fontSize:33,textShadowColor:acid,textShadowRadius:14},streakLabel:{color:white,fontSize:15,fontWeight:'900',fontStyle:'italic',marginTop:1},streakRow:{flexDirection:'row',alignItems:'flex-end'},streakNumber:{color:acid,fontSize:51,fontWeight:'900',fontStyle:'italic',lineHeight:53},streakDays:{color:white,fontSize:13,fontWeight:'900',fontStyle:'italic',marginBottom:9},
  tiles:{paddingHorizontal:16,gap:11,marginTop:-5},tile:{minHeight:96,borderWidth:1.3,borderColor:'#D7FF1EBB',borderRadius:21,overflow:'hidden',flexDirection:'row',alignItems:'center',paddingHorizontal:14,shadowColor:acid,shadowOpacity:.37,shadowRadius:9,elevation:4},tileIcon:{width:61,alignItems:'center',justifyContent:'center',borderRightWidth:1,borderColor:acid,paddingRight:12,marginRight:14,zIndex:2},tileCopy:{flex:1,zIndex:2},tileEyebrow:{color:'#D9DAD4',fontSize:12,fontWeight:'900',fontStyle:'italic',marginBottom:1},tileTitle:{color:white,fontSize:22,fontWeight:'900',fontStyle:'italic',lineHeight:26},tileSub:{color:'#CDD0C8',fontSize:11,marginTop:2},tileArrow:{width:28,height:28,borderRadius:14,backgroundColor:acid,alignItems:'center',justifyContent:'center',zIndex:3},
});
