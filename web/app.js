const $ = id => document.getElementById(id)
const fmt = d => new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})
const colors = ['#11865d','#57ba91','#f5b557','#7e91d7','#ea8768','#a0cc5c']
const paths = ['M3 10h18c-2 12-16 12-18 0M8 6V3m4 3V2m4 4V3M8 21h8',
'M5 19 19 5M8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
'M4 17Q0 6 12 5L21 3Q23 23 6 19M3 22 16 10',
'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7']
let data, percent=false, request=0
function overview(){
 const d=data, dates=Object.keys(d.daily)
 $('sub').textContent='Campus canteen  /  '+fmt(dates[0])+' – '+fmt(dates.at(-1))+' '+dates.at(-1).slice(0,4)
 const cards=[
 ['Total waste tracked',d.total.toFixed(1),'kg',(d.total/dates.length).toFixed(1)+' kg per day','#13835b','#def5e9'],
 ['Avg waste %',d.waste_pct.toFixed(1)+'%','',d.waste_ratio.toFixed(3)+' kg / prepared portion','#cb761a','#fff1d9'],
 ['Est. emissions avoided',d.avoided_co2e.toFixed(1),'kg CO₂e',d.saved+' portions saved (est.)','#5673ba','#eaf0ff'],
 ['Bin alert status',d.bin>=80?'Collect now':'Normal','',d.bin+'% full · Alert at 80%',d.bin>=80?'#bf4530':'#14795a',d.bin>=80?'#ffebe0':'#def5e9']]
 $('cards').innerHTML=cards.map(([title,value,unit,note,c,bg],i)=>`<article><svg style="background:${bg}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>${title}<b style="color:${i===3?c:''}">${value} <em>${unit}</em></b><small>${note}</small></article>`).join('')
 line(); donut()
}
function line(){
 const el=$('line'), w=el.clientWidth
 if(!w)return
 const v=Object.values(data.daily), dates=Object.keys(data.daily)
 const max=Math.max(4,Math.ceil(Math.max(...v)/4)*4), step=(w-68)/(v.length-1)
 const pts=v.map((n,i)=>[36+i*step,204-185*n/max])
 let path='M'+pts[0]
 pts.slice(1).forEach(([x,y],i)=>path+=' C'+[x-step*.55,pts[i][1],x-step*.45,y,x,y])
 const show=i=>$('point').textContent=fmt(dates[i])+' · '+v[i].toFixed(2)+' kg'
 show(v.length-1)
 el.innerHTML=`<svg width="100%" height="235" font-size="11" fill="#687972">
 <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#3cc98f" stop-opacity=".35"/><stop offset="1" stop-color="#3cc98f" stop-opacity=".03"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<g transform="translate(0 ${204-i*46.25})"><text y="4">${max*i/4}</text><path d="M30 0H${w-20}" stroke="#dae5df" stroke-dasharray="4 4"/></g>`).join('')}
 <path d="${path} V204 H36 Z" fill="url(#fade)"/><path d="${path}" fill="none" stroke="#108759" stroke-width="2.7"/>
 ${pts.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${v.length>14?2:4}" fill="white" stroke="#108759" stroke-width="2"/>${i%Math.ceil(v.length/Math.floor(w/65))?'':`<text x="${x}" y="228" text-anchor="middle">${fmt(dates[i])}</text>`}`).join('')}</svg>`
 el.onpointermove=e=>show(Math.max(0,Math.min(v.length-1,Math.round((e.clientX-el.getBoundingClientRect().left-36)/step))))
}
function donut(){
 const pairs=Object.entries(data.dishes).sort((a,b)=>b[1]-a[1])
 let offset=0
 const arcs=pairs.map(([dish,n],i)=>{
 const size=n*100/(data.total||1)
 const arc=`<circle cx="100" cy="100" r="80" fill="none" stroke="${colors[i]}" stroke-width="28" pathLength="100" stroke-dasharray="${Math.max(0,size-.5)} 100" stroke-dashoffset="${-offset}" transform="rotate(-90 100 100)"><title>${dish} · ${n.toFixed(2)} kg</title></circle>`
 offset+=size
 return arc}).join('')
 $('mix').innerHTML=`<svg viewBox="0 0 200 200">${arcs}<text text-anchor="middle" x="100" y="100" font-size="26" font-weight="700" fill="#192f29">${data.total.toFixed(1)}</text><text x="100" y="122" text-anchor="middle" font-size="14" fill="#64756f">Total kg</text></svg><div id="legend">${pairs.map(([dish,n],i)=>`<div class="legend"><div><i style="background:${colors[i]}"></i>${dish}</div><b>${percent?(100*n/(data.total||1)).toFixed(1)+'%':n.toFixed(1)+' kg'}</b></div>`).join('')}</div>`
}
function forecast(){
 $('date').textContent='Tomorrow, '+fmt(data.tomorrow)+' · Includes a 5% prep buffer'
 const max=Math.max(...data.plan.flatMap(p=>[p.prepared,p.predicted]))
 $('plan').innerHTML=data.plan.filter(p=>!$('slot').selectedIndex||p.slot===$('slot').value).map(p=>
 `<tr><td>${p.dish}</td><td>${p.slot}</td><td><div><div class="bar" style="width:${p.prepared*72/max}%"></div>${p.prepared}</div><div><div class="bar green" style="width:${p.predicted*72/max}%"></div>${p.predicted}</div></td><td><span>${p.recommended}</span></td><td>${p.expected_kg.toFixed(2)} kg</td></tr>`).join('')
}
function render(){
 const titles={overview:'Waste overview',forecast:'Demand forecast',logs:'Waste logs',workflow:'How CanteenWise works'}
 const page=Object.hasOwn(titles,location.hash.slice(1))?location.hash.slice(1):'overview'
 $('heading').textContent=titles[page]
 for(const id in titles)$(id).hidden=id!==page&&!(page==='overview'&&id==='forecast')
 $('days').hidden=$('sub').hidden=['forecast','workflow'].includes(page)
 document.querySelectorAll('#tabs a').forEach(a=>a.classList.toggle('active',a.hash==='#'+page))
 if(!data)return
 overview(); forecast()
 $('entries').innerHTML=data.logs.map(r=>`<tr><td>${r.date}</td><td>${r.dish_name}</td><td>${r.meal_slot}</td><td>${r.prepared_portions}</td><td>${r.served_portions}</td><td>${r.leftover_waste_kg} kg</td><td>${r.bin_fill_pct}%</td></tr>`).join('')
}
async function refresh(){
 const id=++request
 try{
 const res=await fetch('/api/dashboard?days='+$('days').value+'&exam='+Number($('exam').checked)+'&holiday='+Number($('holiday').checked))
 const result=await res.json()
 if(id===request){data=result;render()}
 }catch{ $('heading').textContent='Unable to refresh. Check the server and reload.' }
}
function menu(){
 $('dish').innerHTML=data.plan.filter(p=>p.slot===$('meal').value).map(p=>'<option>'+p.dish+'</option>').join('')
}
const modal=document.querySelector('dialog')
$('open').onclick=()=>{if(data){menu();$('error').textContent='';modal.showModal()}}
$('close').onclick=()=>modal.close()
$('meal').onchange=menu
$('units').onclick=()=>{percent=!percent;donut()}
$('slot').onchange=forecast
for(const id of ['days','exam','holiday'])$(id).onchange=refresh
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault()
 const form=e.target, body=Object.fromEntries(new FormData(form))
 for(const k in body)if(!['meal_slot','dish_name'].includes(k))body[k]=Number(body[k])
 e.submitter.disabled=true
 try{
 const res=await fetch('/api/log',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)throw Error((await res.json()).error)
 modal.close();form.reset();await refresh()
 }catch(err){$('error').textContent=err.message}
 finally{e.submitter.disabled=false}
}
window.onhashchange=()=>{render();window.scrollTo(0,0)}
window.onresize=()=>data&&line()
render();refresh()
setInterval(refresh,15000)

