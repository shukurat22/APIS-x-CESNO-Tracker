(function(){
var API="/api/data",pw="",known={},q=null,timer=null,mode="init",tid,cfg;
try{pw=localStorage.getItem("team_pw")||""}catch(e){}
var pill=document.createElement("div");
pill.style.cssText="position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));padding:6px 12px;border-radius:99px;font:600 12px system-ui,sans-serif;background:var(--card,#fff);color:var(--mu,#555);border:1px solid var(--bd,#ddd);box-shadow:0 2px 8px rgba(0,0,0,.15);z-index:50;cursor:pointer";
pill.title="Click to refresh";pill.onclick=function(){if(mode=="shared")load(false)};
document.body.appendChild(pill);
function say(t,c){pill.textContent=t;pill.style.color=c||"var(--mu,#555)"}
function ask(msg){return new Promise(function(res){
var o=document.createElement("div");o.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.55);display:grid;place-items:center;z-index:100;padding:16px";
o.innerHTML='<div style="background:var(--card,#fff);color:var(--tx,#111);border-radius:14px;padding:20px;max-width:340px;width:100%;font:15px system-ui,sans-serif"><p style="margin:0 0 10px"></p><input type="password" style="width:100%;padding:10px;border:1px solid var(--bd,#ccc);border-radius:8px;background:var(--bg,#fff);color:inherit;font-size:16px"><button style="margin-top:12px;width:100%;padding:10px;border:0;border-radius:8px;background:#16a34a;color:#fff;font-weight:600;font-size:15px;cursor:pointer">Unlock</button></div>';
o.querySelector("p").textContent=msg;var i=o.querySelector("input");
function go(){if(!i.value)return;pw=i.value;try{localStorage.setItem("team_pw",pw)}catch(e){}o.remove();res()}
o.querySelector("button").onclick=go;i.onkeydown=function(e){if(e.key=="Enter")go()};
document.body.appendChild(o);i.focus()})}
function call(m,b){return fetch(m=="GET"?API+"?t="+tid:API,{method:m,headers:{"Content-Type":"application/json","x-team-password":pw},body:b?JSON.stringify(b):undefined,cache:"no-store"}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{s:r.status,j:j}})})}
function authed(m,b){return call(m,b).then(function(r){if(r.s==401)return ask(pw?"Wrong password. Try again:":"Enter the team password to open the shared tracker:").then(function(){return authed(m,b)});return r})}
function ok(){say("● Shared · saved","var(--ok,#16a34a)")}
function flush(){var body={t:tid,set:q};q=null;timer=null;
return authed("POST",body).then(function(r){if(r.s==200){Object.assign(known,body.set);if(!q)ok()}else{q=Object.assign(body.set,q||{});say("Save failed. Will retry.","#dc2626")}}).catch(function(){q=Object.assign(body.set,q||{});say("Offline. Will retry.","#b45309")})}
function load(first){return authed("GET").then(function(r){
if(r.s!=200){mode="local";say(r.s==503||r.s==404?"Not shared: storage not set up":"Not shared: server error","#b45309");return}
mode="shared";var f=r.j.fields||{};
if(first&&!Object.keys(f).length){q=cfg.get();flush();return}
if(Object.keys(f).some(function(k){return f[k]!==known[k]})&&!q&&!timer)cfg.apply(f);
Object.assign(known,f);ok()}).catch(function(){say("Offline. Changes saved on this device only.","#b45309")})}
window.Sync={
start:function(id,get,apply){tid=id;cfg={get:get,apply:apply};say("Connecting…");load(true);
setInterval(function(){var a=document.activeElement;if(mode=="shared"&&!q&&!timer&&!(a&&/TEXTAREA|INPUT/.test(a.tagName)))load(false)},20000);
document.addEventListener("visibilitychange",function(){if(!document.hidden&&mode=="shared"&&!q&&!timer)load(false)})},
changed:function(){if(mode!="shared")return;var cur=cfg.get(),d={},n=0;
for(var k in cur)if(cur[k]!==known[k]){d[k]=cur[k];n++}
if(!n)return;q=Object.assign(q||{},d);say("Saving…");clearTimeout(timer);timer=setTimeout(flush,500)}
}})();
