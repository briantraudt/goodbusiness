import test from 'node:test';
import assert from 'node:assert/strict';
import {dateValue,dollars,parseCSV,pdfCandidates,validateRows,csvExport} from '../lib/expense-statement.js';
test('dates and money are validated and normalized',()=>{
 assert.equal(dateValue('12/26/2026'),'2026-12-26');assert.equal(dateValue('2026-02-30'),'');assert.equal(dateValue('12/31','2027-01'),'2026-12-31');assert.equal(dollars('($1,200.50)'),-120050);assert.equal(dollars('15.25 CR'),-1525);assert.ok(Number.isNaN(dollars('12.345')));
});
test('credit card CSV handles quoted descriptions, issuer aliases, and masks cards',()=>{
 const tx=parseCSV('Transaction Date,Description,Amount,Card Member,Account #\r\n12/2/2026,"Hotel, Austin",-428.50,Jane Doe,1234567890123456\r\n12/3/2026,Refund,10.25,Jane Doe,3456',true);
 assert.deepEqual(tx[0],{date:'2026-12-02',merchant:'Hotel, Austin',amount:42850,cardholder:'Jane Doe',last4:'3456',category:''});assert.equal(tx[1].amount,-1025);
 assert.throws(()=>parseCSV('Date,Amount\n12/01/2026,12.50'),/columns/);
 assert.throws(()=>parseCSV('Date,Description,Amount\nnot-a-date,Store,1'),/Row 2/i);
});
test('PDF text candidates require dated rows with amount and never guess cardholder',()=>{
 const tx=pdfCandidates(['New balance $4,000.00','12/02 SOUTHWEST AIRLINES $428.50','Card Member: Jane Doe','Card ending in 1234','12/03 Office Depot 12.50 CR','12/05 Total 441.00'],'2026-12');
 assert.equal(tx.length,2);assert.equal(tx[0].cardholder,'');assert.equal(tx[1].cardholder,'Jane Doe');assert.equal(tx[1].last4,'1234');assert.equal(tx[1].amount,-1250);
});
test('validated rows and safe export',()=>{
 const rows=validateRows([{date:'2026-12-02',merchant:'=HYPERLINK("bad")',amount:100,cardholder:' Jane ',last4:'123456'}]);assert.equal(rows[0].last4,'3456');assert.match(csvExport(rows),/"'=HYPERLINK/);assert.throws(()=>validateRows([{date:'2026-12-02',merchant:'Store',amount:'100'}]));
});
