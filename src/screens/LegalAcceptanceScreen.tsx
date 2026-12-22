import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, Linking, Pressable, Text, View} from 'react-native';
import {typography, useFitnessTheme} from '../themes';

/** Accepts only the exact two currently published documents in a server transaction. */
export function LegalAcceptanceScreen({client,onAccepted}:{client:any;onAccepted?:()=>void}) {
  const {theme:c}=useFitnessTheme();
  const [documents,setDocuments]=useState<any[]>([]),[history,setHistory]=useState<any[]>([]);
  const [checked,setChecked]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState('');
  const load=useCallback(async()=>{
    setBusy(true);setError('');
    try {
      const [docs,acceptances]=await Promise.all([
        client.from('legal_document_versions').select('*').eq('is_active',true).order('published_at',{ascending:false}),
        client.from('user_legal_acceptances').select('id,document_type,document_version,accepted_at').order('accepted_at',{ascending:false}),
      ]);
      if(docs.error||acceptances.error)throw docs.error||acceptances.error;
      setDocuments(docs.data||[]);setHistory(acceptances.data||[]);
    }catch(e:any){setError(e.message||'Could not load the legal documents.');}finally{setBusy(false);}
  },[client]);
  useEffect(()=>{void load()},[load]);
  const terms=documents.find(d=>d.document_type==='member_terms'),privacy=documents.find(d=>d.document_type==='privacy_notice');
  const text={color:c.muted,fontFamily:typography.body,fontSize:14,lineHeight:22};
  const card={backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:20,padding:20,marginBottom:12};
  async function accept(){
    if(!checked||!terms||!privacy)return;
    setBusy(true);setError('');
    try{const r=await client.rpc('accept_member_legal_documents',{p_terms_id:terms.id,p_privacy_id:privacy.id});if(r.error)throw r.error;setChecked(false);await load();onAccepted?.();}
    catch(e:any){setError(e.message||'Acceptance was not saved. Please try again.');}finally{setBusy(false);}
  }
  return <View>
    <View style={card}><Text style={{color:c.text,fontFamily:typography.title,fontSize:26,marginBottom:12}}>Almost there!</Text><Text style={text}>Read your terms and privacy information before continuing. Device permissions are requested separately when you use those features.</Text></View>
    {busy&&<ActivityIndicator color={c.accent}/>}
    {error?<Text accessibilityRole="alert" style={[text,{color:c.danger,marginBottom:12}]}>{error}</Text>:null}
    {documents.map(d=><Pressable key={d.id} accessibilityRole="link" style={card} onPress={()=>{void Linking.openURL(d.document_url).catch(()=>setError('The document could not be opened.'));}}><Text style={{color:c.text,fontFamily:typography.label,fontSize:16}}>{d.document_type==='member_terms'?'Member Terms & Conditions':'Privacy Notice'} ↗</Text><Text style={text}>Version {d.version} · Effective {d.effective_date}</Text></Pressable>)}
    {!busy&&(!terms||!privacy)&&<View style={card}><Text style={text}>Approved Terms & Conditions and a Privacy Notice have not both been published yet. Acceptance is unavailable until both documents are ready.</Text></View>}
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked,disabled:busy||!terms||!privacy}} disabled={busy||!terms||!privacy} onPress={()=>setChecked(!checked)} style={[card,{flexDirection:'row',gap:12}]}><Text style={{color:c.accent,fontSize:22}}>{checked?'☑':'☐'}</Text><Text style={[text,{flex:1,color:c.text}]}>I have read and agree to the PQ FIT Member Terms & Conditions. I acknowledge that I have been provided access to the Privacy Notice.</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={busy||!checked||!terms||!privacy} onPress={()=>void accept()} style={{backgroundColor:c.accent,padding:16,borderRadius:14,opacity:busy||!checked||!terms||!privacy?0.45:1}}><Text style={{textAlign:'center',color:c.ink,fontFamily:typography.label}}>I Agree & Continue</Text></Pressable>
    <View style={[card,{marginTop:18}]}><Text style={{color:c.text,fontFamily:typography.title,fontSize:18}}>Your acceptance history</Text>{history.length?history.map(a=><Text key={a.id} style={[text,{marginTop:10}]}>{a.document_type==='member_terms'?'Terms':'Privacy Notice'} · v{a.document_version}{'\n'}{new Date(a.accepted_at).toLocaleString()}</Text>):<Text style={text}>No acceptance recorded.</Text>}</View>
  </View>;
}
