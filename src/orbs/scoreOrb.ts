export function boundedScore(score:number){return Math.min(1000,Math.max(0,Math.floor(Number.isFinite(score)?score:0)));}
export function scoreTier(score:number,elite:'blue'|'green'='blue'){
 const value=boundedScore(score);
 if(value>=700)return {name:'ELITE',from:elite==='green'?'#159B65':'#2375E8',to:elite==='green'?'#6FE6B2':'#86BBFF',range:'700–1000'};
 if(value>=300)return {name:'MOMENTUM',from:'#E57918',to:'#FFC078',range:'300–699'};
 return {name:'FOUNDATION',from:'#E33645',to:'#FF8A91',range:'0–299'};
}
export const orbFilaments=Array.from({length:8},(_,j)=>{
 const points=Array.from({length:181},(_,k)=>{const t=k*Math.PI*2/180;const r=126+12*Math.sin(3*t+j*Math.PI/4);return `${150+r*Math.cos(t)},${150+r*Math.sin(t)}`;});
 return 'M'+points.join(' L')+' Z';
});
