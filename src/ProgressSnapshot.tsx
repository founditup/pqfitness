import React from 'react';
import {Text,View} from 'react-native';
import {useFitnessTheme} from './themes';
/** Same server-derived progress summary on Today and the evolution path. */
export default function ProgressSnapshot({score,pending,exercises,eligibleDays}:{score:number;pending:boolean;exercises:number;eligibleDays:number}) {
 const {theme:c}=useFitnessTheme();
 return <View style={{gap:8,marginVertical:14}}>
  <View style={{flexDirection:'row',gap:10}}>{[
   [pending?'Building':`${score} / 1000`,'PQ score'],
   [exercises.toLocaleString(),'Verified exercises'],
  ].map(([value,label])=><View key={label} style={{flex:1,padding:12,borderRadius:14,backgroundColor:c.surface,borderColor:c.border,borderWidth:1}}><Text style={{color:c.text,fontFamily:'SpaceGrotesk_700Bold',fontSize:20}}>{value}</Text><Text style={{color:c.muted,fontSize:12,marginTop:4}}>{label}</Text></View>)}</View>
  <Text style={{color:c.muted,fontSize:12,lineHeight:18}}>{pending?`Building your PQ · ${Math.min(7,eligibleDays)} of 7 finalized training days. Your score appears once enough selected workout days are finalized.`:'PQ reflects attendance, workouts, meals and steps. Trainer-verified exercises advance your character rank.'}</Text>
 </View>;
}
