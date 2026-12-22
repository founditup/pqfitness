import React, { useState } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  Activity, Bell, CalendarCheck2, CalendarDays, ChevronDown, ChevronRight,
  CreditCard, Dumbbell, House, LayoutGrid, TrendingUp, TriangleAlert,
  UsersRound, UserRound, WalletCards,
} from 'lucide-react-native';
import { OwnerView } from '../demo';
import { useFitnessTheme } from '../themes';

const LIME = '#D7FF11';
const BG = '#050706';
const PANEL = '#151815';
const WHITE = '#F4F5F0';
const MUTED = '#C0C5BC';

function Mascot({ size = 142 }: { size?: number }) {
  const {theme}=useFitnessTheme();
  return <Svg width={size} height={size} viewBox="0 0 150 150">
    <Circle cx="75" cy="77" r="70" stroke={theme.accent} strokeWidth="1.5" fill="none" opacity=".58" />
    <Circle cx="75" cy="77" r="57" stroke={theme.accent} strokeWidth="1" fill="none" opacity=".28" />
    <Path d="M19 92 C41 50 25 21 75 11 C119 5 125 45 137 94" stroke={theme.accent} strokeWidth="3" fill="none" opacity=".75" />
    <Path d="M22 41 C66 1 119 24 132 67 M16 83 C43 124 104 145 135 92" stroke={theme.accent} strokeWidth="2" fill="none" opacity=".53" />
    <Path d="M58 56 C55 37 63 28 76 28 C91 28 98 38 94 58 C91 69 85 74 76 74 C64 74 59 66 58 56Z" fill="#050706" stroke={WHITE} strokeWidth="3" />
    <Path d="M57 42 Q76 35 95 42" stroke={theme.accent} strokeWidth="6" fill="none" />
    <Circle cx="67" cy="53" r="2" fill={WHITE} /><Circle cx="85" cy="53" r="2" fill={WHITE} />
    <Path d="M69 62 Q76 68 83 62" stroke={WHITE} strokeWidth="2" fill="none" />
    <Path d="M61 76 Q76 71 91 76 L99 112 Q76 120 52 112 Z" fill="#060807" stroke={WHITE} strokeWidth="3" />
    <Path d="M63 87 L89 87" stroke={theme.accent} strokeWidth="3" /><Path d="M68 99 Q76 92 84 99" stroke={theme.accent} strokeWidth="2" fill="none" />
    <Path d="M54 83 Q37 83 31 98 L41 107 L55 95 M97 83 Q114 83 120 98 L110 107 L96 95" stroke={WHITE} strokeWidth="4" fill="#050706" />
    <Path d="M61 114 L56 134 L69 137 L74 116 M88 114 L94 134 L80 137 L77 116" stroke={WHITE} strokeWidth="4" fill="#050706" />
    <Path d="M49 138 Q75 145 101 138" stroke={theme.accent} strokeWidth="3" fill="none" opacity=".85" />
  </Svg>;
}

function MetricTile({ icon: Icon, value, label, ring = false }: { icon: any; value: string; label: string; ring?: boolean }) {
  const {theme}=useFitnessTheme();
  return <LinearGradient colors={[theme.surfaceRaised,theme.surface]} style={[s.tile,{borderColor:theme.border}]}>
    {ring ? <View style={[s.ring,{borderColor:theme.accent,borderLeftColor:theme.accentWash}]}><View style={s.ringInner}><Text style={s.ringValue}>{value}</Text></View></View> : <>
      <Icon color={theme.accent} size={27} strokeWidth={2.1}/>
      <Text style={[s.tileValue,value.startsWith('₹')&&{fontSize:15,letterSpacing:-.8}]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </>}
    <Text style={s.tileLabel} numberOfLines={2}>{label}</Text>
  </LinearGradient>;
}

function Brand() {
  const {theme}=useFitnessTheme();
  return <View><Text style={s.brand}><Text style={{color:LIME}}>PQ</Text> FIT<Text style={s.registered}>®</Text></Text><Text style={s.brandSub}>C O N S I S T E N C Y   C L U B</Text></View>;
}

function Footer({onNavigate}:{onNavigate:(view:OwnerView)=>void}) {
  const {theme}=useFitnessTheme();
  const items = [
    { Icon: House, label:'Dashboard', active:true },
    { Icon: UsersRound, label:'Members' },
    { Icon: Dumbbell, label:'Trainers' },
    { Icon: LayoutGrid, label:'More' },
  ];
  return <View style={[s.footer,{backgroundColor:theme.background,borderColor:theme.border}]}>{items.map(({Icon,label,active}) => <Pressable key={label} onPress={()=>onNavigate(label as OwnerView)} style={s.footerItem} accessibilityRole="tab" accessibilityState={{selected:!!active}}><Icon color={active?LIME:WHITE} fill={active?LIME:'none'} size={24} strokeWidth={2}/><Text style={[s.footerText,active&&{color:theme.accent}]}>{label}</Text></Pressable>)}</View>;
}

export default function OwnerScreen({onNavigate=()=>{},slotBooked=null}:{onNavigate?:(view:OwnerView)=>void;slotBooked?:string|null}) {
  const { width } = useWindowDimensions();
  const {theme}=useFitnessTheme();
  const [period,setPeriod]=useState<'Today'|'This week'>('Today');
  return <View style={[s.screen,{maxWidth:Math.min(width,620),backgroundColor:theme.background}]}>
    <ImageBackground source={require('../../assets/gym-background.png')} resizeMode="cover" style={s.gymBackdrop} imageStyle={{opacity:.3}}/>
    <ScrollView style={{flex:1}} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View style={s.status}><Text style={s.statusText}>9:41</Text><View style={s.statusRight}><View style={s.signal}><View style={[s.signalBar,{height:5}]}/><View style={[s.signalBar,{height:9}]}/><View style={[s.signalBar,{height:13}]}/></View><Text style={s.statusText}>◆</Text><View style={s.battery}/></View></View>
      <View style={s.header}><Brand/><View style={s.headerActions}><View style={s.bellWrap}><Bell color={WHITE} size={27} strokeWidth={1.8}/><View style={[s.bellDot,{backgroundColor:theme.accent}]}/></View><UserRound color={WHITE} size={30} strokeWidth={1.8}/></View></View>
      <View style={s.titleRow}><View style={[s.titleRail,{backgroundColor:theme.accent}]}/><View style={{flex:1}}><Text style={s.title}>Owner Dashboard</Text><Text style={s.subtitle}>Peak Performance Gym</Text></View><Pressable onPress={()=>setPeriod(period==='Today'?'This week':'Today')} accessibilityRole="button" style={s.todayPill}><CalendarDays color={WHITE} size={16}/><Text style={s.todayText}>{period}</Text><ChevronDown color={WHITE} size={15}/></Pressable></View>
      <View style={[s.metricShell,{backgroundColor:theme.surface,borderColor:theme.border}]}><View style={s.metricGrid}>
        <MetricTile icon={UsersRound} value="1,248" label="Total Members" />
        <MetricTile icon={UsersRound} value={period==='Today'?'842':'1,104'} label={period==='Today'?'Active Today':'Active This Week'} />
        <MetricTile icon={Activity} value="68%" label="Attendance" ring />
        <MetricTile icon={WalletCards} value="₹12,46,000" label="Revenue" />
        <MetricTile icon={CreditCard} value="₹2,34,000" label="Payments Today" />
        <MetricTile icon={TrendingUp} value="₹34,80,000" label="MRR" />
      </View></View>
      <LinearGradient colors={[theme.surface,theme.accentWash,theme.surface]} style={[s.scorePanel,{borderColor:theme.border}]}>
        <View style={{flex:1,zIndex:1}}><Text style={s.scoreTitle}>Gym Avg. PQ Score</Text><View style={s.scoreLine}><Text style={[s.scoreValue,{color:theme.accent}]}>732</Text><Text style={s.scoreMax}>/ 1,000</Text></View><Text style={s.scoreTrend}><Text style={{color:LIME}}>▲ +32</Text>  vs last month</Text></View>
        <View style={s.mascotWrap}><Svg width={145} height={145} viewBox="0 0 150 150"><Circle cx="75" cy="77" r="70" stroke={theme.accent} strokeWidth="1.5" fill="none" opacity=".68"/><Circle cx="75" cy="77" r="57" stroke={theme.accent} strokeWidth="1" fill="none" opacity=".42"/><Path d="M19 92 C41 50 25 21 75 11 C119 5 125 45 137 94" stroke={theme.accent} strokeWidth="2" fill="none" opacity=".7"/></Svg><Image source={require('../../assets/knight-mascot.png')} resizeMode="contain" style={s.mascotImage}/></View>
      </LinearGradient>
      <View style={s.alertRow}><Pressable onPress={()=>onNavigate('Members')} accessibilityRole="button" style={[s.alertCard,{backgroundColor:theme.surface,borderColor:theme.border}]}><TriangleAlert color="#FF706A" size={30}/><View style={{flex:1}}><Text style={s.alertTitle}>Churn Alerts</Text><Text style={s.alertCount}><Text style={{color:'#FF706A'}}>28</Text> Members</Text></View><ChevronRight color={WHITE} size={19}/></Pressable><Pressable onPress={()=>onNavigate('Members')} accessibilityRole="button" style={[s.alertCard,{backgroundColor:theme.surface,borderColor:theme.border}]}><Dumbbell color={theme.accent} size={30}/><View style={{flex:1}}><Text style={s.alertTitle}>Low Performance</Text><Text style={s.alertCount}><Text style={{color:'#FF706A'}}>36</Text> Members</Text></View><ChevronRight color={WHITE} size={19}/></Pressable></View>
      <Pressable onPress={()=>onNavigate('Bookings')} accessibilityRole="button" style={[s.bookingCard,{backgroundColor:theme.surface,borderColor:theme.border}]}><View style={s.bookingTop}><CalendarCheck2 color={theme.accent} size={31}/><View style={{flex:1}}><Text style={s.bookingTitle}>Slot Bookings</Text><Text style={s.bookingCount}>{slotBooked?'215':'214'} <Text style={s.bookingMax}>/ 280</Text></Text></View><Text style={s.bookingPercent}>76%</Text></View><View style={s.track}><View style={[s.trackFill,{backgroundColor:theme.accent}]}/></View><View style={s.noShow}><Activity color="#FF706A" size={22}/><Text style={s.noShowLabel}>No-Show Rate</Text><Text style={s.noShowPercent}>18%</Text></View></Pressable>
    </ScrollView>
    <Footer onNavigate={onNavigate}/>
  </View>;
}

const s=StyleSheet.create({
  screen:{flex:1,width:'100%',alignSelf:'center',backgroundColor:BG},gymBackdrop:{position:'absolute',left:0,right:0,top:0,width:'100%',height:490},content:{paddingHorizontal:20,paddingBottom:28},
  status:{height:45,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:8},statusText:{color:WHITE,fontSize:13,fontWeight:'800'},statusRight:{flexDirection:'row',alignItems:'center',gap:7},signal:{height:15,flexDirection:'row',alignItems:'flex-end',gap:2},signalBar:{width:3,backgroundColor:WHITE,borderRadius:1},battery:{width:21,height:10,borderWidth:1.5,borderColor:WHITE,borderRadius:2,backgroundColor:WHITE},
  header:{marginTop:6,marginBottom:24,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brand:{color:WHITE,fontSize:29,fontWeight:'900',fontStyle:'italic',letterSpacing:-2.3},registered:{color:WHITE,fontSize:9,letterSpacing:0},brandSub:{color:WHITE,fontSize:7,fontWeight:'900',letterSpacing:1.3,marginTop:-2},headerActions:{flexDirection:'row',alignItems:'center',gap:20},bellWrap:{position:'relative'},bellDot:{position:'absolute',width:9,height:9,borderRadius:5,backgroundColor:LIME,right:-2,top:-2},
  titleRow:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:19},titleRail:{width:4,height:43,backgroundColor:LIME,transform:[{skewX:'-11deg'}]},title:{color:WHITE,fontSize:22,fontWeight:'900',fontStyle:'italic',letterSpacing:-.7},subtitle:{color:WHITE,fontSize:12,marginTop:1},todayPill:{height:34,paddingHorizontal:9,borderRadius:11,borderWidth:1,borderColor:'#697064',flexDirection:'row',alignItems:'center',gap:5},todayText:{color:WHITE,fontSize:12},
  metricShell:{borderWidth:1,borderColor:'#50594D',borderRadius:18,padding:8,marginBottom:18,backgroundColor:'#0A0D0A'},metricGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:8},tile:{width:'32.2%',height:112,borderRadius:12,borderWidth:1,borderColor:'#495045',alignItems:'center',justifyContent:'center',padding:7},tileValue:{color:WHITE,fontSize:21,fontWeight:'800',marginTop:6,letterSpacing:-.5},tileLabel:{color:WHITE,fontSize:11,textAlign:'center',marginTop:4},ring:{height:54,width:54,borderRadius:27,borderWidth:6,borderColor:LIME,borderLeftColor:'#455125',justifyContent:'center',alignItems:'center',transform:[{rotate:'-22deg'}]},ringInner:{transform:[{rotate:'22deg'}]},ringValue:{color:WHITE,fontSize:16,fontWeight:'900'},
  scorePanel:{height:164,borderRadius:15,borderWidth:1,borderColor:'#717D61',padding:17,flexDirection:'row',overflow:'hidden',marginBottom:12},scoreTitle:{color:WHITE,fontSize:20,fontWeight:'900',fontStyle:'italic',letterSpacing:-.5},scoreLine:{flexDirection:'row',alignItems:'baseline',marginTop:0},scoreValue:{color:LIME,fontSize:60,fontWeight:'900',fontStyle:'italic',lineHeight:71,letterSpacing:-3},scoreMax:{color:WHITE,fontSize:21,fontStyle:'italic'},scoreTrend:{color:WHITE,fontSize:13,marginTop:-1},mascotWrap:{position:'absolute',right:3,bottom:-6,opacity:.95},mascotImage:{position:'absolute',right:15,bottom:0,width:115,height:130},
  alertRow:{flexDirection:'row',gap:9,marginBottom:13},alertCard:{flex:1,minHeight:72,borderRadius:12,borderWidth:1,borderColor:'#697166',backgroundColor:PANEL,flexDirection:'row',alignItems:'center',gap:7,padding:9},alertTitle:{color:WHITE,fontSize:12,fontWeight:'900',fontStyle:'italic'},alertCount:{color:WHITE,fontSize:12,marginTop:2},
  bookingCard:{borderRadius:14,borderWidth:1,borderColor:'#626F55',backgroundColor:'#121711',padding:14},bookingTop:{flexDirection:'row',alignItems:'center',gap:12},bookingTitle:{color:WHITE,fontSize:17,fontWeight:'900',fontStyle:'italic'},bookingCount:{color:WHITE,fontSize:23,fontWeight:'800',marginTop:2},bookingMax:{fontSize:17,fontWeight:'400'},bookingPercent:{color:WHITE,fontSize:15,fontWeight:'800'},track:{height:9,borderRadius:6,backgroundColor:'#373C35',overflow:'hidden',marginTop:10},trackFill:{height:'100%',width:'76%',borderRadius:6,backgroundColor:LIME},noShow:{height:38,borderRadius:7,borderWidth:1,borderColor:'#444B42',backgroundColor:'#242825',marginTop:9,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:10},noShowLabel:{color:WHITE,fontSize:12,flex:1},noShowPercent:{color:'#FF706A',fontSize:14,fontWeight:'800'},
  footer:{height:70,backgroundColor:'#101311',borderTopWidth:1,borderColor:'#282D29',flexDirection:'row',paddingTop:8},footerItem:{flex:1,alignItems:'center',justifyContent:'center',gap:2},footerText:{color:WHITE,fontSize:10},footerTextActive:{color:LIME},
});
