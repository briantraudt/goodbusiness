export const MAX_BYTES=2*1024*1024;
export const MAX_ROWS=1000;
export const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
export const dollars=v=>{let s=String(v??'').trim().replace(/[$,\s]/g,'');if(/^\(.*\)$/.test(s))s='-'+s.slice(1,-1);if(/CR$/i.test(s))s='-'+s.slice(0,-2).replace(/^-/, '');if(!/^[+-]?\d+(\.\d{1,2})?$/.test(s))return NaN;const n=Math.round(Number(s)*100);return Number.isSafeInteger(n)&&Math.abs(n)<=10000000000?n:NaN};
export function dateValue(v,period=''){
 const a=String(v??'').trim();let y,m,d;let iso=a.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),us=a.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?$/);
 if(iso){[,y,m,d]=iso.map(Number)}else if(us){m=+us[1];d=+us[2];if(us[3]){y=+us[3];if(y<100)y+=2000}else{if(!/^\d{4}-\d{2}$/.test(period))return '';y=+period.slice(0,4);if(+period.slice(5)===1&&m===12)y--}}else return '';
 const dt=new Date(Date.UTC(y,m-1,d));return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?dt.toISOString().slice(0,10):'';
}
const clean=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
export function validateRows(rows){
 if(!Array.isArray(rows)||rows.length>MAX_ROWS)throw Error('Too many transactions (maximum 1,000).');
 return rows.map((t,i)=>{if(!t||typeof t!=='object')throw Error('Invalid transaction.');const date=dateValue(t.date),merchant=clean(t.merchant,250),amount=t.amount;if(!date||!merchant||!Number.isSafeInteger(amount)||Math.abs(amount)>10000000000)throw Error('Invalid date, merchant or amount on transaction '+(i+1)+'.');return {date,merchant,amount,cardholder:clean(t.cardholder,120),last4:clean(t.last4,40).replace(/\D/g,'').slice(-4),category:clean(t.category,100)}});
}
export function parseCSV(text,negative=false){
 text=text.replace(/^\uFEFF/,'');const sep=text.split(/\r?\n/)[0]?.includes('\t')?'\t':',';
 const matrix=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else if(quoted||cell==='')quoted=!quoted;else cell+=c}
 else if(!quoted&&c===sep){row.push(cell);cell=''}
 else if(!quoted&&(c==='\r'||c==='\n')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))matrix.push(row);row=[];cell=''}else cell+=c}
 if(quoted)throw Error('CSV contains an unclosed quote.');row.push(cell);if(row.some(x=>x.trim()))matrix.push(row);
 if(matrix.length<2)throw Error('CSV needs a header and at least one transaction.');
 const headers=matrix[0].map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,''));const col=(...xs)=>xs.map(x=>headers.indexOf(x)).find(x=>x>=0)??-1;
 const date=col('transactiondate','date','transdate','postingdate','postdate','posteddate'),merchant=col('description','merchant','merchantname','payee','transactiondescription','name'),amount=col('amount','transactionamount','chargeamount','total','usd'),holder=col('cardmember','cardholder','cardholdername','cardmembername','employeename','employee','membername','authorizeduser'),card=col('last4','cardlast4','account','accountnumber','accountno','cardnumber','card','accountending','cardending'),cat=col('category','merchantcategory','expensecategory');
 if(date<0||merchant<0||amount<0)throw Error('CSV must include Date, Description (or Merchant) and Amount columns.');
 if(matrix.length>MAX_ROWS+1)throw Error('Maximum 1,000 transactions per upload.');
 return validateRows(matrix.slice(1).map((r,i)=>{const d=dateValue(r[date]),a=dollars(r[amount]);if(!d||!Number.isFinite(a)||!r[merchant]?.trim())throw Error('CSV row '+(i+2)+' has an invalid date, description or amount.');return {date:d,merchant:r[merchant],amount:negative?-a:a,cardholder:r[holder]||'',last4:r[card]||'',category:r[cat]||''}}));
}
// Heuristic only. Restrict to rows starting with a date and ending with a decimal amount.
// No inference of missing cardholder names; all suggested PDF transactions require review.
export function pdfCandidates(lines,period){
 const rows=[];let cardholder='',last4='';
 for(const line0 of lines){
 const line=line0.replace(/\s+/g,' ').trim();
 const person=line.match(/^(?:card\s*holder|card\s*member|employee)\s*[:–-]\s*([A-Za-z][A-Za-z .'-]{2,100})$/i);
 if(person){cardholder=person[1].trim();last4='';continue}
 const card=line.match(/(?:card|account)\s*(?:ending(?:\s+in)?|last\s*4|[x*]{2,})\s*[:#]?\s*(\d{4})\b/i);
 if(card){last4=card[1];continue}
 const m=line.match(/^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{4}-\d{2}-\d{2})\s+(?:(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s+)?(.+?)\s+([+-]?\$?\d[\d,]*\.\d{2}|\(\$?\d[\d,]*\.\d{2}\))\s*(CR)?$/i);
 if(!m)continue;
 const date=dateValue(m[1],period),merchant=m[2].trim(),amount=dollars(m[3]+(m[4]||''));
 if(!date||!Number.isFinite(amount)||!merchant||/^(?:total|balance|payment due|previous balance|new balance|minimum payment|interest charge summary)\b/i.test(merchant))continue;
 rows.push({date,merchant,amount,cardholder,last4,category:''});if(rows.length>=MAX_ROWS)break;
 }return validateRows(rows);
}
export const template='Date,Description,Amount,Cardholder,Last4,Category\n12/02/2026,Example airline,428.50,Example Employee,3812,Travel\n12/03/2026,Example parking,18.00,Example Employee,3812,Parking\n';
export function csvExport(rows){
 const field=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 return ['Date,Description,Amount,Cardholder,Last4,Category',...rows.map(t=>[field(t.date),field(t.merchant),(t.amount/100).toFixed(2),field(t.cardholder),field(t.last4),field(t.category)].join(','))].join('\r\n');
}
