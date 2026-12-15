// Standalone mode for static hosting. Use a fresh 60-day calendar for each visitor.
const masses = {'Masala Dosa':.19,Idli:.14,'Meals Thali':.42,'Fried Rice':.28,'Veg Puff':.09,Samosa:.10}
const dayKey = d => d.toISOString().slice(0,10)
const shift = (d,n) => dayKey(new Date(Date.parse(d)+86400000*n))
const today = new Date().toLocaleDateString('sv-SE')
const week = d => new Date(d).toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'})
const factor = (d,e,h)=>[.48,1.06,1,1.03,.99,.93,.72][new Date(d).getUTCDay()]*(e?.78:1)*(h?.30:1)
const fields=csv.trim().split('\n')[0].trim().split(',')
const rows=csv.trim().split('\n').slice(1).map((line,i)=>{
 const values=line.trim().split(',')
 const date=shift(today,Math.floor(i/6)-59)
 const r=Object.fromEntries(fields.map((k,j)=>[k,j<4?values[j]:Number(values[j])]))
 const scale=factor(date,0,0)/factor(r.date,0,0)
 r.prepared_portions=Math.round(r.prepared_portions*scale)
 r.served_portions=Math.round(r.served_portions*scale)
 r.leftover_waste_kg=Number((r.leftover_waste_kg*scale).toFixed(2))
 return {...r,date,day_of_week:week(date)}
})
const storageKey='canteenwise-demo-'+today
let extra=[]
try { extra=JSON.parse(sessionStorage.getItem(storageKey)||'[]') } catch {}
rows.push(...extra)
function calculate(days,exam,holiday){
 const tomorrow=shift(today,1)
 const daily=Object.fromEntries(Array.from({length:days},(_,i)=>[shift(today,i-days+1),0]))
 const dishes=Object.fromEntries(Object.keys(masses).map(d=>[d,0]))
 const logs=rows.filter(r=>r.date in daily)
 let total=0, made=0, sold=0, saved=0, avoided_co2e=0
 for(const r of logs){
  daily[r.date]+=r.leftover_waste_kg
  dishes[r.dish_name]+=r.leftover_waste_kg
  total+=r.leftover_waste_kg
  made+=r.prepared_portions
  sold+=r.served_portions
  const diff=Math.round(r.served_portions*.15)-r.prepared_portions+r.served_portions
  saved+=diff
  avoided_co2e+=diff*masses[r.dish_name]*2.5
 }
 const plan=Object.keys(masses).map(dish=>{
  const samples=rows.filter(r=>r.dish_name===dish&&r.date>=shift(today,-27))
  let prepared=0, base=0, waste=0, left=0
  for(const r of samples){
   if(r.date===today)prepared+=r.prepared_portions
   base+=r.served_portions/factor(r.date,r.is_exam_week,r.is_holiday)
   waste+=r.leftover_waste_kg
   left+=r.prepared_portions-r.served_portions
  }
  const predicted=Math.round(base/28*factor(tomorrow,exam,holiday))
  const recommended=Math.round(predicted*1.05)
  return {dish,slot:samples[0].meal_slot,prepared,predicted,recommended,
          expected_kg:(recommended-predicted)*(left?waste/left:masses[dish])}
 })
 return {daily,dishes,logs:logs.reverse(),plan,total,saved,avoided_co2e,tomorrow,
         waste_ratio:total/made,waste_pct:100*(made-sold)/made,bin:rows.at(-1).bin_fill_pct}
}
async function demoRequest(path,options){
 if(options){
  const batch=JSON.parse(options.body)
  if(batch.served_portions>batch.prepared_portions)return {ok:false,json:()=>({error:'Served portions cannot exceed prepared portions.'})}
  const r={date:today,day_of_week:week(today),is_exam_week:0,is_holiday:0,...batch}
  extra.push(r)
  rows.push(r)
  try{sessionStorage.setItem(storageKey,JSON.stringify(extra))}catch{}
  return {ok:true}
 }
 const q=new URLSearchParams(path.split('?')[1])
 return {ok:true,json:()=>calculate(+q.get('days'),+q.get('exam'),+q.get('holiday'))}
}
document.querySelector('[download]').onclick=e=>{
 const text=[fields.join(','),...rows.map(r=>fields.map(k=>r[k]).join(','))].join('\n')
 e.currentTarget.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}))
}

