// Things on another page get an off-screen stand-in, so one script serves every page
const spare={};
const $=id=>document.getElementById(id)||(spare[id]??=document.createElement(["period","cat","preset"].includes(id)?"select":"input")),num=id=>Math.max(0,Number($(id).value)||0);
const money=n=>n.toLocaleString("en-US",{style:"currency",currency:"USD"});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const sum=a=>a.reduce((s,t)=>s+t.amount,0);
const line=(n,v,...w)=>`<div class="row"><span>${esc(n)}</span><span>${v}</span></div>`+(w.length?`<div class="bar">${w.map(x=>`<i style="width:${Math.max(0,x*100)}%"></i>`).join("")}</div>`:"");
const stat=(n,v)=>`<div><span class="mute">${n}</span><b>${v}</b></div>`;
const label=m=>new Date(m+"-15T12:00").toLocaleString("en-US",{month:"short",year:"numeric"});
let data=[];

const RULES=[["groceries",/grocer|market|aldi|kroger|jewel|costco|trader|whole foods/],["dining",/restaurant|dining|food|drink|cafe|coffee|starbucks|mcdonald|chipotle|doordash|grubhub|uber ?eats|pizza/],["gas",/\bgas\b|fuel|shell|exxon|speedway|chevron|\bbp\b/],["transportation",/uber|lyft|transit|metra|parking|toll/],["subscriptions",/netflix|spotify|hulu|disney|prime|subscription|apple\.com/],["utilities",/electric|comed|nicor|water|utilit|bills/],["phone",/verizon|t-mobile|at&t|phone/],["travel",/airline|hotel|airbnb|travel|delta|united air/],["medical",/pharmacy|cvs|walgreens|medical|health|dental/],["shopping",/amazon|target|walmart|shop|merchandise/]];
const NEEDS=/rent|mortgage|utilit|internet|phone|grocer|insurance|^gas$|transport|car payment|loan|medical/i;

function split(text){
  const d=text.split("\n")[0].includes("\t")?"\t":",",out=[[]];let cell="",q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"'&&!cell)q=true;
    else if(c===d){out.at(-1).push(cell.trim());cell=""}
    else if(c==="\n"){out.at(-1).push(cell.trim());cell="";out.push([])}
    else if(c!=="\r")cell+=c}
  out.at(-1).push(cell.trim());return out.filter(r=>r.some(Boolean));
}
function day(s){
  let m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s);if(m)return m[0];
  m=/^(\d\d?)\/(\d\d?)\/(\d{2}|\d{4})$/.exec(s);
  return m&&+m[1]<=12?`${m[3].length<4?"20":""}${m[3]}-${m[1].padStart(2,"0")}-${m[2].padStart(2,"0")}`:null;
}
const cash=s=>Number(String(s||"").replace(/[$,\s]/g,"").replace(/^\((.*)\)$/,"-$1"))||0;

function parse(text){
  const rows=split(text.replace(/^\uFEFF/,""));
  // Original six-column format from the Java program
  const own=rows.filter(r=>r.length>=6&&/^(income|expense)$/.test(r[4])&&day(r[3]));
  if(own.length)return own.map(r=>({date:day(r[3]),name:r[5],cat:r[5],type:r[4],amount:cash(r[2])}));
  const h=rows.findIndex(r=>r.some(c=>/date/i.test(c))&&r.some(c=>/amount|debit/i.test(c)));
  if(h<0)return[];
  const head=rows[h].map(c=>c.toLowerCase()),col=re=>head.findIndex(c=>re.test(c));
  const D=col(/date/),N=col(/desc|merchant|payee|name/),A=col(/amount/),Db=col(/debit/),Cr=col(/credit/),C=col(/category/),T=col(/^type|transaction type/);
  const body=rows.slice(h+1).filter(r=>day(r[D]||""));
  // Some banks export purchases as negative numbers, others as positive
  const sign=Db<0&&body.filter(r=>cash(r[A])<0).length>body.length/2?-1:1;
  return body.flatMap(r=>{
    const name=r[N]||"Unknown",amount=Db>=0?Math.abs(cash(r[Db]))-Math.abs(cash(r[Cr])):sign*cash(r[A]);
    if(!amount||(amount<0&&/payment|autopay|thank you/i.test(name+" "+(r[T]||""))))return[];
    const hit=RULES.find(x=>x[1].test((name+" "+(r[C]||"")).toLowerCase()));
    return[{date:day(r[D]),name,amount,type:"expense",cat:hit?hit[0]:(r[C]||"other").toLowerCase()}];
  });
}

function draw(){
  const months=[...new Set(data.map(t=>t.date.slice(0,7)))].sort(),p=$("period").value;
  const hasIncome=data.some(t=>t.type==="income"),pay=hasIncome?0:num("pay");
  $("payBox").hidden=hasIncome;
  const view=data.filter(t=>!p||t.date.startsWith(p)),out=view.filter(t=>t.type==="expense");
  const n=p?1:months.length,income=sum(view.filter(t=>t.type==="income"))+pay*n,spent=sum(out),left=income-spent,known=income>0;
  $("stats").innerHTML=stat("Income",known?money(income):"Add your pay")+stat("Spending",money(spent))+stat("Left over",known?money(left):"–")+stat("Savings rate",known?(left/income*100).toFixed(1)+"%":"–");
  const by=months.map(m=>sum(data.filter(t=>t.type==="expense"&&t.date.startsWith(m)))),top=Math.max(...by,1);
  $("months").innerHTML=months.map((m,i)=>line(label(m),money(by[i]),by[i]/top)).join("");
  const cats={};out.forEach(t=>cats[t.cat]=(cats[t.cat]||0)+t.amount);
  const sorted=Object.entries(cats).sort((a,b)=>b[1]-a[1]);
  $("cats").innerHTML=sorted.map(([c,v])=>line(c,money(v)+(known?` <small>${(v/income*100).toFixed(1)}% of income</small>`:""),v/spent)).join("");

  const avg=sum(data.filter(t=>t.type==="expense"))/months.length;
  $("fund").innerHTML=line("Average month of spending",money(avg))+line("3 months",money(avg*3))+line("6 months",money(avg*6));
  const needs=sum(out.filter(t=>NEEDS.test(t.cat)));
  $("rule").innerHTML=known?[["Needs",needs,50],["Wants",spent-needs,30],["Savings",left,20]].map(([k,v,g])=>line(`${k} (guide ${g}%)`,(v/income*100).toFixed(0)+"%",v/income)).join(""):"<p>Add your monthly pay to see this.</p>";
  const seen={};data.filter(t=>t.type==="expense"&&t.amount>0).forEach(t=>(seen[t.name+"|"+t.amount.toFixed(2)]??=new Set).add(t.date.slice(0,7)));
  const rep=Object.entries(seen).filter(x=>x[1].size>=3).map(([k])=>[k.slice(0,k.lastIndexOf("|")),+k.slice(k.lastIndexOf("|")+1)]).sort((a,b)=>b[1]-a[1]);
  $("repeat").innerHTML=rep.length?rep.map(([k,v])=>line(k,money(v))).join(""):"<p>None found.</p>";
  list();goal();
}
function list(){
  const q=$("q").value.toLowerCase(),c=$("cat").value,p=$("period").value;
  const hit=data.filter(t=>(!p||t.date.startsWith(p))&&(!c||t.cat===c)&&t.name.toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date));
  $("shown").textContent=`${hit.length} transactions for the period chosen on Overview. Spending ${money(sum(hit.filter(t=>t.type==="expense")))}.`+(hit.length>200?" Showing the newest 200.":"");
  $("rows").innerHTML=hit.slice(0,200).map(t=>`<tr><td>${t.date}</td><td>${esc(t.name)}</td><td>${esc(t.cat)}</td><td>${t.type==="income"?"+":""}${money(t.amount)}</td></tr>`).join("");
}
function goal(){
  const need=num("goal")-num("have"),add=num("add");
  $("goalOut").textContent=need<=0?"You’ve reached this goal.":add?`Saving ${money(add)} a month (set on Invest), you’d get there in ${Math.ceil(need/add)} months, before any interest.`:"Enter a monthly amount on the Invest tab.";
}
function invest(){
  const years=Math.min(60,Math.max(1,Math.round(num("years")))),r=Math.pow(1+num("rate")/100,1/12)-1;
  let bal=num("start"),put=bal,add=num("add");const rows=[];
  for(let y=1;y<=years;y++){
    for(let m=0;m<12;m++){bal=bal*(1+r)+add;put+=add}
    bal+=num("extra");put+=num("extra");add*=1+num("raise")/100;rows.push([y,bal,put]);
  }
  $("result").innerHTML=stat("Final value",money(bal))+stat("You put in",money(put))+stat("Growth",money(bal-put))+stat("In today’s dollars",money(bal/Math.pow(1+num("infl")/100,years)));
  $("growth").innerHTML=rows.map(([y,b,p])=>line("Year "+y,money(b),p/(bal||1),(b-p)/(bal||1))).join("");
  goal();
}
function use(list,msg){
  data=list;
  const months=[...new Set(data.map(t=>t.date.slice(0,7)))].sort().reverse();
  $("period").replaceChildren(new Option("All months",""),...months.map(m=>new Option(label(m),m)));
  $("cat").replaceChildren(new Option("All categories",""),...[...new Set(data.map(t=>t.cat))].sort().map(c=>new Option(c,c)));
  const net=data.reduce((s,t)=>s+(t.type==="income"?t.amount:-t.amount),0);
  $("add").value=Math.max(0,Math.round(net/months.length));
  $("status").textContent=msg;draw();invest();
}
$("file").onchange=async e=>{
  try{
    const sets=await Promise.all([...e.target.files].map(async f=>parse(await f.text()))),all=sets.flat();
    if(all.length)use(all,`Imported ${all.length} transactions from ${sets.length} file(s). They stay on this device.`+(sets.some(s=>!s.length)?" One or more files couldn’t be read.":""));
    else $("status").textContent="No transactions found. Use a CSV with date, description and amount columns.";
    if(all.length){delete saved.add;delete saved.period;saved.data=all;saved.msg=$("status").textContent;save()}
  }catch{$("status").textContent="That file couldn’t be read. Try exporting it again as CSV."}
};
$("period").onchange=$("pay").oninput=draw;
$("q").oninput=$("cat").onchange=list;
$("goal").oninput=$("have").oninput=goal;
["start","add","raise","extra","rate","years","infl"].forEach(i=>$(i).oninput=invest);
$("preset").onchange=()=>{if($("preset").value){$("rate").value=$("preset").value;invest()}};
$("rate").addEventListener("input",()=>$("preset").value="");

// Keep imports and settings while moving between pages (cleared when the tab closes)
const FIELDS=["period","pay","start","add","raise","extra","preset","rate","years","infl","goal","have"];
let saved={};
try{saved=JSON.parse(sessionStorage.getItem("leftover"))||{}}catch{}
function save(){
  for(const id of FIELDS){const e=document.getElementById(id);if(e)saved[id]=e.value}
  try{sessionStorage.setItem("leftover",JSON.stringify(saved))}catch{}
}
document.addEventListener("input",save);
document.addEventListener("change",save);
if(saved.data)use(saved.data,saved.msg);
else use(parse(SAMPLE),"Showing a made-up year of sample data. Import your own file to replace it.");
for(const id of FIELDS)if(saved[id]!=null)$(id).value=saved[id];
draw();invest();
