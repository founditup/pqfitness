import React from 'react';
import Svg,{Circle,Path,G} from 'react-native-svg';
/** Selectable front/back muscle map; selection shares state with accessible chips. */
export default function BodyFocusFigure({back,selected,color,onSelect}:{back:boolean;selected:string[];color:string;onSelect:(name:string)=>void}){
 const fill=(n:string)=>selected.includes(n)?color:'#34453C';
 const muscle=(n:string,d:string)=><Path key={n} accessibilityLabel={n} onPress={()=>onSelect(n)} d={d} fill={fill(n)} stroke="#83968A" strokeWidth="1.2"/>;
 return <Svg width={170} height={270} viewBox="0 0 160 270"><Circle cx="80" cy="25" r="17" fill="#34453C" stroke="#83968A"/><Path d="M70 43L69 53L49 61L32 99L22 145L31 149L47 109L57 88L58 136L49 178L52 239L45 258L62 260L69 239L75 186L80 161L85 186L91 239L98 260L115 258L108 239L111 178L102 136L103 88L113 109L129 149L138 145L128 99L111 61L91 53L90 43" fill="#223129" stroke="#83968A" strokeWidth="2"/>
 {back?<G>{muscle('Upper back','M59 64L80 59L101 64L96 104L80 117L64 104Z')}{muscle('Lower back','M65 108L80 119L95 108L99 136L80 145L61 136Z')}{muscle('Glutes','M61 138Q80 145 99 138L105 161Q92 172 81 160Q69 172 55 161Z')}{muscle('Hamstrings','M55 165L75 169L67 215L54 214ZM85 169L105 165L106 214L93 215Z')}{muscle('Calves','M55 219L67 220L64 242L55 241ZM93 220L105 219L105 241L96 242Z')}</G>:<G>{muscle('Shoulders','M49 64L60 61L57 81L42 91ZM100 61L111 64L118 91L103 81Z')}{muscle('Chest','M62 64L78 65L78 89L61 94L57 81ZM82 65L98 64L103 81L99 94L82 89Z')}{muscle('Biceps','M39 96L52 87L47 111L34 126ZM108 87L121 96L126 126L113 111Z')}{muscle('Core / Abs','M64 98L78 94L78 139L65 134ZM82 94L96 98L95 134L82 139Z')}{muscle('Quadriceps','M58 147L75 148L68 203L54 206L53 177ZM85 148L102 147L107 177L106 206L92 203Z')}</G>}</Svg>;
}
