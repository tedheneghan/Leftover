// Extra features: money score, what-if, card payoff, quiz and light/dark button
const here=id=>document.getElementById(id);
const root=document.documentElement;
try{const t=localStorage.getItem("leftover-theme");if(t)root.dataset.theme=t}catch{}
const themeBtn=document.createElement("button");
themeBtn.id="theme";themeBtn.textContent="Light / dark";
themeBtn.onclick=()=>{
  const dark=root.dataset.theme?root.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme=dark?"light":"dark";
  try{localStorage.setItem("leftover-theme",root.dataset.theme)}catch{}
};
document.querySelector("header").prepend(themeBtn);

function payoff(balance,apr,payment){
  let months=0,interest=0;
  while(balance>0.005&&months<1200){
    const i=balance*apr/1200;
    if(payment<=i)return null;
    interest+=i;balance+=i-payment;months++;
  }
  return balance>0.005?null:{months,interest};
}

function extras(){
  if(!here("score"))return;
  const count=new Set(data.map(t=>t.date.slice(0,7))).size||1;
  const out=data.filter(t=>t.type==="expense");
  const earned=sum(data.filter(t=>t.type==="income"));
  const income=earned?earned/count:num("pay"),spent=sum(out)/count;

  if(income>0){
    const needs=sum(out.filter(t=>NEEDS.test(t.cat)))/count,wants=spent-needs,rate=(income-spent)/income;
    const cap=x=>Math.min(1,Math.max(0,x));
    here("score").textContent=Math.round(60*cap(rate/.2)+20*cap(1-(needs/income-.5)*4)+20*cap(1-(wants/income-.3)*4))+" / 100";
    here("tip").textContent=rate<.2?"Tip: try to save at least 20% of your income.":wants/income>.3?"Tip: wants are above 30% of income.":"Nice work. Your saving is on track.";
  }else{here("score").textContent="–";here("tip").textContent="Add your monthly pay to see your score."}

  const cats={};out.forEach(t=>cats[t.cat]=(cats[t.cat]||0)+t.amount/count);
  const pick=here("cutCat"),old=pick.value;
  pick.replaceChildren(...Object.keys(cats).sort().map(c=>new Option(c,c)));
  if(old in cats)pick.value=old;else if("dining" in cats)pick.value="dining";
  const pct=Math.min(100,num("cut")),m=(cats[pick.value]||0)*pct/100,r=Math.pow(1.042,1/12)-1;
  here("cutOut").textContent=`Cutting ${pick.value} by ${pct}% saves ${money(m)} a month and ${money(m*12)} a year. In a 4.2% savings account, that’s about ${money(m*(Math.pow(1+r,120)-1)/r)} after 10 years.`;

  const b=num("owed"),apr=num("apr"),p=num("payment"),a=payoff(b,apr,p),c=payoff(b,apr,p+50);
  here("payOut").textContent=!b?"Enter a balance.":!a?"That payment is too small to ever pay off the balance.":`Paid off in ${a.months} months with ${money(a.interest)} of interest. Paying $50 more each month: ${c.months} months and ${money(c.interest)}.`;
}

// The first answer in each list is the correct one
const QUIZ=[
  ["What does APY tell you?",["What you earn in a year, with compounding","A monthly bank fee","Your credit score"],"APY includes interest earned on interest."],
  ["What happens if you only pay a small amount on a credit card?",["You pay more interest over time","The interest stops","Your balance is forgiven"],"Interest keeps building on what you still owe."],
  ["In the 50/30/20 rule, what is the 20 for?",["Savings","Wants","Needs"],"50 is needs, 30 is wants and 20 is savings."],
  ["You make a bracelet for $2.50 and sell it for $8. What is that $5.50 difference called?",["Profit per item, before other costs","Revenue","Startup cost"],"Price minus the cost of making one item."],
  ["Why can a $45 fee on a two-week $300 loan be very expensive?",["As a yearly rate it is close to 400%","It lowers your pay","It is charged every hour"],"APR puts every loan on the same yearly scale so you can compare."],
  ["What is an emergency fund for?",["Surprise costs like a car repair","Holiday shopping","Concert tickets"],"A common goal is 3 to 6 months of expenses."]
];
if(here("quiz"))QUIZ.forEach(([q,opts,why],i)=>{
  const box=document.createElement("div"),title=document.createElement("p"),note=document.createElement("p");
  title.textContent=q;box.append(title);
  opts.map((_,k)=>opts[(k+i)%3]).forEach(o=>{
    const b=document.createElement("button");b.textContent=o;
    b.onclick=()=>note.textContent=(o===opts[0]?"Correct. ":"Not quite. ")+why;
    box.append(b);
  });
  box.append(note);here("quiz").append(box);
});

const MORE=["cutCat","cut","owed","apr","payment"];
FIELDS.push(...MORE);
extras();
for(const id of MORE)if(saved[id]!=null&&here(id))here(id).value=saved[id];
extras();
const baseDraw=draw;
draw=()=>{baseDraw();extras()};
document.addEventListener("input",extras);
document.addEventListener("change",extras);

// Remember a page's inputs on this device and recalculate when they change
function keep(key,ids,run){
  let old={};
  try{old=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const go=()=>{
    run();
    try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(ids.map(id=>[id,$(id).value]))))}catch{}
  };
  ids.forEach(id=>{if(old[id]!=null)$(id).value=old[id];$(id).addEventListener("input",go)});
  go();
}

// On phones, slide the menu so the current page is visible
const menu=document.querySelector("nav"),active=menu.querySelector("[aria-current]");
if(active)menu.scrollLeft+=active.getBoundingClientRect().left-menu.getBoundingClientRect().left-16;
