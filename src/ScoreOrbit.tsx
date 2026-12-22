import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,AppState,Animated,Easing,Pressable,StyleSheet,Text,View} from 'react-native';
import Svg,{Circle,Ellipse,G,Path} from 'react-native-svg';
import ScoreCelebration from './stickman/ScoreCelebration';
import {useFitnessTheme} from './themes';
import {boundedScore,scoreTier,orbFilaments} from './orbs/scoreOrb';
export {scoreTier} from './orbs/scoreOrb';

export default function ScoreOrbit({score,mascot,renderMascot,size=300,pending=false,onPress,accessibilityLabel,characterFirst=false}:{score:number;mascot?:React.ReactNode;renderMascot?:(celebrating:boolean)=>React.ReactNode;size?:number;pending?:boolean;onPress?:()=>void;accessibilityLabel?:string;characterFirst?:boolean}){
 const {theme}=useFitnessTheme();const [elite,setElite]=useState<'blue'|'green'>('blue');
 const [reduced,setReduced]=useState(true);const [active,setActive]=useState(AppState.currentState!=='background');
 const [celebrating,setCelebrating]=useState(false);const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const rotation=useRef(new Animated.Value(0)).current;const pulse=useRef(new Animated.Value(0)).current;const burst=useRef(new Animated.Value(0)).current;
 const bounded=boundedScore(score);const previous=useRef<number|undefined>(pending?undefined:bounded);const tier=scoreTier(bounded,elite);
 useEffect(()=>{let live=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(v);}).catch(()=>{});const a=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);const b=AppState.addEventListener('change',s=>setActive(s==='active'));return()=>{live=false;a.remove();b.remove();if(timer.current)clearTimeout(timer.current);};},[]);
 useEffect(()=>{
  if(reduced||!active){rotation.setValue(0);pulse.setValue(0);return;}
  const spin=Animated.loop(Animated.timing(rotation,{toValue:1,duration:18000,easing:Easing.linear,useNativeDriver:true}));
  const breathe=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:1,duration:1500,useNativeDriver:true}),Animated.timing(pulse,{toValue:0,duration:1500,useNativeDriver:true})]));
  spin.start();breathe.start();return()=>{spin.stop();breathe.stop();};
 },[reduced,active,rotation,pulse]);
 function celebrate(){
  if(timer.current)clearTimeout(timer.current);setCelebrating(true);burst.stopAnimation();burst.setValue(0);
  if(!reduced)Animated.timing(burst,{toValue:1,duration:1600,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();
  timer.current=setTimeout(()=>setCelebrating(false),1700);
 }
 useEffect(()=>{const next=pending?undefined:bounded;if(next!==undefined&&previous.current!==undefined&&next>previous.current)celebrate();previous.current=next;},[bounded,pending]);
 const direction=rotation.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
 return <View style={{alignItems:'center',gap:6}}>{characterFirst&&<Pressable onPress={()=>{celebrate();onPress?.();}} accessibilityRole="button" accessibilityLabel={pending?"Open building PQ score details":`Open details for ${bounded} PQ score`} style={{width:size,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14,paddingVertical:6}}><View><Text style={{color:theme.muted,fontSize:10,letterSpacing:2,fontFamily:'PlusJakartaSans_600SemiBold'}}>PERFORMANCE SCORE</Text><Text style={{color:tier.from,fontSize:12,marginTop:5,fontFamily:'PlusJakartaSans_600SemiBold'}}>{pending?'BUILDING YOUR PQ':tier.name+' · '+tier.range}</Text></View><Text style={{color:theme.text,fontSize:38,fontFamily:'SpaceGrotesk_700Bold'}}>{pending?'—':bounded}<Text style={{color:theme.muted,fontSize:12}}> /1000</Text></Text></Pressable>}<ScoreCelebration score={pending?undefined:bounded}>
  <Pressable onPress={()=>{celebrate();onPress?.();}} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? (pending?'Building PQ score. Tap to energize your character':`PQ score ${bounded} of 1000, ${tier.name.toLowerCase()}. Tap to energize your character`)} style={{width:size,height:size}}>
   <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Animated.View testID="pq-orb-rotating-ring" style={[StyleSheet.absoluteFill,{transform:[{rotate:direction},{scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.018]})}]}]}>
     <Svg width={size} height={size} viewBox="0 0 300 300"><G>{orbFilaments.map((d,i)=><G key={i}><Path d={d} fill="none" stroke={tier.from} strokeWidth={10} opacity={.055}/><Path d={d} fill="none" stroke={tier.from} strokeWidth={2} opacity={.65}/><Path d={d} fill="none" stroke={theme.dark?tier.to:tier.from} strokeWidth={.7} opacity={.9}/></G>)}{Array.from({length:32},(_,i)=>{const a=i*2.39996,r=137+(i%4)*3;return <Circle key={i} cx={150+Math.cos(a)*r} cy={150+Math.sin(a)*r} r={i%3?.65:1.4} fill={tier.from} opacity={.25+(i%4)*.16}/>;})}</G></Svg>
    </Animated.View>
    <Svg width={size} height={size} viewBox="0 0 300 300" style={StyleSheet.absoluteFill}><Ellipse cx={150} cy={155} rx={148} ry={34} rotation={-18} origin="150,155" fill="none" stroke={tier.from} strokeWidth={.8} strokeDasharray="3 5" opacity={.3}/></Svg>
    <View style={[StyleSheet.absoluteFill,{alignItems:'center',justifyContent:'center'}]}>
     {!characterFirst&&<><Text style={{color:tier.from,fontSize:10,fontFamily:'PlusJakartaSans_600SemiBold',letterSpacing:2}}>PQ SCORE</Text>
     <Text style={{color:theme.text,fontSize:size*.13,lineHeight:size*.15,fontFamily:'SpaceGrotesk_700Bold',fontVariant:['tabular-nums']}}>{pending?'—':bounded}</Text>
     <Text style={{color:theme.muted,fontSize:10}}>/ 1000</Text></>}
     <View style={{height:size*(characterFirst?.92:.50),justifyContent:'center',alignItems:'center'}}>{renderMascot?renderMascot(celebrating):mascot}</View>
     {!characterFirst&&<Text style={{color:tier.from,fontSize:10,fontFamily:'PlusJakartaSans_600SemiBold'}}>{pending?'BUILDING SCORE':`${tier.name} · ${tier.range}`}</Text>}
    </View>
    {celebrating&&!reduced&&<View style={StyleSheet.absoluteFill}>{Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <Animated.View key={i} style={{position:'absolute',left:'50%',top:'50%',width:6,height:6,borderRadius:2,backgroundColor:tier.from,opacity:burst.interpolate({inputRange:[0,.2,1],outputRange:[0,1,0]}),transform:[{translateX:burst.interpolate({inputRange:[0,1],outputRange:[Math.cos(a)*size*.25,Math.cos(a)*size*.48]})},{translateY:burst.interpolate({inputRange:[0,1],outputRange:[Math.sin(a)*size*.25,Math.sin(a)*size*.48]})},{rotate:`${i*30}deg`}]}}/>;})}</View>}
   </View>
  </Pressable>
 </ScoreCelebration>
 {bounded>=700&&!pending&&<View style={{flexDirection:'row',gap:8}}>{(['blue','green'] as const).map(option=><Pressable key={option} accessibilityRole="button" accessibilityLabel={`${option} elite orb`} accessibilityState={{selected:elite===option}} onPress={()=>setElite(option)} style={{paddingHorizontal:12,paddingVertical:10,minHeight:44,borderRadius:16,borderWidth:1,borderColor:elite===option?tier.from:theme.border,backgroundColor:theme.surface}}><Text style={{color:theme.text,fontSize:11}}>{option==='blue'?'Blue':'Green'}</Text></Pressable>)}</View>}
 </View>;
}
