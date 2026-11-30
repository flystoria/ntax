(function () {
  'use strict';
  var VAT = 0.075;
  function transactions() {
    var best = [];
    function consider(value) { if (Array.isArray(value) && value.length > best.length) best = value; }
    try { consider(JSON.parse(localStorage.getItem('ntax_imported_transactions') || '[]')); } catch (_) {}
    try { for (var i = 0; i < localStorage.length; i += 1) { var key = localStorage.key(i); if (!key || key.indexOf('ntax_db_store_') !== 0) continue; try { consider(JSON.parse(localStorage.getItem(key) || '{}').transactions); } catch (_) {} } } catch (_) {}
    return best;
  }
  function number(v) { return Math.abs(Number(v || 0)); }
  function money(v) { return '₦' + Math.round(Number(v || 0)).toLocaleString('en-NG'); }
  function isCredit(t) { return String(t.type || '').toLowerCase() === 'credit'; }
  function isDebit(t) { return String(t.type || '').toLowerCase() === 'debit'; }
  function text(t) { return String(t.narration || t.description || '') + ' ' + String(t.category || '') + ' ' + String(t.taxTreatment || ''); }
  function monthIndex(t) { var d = new Date(t.date || t.createdAt || Date.now()); return isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth(); }
  function set(id, value) { var el = document.getElementById(id); if (el) el.textContent = value; }
  function stats(rows) {
    var credits = rows.filter(isCredit), debits = rows.filter(isDebit);
    var inflow = credits.reduce(function (s, t) { return s + number(t.amount); }, 0);
    var outflow = debits.reduce(function (s, t) { return s + number(t.amount); }, 0);
    var taxable = credits.filter(function (t) { return !/exempt|zero-rated|non-taxable/i.test(String(t.taxTreatment || '')); });
    var exempt = credits.filter(function (t) { return /exempt|zero-rated|non-taxable/i.test(String(t.taxTreatment || '')); });
    var vat = taxable.reduce(function (s, t) { return s + number(t.amount) * VAT; }, 0);
    var stamp = debits.filter(function (t) { return number(t.amount) >= 10000; }).length * 50;
    var paid = debits.filter(function (t) {
      var s = text(t).toLowerCase();
      var isGovTax = /\b(firs|taxpro|lirs|sirs|remita(?:\s*\/|\s*-)?firs|paye\s*remittance|direct\s*assessment|revenue\s*service|tax\s*payment)\b/i.test(s);
      var isBankFee = /stamp\s*duty|emtl|electronic\s*money|transfer\s*levy|sms\s*charge|pos\s*fee|card\s*maintenance/i.test(s);
      return isGovTax && !isBankFee;
    }).reduce(function (s, t) { return s + number(t.amount); }, 0);
    var allowable = debits.filter(function (t) { return /allowable|deductible|expense|business cost|input vat/i.test(text(t)) && !/non-deductible/i.test(text(t)); }).reduce(function (s, t) { return s + number(t.amount); }, 0);
    var reliefs = allowable * VAT;
    var liability = Math.max(0, vat + stamp - Math.min(vat, reliefs));
    var review = rows.filter(function (t) { return /needs review|unclassified|pending review/i.test(String(t.status || '') + ' ' + String(t.taxTreatment || '') + ' ' + String(t.category || '')) || (t.confidence != null && Number(t.confidence) < 70); });
    return { credits: credits, debits: debits, inflow: inflow, outflow: outflow, vat: vat, stamp: stamp, paid: paid, allowable: allowable, reliefs: reliefs, liability: liability, review: review, taxableSales: taxable.reduce(function(s,t){return s+number(t.amount);},0), exemptSales: exempt.reduce(function(s,t){return s+number(t.amount);},0) };
  }
  function renderDashboard(rows, s) {
    set('cashflowTotalRevenue', money(s.inflow)); set('dashStatVatTaxes', money(s.vat)); set('dashStatStampDuty', money(s.stamp)); set('dashEstimatedTaxOwed', money(s.liability)); set('taxBreakdownTotal', money(s.liability)); set('dashStatEstimatedReliefs', money(s.reliefs)); set('dashStatSavingRate', s.inflow ? Math.round((s.reliefs / s.inflow) * 100) + '%' : '0%');
    var body = document.getElementById('dashboardRecentTransactionsBody');
    if (body && rows.length) body.innerHTML = rows.slice().sort(function(a,b){return new Date(b.date || b.createdAt || 0)-new Date(a.date || a.createdAt || 0);}).slice(0, 5).map(function(t){ var credit=isCredit(t), treatment=t.taxTreatment || (credit?'Taxable Revenue':'Allowable Deduction'); return '<tr class="border-b border-gray-100 dark:border-gray-800"><td class="px-6 py-4 text-sm text-gray-700 dark:text-gray-200">'+(credit?'↓ Credit':'↑ Debit')+'</td><td class="px-6 py-4 text-sm text-gray-800 dark:text-white/90">'+String(t.narration || t.description || 'Transaction').replace(/[<>]/g,'')+'</td><td class="px-6 py-4 text-sm">'+(credit?'+':'-')+money(t.amount)+'</td><td class="px-6 py-4 text-sm text-gray-500">'+(t.date || '')+'</td><td class="px-6 py-4 text-sm"><span class="rounded-full bg-gray-100 px-2 py-1 text-xs">'+treatment+'</span></td></tr>'; }).join('');
    var el=document.getElementById('chartThirtyTwo');
    if(el && window.ApexCharts){if(window.__ntaxBreakdown){try{window.__ntaxBreakdown.destroy();}catch(_){}} el.innerHTML=''; window.__ntaxBreakdown=new ApexCharts(el,{series:[s.vat,s.stamp,0],labels:['Value Added Tax (VAT)','Stamp Duty','Other Taxes & Levies'],chart:{type:'donut',height:240,toolbar:{show:false}},colors:['#465fff','#fb6514','#98a2b3'],dataLabels:{enabled:false},legend:{show:true,position:'bottom',fontFamily:'Outfit, sans-serif'},plotOptions:{pie:{donut:{size:'70%',labels:{show:true,name:{show:false},value:{show:false},total:{show:true,label:'Estimated tax',formatter:function(){return money(s.liability);}}}}}},tooltip:{y:{formatter:function(v){return money(v);}}}}); window.__ntaxBreakdown.render();}
    var monthly = Array(12).fill(0);
    rows.forEach(function(t){ if(isCredit(t) && !/exempt|zero-rated|non-taxable/i.test(String(t.taxTreatment || ''))) monthly[monthIndex(t)] += number(t.amount) * VAT; if(isDebit(t) && number(t.amount) >= 10000) monthly[monthIndex(t)] += 50; });
    var spark = document.getElementById('chartThirtyThree');
    if(spark && window.ApexCharts){ if(window.__ntaxTaxSpark){try{window.__ntaxTaxSpark.destroy();}catch(_){}} spark.innerHTML=''; window.__ntaxTaxSpark=new ApexCharts(spark,{series:[{name:'Estimated tax',data:monthly.map(function(v){return Math.round(v);})}],chart:{type:'area',height:70,sparkline:{enabled:true},toolbar:{show:false}},colors:['#465fff'],stroke:{curve:'smooth',width:2.5},fill:{type:'gradient',gradient:{shadeIntensity:1,opacityFrom:.45,opacityTo:0,stops:[0,90,100]}},tooltip:{enabled:true,y:{formatter:function(v){return money(v);}}}});window.__ntaxTaxSpark.render();}
    function selectedPeriodValue(label){ var lower=String(label||'').toLowerCase(), current=new Date().getMonth(), indices=[]; ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].forEach(function(m,i){if(lower.indexOf(m)>=0)indices.push(i);}); if(lower.indexOf('q1')>=0)indices=[0,1,2]; if(lower.indexOf('last 30')>=0||lower.indexOf('last 7')>=0) return monthly[current] || s.liability; if(!indices.length)indices=[current]; return indices.reduce(function(a,i){return a+monthly[i];},0); }
    if(!window.__ntaxPeriodBound){ window.__ntaxPeriodBound=true; window.addEventListener('ntax-tax-period',function(e){set('dashEstimatedTaxOwed',money(selectedPeriodValue(e.detail)));}); }
    set('dashEstimatedTaxOwed',money(selectedPeriodValue('June 2026')));
  }
  function renderClarity(rows, s) {
    set('taxClarityOutstanding', money(s.liability)); set('taxClarityDueSoon', money(s.liability)); set('taxClarityPaidYtd', money(s.paid)); set('taxClarityTotalLiability', money(s.liability)); set('taxClarityTaxPaid', money(s.paid)); set('taxClarityPotentialSavings', money(s.reliefs)); set('taxClarityCompliance', s.liability ? Math.min(100, Math.round(s.paid / s.liability * 100)) + '%' : '0%');
    var cats=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], liab=Array(12).fill(0), paid=Array(12).fill(0), turnover=Array(12).fill(0), deductions=Array(12).fill(0), taxable=Array(12).fill(0), etr=Array(12).fill(0);
    rows.forEach(function(t){var m=monthIndex(t),a=number(t.amount);if(isCredit(t)){var ok=!/exempt|zero-rated|non-taxable/i.test(String(t.taxTreatment||''));turnover[m]+=a;if(ok){liab[m]+=a*VAT;taxable[m]+=a;}}else{if(/allowable|deductible|expense|business cost|input vat/i.test(text(t))&&!/non-deductible/i.test(text(t)))deductions[m]+=a;if(/\b(firs|taxpro|lirs|sirs|remita(?:\s*\/|\s*-)?firs|paye\s*remittance|direct\s*assessment|tax\s*payment)\b/i.test(text(t)) && !/stamp\s*duty|emtl|electronic\s*money|transfer\s*levy|sms/i.test(text(t))) paid[m] += a;}});
    for(var i=0;i<12;i++){liab[i]=Math.round(liab[i]);paid[i]=Math.round(paid[i]);turnover[i]=+(turnover[i]/1000000).toFixed(2);deductions[i]=+(deductions[i]/1000000).toFixed(2);taxable[i]=+Math.max(0,taxable[i]/1000000-deductions[i]).toFixed(2);etr[i]=turnover[i]?+(liab[i]/(turnover[i]*1000000)*100).toFixed(1):0;}
    function chart(id,opts,key){var el=document.getElementById(id);if(!el||!window.ApexCharts)return;if(window[key]){try{window[key].destroy();}catch(_){}}el.innerHTML='';window[key]=new ApexCharts(el,opts);window[key].render();}
    chart('chartFour',{series:[{name:'Estimated Liability',data:liab},{name:'Tax Paid',data:paid},{name:'Outstanding',data:liab.map(function(v,i){return Math.max(0,v-paid[i]);})}],chart:{type:'line',height:360,toolbar:{show:false}},stroke:{curve:'smooth',width:[3,2,2]},colors:['#465fff','#10b981','#f43f5e'],xaxis:{categories:cats},yaxis:{labels:{formatter:function(v){return money(v);}}},tooltip:{shared:true,y:{formatter:function(v){return money(v);}}}},'__ntaxPosition');
    var cur=new Date().getMonth(),currentEtr=etr[cur]||(s.inflow?+(s.vat/s.inflow*100).toFixed(1):0);set('taxClarityEtrValue',currentEtr.toFixed(1)+'%');set('taxClarityEtrBadge',currentEtr<=7.5?'↓ '+(7.5-currentEtr).toFixed(1)+'% below 7.5% statutory benchmark':'↑ '+(currentEtr-7.5).toFixed(1)+'% above 7.5% statutory benchmark');
    chart('chartFive',{series:[{name:'Effective Tax Rate',data:etr}],chart:{type:'area',height:170,toolbar:{show:false}},stroke:{curve:'smooth',width:2.5},colors:['#465fff'],xaxis:{categories:cats},yaxis:{min:0,max:8,labels:{formatter:function(v){return v.toFixed(1)+'%';}}},annotations:{yaxis:[{y:7.5,borderColor:'#f59e0b',strokeDashArray:4,label:{text:'Statutory 7.5% Benchmark',style:{background:'#f59e0b',color:'#fff'}}}]},tooltip:{y:{formatter:function(v){return v.toFixed(1)+'%';}}}},'__ntaxEtr');
    chart('chartSix',{series:[{name:'Gross Turnover',data:turnover},{name:'Allowable Deductions',data:deductions},{name:'Net Taxable Base',data:taxable}],chart:{type:'bar',height:315,toolbar:{show:false}},plotOptions:{bar:{columnWidth:'68%',borderRadius:5,distributed:false}},dataLabels:{enabled:false},colors:['#465fff','#10b981','#f59e0b'],xaxis:{categories:cats},yaxis:{labels:{formatter:function(v){return '₦'+v.toFixed(2)+'M';}}},tooltip:{y:{formatter:function(v){return '₦'+v.toFixed(2)+'M';}}}},'__ntaxDeductions');
    chart('chartSeven',{series:[s.taxableSales,s.exemptSales],labels:['Taxable Sales (7.5% VAT)','Statutorily Exempt / Non-taxable'],chart:{type:'donut',height:315,toolbar:{show:false}},dataLabels:{enabled:false},colors:['#465fff','#10b981'],legend:{position:'bottom'},plotOptions:{pie:{donut:{size:'70%',labels:{show:true,name:{show:false},value:{show:false},total:{show:true,label:'Taxable Mix',formatter:function(){return (s.taxableSales+s.exemptSales)?Math.round(s.taxableSales/(s.taxableSales+s.exemptSales)*100)+'%':'0%';}}}}}},tooltip:{y:{formatter:function(v){return money(v);}}}},'__ntaxMix');
  }
  function update(){var rows=transactions(),s=stats(rows);renderDashboard(rows,s);renderClarity(rows,s);window.NtaxLiveMetrics={transactions:transactions,stats:function(){return stats(transactions());},getRefundCandidates:function(){var now=new Date().toISOString().slice(0,10),out=[];if(s.reliefs>0)out.push({id:'derived-vat',ref:'POTENTIAL-VAT-CREDIT',type:'Excess Input VAT',category:'Input VAT Reclaim',statute:'Value Added Tax Act Sec 17 (NTA 2025)',authority:'Federal Inland Revenue Service (FIRS)',period:'Current period',amount:Math.round(s.reliefs),status:'In Review',statusBadge:'In Review',date:now,description:'Estimated input VAT/allowable expense relief derived from classified debit transactions.'});var wht=s.debits.filter(function(t){return /wht|withholding/i.test(text(t));}).reduce(function(a,t){return a+number(t.amount);},0);if(wht>0)out.push({id:'derived-wht',ref:'POTENTIAL-WHT-CREDIT',type:'Withholding Tax Credit Note',category:'WHT Offset',statute:'Withholding Tax rules',authority:'FIRS / Client Tax Withholding',period:'Current period',amount:wht,status:'In Review',statusBadge:'In Review',date:now,description:'Withholding entries detected in imported transactions.'});return out;}};}
  document.addEventListener('DOMContentLoaded',function(){setTimeout(update,1200);setTimeout(update,2200);});window.addEventListener('load',function(){setTimeout(update,1000);});window.addEventListener('ntax-data-changed',function(){setTimeout(update,100);});
})();
