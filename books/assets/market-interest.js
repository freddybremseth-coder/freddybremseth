(function(){
  "use strict";
  var buttons=Array.from(document.querySelectorAll('button[data-offer]'));
  var status=document.getElementById('pilot-status');
  var expected='books-pilot-20261205-v1';
  var channel=new URLSearchParams(location.search).get('source');
  if(['books','zenecohomes','donaanna','pinosoecolife','other'].indexOf(channel)<0)channel='other';
  var states=new Map();
  function getState(offer){
    var key=expected+':'+offer;
    if(states.has(key))return states.get(key);
    var state;
    try{state=JSON.parse(sessionStorage.getItem(key)||'null');}catch(_){}
    if(!state||typeof state.id!=='string')state={id:crypto.randomUUID(),source:channel,recorded:false};
    states.set(key,state);
    return state;
  }
  function persist(offer,state){try{sessionStorage.setItem(expected+':'+offer,JSON.stringify(state));}catch(_){}}
  function confirmed(button){button.disabled=true;button.textContent='Interest recorded · thank you';}
  fetch('/api/market-interest',{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(data){
    if(!data.available||data.experiment!==expected)throw Error();
    status.textContent='Reader survey open. Choose a proposed offer below.';
    buttons.forEach(function(button){
      var offer=button.dataset.offer;
      var state=getState(offer);
      if(state.recorded){confirmed(button);return;}
      button.disabled=false;
      button.addEventListener('click',async function(){
        if(button.disabled)return;
        button.disabled=true;persist(offer,state);
        status.textContent='Recording your interest…';
        try{
          var r=await fetch('/api/market-interest',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json','x-market-interest':'1'},body:JSON.stringify({eventId:state.id,offer:offer,source:state.source})});
          var result=await r.json();
          if(!r.ok||result.recorded!==true)throw Error();
          state.recorded=true;persist(offer,state);confirmed(button);
          status.textContent='Thank you. Your non-binding interest was recorded. No payment or order.';
        }catch(_){button.disabled=false;status.textContent='We could not confirm recording. You may retry. No order or payment has been made.';}
      });
    });
  }).catch(function(){buttons.forEach(function(b){b.disabled=true;});status.textContent='The reader survey is not open yet. No interest signal is being collected.';});
})();