const STAC_URL = 'https://earth-search.aws.element84.com/v1/search';
const map = L.map('map', { zoomControl: true }).setView([15.439904, 44.165822], 12);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
let centerMarker = L.marker([15.439904, 44.165822]).addTo(map);
let searchCircle = L.circle([15.439904, 44.165822], { radius: 3000, color: '#65d5b0', weight: 1.5, fillOpacity: .07 }).addTo(map);
let footprintLayer = L.geoJSON(null, { style: { color: '#65d5b0', weight: 2, fillColor: '#65d5b0', fillOpacity: .09 } }).addTo(map);
const $ = id => document.getElementById(id);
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
function circlePolygon(lon, lat, radiusKm, points=48) {
  const coords=[]; const rLat=radiusKm/110.574; const rLon=radiusKm/(111.320*Math.cos(lat*Math.PI/180));
  for(let i=0;i<points;i++){const a=2*Math.PI*i/points;coords.push([lon+rLon*Math.cos(a),lat+rLat*Math.sin(a)]);} coords.push(coords[0]);
  return {type:'Polygon',coordinates:[coords]};
}
function dateOnly(value){ return value ? new Date(value).toISOString().slice(0,10) : 'غير متوفر'; }
function assetHref(asset){ return asset?.href || ''; }
function card(item){
  const assets=item.assets||{}; const thumb=assets.thumbnail||assets.rendered_preview||assets.visual||assets.overview;
  const imageUrl=thumb?assetHref(thumb):''; const original=assets.visual||assets.data||assets['red']||assets.thumbnail;
  const acquired=item.properties?.datetime||item.properties?.['start_datetime']||null;
  const cloud=item.properties?.['eo:cloud_cover'];
  const title=item.properties?.['title']||item.id;
  const source=item.collection||'Sentinel-2 L2A';
  const div=document.createElement('article'); div.className='scene';
  const img=document.createElement('img'); img.alt='معاينة المشهد الفضائي'; img.loading='lazy'; if(imageUrl)img.src=imageUrl; else img.alt='لا تتوفر معاينة لهذا المشهد'; div.appendChild(img);
  const body=document.createElement('div');body.className='scene-body';
  const h=document.createElement('h3');h.textContent=title;body.appendChild(h);
  const rows=[['تاريخ الالتقاط',dateOnly(acquired)],['المصدر',source],['الغيوم',Number.isFinite(cloud)?`${cloud.toFixed(1)}%`:'غير متوفر'],['معرّف المصدر',item.id]];
  rows.forEach(([k,v])=>{const row=document.createElement('div');row.className='meta';const a=document.createElement('span');a.textContent=k;const b=document.createElement('strong');b.textContent=v;row.append(a,b);body.appendChild(row);});
  const actions=document.createElement('div');actions.className='scene-actions';
  const details=document.createElement('a');details.href=item.links?.find(x=>x.rel==='self')?.href||'#';details.target='_blank';details.rel='noopener';details.textContent='سجل STAC';
  const originalLink=document.createElement('a');originalLink.href=assetHref(original)||details.href;originalLink.target='_blank';originalLink.rel='noopener';originalLink.textContent='الأصل / البيانات';
  actions.append(details,originalLink);body.appendChild(actions);div.appendChild(body);return div;
}
async function runSearch(e){
  e.preventDefault(); const lat=Number($('lat').value),lon=Number($('lon').value),radius=Number($('radius').value),start=$('start').value,end=$('end').value,cloud=Number($('cloud').value);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return showError('الإحداثيات غير صحيحة.');
  if(!start||!end||start>end)return showError('تحقق من نطاق التاريخ.');
  if(radius<1||radius>100)return showError('نطاق البحث يجب أن يكون بين 1 و100 كيلومتر.');
  updateLocation(lat,lon);map.fitBounds(searchCircle.getBounds(),{padding:[20,20]});
  const button=$('search-button');button.disabled=true;button.textContent='جارٍ البحث في الأرشيف…';$('status-text').textContent='الاتصال بفهرس STAC العام…';$('results').innerHTML='';footprintLayer.clearLayers();
  const body={collections:['sentinel-2-l2a'],intersects:circlePolygon(lon,lat,radius),datetime:`${start}T00:00:00Z/${end}T23:59:59Z`,limit:100,query:{'eo:cloud_cover':{lte:cloud}}};
  try{
    const response=await fetch(STAC_URL,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/geo+json'},body:JSON.stringify(body)});
    if(!response.ok)throw new Error(`STAC HTTP ${response.status}`);
    const data=await response.json();const items=(data.features||[]).filter(x=>x.properties?.datetime).sort((a,b)=>new Date(b.properties.datetime)-new Date(a.properties.datetime));
    $('result-count').textContent=`${items.length} مشاهد`;$('status-text').textContent=`تم العثور على ${items.length} مشاهد مؤرخة تطابق مرشحات البحث.`;
    if(!items.length){$('results').innerHTML='<div class="empty"><span>⌕</span><b>لا توجد مشاهد مطابقة</b><p>وسّع الفترة الزمنية أو ارفع حد الغيوم أو غيّر الموقع.</p></div>';return;}
    items.forEach(item=>{if(item.geometry)footprintLayer.addData(item);$('results').appendChild(card(item));});
    if(footprintLayer.getLayers().length)map.fitBounds(footprintLayer.getBounds(),{padding:[25,25],maxZoom:13});
  }catch(err){showError(`تعذر الاتصال بمصدر الصور: ${err.message}. تحقق من الاتصال ثم أعد المحاولة.`);}
  finally{button.disabled=false;button.innerHTML='<span>⌕</span> البحث عن المشاهد';}
}
function showError(message){$('status-text').textContent=message;$('results').innerHTML=`<div class="empty"><span>!</span><b>تعذر تنفيذ البحث</b><p>${message}</p></div>`;$('result-count').textContent='0 مشاهد';}
$('search-form').addEventListener('submit',runSearch);
