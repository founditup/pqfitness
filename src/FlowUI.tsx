import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, ChartNoAxesColumn, CirclePlus, HeartHandshake, House, UserCircle2 } from 'lucide-react-native';
import { BG, GREEN, LIME, MUTED, PANEL, WHITE, MemberView } from './demo';
import { useFitnessTheme } from './themes';

export function ActionButton({label,onPress,secondary=false,disabled=false}: {label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}) {
  const {theme}=useFitnessTheme();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button,{backgroundColor:theme.accent},secondary&&s.secondary,secondary&&{backgroundColor:theme.surface,borderColor:theme.accent},disabled&&{opacity:.4}]}><Text style={[s.buttonText,{color:secondary?theme.accent:theme.ink}]}>{label}</Text><ArrowRight size={18} color={secondary?theme.accent:theme.ink}/></Pressable>;
}

export function Panel({children,style}: {children:React.ReactNode;style?:any}) { const {theme}=useFitnessTheme();return <View style={[s.panel,{backgroundColor:theme.surface,borderColor:theme.border},style]}>{children}</View>; }
export function Kicker({children}: {children:React.ReactNode}) {const {theme}=useFitnessTheme();return <Text style={[s.kicker,{color:theme.accent}]}>{children}</Text>;}

export function MemberNav({active,onNavigate}: {active:MemberView;onNavigate:(view:MemberView)=>void}) {
  const {theme}=useFitnessTheme();
  const items=[{label:'Today',icon:House},{label:'Progress',icon:ChartNoAxesColumn},{label:'Workouts',icon:CirclePlus},{label:'Coach',icon:HeartHandshake},{label:'You',icon:UserCircle2}] as const;
  const selected = active==='Session'||active==='Booking'?'Workouts':active==='Nutrition'?'Today':active==='Community'?'Progress':active;
  return <View style={[s.nav,{backgroundColor:theme.background,borderColor:theme.border}]}>{items.map(({label,icon:Icon})=><Pressable accessibilityRole="tab" accessibilityState={{selected:selected===label}} onPress={()=>onNavigate(label)} key={label} style={s.navItem}><Icon size={21} color={selected===label?theme.accent:theme.muted} fill={selected===label&&label==='Today'?theme.accent:'none'}/><Text style={[s.navText,{color:selected===label?theme.accent:theme.muted}]}>{label}</Text></Pressable>)}</View>;
}

export function LivingBuddy({size=116,onPress,excited=false}: {size?:number;onPress?:()=>void;excited?:boolean}) {
  const {theme}=useFitnessTheme();
  const float=useRef(new Animated.Value(0)).current;
  const pulse=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const a=Animated.loop(Animated.sequence([Animated.timing(float,{toValue:1,duration:1100,useNativeDriver:true}),Animated.timing(float,{toValue:0,duration:1100,useNativeDriver:true})]));
    const b=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:1,duration:900,useNativeDriver:true}),Animated.timing(pulse,{toValue:0,duration:900,useNativeDriver:true})]));
    a.start(); b.start(); return ()=>{a.stop();b.stop();};
  },[float,pulse]);
  const translateY=float.interpolate({inputRange:[0,1],outputRange:[5,-7]});
  const scale=pulse.interpolate({inputRange:[0,1],outputRange:[1,excited?1.12:1.055]});
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Talk to Buddy" style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}><Animated.View style={[s.buddyGlow,{backgroundColor:theme.accentWash,shadowColor:theme.glow,width:size*.7,height:size*.7,borderRadius:size*.35,transform:[{scale}]}]}/><Animated.Image source={require('../assets/buddy-mascot.png')} resizeMode="contain" style={{width:size,height:size,transform:[{translateY},{scale}]}}/></Pressable>;
}

export const characterAssets=[
  require('../assets/pawn-character.png'),
  require('../assets/knight-run-character.png'),
  require('../assets/bishop-character.png'),
  require('../assets/rook-character.png'),
  require('../assets/minister-character.png'),
  require('../assets/king-character.png'),
];

export function ChessMascot({index,size=120}: {index:number;size?:number}) {
  const height=size*1.23;
  const motion=useRef(new Animated.Value(0)).current;
  useEffect(()=>{const loop=Animated.loop(Animated.sequence([Animated.timing(motion,{toValue:1,duration:950+index*100,useNativeDriver:true}),Animated.timing(motion,{toValue:0,duration:950+index*100,useNativeDriver:true})]));loop.start();return()=>loop.stop()},[motion,index]);
  const translateY=motion.interpolate({inputRange:[0,1],outputRange:[2,-5]});
  const rotate=motion.interpolate({inputRange:[0,1],outputRange:['-2deg','2deg']});
  return <View style={{width:size,height,overflow:'hidden'}}><Animated.Image source={characterAssets[index]??characterAssets[0]} resizeMode="contain" style={{width:size,height,transform:[{translateY},{rotate}]}}/></View>;
}

export const ui = StyleSheet.create({
  screen:{flex:1,backgroundColor:BG},scroll:{padding:20,paddingBottom:35,gap:14},top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8},title:{color:WHITE,fontSize:27,fontWeight:'900',letterSpacing:-.8},subtitle:{color:MUTED,fontSize:13,marginTop:3},section:{color:WHITE,fontSize:19,fontWeight:'900',marginBottom:5},body:{color:MUTED,fontSize:13,lineHeight:19},value:{color:WHITE,fontSize:33,fontWeight:'900'},row:{flexDirection:'row',alignItems:'center',gap:12},rule:{height:1,backgroundColor:'#33442D'},input:{color:WHITE,backgroundColor:'#151C15',borderColor:'#405238',borderWidth:1,borderRadius:11,paddingHorizontal:14,minHeight:47,fontSize:14},chip:{borderWidth:1,borderColor:'#60714D',borderRadius:10,paddingHorizontal:13,paddingVertical:9},chipText:{color:WHITE,fontSize:12,fontWeight:'700'},selectedChip:{backgroundColor:LIME,borderColor:LIME},selectedChipText:{color:BG},
});

const s=StyleSheet.create({
  button:{height:50,borderRadius:12,backgroundColor:LIME,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,paddingHorizontal:17},buttonText:{color:BG,fontSize:15,fontWeight:'900'},secondary:{backgroundColor:'#111810',borderWidth:1,borderColor:LIME},panel:{backgroundColor:PANEL,borderWidth:1,borderColor:'#526540',borderRadius:16,padding:17},kicker:{color:LIME,fontSize:11,fontWeight:'900',letterSpacing:1.1},nav:{height:66,backgroundColor:'#090D09',borderTopWidth:1,borderColor:'#273626',flexDirection:'row',paddingHorizontal:8},navItem:{flex:1,alignItems:'center',justifyContent:'center',gap:4},navText:{color:MUTED,fontSize:10},buddyGlow:{position:'absolute',backgroundColor:'#1E6D2D',shadowColor:GREEN,shadowRadius:25,shadowOpacity:.7,shadowOffset:{width:0,height:0}},
});
