import puppeteer from 'puppeteer';
import sanitizeHtml from 'sanitize-html';
import { AppError } from '../middleware/error.middleware';

let busy = false;
export async function generatePdf(html: string): Promise<Buffer> {
  if (busy) throw new AppError('PDF service busy; retry shortly.', 429);
  if (html.length > 1_000_000) throw new AppError('PDF content too large.', 413);
  busy = true;
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | undefined;
  try {
    const clean = sanitizeHtml(html, {
      allowedTags: [...sanitizeHtml.defaults.allowedTags, 'html','head','body','style','h1','h2','h3','h4','span'],
      allowedAttributes: {'*':['class','style','id'], 'a':['href']},
      allowedSchemes: ['https','http','mailto'],
      allowVulnerableTags: true,
    });
    browser = await puppeteer.launch({args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage'], timeout:30000});
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', request => { void request.abort().catch(()=>{}); });
    await page.setContent(clean, {waitUntil:'domcontentloaded',timeout:15000});
    const bytes = await page.pdf({format:'A4',printBackground:true,margin:{top:'15mm',bottom:'15mm',left:'15mm',right:'15mm'},timeout:20000});
    return Buffer.from(bytes);
  } finally {
    if (browser) await browser.close().catch(()=>{});
    busy = false;
  }
}

const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function renderResume(data: any, templateId: string): string {
  const colors: Record<string,string>={minimal:'#111827',modern:'#5b21b6',professional:'#1e3a8a',creative:'#7c3aed'};
  const accent=colors[templateId]||colors.minimal;
  const person=data?.personalInfo||{};
  const renderValue=(v: any): string=>Array.isArray(v)?v.map(renderValue).join('<br>'):v&&typeof v==='object'?Object.entries(v).map(([k,v])=>'<strong>'+escape(k.replace(/([A-Z])/g,' $1'))+':</strong> '+renderValue(v)).join('<br>'):escape(v);
  const sections=Object.entries(data||{}).filter(([k])=>k!=='personalInfo').map(([k,v])=>'<section><h2>'+escape(k.replace(/([A-Z])/g,' $1'))+'</h2>'+renderValue(v)+'</section>').join('');
  return '<html><body style="font:12pt Arial;color:#111827"><h1 style="color:'+accent+'">'+escape(person.name||'Resume')+'</h1><p>'+Object.entries(person).filter(([k])=>k!=='name').map(([k,v])=>escape(v)).join(' · ')+'</p><hr>'+sections+'</body></html>';
}
