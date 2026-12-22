import React from 'react';
import InteractiveStickman from './stickman/InteractiveStickman';

// Legacy values remain readable for existing accounts; all render as PQ Stickman.
export type CharacterStyle = 'pq_stickman';
export const CHARACTER_STYLE_OPTIONS: {key:CharacterStyle;name:string;description:string}[] = [
  {key:'pq_stickman',name:'PQ Stickman',description:'Your permanent animated character'},
];
export function characterStyleFrom(_value:unknown):CharacterStyle {return 'pq_stickman';}
export function stageFromProgress(percent:number) {return percent>=67?2:percent>=34?1:0;}

/** Rank follows verified exercises; the PQ stage changes the stickman's action. */
export default function CharacterArtwork({rankIndex,score=0,stageIndex,size=120,motion=true,person=0,onPress}: {rankIndex:number;styleChoice?:CharacterStyle;progressPercent?:number;score?:number;stageIndex?:number;size?:number;motion?:boolean;person?:number;onPress?:()=>void}) {
 const rank=Math.min(5,Math.max(0,Math.floor(Number.isFinite(rankIndex)?rankIndex:0)));
 const requestedStage=stageIndex??(score>=700?2:score>=300?1:0);
 const stage=Math.min(2,Math.max(0,Math.floor(Number.isFinite(requestedStage)?requestedStage:0)));
 return <InteractiveStickman rank={rank} person={person} enabled={motion} pose={stage===2?6:stage===1?3:1} size={size} onAction={onPress}/>;
}
