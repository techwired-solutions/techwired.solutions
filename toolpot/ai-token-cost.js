import './analytics.js';
const form=document.querySelector('form'),status=document.querySelector('#status'),out=document.querySelector('#result');
let url;
const encode=(canvas,type)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode image.')),type,.92));
function add(blob,name){url=URL.createObjectURL(blob);const link=document.createElement('a');link.className='primary';link.href=url;link.download=name;link.textContent='Download '+name;out.append(link);}
function library(){if(window.PDFLib)return Promise.resolve();return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';script.onload=resolve;script.onerror=()=>reject(Error('The PDF library could not load.'));document.head.append(script);});}
form.addEventListener('submit',async event=>{event.preventDefault();const button=form.querySelector('button');button.disabled=true;if(url)URL.revokeObjectURL(url);out.replaceChildren();status.textContent='Working…';try{const f=form.elements; const input=Number(f.input.value)*Number(f.inRate.value)/1e6;const output=Number(f.output.value)*Number(f.outRate.value)/1e6;status.textContent='Estimated total: '+new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:10}).format(input+output);
if(url&&out.firstChild)status.textContent='Ready to download.';}catch(error){status.textContent=error.name==='PasswordException'?'Unlock the PDF before converting it.':error.message;}finally{button.disabled=false;}});
