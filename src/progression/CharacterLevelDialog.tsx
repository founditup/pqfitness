import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,AppState,Animated,Easing,Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {LockKeyhole,Trophy,X} from 'lucide-react-native';
import CharacterArtwork from '../CharacterArtwork';
import {PERSONALITIES} from '../stickman/InteractiveStickman';
import {characters,characterIndex} from '../characters';
import {useFitnessTheme} from '../themes';
import {scoreTier} from '../orbs/scoreOrb';

const STAGES=['Foundation','Momentum','Elite'];
const SCORES=[185,520,880];
/** A read-only level inspection. Preview never writes exercise credits or PQ. */
export default function CharacterLevelDialog({rank:initialRank,score,pending,exercises,onClose}:{rank:number;score:number;pending:boolean;exercises:number;onClose:()=>void}){
 const {theme:c}=useFitnessTheme();const {width,height}=useWindowDimensions();
 const [rank,setRank]=useState(Math.max(0,Math.min(5,initialRank)));
 const scroll=useRef<ScrollView>(null);
 const [person,setPerson]=useState(0);
 const current=characterIndex(exercises),locked=rank>current;
 useEffect(()=>setRank(Math.max(0,Math.min(5,initialRank))),[initialRank]);
 const next=characters[Math.min(rank+1,5)];
 const [preview,setPreview]=useState<number|null>(null),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true);
 const [active,setActive]=useState(AppState.currentState!=='background');
 const entry=useRef(new Animated.Value(0)).current;
 const displayedScore=preview===null?score:SCORES[preview];
 const stage=preview??(score>=700?2:score>=300?1:0);
 const tier=scoreTier(displayedScore);
 const needed=locked?Math.max(0,characters[rank].threshold-exercises):rank===current&&rank<5?Math.max(0,next.threshold-exercises):0;
 const denominator=locked?characters[rank].threshold:rank===5?5000:next.threshold-characters[rank].threshold;
 const numerator=locked?exercises:rank===5?exercises:exercises-characters[rank].threshold;
 const progress=rank<current?1:Math.max(0,Math.min(1,numerator/Math.max(1,denominator)));
 useEffect(()=>{let live=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(v);}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{live=false;sub.remove();};},[]);
 useEffect(()=>{entry.setValue(reduced?1:0);if(reduced)return;const animation=Animated.timing(entry,{toValue:1,duration:360,easing:Easing.out(Easing.cubic),useNativeDriver:true});animation.start();return()=>animation.stop();},[entry,reduced]);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>setActive(state==='active'));return()=>sub.remove();},[]);
 useEffect(()=>{if(!playing||reduced||!active)return;const timer=setInterval(()=>setPreview(value=>((value??0)+1)%3),2400);return()=>clearInterval(timer);},[playing,reduced,active]);
 const text={color:c.muted,fontSize:13,lineHeight:20} as const;
 return <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
  <View style={{flex:1,backgroundColor:'#000000B8',justifyContent:'center',alignItems:'center',padding:16}}>
   <Animated.View accessibilityViewIsModal style={{width:Math.min(width-32,500),maxHeight:height-48,opacity:entry,transform:[{translateY:entry.interpolate({inputRange:[0,1],outputRange:[28,0]})},{scale:entry.interpolate({inputRange:[0,1],outputRange:[.96,1]})}],backgroundColor:c.surface,borderRadius:28,borderWidth:1,borderColor:tier.from,overflow:'hidden'}}>
    <ScrollView ref={scroll} contentContainerStyle={{padding:20,gap:12}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10}}><View style={{flex:1}}><Text style={{color:c.accent,fontFamily:'Montserrat_600SemiBold',fontSize:11}}>LEVEL {rank+1} / 6 · {locked?'LOCKED':rank===current?'YOU ARE HERE':'UNLOCKED'}</Text><Text accessibilityRole="header" style={{color:c.text,fontFamily:'Syne_600SemiBold',fontSize:30,marginTop:5}}>{characters[rank].name}</Text></View><Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close character level" style={{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:22,backgroundColor:c.background}}><X color={c.text} size={20}/></Pressable></View>
     <Text style={text}>{characters[rank].subtitle}</Text>
     <View style={{flexDirection:'row',gap:8}}><View style={{flex:1,padding:10,borderRadius:12,backgroundColor:c.background}}><Text style={{color:c.muted,fontSize:10}}>YOUR LIVE PQ SCORE</Text><Text style={{color:c.text,fontFamily:'SpaceGrotesk_700Bold',fontSize:25}}>{pending?'—':score}<Text style={{color:c.muted,fontSize:12}}> / 1000</Text></Text></View><View style={{flex:1,padding:10,borderRadius:12,backgroundColor:c.background}}><Text style={{color:c.muted,fontSize:10}}>YOUR UNLOCKED RANK</Text><Text style={{color:c.accent,fontFamily:'Montserrat_600SemiBold',fontSize:16,marginTop:7}}>{characters[current].name}</Text></View></View>
     <View style={{height:Math.min(340,width-64),alignItems:'center',justifyContent:'center'}}>
      <View style={{position:'absolute',width:Math.min(286,width-94),height:Math.min(286,width-94),borderRadius:999,borderColor:tier.from,borderWidth:2,backgroundColor:c.accentWash}}/>
      <CharacterArtwork rankIndex={rank} person={person} size={Math.min(350,width-58)} score={displayedScore} stageIndex={stage}/>
     </View>
     <View style={{flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center'}}>{locked?<LockKeyhole color={c.muted} size={18}/>:<Trophy color={c.accent} size={18}/>}<Text style={{color:preview!==null?tier.from:c.text,fontFamily:'Montserrat_600SemiBold',fontSize:14}}>{preview!==null?`Preview · ${displayedScore} PQ · ${STAGES[stage]}`:pending?'Building your PQ score':`${score} PQ · ${STAGES[stage]}`}</Text></View>
     <Text style={text}>{locked?'Character preview. This rank is not unlocked yet.':rank===current?'This is your current character. Your verified training determines its rank.':'You have unlocked this character. Your current rank remains '+characters[current].name+'.'}</Text>
     <View style={{padding:14,backgroundColor:c.background,borderRadius:16,gap:8}}><Text style={{color:c.text,fontFamily:'SpaceGrotesk_700Bold',fontSize:23}}>{exercises.toLocaleString()} verified exercises</Text><View accessibilityRole="progressbar" accessibilityLabel="Character rank progress" accessibilityValue={{min:0,max:100,now:Math.round(progress*100)}} style={{height:8,backgroundColor:c.border,borderRadius:8,overflow:'hidden'}}><View style={{width:`${progress*100}%`,height:'100%',backgroundColor:c.accent}}/></View><Text style={text}>{locked?`${needed.toLocaleString()} more to unlock ${characters[rank].name}`:rank===current&&rank<5?`${needed.toLocaleString()} more to unlock ${next.name}`:rank===5?'Highest rank reached. Keep building your verified training record.':'Rank milestone completed'}</Text></View>
     <View style={{gap:7}}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold'}}>Your next mission</Text><Text style={text}>1. Complete your assigned workout in Train.</Text><Text style={text}>2. Record your sets and send them to your trainer.</Text><Text style={text}>3. Trainer verification counts toward your next rank.</Text></View>
     <View style={{gap:8}}>
      <Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold'}}>Meet every PQ Stickman</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7,paddingVertical:3}}>{PERSONALITIES.map((name,index)=><Pressable key={name} accessibilityRole="button" accessibilityLabel={`Preview ${name} body personality`} accessibilityState={{selected:person===index}} onPress={()=>setPerson(index)} style={{paddingVertical:11,paddingHorizontal:13,borderRadius:16,borderWidth:1,borderColor:person===index?c.accent:c.border,backgroundColor:person===index?c.accentWash:c.background}}><Text style={{fontSize:12,color:person===index?c.accent:c.text,fontFamily:'Montserrat_600SemiBold'}}>{name}</Text></Pressable>)}</ScrollView>
      <Text style={[text,{fontSize:11}]}>{PERSONALITIES[person]} · Appearance preview only. Your account, score and earned rank stay unchanged.</Text>
     </View>
     <View style={{gap:10,marginTop:6}}>
      <Text style={{color:c.text,fontFamily:'Syne_600SemiBold',fontSize:21}}>Your character collection</Text>
      <Text style={text}>Six ranks. One evolving PQ Stickman. Tap any character to inspect its journey.</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{characters.map((character,index)=><Pressable key={character.name} accessibilityRole="button" accessibilityLabel={`View ${character.name}, ${index>current?'locked':index===current?'current rank':'unlocked'}`} accessibilityState={{selected:rank===index}} onPress={()=>{setRank(index);setPreview(null);setPlaying(false);scroll.current?.scrollTo({y:0,animated:!reduced});}} style={{width:'31%',alignItems:'center',paddingVertical:10,borderRadius:15,borderWidth:rank===index?2:1,borderColor:rank===index?c.accent:c.border,backgroundColor:rank===index?c.accentWash:c.background}}>
       <Text style={{color:c.muted,fontSize:9}}>LEVEL {index+1}</Text>
       <View pointerEvents="none"><CharacterArtwork rankIndex={index} person={person} size={Math.min(100,(width-90)/3)} score={displayedScore} stageIndex={stage}/></View>
       <Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold',fontSize:10}}>{character.name}</Text>
       <Text style={{color:index===current?c.accent:c.muted,fontSize:9,marginTop:5}}>{index>current?'LOCKED':index===current?'YOU ARE HERE':'UNLOCKED'}</Text>
       <Text style={{color:c.muted,fontSize:9,marginTop:3}}>{character.threshold.toLocaleString()} exercises</Text>
      </Pressable>)}</View>
     </View>
     <Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold',marginTop:4}}>Explore the three PQ stages</Text>
     <View style={{flexDirection:'row',gap:6}}>{SCORES.map((value,index)=><Pressable key={value} accessibilityRole="button" accessibilityLabel={`Inspect ${STAGES[index]} stage at ${value} PQ`} accessibilityState={{selected:preview===index}} onPress={()=>{setPlaying(false);setPreview(index)}} style={{flex:1,paddingVertical:12,paddingHorizontal:6,borderRadius:12,borderWidth:1,borderColor:preview===index?scoreTier(value).from:c.border,backgroundColor:c.background,alignItems:'center'}}><Text style={{color:scoreTier(value).from,fontFamily:'SpaceGrotesk_700Bold',fontSize:20}}>{value}</Text><Text style={{color:c.muted,fontSize:10}}>{STAGES[index]}</Text></Pressable>)}</View>
     <Text style={[text,{fontSize:11}]}>Stage previews show animation only. Your real score and unlocks never change from tapping.</Text>
     {!reduced&&<Pressable accessibilityRole="button" onPress={()=>{setPreview(preview??0);setPlaying(!playing)}} style={{padding:14,alignItems:'center',borderRadius:14,backgroundColor:c.accentWash}}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold'}}>{playing?'Pause stage preview':'Play stage evolution'}</Text></Pressable>}
     {preview!==null&&<Pressable accessibilityRole="button" onPress={()=>{setPlaying(false);setPreview(null)}} style={{padding:12,alignItems:'center'}}><Text style={{color:c.accent,fontFamily:'Montserrat_600SemiBold'}}>Return to my real progress</Text></Pressable>}
     <Pressable accessibilityRole="button" onPress={onClose} style={{padding:16,borderRadius:16,backgroundColor:c.accent,alignItems:'center'}}><Text style={{color:c.ink,fontFamily:'Montserrat_600SemiBold'}}>Back to evolution path</Text></Pressable>
    </ScrollView>
   </Animated.View>
  </View>
 </Modal>;
}
