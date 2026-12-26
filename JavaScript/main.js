const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const PAGE=document.body.dataset.page||location.pathname.split('/').pop().replace('.html','');
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('sg_'+k))??d}catch{return d}};
const set=(k,v)=>localStorage.setItem('sg_'+k,JSON.stringify(v));
const hasVal=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
let profile=get('profile',{}), saved=get('saved',[]), apps=get('apps',{}), docs=get('docs',{}), user=get('user',null);
const PROFILE_FIELDS=['name','email','phone','college','course','stream','level','year','state','category','income','marks'];
const APP_STATUSES=['Planning','In progress','Submitted','Under review','Selected','Not selected'];
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
const parseDue=d=>new Date(d+'T23:59:59');
const days=d=>Math.ceil((parseDue(d)-new Date())/86400000);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';document.body.append(t)}t.textContent=msg;t.style.opacity=1;clearTimeout(window.__toastTimer);window.__toastTimer=setTimeout(()=>t.style.opacity=0,2400)}
function applyPreferences(){let compact=Boolean(get('compact',false));document.body.classList.toggle('compact',compact);let dark=get('theme','light')==='dark';document.body.classList.toggle('dark',dark);let theme=$('#theme-toggle');if(theme){theme.textContent=dark?'☾':'☼';theme.title=dark?'Switch to light mode':'Switch to dark mode'}}
function profileCompletion(){let filled=PROFILE_FIELDS.filter(k=>hasVal(profile[k])).length;return Math.round(filled/PROFILE_FIELDS.length*100)}
function hasAnyEligibilityProfile(){return ['level','income','marks','state','stream','category'].some(k=>hasVal(profile[k]))}
function evalEligibility(s){
  let p=profile;
  let criteria=[
    ['Study level',s.level||'Not specified',!s.level?true:!hasVal(p.level)?null:p.level===s.level],
    ['Family income',s.income?`Up to ${money(s.income)}`:'Not specified',!s.income?true:!hasVal(p.income)?null:Number(p.income)<=s.income],
    ['Academic marks',s.marks?`${s.marks}% minimum`:'Not specified',!s.marks?true:!hasVal(p.marks)?null:Number(p.marks)>=s.marks],
    ['Domicile',s.state||'No state restriction',!s.state?true:!hasVal(p.state)?null:p.state===s.state]
  ];
  if(s.stream==='Engineering'){
    criteria.push(['Study stream','Engineering / B.Tech / CS',!hasVal(p.stream)?null:/engineering|b\.?tech|computer/i.test(p.stream)]);
  }
  if(s.category&&s.category!=='All'){
    let allowed=s.category.split('/').map(x=>x.trim().toLowerCase());
    criteria.push(['Category',s.category,!hasVal(p.category)?null:allowed.includes(String(p.category).trim().toLowerCase())]);
  }
  let pass=criteria.filter(c=>c[2]===true).length;
  let fail=criteria.filter(c=>c[2]===false).length;
  let unknown=criteria.filter(c=>c[2]===null).length;
  let status=fail>0?'mismatch':unknown>0?'unknown':'match';
  return {criteria,pass,fail,unknown,status};
}
function eligible(s){return hasAnyEligibilityProfile()&&evalEligibility(s).fail===0}
function saveButtonContent(id,full){let isSaved=saved.includes(id);return full?(isSaved?'♥ Saved':'♡ Save'):(isSaved?'♥':'♡')}
function scholarshipCard(s){
  let sid=esc(s.id), hrefId=encodeURIComponent(s.id);
  let res=evalEligibility(s);
  let badgeClass=!hasAnyEligibilityProfile()?'amber':res.status==='match'?'green':res.status==='unknown'?'blue':'amber';
  let badgeText=!hasAnyEligibilityProfile()?'Complete profile':res.status==='match'?'Potential match':res.status==='unknown'?'More info needed':'Review criteria';
  return `<article class="scholarship-card"><div class="scholarship-top"><div style="display:flex;gap:11px"><div class="scheme-logo">${esc(s.by[0])}</div><div><h3>${esc(s.name)}</h3><div class="org">${esc(s.by)} · ${esc(s.type)}</div></div></div><button class="icon-btn save-btn" data-save="${sid}" title="Save scholarship">${saveButtonContent(s.id,false)}</button></div><div><div class="amount">${money(s.amount)}<small>Illustrative award amount</small></div></div><div class="card-meta"><span>◷ Deadline: ${esc(s.due)}</span><span>▣ ${esc(s.level)}</span><span>⌁ ${esc(s.basis)}</span></div><div class="row"><span class="status ${badgeClass}">${badgeText}</span><span class="status blue">${Math.max(days(s.due),0)} days left</span></div><div class="card-actions"><a class="btn soft" href="scholarship-details.html?id=${hrefId}">View details</a><a class="btn primary" href="eligibility.html?id=${hrefId}">Check eligibility</a></div></article>`;
}
function pageHead(title,desc,action=''){return `<div class="page-heading"><div><div class="eyebrow">Student workspace</div><h1>${title}</h1><p>${desc}</p></div>${action}</div>`}
function stat(label,value,sub,icon,cl=''){return `<div class="stat-card"><div><label>${label}</label><strong>${value}</strong><small>${sub}</small></div><div class="stat-icon ${cl}">${icon}</div></div>`}
function setPage(html){$('#page-content').innerHTML=html;wireCommon()}
function renderDashboard(){
  let matched=S.filter(eligible), pending=DOCS.filter(d=>!docs[d.id]).length, tracked=Object.keys(apps).length;
  let completion=profileCompletion();
  let featured=matched.length?matched.slice(0,2):S.slice(0,2);
  let firstName=(profile.name||'').trim().split(/\s+/)[0];
  let matchSub=hasAnyEligibilityProfile()?'Based on your profile':'Complete profile to match';
  setPage(pageHead('Welcome back'+(firstName?', '+esc(firstName):''),'Here is an overview of your scholarship activity.','<a class="btn primary" href="scholarships.html">＋ Explore scholarships</a>')+
  `<div class="grid grid-4">${stat('Potential matches',matched.length,matchSub,'⌕')}${stat('Saved scholarships',saved.length,'Opportunities bookmarked','♡','green')}${stat('Applications tracked',tracked,'Across your workspace','▤','purple')}${stat('Documents pending',pending,'Checklist items remaining','▧','amber')}</div>
  <div class="grid grid-2" style="margin-top:18px"><section class="panel"><div class="panel-head"><div><h2>Scholarship discovery</h2><p>Explore opportunities across categories</p></div><a class="btn small" href="scholarships.html">View all ↗</a></div><div class="grid grid-3"><a class="info-item" href="scholarships.html?type=Government"><b>Government</b><small>Central and state schemes</small></a><a class="info-item" href="scholarships.html?type=Private"><b>Private</b><small>Foundations and trusts</small></a><a class="info-item" href="scholarships.html?type=International"><b>International</b><small>Global opportunities</small></a></div><div style="margin-top:18px"><div class="row" style="justify-content:space-between"><b class="tiny">Profile completion</b><b class="tiny">${completion}%</b></div><div class="progress" style="margin:9px 0"><span style="width:${completion}%"></span></div><a class="btn soft small" href="profile.html">${completion===100?'Review student profile':'Complete student profile'}</a></div></section>
  <section class="panel"><div class="panel-head"><div><h2>Quick actions</h2><p>Continue where you left off</p></div></div><div class="grid"><a class="check-row" href="eligibility.html">✓ <span><b>Check eligibility</b><small>Review scholarship requirements</small></span><span style="margin-left:auto">→</span></a><a class="check-row" href="ai-assistant.html">✦ <span><b>Ask AI Assistant</b><small>Get help understanding the process</small></span><span style="margin-left:auto">→</span></a><a class="check-row" href="documents.html">▧ <span><b>Prepare documents</b><small>Review your document checklist</small></span><span style="margin-left:auto">→</span></a></div></section></div>
  <section class="panel" style="margin-top:18px"><div class="panel-head"><div><h2>${matched.length?'Recommended opportunities':'Sample opportunities'}</h2><p>Sample records for preview. Verify details with official providers.</p></div><a class="btn small" href="matched.html">See all matches ↗</a></div><div class="scholarship-grid">${featured.map(scholarshipCard).join('')}</div></section>`);
  if(get('notifications',false)){
    let soon=S.filter(s=>(saved.includes(s.id)||apps[s.id])&&days(s.due)>=0&&days(s.due)<=45);
    if(soon.length)toast(`Reminder: ${soon.length} saved/tracked scholarship deadline${soon.length>1?'s':''} within 45 days.`);
  }
}
function renderScholarships(){
  let params=new URLSearchParams(location.search);
  let initialType=params.get('type')||'';
  setPage(pageHead('Scholarship Discovery','Search and filter opportunities by your preferences.')+`<div class="filters"><div class="field"><label>Search scholarship</label><input id="search" placeholder="Search by name or provider"></div><div class="field"><label>Provider type</label><select id="type"><option value="">All types</option><option>Government</option><option>Private</option><option>International</option></select></div><div class="field"><label>Study level</label><select id="level"><option value="">All levels</option><option>Undergraduate</option><option>Postgraduate</option></select></div><div class="field"><label>Sort by</label><select id="sort"><option value="deadline">Upcoming deadline</option><option value="amount">Award amount</option></select></div><button class="btn primary" id="filter-btn" style="align-self:end">Apply filters</button></div><div class="row" style="justify-content:space-between;margin:0 0 12px"><span class="muted tiny" id="result-count"></span><span class="tiny muted">Demo scholarship data · not official listings</span></div><div class="scholarship-grid" id="scholarship-list"></div>`);
  if(['Government','Private','International'].includes(initialType))$('#type').value=initialType;
  const run=()=>{
    let q=$('#search').value.toLowerCase(),type=$('#type').value,level=$('#level').value,sort=$('#sort').value;
    let list=S.filter(s=>(!q||(s.name+s.by).toLowerCase().includes(q))&&(!type||s.type===type)&&(!level||s.level===level));
    list.sort((a,b)=>sort==='amount'?b.amount-a.amount:parseDue(a.due)-parseDue(b.due));
    $('#result-count').textContent=`Showing ${list.length} opportunities`;
    $('#scholarship-list').innerHTML=list.map(scholarshipCard).join('')||'<div class="panel empty">No results found. Try changing your filters.</div>';
    wireSaves();
  };
  $('#filter-btn').onclick=run;$('#search').oninput=run;$('#type').onchange=run;$('#level').onchange=run;$('#sort').onchange=run;run();
}
function renderMatched(){
  let hasProfile=hasAnyEligibilityProfile();
  let list=S.filter(eligible);
  setPage(pageHead('Relevant Opportunities','A starting shortlist based on the information in your student profile.')+`<div class="notice">These are possible matches based on sample criteria only. A match is not confirmation of eligibility or selection. Check the official scheme guidelines.</div><div class="row" style="justify-content:space-between;margin:18px 0 12px"><b>${list.length} potential match${list.length===1?'':'es'}</b><a class="btn small" href="profile.html">Update profile</a></div><div class="scholarship-grid">${!hasProfile?'<div class="panel empty"><b>Complete your profile to see matches</b>Add your study level, income, marks, state, stream or category in Student Profile.<br><a class="btn primary" href="profile.html" style="margin-top:13px">Go to Student Profile</a></div>':list.map(scholarshipCard).join('')||'<div class="panel empty"><b>No potential matches found</b>Try updating your profile or browse all scholarships.<br><a class="btn primary" href="scholarships.html" style="margin-top:13px">Browse scholarships</a></div>'}</div>`);
}
function renderEligibility(){
  let s=S.find(x=>x.id===new URLSearchParams(location.search).get('id'))||S[0];
  setPage(pageHead('Eligibility Checker','Review the basic criteria for a sample scholarship.')+`<div class="detail-grid"><section class="panel"><div class="panel-head"><div><h2>Select a scholarship</h2><p>Choose an opportunity to review its listed criteria.</p></div></div><div class="field"><label>Scholarship</label><select id="elig-pick">${S.map(x=>`<option value="${esc(x.id)}" ${s.id===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div><div id="elig-result" style="margin-top:20px"></div></section><aside class="panel"><h2>Your student profile</h2><p class="muted tiny" style="margin:7px 0 14px">Eligibility checks are more useful when your profile is complete.</p><div class="info-list"><div class="info-item"><small>Study level</small><b>${esc(profile.level||'Not added')}</b></div><div class="info-item"><small>State</small><b>${esc(profile.state||'Not added')}</b></div><div class="info-item"><small>Annual family income</small><b>${hasVal(profile.income)?money(profile.income):'Not added'}</b></div><div class="info-item"><small>Marks</small><b>${hasVal(profile.marks)?esc(profile.marks)+'%':'Not added'}</b></div><div class="info-item"><small>Stream</small><b>${esc(profile.stream||'Not added')}</b></div><div class="info-item"><small>Category</small><b>${esc(profile.category||'Not added')}</b></div></div><a class="btn primary full" href="profile.html" style="margin-top:15px">Update profile</a></aside></div>`);
  const show=()=>{
    let x=S.find(z=>z.id===$('#elig-pick').value);
    let {criteria,status}=evalEligibility(x);
    let label=status==='match'?'Criteria appear to match':status==='unknown'?'More information needed':'Criteria may not match';
    let badge=status==='match'?'green':status==='unknown'?'amber':'red';
    $('#elig-result').innerHTML=`<div class="row" style="justify-content:space-between"><h2>${esc(x.name)}</h2><span class="status ${badge}">${label}</span></div><p class="muted tiny">Basic profile comparison only — read the official notification before applying.</p>${criteria.map(c=>`<div class="check-row"><span class="status ${c[2]===true?'green':c[2]===false?'red':'amber'}">${c[2]===true?'✓':c[2]===false?'!':'?'}</span><span><b>${esc(c[0])}</b><small>${esc(c[1])}</small></span></div>`).join('')}<div class="notice" style="margin-top:15px">This tool cannot confirm eligibility. Other rules, documents and verification may apply.</div>`;
  };
  $('#elig-pick').onchange=show;show();
}
function renderDetails(){
  let s=S.find(x=>x.id===new URLSearchParams(location.search).get('id'))||S[0];
  let hrefId=encodeURIComponent(s.id);
  setPage(pageHead('Scholarship Overview','Review the opportunity and note what you may need before applying.')+`<div class="detail-hero"><div class="scheme-logo" style="width:48px;height:48px">${esc(s.by[0])}</div><div style="flex:1"><span class="status blue">${esc(s.type)}</span><h2 style="margin-top:7px">${esc(s.name)}</h2><div class="muted tiny">${esc(s.by)} · ${esc(s.level)}</div></div><button class="btn" data-save="${esc(s.id)}" data-save-label="full">${saveButtonContent(s.id,true)}</button></div><div class="detail-grid" style="margin-top:17px"><div class="grid"><section class="panel"><h2>Scholarship overview</h2><p class="muted tiny" style="margin:9px 0 16px">${esc(s.description)}</p><div class="info-list"><div class="info-item"><small>Illustrative award amount</small><b>${money(s.amount)}</b></div><div class="info-item"><small>Application deadline (sample)</small><b>${esc(s.due)}</b></div><div class="info-item"><small>Scholarship basis</small><b>${esc(s.basis)}</b></div><div class="info-item"><small>Study stream</small><b>${esc(s.stream)}</b></div></div></section><section class="panel"><h2>Basic eligibility criteria</h2><div class="check-row">Study level <b style="margin-left:auto">${esc(s.level)}</b></div><div class="check-row">Family income <b style="margin-left:auto">${s.income?`Up to ${money(s.income)}`:'Not specified'}</b></div><div class="check-row">Minimum marks <b style="margin-left:auto">${s.marks?esc(s.marks)+'%':'Not specified'}</b></div><div class="check-row">Category <b style="margin-left:auto">${esc(s.category||'All')}</b></div><div class="check-row">Domicile <b style="margin-left:auto">${esc(s.state||'No state restriction listed')}</b></div></section></div><aside class="grid"><section class="panel"><h2>Next steps</h2><p class="muted tiny">Use these actions to organise your research.</p><a class="btn primary full" href="eligibility.html?id=${hrefId}" style="margin-top:12px">Check eligibility</a><a class="btn full" href="applications.html?id=${hrefId}" style="margin-top:8px">Track an application</a></section><section class="panel"><h2>Documents to prepare</h2>${s.docs.map(id=>{let d=DOCS.find(x=>x.id===id);return `<div class="check-row"><span>▧</span>${esc(d?.name||id)}</div>`}).join('')}</section></aside></div><div class="notice" style="margin-top:17px">Important: this is demonstration content. Verify the scheme name, award amount, deadline and eligibility on the official provider website. Do not submit personal documents through this demo.</div>`);
}
function renderSaved(){
  let list=S.filter(s=>saved.includes(s.id));
  setPage(pageHead('Saved Scholarships','Keep track of the opportunities you want to revisit.')+`<div class="scholarship-grid">${list.map(scholarshipCard).join('')||'<div class="panel empty"><b>No saved scholarships yet</b>Use the bookmark icon on any scholarship card to save it here.<br><a class="btn primary" href="scholarships.html" style="margin-top:13px">Browse scholarships</a></div>'}</div>`);
}
function renderApplications(){
  let keys=Object.keys(apps);
  let preId=new URLSearchParams(location.search).get('id')||'';
  setPage(pageHead('Application Tracker','Record and follow the status of your scholarship applications.')+`<section class="panel"><div class="panel-head"><div><h2>Track an opportunity</h2><p>Add or update an application in your personal tracker.</p></div></div><div class="filters" style="padding:0;border:0"><div class="field"><label>Scholarship</label><select id="app-scheme">${S.map(s=>`<option value="${esc(s.id)}" ${preId===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div><div class="field"><label>Application status</label><select id="app-status">${APP_STATUSES.map(st=>`<option>${st}</option>`).join('')}</select></div><div class="field"><label>Personal note</label><input id="app-note" placeholder="Optional note"></div><button class="btn primary" id="app-add" style="align-self:end">＋ Add / Update</button></div></section><section class="panel" style="margin-top:17px"><div class="panel-head"><h2>Tracked applications</h2><span class="status blue">${keys.length} record${keys.length===1?'':'s'}</span></div><div class="table-wrap"><table><thead><tr><th>Scholarship</th><th>Status</th><th>Deadline</th><th>Note</th><th>Action</th></tr></thead><tbody>${keys.map(k=>{let s=S.find(x=>x.id===k);return `<tr><td class="scheme-name">${esc(s?.name||k)}</td><td><select class="form-control status-change" data-key="${esc(k)}">${APP_STATUSES.map(st=>`<option ${apps[k].status===st?'selected':''}>${st}</option>`).join('')}</select></td><td>${esc(s?.due||'—')}</td><td>${esc(apps[k].note||'—')}</td><td><button class="btn small remove-app" data-key="${esc(k)}">Remove</button></td></tr>`}).join('')||'<tr><td colspan="5" class="empty">No applications tracked yet.</td></tr>'}</tbody></table></div></section>`);
  $('#app-add').onclick=()=>{
    let k=$('#app-scheme').value;
    let existed=Boolean(apps[k]);
    apps[k]={status:$('#app-status').value,note:$('#app-note').value.trim()};
    set('apps',apps);
    renderApplications();
    toast(existed?'Tracked application updated':'Application added to tracker');
  };
  $$('.status-change').forEach(e=>e.onchange=()=>{apps[e.dataset.key].status=e.value;set('apps',apps);toast('Status updated')});
  $$('.remove-app').forEach(e=>e.onclick=()=>{delete apps[e.dataset.key];set('apps',apps);renderApplications();toast('Application removed from tracker')});
}
function renderDocuments(){
  let done=DOCS.filter(d=>docs[d.id]).length;
  setPage(pageHead('Document Checklist','Keep a personal checklist of common scholarship documents.')+`<div class="grid grid-3">${stat('Documents prepared',done,`of ${DOCS.length} checklist items`,'✓','green')}${stat('Still to prepare',DOCS.length-done,'Update as you go','▧','amber')}${stat('Completion',Math.round(done/DOCS.length*100)+'%','Personal checklist progress','◴')}</div><section class="panel" style="margin-top:17px"><div class="panel-head"><div><h2>Common document checklist</h2><p>Requirements differ by scholarship. Use the official scheme checklist.</p></div><span class="status blue">${done}/${DOCS.length} completed</span></div>${DOCS.map(d=>`<label class="check-row"><input type="checkbox" data-doc="${esc(d.id)}" ${docs[d.id]?'checked':''}><span style="flex:1"><b>${esc(d.name)}</b><small>${esc(d.detail)}</small></span><span class="status ${docs[d.id]?'green':'amber'}">${docs[d.id]?'Prepared':'Pending'}</span></label>`).join('')}</section>`);
  $$('[data-doc]').forEach(e=>e.onchange=()=>{docs[e.dataset.doc]=e.checked;set('docs',docs);renderDocuments();toast('Checklist updated')});
}
function renderProfile(){
  let fields=[['name','Full name','text','e.g. Your name'],['email','Email address','email','name@example.com'],['phone','Phone number','tel','10-digit mobile number'],['college','College / Institution','text','College name'],['course','Course','text','e.g. B.Tech'],['stream','Stream / Branch','text','e.g. Computer Science'],['level','Study level','select','Undergraduate'],['year','Current year','select','1st Year'],['state','Domicile state','select','Madhya Pradesh'],['category','Category','select','General'],['income','Annual family income (₹)','number','Enter annual income'],['marks','Last qualifying marks (%)','number','e.g. 78']];
  let selects={level:['Undergraduate','Postgraduate','Class 11-12','Diploma'],year:['1st Year','2nd Year','3rd Year','4th Year','Final Year'],state:['Madhya Pradesh','Maharashtra','Uttar Pradesh','Bihar','Rajasthan','Other'],category:['General','OBC','SC','ST','EWS','Other']};
  setPage(pageHead('Student Profile','Add accurate details to make your scholarship research more relevant.')+`<form class="panel" id="profile-form"><div class="panel-head"><div><h2>Personal and academic information</h2><p>Your information is saved in this browser for this demo.</p></div><span class="status blue">${profileCompletion()}% complete</span></div><div class="profile-grid">${fields.map(([id,label,type,placeholder])=>`<div class="field"><label>${label}</label>${type==='select'?`<select name="${id}"><option value="">Select ${label.toLowerCase()}</option>${selects[id].map(v=>`<option ${profile[id]===v?'selected':''}>${v}</option>`).join('')}</select>`:`<input name="${id}" type="${type}" placeholder="${placeholder}" value="${esc(profile[id]??'')}" ${type==='number'?(id==='marks'?'min="0" max="100" step="any"':'min="0" step="any"'):''}>`}</div>`).join('')}</div><div class="row" style="justify-content:flex-end;margin-top:20px"><button type="reset" class="btn">Reset fields</button><button class="btn primary" type="submit">Save profile</button></div></form><div class="notice" style="margin-top:15px">Privacy note: this static demo stores profile details in localStorage on this device. It does not provide secure account storage or transmit data to a server.</div>`);
  $('#profile-form').onsubmit=e=>{
    e.preventDefault();
    let fd=new FormData(e.target);
    profile=Object.fromEntries(Array.from(fd.entries(),([k,v])=>[k,typeof v==='string'?v.trim():v]));
    set('profile',profile);
    updateUser();
    renderProfile();
    toast('Profile saved successfully');
  };
}
function renderAssistant(){
  setPage(pageHead('AI Assistant','Ask general questions about scholarship discovery and application preparation.')+`<section class="panel"><div class="panel-head"><div><h2>ScholarGuide Assistant</h2><p>Demo assistant with local example responses — not connected to a live AI service.</p></div><span class="status green">Demo mode</span></div><div class="chat-box" id="chat"><div class="chat-msg">Hello! I can help explain common scholarship terms, organise a document checklist, or suggest what information to verify. What would you like to know?</div></div><div class="row" style="margin:10px 0"><button class="btn small prompt" data-prompt="What documents are commonly required for scholarships?">Common documents</button><button class="btn small prompt" data-prompt="How do I check scholarship eligibility?">Eligibility steps</button><button class="btn small prompt" data-prompt="How can I track my applications?">Track applications</button></div><form class="chat-compose" id="chat-form"><input id="chat-input" placeholder="Ask a scholarship-related question…" autocomplete="off"><button class="btn primary">Send</button></form></section>`);
  let send=txt=>{
    if(!txt.trim())return;
    let chat=$('#chat');
    chat.insertAdjacentHTML('beforeend',`<div class="chat-msg user">${esc(txt)}</div>`);
    let low=txt.toLowerCase(),answer=low.includes('document')?'Commonly requested documents may include an income certificate, domicile certificate, academic marksheets, admission or bonafide proof, bank details and identity proof. Always follow the exact checklist published by the scholarship provider.':low.includes('eligib')?'Read the latest official notification and compare each criterion: study level, course, marks, family income, domicile, category and any other conditions. A basic profile match is not an eligibility guarantee.':low.includes('track')?'Create a tracker entry for each opportunity, record the current status and note important dates. Keep copies of submitted forms and acknowledgement numbers securely.':'Start by identifying your course, study level, domicile, category and family income range. Search official government and provider portals, then verify the current deadline and eligibility before applying.';
    chat.insertAdjacentHTML('beforeend',`<div class="chat-msg">${answer}</div>`);
    chat.scrollTop=chat.scrollHeight;
  };
  $('#chat-form').onsubmit=e=>{e.preventDefault();send($('#chat-input').value);$('#chat-input').value=''};
  $$('.prompt').forEach(b=>b.onclick=()=>send(b.dataset.prompt));
}
function renderSettings(){
  setPage(pageHead('Settings','Manage basic preferences for this browser-based demo.')+`<div class="grid grid-2"><section class="panel"><h2>Appearance</h2><p class="muted tiny" style="margin:6px 0 15px">Light mode is enabled by default. You can switch themes anytime from the top bar.</p><label class="check-row"><input type="checkbox" id="dark-toggle" ${get('theme','light')==='dark'?'checked':''}> Use dark workspace theme</label><label class="check-row"><input type="checkbox" id="compact-toggle" ${get('compact',false)?'checked':''}> Use compact table spacing</label><label class="check-row"><input type="checkbox" id="notify-toggle" ${get('notifications',false)?'checked':''}> Show in-app reminder prompts</label></section><section class="panel"><h2>Local data</h2><p class="muted tiny" style="margin:6px 0 15px">This demo stores information in this browser only.</p><div class="row"><button class="btn" id="export-data">Export my demo data</button><button class="btn" id="clear-data" style="color:#c64a55">Clear local demo data</button></div></section></div>`);
  $('#dark-toggle').onchange=e=>{set('theme',e.target.checked?'dark':'light');applyPreferences();toast(e.target.checked?'Dark theme enabled':'Light theme enabled')};
  $('#compact-toggle').onchange=e=>{set('compact',e.target.checked);applyPreferences();toast(e.target.checked?'Compact table spacing enabled':'Standard table spacing enabled')};
  $('#notify-toggle').onchange=e=>{set('notifications',e.target.checked);toast(e.target.checked?'Reminder prompts enabled':'Reminder prompts disabled')};
  $('#export-data').onclick=()=>{let data={profile,saved,apps,docs};let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='scholarguide-demo-data.json';a.click();URL.revokeObjectURL(a.href)};
  $('#clear-data').onclick=()=>{if(confirm('Clear all ScholarGuide AI demo data stored in this browser?')){Object.keys(localStorage).filter(k=>k.startsWith('sg_')).forEach(k=>localStorage.removeItem(k));location.reload()}};
}
function updateUser(){
  let name=(profile.name||user?.name||'').trim()||'Student';
  ['side-name','top-name'].forEach(id=>{let el=$('#'+id);if(el)el.textContent=name});
  ['side-avatar','top-avatar'].forEach(id=>{let el=$('#'+id);if(el)el.textContent=name[0].toUpperCase()});
}
function wireSaves(){
  $$('[data-save]').forEach(b=>b.onclick=()=>{
    let id=b.dataset.save;
    let isSaved=saved.includes(id);
    saved=isSaved?saved.filter(x=>x!==id):[...saved,id];
    set('saved',saved);
    if(PAGE==='saved-scholarships'&&isSaved){
      renderSaved();
    }else{
      b.textContent=saveButtonContent(id,b.dataset.saveLabel==='full');
    }
    toast(isSaved?'Removed from saved scholarships':'Scholarship saved');
  });
}
function wireCommon(){
  wireSaves();
  let theme=$('#theme-toggle');
  if(theme)theme.onclick=()=>{
    let next=get('theme','light')==='dark'?'light':'dark';
    set('theme',next);
    applyPreferences();
    let toggle=$('#dark-toggle');
    if(toggle)toggle.checked=next==='dark';
    toast(next==='dark'?'Dark theme enabled':'Light theme enabled');
  };
  let help=$('#help-btn');
  if(help)help.onclick=()=>location.href='ai-assistant.html';
}
function init(){
  applyPreferences();
  updateUser();
  let render={dashboard:renderDashboard,scholarships:renderScholarships,eligibility:renderEligibility,'scholarship-details':renderDetails,matched:renderMatched,'saved-scholarships':renderSaved,applications:renderApplications,documents:renderDocuments,profile:renderProfile,'ai-assistant':renderAssistant,settings:renderSettings}[PAGE];
  if(render)render();
  else wireCommon();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
