const STAC_URL = 'https://earth-search.aws.element84.com/v1/search';
const STAC_PROVIDERS = {
  'earth-search': 'https://earth-search.aws.element84.com/v1/search',
  'planetary-computer': 'https://planetarycomputer.microsoft.com/api/stac/v1/search'
};
const PROVIDER_COLLECTIONS = {
  'earth-search': new Set(['sentinel-2-l2a', 'landsat-c2-l2', 'sentinel-1-grd']),
  'planetary-computer': new Set(['sentinel-2-l2a', 'landsat-c2-l2', 'sentinel-1-grd'])
};
const map = L.map('map', { zoomControl: true }).setView([15.439904, 44.165822], 12);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
let centerMarker = L.marker([15.439904, 44.165822]).addTo(map);
let searchCircle = L.circle([15.439904, 44.165822], { radius: 3000, color: '#65d5b0', weight: 1.5, fillOpacity: .07 }).addTo(map);
let footprintLayer = L.geoJSON(null, { style: { color: '#65d5b0', weight: 2, fillColor: '#65d5b0', fillOpacity: .09 } }).addTo(map);
const $ = id => document.getElementById(id);
let currentItems = [];
const selectedItems = new Map();
let currentReport = null;
$('end').value = new Date().toISOString().slice(0,10);
$('cloud').addEventListener('input', () => $('cloud-value').textContent = `${$('cloud').value}%`);
function updateLocation(lat, lon) {
  $('lat').value = Number(lat).toFixed(6); $('lon').value = Number(lon).toFixed(6);
  centerMarker.setLatLng([lat, lon]);
  searchCircle.setLatLng([lat, lon]);
  searchCircle.setRadius(Number($('radius').value) * 1000);
}
map.on('click', e => updateLocation(e.latlng.lat, e.latlng.lng));
$('radius').addEventListener('change', () => searchCircle.setRadius(Number($('radius').value) * 1000));
$('reset-button').addEventListener('click', () => { updateLocation(15.439904,44.165822); map.setView([15.439904,44.165822],12); });
$('panel-toggle').addEventListener('click',()=>{
  const form=$('search-form');
  const controls=$('field-controls');
  const collapsed=form.hidden;
  form.hidden=!collapsed;
  controls.hidden=!collapsed;
  $('panel-toggle').textContent=collapsed?'−':'+';$('panel-toggle').setAttribute('aria-label',collapsed?'طي لوحة البحث':'إظهار لوحة البحث');
});
document.querySelectorAll('[data-field-toggle]').forEach(toggle=>{
  toggle.addEventListener('change',()=>{
    document.querySelectorAll(`[data-field="${toggle.dataset.fieldToggle}"]`).forEach(field=>{field.hidden=!toggle.checked;});
  });
});
$('camera-button').addEventListener('click',async()=>{
  try{
    map.invalidateSize();
    const scale=2;
    const canvas=await html2canvas(document.querySelector('.map-wrap'),{useCORS:true,allowTaint:false,scale,backgroundColor:'#17283a',logging:false});
    const link=document.createElement('a');
    link.download=`geoint-map-${new Date().toISOString().replace(/[:.]/g,'-')}.png`;
    link.href=canvas.toDataURL('image/png',1);link.click();
  }catch(error){$('status-text').textContent=`تعذر إنشاء لقطة الخريطة: ${error.message}`;}
});
$('fullscreen-button').addEventListener('click',()=>{
  const mapWrap=document.querySelector('.map-wrap');
  if(!document.fullscreenElement){mapWrap.requestFullscreen?.();}else{document.exitFullscreen?.();}
});
document.addEventListener('fullscreenchange',()=>map.invalidateSize());
function circlePolygon(lon, lat, radiusKm, points=48) {
  const coords=[]; const rLat=radiusKm/110.574; const rLon=radiusKm/(111.320*Math.cos(lat*Math.PI/180));
  for(let i=0;i<points;i++){const a=2*Math.PI*i/points;coords.push([lon+rLon*Math.cos(a),lat+rLat*Math.sin(a)]);} coords.push(coords[0]);
  return {type:'Polygon',coordinates:[coords]};
}
function dateOnly(value){ return value ? new Date(value).toISOString().slice(0,10) : 'غير متوفر'; }
function assetHref(asset){ return asset?.href || ''; }
async function downloadAsset(url, filename){
  if(!url){$('status-text').textContent='لا يتوفر أصل تنزيل لهذه المشاهد.';return;}
  try{
    const response=await fetch(url);
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const blob=await response.blob();
    const objectUrl=URL.createObjectURL(blob);
    const anchor=document.createElement('a');
    anchor.href=objectUrl;anchor.download=filename||'geoint-satellite-source';
    document.body.appendChild(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(objectUrl),10000);
  }catch(error){
    window.open(url,'_blank','noopener');
  }
}
function card(item){
  const assets=item.assets||{}; const thumb=assets.thumbnail||assets.rendered_preview||assets.visual||assets.overview;
  const imageUrl=thumb?assetHref(thumb):''; const original=assets.visual||assets.data||assets['red']||assets.thumbnail;
  const acquired=item.properties?.datetime||item.properties?.['start_datetime']||null;
  const cloud=item.properties?.['eo:cloud_cover'];
  const gsd=item.properties?.['gsd']??item.properties?.['eo:gsd'];
  const platform=item.properties?.['platform']||item.collection||'غير متوفر';
  const instrument=item.properties?.['instruments']?.join(', ')||item.properties?.['s2:product_uri']?'Sentinel متعدد النطاقات':'غير متوفر';
  const sourceName=item.collection||'غير متوفر';
  const quality=item.assets?.data||item.assets?.visual||item.assets?.rendered_preview? 'أصل STAC متاح':'معاينة فقط';
  const title=item.properties?.['title']||item.id;
  const div=document.createElement('article'); div.className='scene';
  div.dataset.itemId=item.id;
  const select=document.createElement('label');select.className='scene-select';
  const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.className='scene-check';
  checkbox.addEventListener('change',()=>{
    if(checkbox.checked){selectedItems.set(item.id,item);}else{selectedItems.delete(item.id);}
    if(selectedItems.size>2){const first=selectedItems.keys().next().value;selectedItems.delete(first);const firstBox=div.parentElement.querySelector(`[data-item-id="${CSS.escape(first)}"] .scene-check`);if(firstBox)firstBox.checked=false;}
    renderTimeline();
  });
  select.append(checkbox,'إدراج في التسلسل');
  div.appendChild(select);
  const img=document.createElement('img'); img.alt='معاينة المشهد الفضائي'; img.loading='lazy'; if(imageUrl)img.src=imageUrl; else img.alt='لا تتوفر معاينة لهذا المشهد'; div.appendChild(img);
  const body=document.createElement('div');body.className='scene-body';
  const h=document.createElement('h3');h.textContent=title;body.appendChild(h);
  const rows=[
    ['تاريخ الالتقاط',acquired||'غير متوفر'],
    ['المصدر',sourceName],
    ['منصة الاستشعار',platform],
    ['الجهاز',instrument],
    ['الدقة الأرضية',Number.isFinite(gsd)?`${gsd} م/بكسل`:'غير مثبت في STAC'],
    ['الغيوم',Number.isFinite(cloud)?`${cloud.toFixed(1)}%`:'غير متوفر'],
    ['قابلية التحليل',quality],
    ['معرّف المصدر',item.id]
  ];
  const sensorAssets=Object.keys(assets).filter(k=>/^(B0[2348]|red|green|blue|nir|nir08|swir|ST_B|VH|VV)/i.test(k)).slice(0,8);
  if(sensorAssets.length)rows.push(['أشرطة متاحة',sensorAssets.join(', ')]);
  rows.forEach(([k,v])=>{const row=document.createElement('div');row.className='meta';const a=document.createElement('span');a.textContent=k;const b=document.createElement('strong');b.textContent=v;row.append(a,b);body.appendChild(row);});
  const actions=document.createElement('div');actions.className='scene-actions';
  const details=document.createElement('a');details.href=item.links?.find(x=>x.rel==='self')?.href||'#';details.target='_blank';details.rel='noopener';details.textContent='سجل STAC';
  const originalLink=document.createElement('a');originalLink.href=assetHref(original)||details.href;originalLink.target='_blank';originalLink.rel='noopener';originalLink.textContent='الأصل / البيانات';
  actions.append(details,originalLink);
  const download=document.createElement('button');
  download.type='button';download.className='asset-download';download.textContent='⬇ تنزيل أصل المشهد';
  download.addEventListener('click',()=>{
    const href=assetHref(original)||imageUrl;
    downloadAsset(href,`${item.id||'satellite-source'}-source`);
  });
  actions.append(download);body.appendChild(actions);div.appendChild(body);return div;
}
async function runSearch(e){
  e.preventDefault(); const lat=Number($('lat').value),lon=Number($('lon').value),radius=Number($('radius').value),start=$('start').value,end=$('end').value,cloud=Number($('cloud').value);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return showError('الإحداثيات غير صحيحة.');
  if(!start||!end||start>end)return showError('تحقق من نطاق التاريخ.');
  if(radius<1||radius>100)return showError('نطاق البحث يجب أن يكون بين 1 و100 كيلومتر.');
  updateLocation(lat,lon);map.fitBounds(searchCircle.getBounds(),{padding:[20,20]});
  const button=$('search-button');button.disabled=true;button.textContent='جارٍ البحث في الأرشيف…';$('status-text').textContent='الاتصال بفهرس STAC العام…';$('results').innerHTML='';footprintLayer.clearLayers();selectedItems.clear();
  const collection=$('collection').value;
  const provider=$('provider').value;
  if(!PROVIDER_COLLECTIONS[provider]?.has(collection)){
    return showError('هذه المجموعة غير متاحة في الفهرس المختار. اختر مجموعة مدعومة أو غيّر الفهرس.');
  }
  const body={collections:[collection],intersects:circlePolygon(lon,lat,radius),datetime:`${start}T00:00:00Z/${end}T23:59:59Z`,limit:100};
  if(collection!=='sentinel-1-grd')body.query={'eo:cloud_cover':{lte:cloud}};
  try{
    const stacUrl=STAC_PROVIDERS[provider]||STAC_URL;
    const response=await fetch(stacUrl,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/geo+json'},body:JSON.stringify(body)});
    if(!response.ok)throw new Error(`${provider} STAC HTTP ${response.status}`);
    const data=await response.json();const items=(data.features||[]).filter(x=>x.properties?.datetime).sort((a,b)=>new Date(b.properties.datetime)-new Date(a.properties.datetime));
    currentItems=items;
    $('result-count').textContent=`${items.length} مشاهد`;$('status-text').textContent=`تم العثور على ${items.length} مشاهد مؤرخة تطابق مرشحات البحث.`;
    $('analysis-panel').hidden=!items.length;
    if(!items.length){$('results').innerHTML='<div class="empty"><span>⌕</span><b>لا توجد مشاهد مطابقة</b><p>وسّع الفترة الزمنية أو ارفع حد الغيوم أو غيّر الموقع.</p></div>';return;}
    items.forEach(item=>{if(item.geometry)footprintLayer.addData(item);$('results').appendChild(card(item));});
    if(footprintLayer.getLayers().length)map.fitBounds(footprintLayer.getBounds(),{padding:[25,25],maxZoom:13});
    renderTimeline();
  }catch(err){showError(`تعذر الاتصال بمصدر الصور: ${err.message}. تحقق من الاتصال ثم أعد المحاولة.`);}
  finally{button.disabled=false;button.innerHTML='<span>⌕</span> البحث عن المشاهد';}
}
function renderTimeline(){
  const timeline=$('timeline');
  const items=[...selectedItems.values()].sort((a,b)=>new Date(a.properties.datetime)-new Date(b.properties.datetime));
  timeline.innerHTML='';
  if(!items.length){timeline.innerHTML='<div class="timeline-empty">اختر مشهدين من بطاقات النتائج لبناء تسلسل زمني. يسقط الاختيار الإضافي تلقائيًا بعد المشهدين.</div>';return;}
  items.forEach((item,index)=>{
    const step=document.createElement('div');step.className='timeline-step';
    step.innerHTML=`<span>${index===0?'مرجع':'مقارنة'}</span><strong>${dateOnly(item.properties?.datetime)}</strong><small>${item.id}</small>`;
    timeline.appendChild(step);
  });
  $('analysis-status').textContent=items.length===2?'المشهدان جاهزان للمقارنة المحلية.':'اختر مشهدًا ثانياً للمقارنة.';
}
function previewUrl(item){
  const assets=item.assets||{};
  const asset=assets.thumbnail||assets.rendered_preview||assets.visual||assets.overview||assets.data;
  return asset?assetHref(asset):'';
}
async function loadPixels(url){
  if(!url)return null;
  const image=new Image();
  image.crossOrigin='anonymous';
  const loaded=await new Promise((resolve,reject)=>{image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('لا تسمح معاينة المصدر بقراءة بكسلاتها من المتصفح'));image.src=url;});
  const size=128,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(loaded,0,0,size,size);
  return ctx.getImageData(0,0,size,size).data;
}
function calculateVisualChange(a,b){
  let changed=0,total=0,brightnessDelta=0;
  for(let i=0;i<a.length;i+=4){
    if(a[i+3]<16||b[i+3]<16)continue;
    const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
    brightnessDelta+=delta/3;
    if(delta>45)changed++;
    total++;
  }
  return {percent:total?(changed/total)*100:0,brightnessDelta:total?brightnessDelta/total:0};
}
function confidenceLabel(percent){
  if(percent>=12)return {level:'مرتفع',className:'high'};
  if(percent>=5)return {level:'متوسط',className:'medium'};
  return {level:'منخفض',className:'low'};
}
function formatReport(items,metric,mode){
  const sorted=items.sort((a,b)=>new Date(a.properties.datetime)-new Date(b.properties.datetime));
  const first=sorted[0],second=sorted[1];
  const confidence=confidenceLabel(metric.percent||0);
  const modeText={
    change:'تغير بصري مرجّح',
    ndvi:'تحليل الغطاء النباتي',
    thermal:'مؤشرات حرارية',
    smoke:'مؤشرات الدخان والتغير الظاهري',
    excavation:'حفر ومناطق أرض مكشوفة',
    camouflage:'تمويه نباتي/ترابي وطرق وهمية',
    historical:'مواقع حفر قديمة',
    vehicles:'نشاط مركبات ومعدات',
    subsurface:'مؤشرات سطحية تحت سطحية (غير مثبتة)'
  }[mode];
  return `
    <div class="report-title"><div><span>تقرير آلي</span><h3>${modeText}</h3></div><strong class="confidence ${confidence.className}">ثقة ${confidence.level}</strong></div>
    <dl>
      <dt>الفترة الزمنية</dt><dd>${dateOnly(first.properties.datetime)} ← ${dateOnly(second.properties.datetime)}</dd>
      <dt>المكان</dt><dd>${$('lat').value}, ${$('lon').value}</dd>
      <dt>نسبة التغير المرئي</dt><dd>${(metric.percent||0).toFixed(2)}%</dd>
      <dt>دراسة ميدانية</dt><dd>${second.collection||$('collection').value}</dd>
    </dl>
    <p>${metric.note||'يتطلب التأكيد بمشهد ثنائي الطور أو مصدر حراري مستقل. لا يعتبر التغير بصريًا دليلًا آليًا على حادث أو نشاط بشري.'}</p>
    <div class="report-links">
      <a href="https://firms.modaps.eosdis.nasa.gov/map/" target="_blank" rel="noopener">خريطة الحرائق NASA FIRMS</a>
      <a href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noopener">NASA Worldview</a>
      <a href="${previewUrl(first)||'#'}" target="_blank" rel="noopener">المشهد المرجعي</a>
      <a href="${previewUrl(second)||'#'}" target="_blank" rel="noopener">مشهد المقارنة</a>
    </div>
  `;
}
async function runCompare(){
  const items=[...selectedItems.values()].sort((a,b)=>new Date(a.properties.datetime)-new Date(b.properties.datetime));
  if(items.length!==2){$('analysis-status').textContent='اختر مشهدين بالضبط.';return;}
  const unsuitable=items.filter(item=>{
    const assets=item.assets||{};
    return !(assets.thumbnail||assets.visual||assets.rendered_preview||assets.preview||assets.overview);
  });
  if(unsuitable.length){
    $('analysis-status').textContent='لا تتوفر معاينات قابلة للقراءة للحدثين؛ لا ينشأ تحليل وهمي.';
    $('evidence-grid').innerHTML='';
    $('ai-report').innerHTML='<p class="analysis-error">المشهد لا يحتوي أصل معاينة أو عنوان يمكن قراءته. افتح سجل STAC أو مزود الأصل وتحقق من الأصول قبل الاستنتاج.</p>';
    return;
  }
  const button=$('compare-button');button.disabled=true;$('analysis-status').textContent='جارٍ تنزيل المعاينات وقياس فرق البكسلات…';
  try{
    const [a,b]=await Promise.all([loadPixels(previewUrl(items[0])),loadPixels(previewUrl(items[1]))]);
    if(!a||!b)throw new Error('تعذر تحميل المعاينات.');
    const metric=calculateVisualChange(a,b);
    const mode=$('analysis-mode').value;
    const notes={
      change:'يُقاس الاختلاف من معاينات مصغّرة غير مقيدة، وقد ينتج عن الغيوم أو اختلاف الإضاءة أو الفصل الموسمي أو معالجة المصدر.',
      ndvi:'للتمييز الحقيقي للغطاء النباتي يلزم أشرطة الأحمر والقريب تحت الحمراء (Red/NIR) بنطاقات المصدر، وليس المعاينة المرئية وحدها.',
      thermal:'اللون المرئي لا يكشف الحرارة. استخدم حزم Landsat ST_B10 أو GOES/FIRMS ونطاقات حرارية مع تاريخ متزامن للتأكد.',
      smoke:'الهبوط البصري قد يشير للدخان أو الغيوم أو الظلال؛ يجب فحص قناة aerosol أو سلسلة حرارية مستقلة.'
    };
    metric.note=notes[mode];
    $('ai-report').innerHTML=formatReport(items,metric,mode);
    const result=GEOINTIntelligence.analyze({mode,percent:metric.percent,brightnessDelta:metric.brightnessDelta});
    currentReport=GEOINTIntelligence.reportObject(result,items,{lat:$('lat').value,lon:$('lon').value},$('provider').value);
    const cards=GEOINTIntelligence.evidenceCards(result,items,{lat:$('lat').value,lon:$('lon').value});
    $('evidence-grid').innerHTML=cards.map(card=>`
      <article class="evidence-card">
        <span>${card.title}</span><strong>${dateOnly(card.date)}</strong>
        <small>${card.source}</small><code>${card.id}</code>
      </article>
    `).join('');
    $('evidence-grid').insertAdjacentHTML('beforeend',`
      <article class="evidence-card findings-card">
        <span>استنتاجات آلية</span><strong>${result.confidence}</strong>
        <small>${result.findings.join(' ')}</small>
        <code>${result.limit}</code>
      </article>
    `);
    renderTradecraft(currentReport.tradecraft);
    $('analysis-status').textContent='اكتمل التحليل المحلي؛ راجع القيود ومصدر البيانات.';
  }catch(err){$('analysis-status').textContent=err.message;$('ai-report').innerHTML=`<p class="analysis-error">${err.message}. جرّب مشهدين بصريين من Sentinel-2 أو Landsat.</p>`;}
  finally{button.disabled=false;}
}
function renderTradecraft(tradecraft){
  if(!tradecraft)return;
  $('tradecraft-panel').hidden=false;
  $('report-id').textContent=`REPORT: ${tradecraft.report_id}`;
  $('key-judgment').textContent=tradecraft.key_judgment;
  $('decision-significance').textContent=tradecraft.decision_significance;
  $('collection-gap').textContent=tradecraft.collection_gap;
  $('hypothesis-matrix').innerHTML=`
    <div class="matrix-row"><strong>الفرضية</strong><strong>دعم</strong><strong>تعارض</strong><strong>ملاحظة</strong></div>
    ${tradecraft.hypotheses.map(hypothesis=>`
      <div class="matrix-row">
        <strong>${hypothesis.name}</strong>
        <span class="matrix-cell ${hypothesis.evidence==='support'?'support':'neutral'}">${hypothesis.evidence==='support'?'أقوى':'—'}</span>
        <span class="matrix-cell ${hypothesis.evidence==='conflict'?'conflict':'neutral'}">${hypothesis.evidence==='conflict'?'ضعيف':'—'}</span>
        <span class="matrix-cell neutral">${hypothesis.rationale}</span>
      </div>`).join('')}
  `;
  $('source-assessment').innerHTML=tradecraft.source_assessment.map(source=>`
    <div class="source-row"><span>${source.rating}</span> · ${source.label}<br>${source.value}</div>
  `).join('');
  $('collection-plan').innerHTML=tradecraft.collection_plan.map((item,index)=>`
    <div class="plan-row"><strong>${String(index+1).padStart(2,'0')}</strong> · ${item}</div>
  `).join('');
  $('audit-chain').innerHTML=`
    <div class="audit-row"><strong>المصدر</strong> · STAC item IDs وروابط self وassets</div>
    <div class="audit-row"><strong>الوقت</strong> · تاريخ الالتقاط، وليست تاريخ الرفع أو المعالجة</div>
    <div class="audit-row"><strong>التنزيل</strong> · تقرير JSON/CSV/HTML محكوم بعنوان التقرير</div>
  `;
  const judgmentClass=currentReport?.analysis?.confidence?.includes('مرتفع')?'medium':currentReport?.analysis?.confidence?.includes('متوسط')?'medium':'low';
  $('judgment-confidence').className=`confidence ${judgmentClass}`;
  $('judgment-confidence').textContent=`ثقة تحليلية: ${currentReport?.analysis?.confidence||'غير محسومة'}`;
}
$('compare-button').addEventListener('click',runCompare);
$('export-json').addEventListener('click',()=>{
  if(!currentReport){$('analysis-status').textContent='شغّل المقارنة قبل تصدير دليل الأدلة.';return;}
  GEOINTIntelligence.downloadJson(currentReport);
});
$('export-html').addEventListener('click',()=>{
  if(!currentReport){$('analysis-status').textContent='شغّل المقارنة قبل تصدير التقرير.';return;}
  GEOINTIntelligence.downloadHtml(currentReport);
});
$('export-csv').addEventListener('click',()=>{
  if(!currentReport){$('analysis-status').textContent='شغّل المقارنة قبل تصدير جدول الأدلة.';return;}
  GEOINTIntelligence.downloadCsv(currentReport);
});
$('export-pdf').addEventListener('click',()=>{
  if(!currentReport){$('analysis-status').textContent='شغّل المقارنة قبل إنشاء تقرير PDF.';return;}
  GEOINTIntelligence.printPdf(currentReport);
});
function updateSourceLabel(){
  const providerNames={'earth-search':'Earth Search (عام)','planetary-computer':'Microsoft Planetary Computer (عام)'};
  const collectionNames={'sentinel-2-l2a':'Sentinel-2 L2A','landsat-c2-l2':'Landsat C2 L2','sentinel-1-grd':'Sentinel-1 GRD'};
  const note=document.querySelector('.source-note');
  if(note)note.querySelector('span').textContent=`${providerNames[$('provider')?.value]||''} · ${collectionNames[$('collection')?.value]||''}`;
  const detail=$('source-note-detail');
  if(detail)detail.textContent=$('provider')?.value==='planetary-computer'
    ? 'بحث الكتالوج عام؛ قد تتطلب روابط الأصول توقيعًا أو شروط وصول خاصة بالمجموعة.'
    : 'فهرس عام مجاني؛ الدقة والتوفر يعتمدان على مجموعة البيانات والمصدر.';
}
$('provider')?.addEventListener('change',updateSourceLabel);
$('collection')?.addEventListener('change',updateSourceLabel);
updateSourceLabel();
function showError(message){$('status-text').textContent=message;$('results').innerHTML=`<div class="empty"><span>!</span><b>تعذر تنفيذ البحث</b><p>${message}</p></div>`;$('result-count').textContent='0 مشاهد';}
$('search-form').addEventListener('submit',runSearch);
if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
