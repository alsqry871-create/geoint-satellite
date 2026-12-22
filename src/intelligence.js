(function () {
  'use strict';

  const MODE_PROFILES = {
    excavation: {
      title: 'حفر ومناطق أرض مكشوفة',
      indicators: ['ارتفاع الانعكاس الترابي', 'تغير خطي أو دائري', 'تعرض سطح جديد', 'اختلاف الرادار'],
      limit: 'لا يثبت الحفر وجود حفر أو عمقًا؛ قد تكون السطوح المكشوفة بناءً أو تآكلًا أو زراعة موسمية.'
    },
    camouflage: {
      title: 'تمويه نباتي وترابي',
      indicators: ['تباين بصري غير طبيعي', 'فصل اصطناعي NDVI/SAR', 'تشكلات هندسية', 'تطابق ترابي محدود'],
      limit: 'لا يكشف التمويه وحده؛ يتطلب SAR ثنائي التاريخ ومقارنة المعالجة الأصلية.'
    },
    historical: {
      title: 'مواقع حفر قديمة',
      indicators: ['دورات تغيير متكررة', 'تدرجات ترابية مستمرة', 'حواف هندسية قديمة', 'بقايا مسارات'],
      limit: 'يعتمد التعرف التاريخي على استمرار الأرشيف وغياب الصور؛ لا يمكن تثبيت عمر الحفر بدقة دقيقة.'
    },
    vehicles: {
      title: 'نشاط مركبات ومعدات',
      indicators: ['مسارات متتابعة', 'ردود RVI/SAR', 'غبار ثانوي', 'تغيرات نقطة المصدر'],
      limit: 'لا تعطي الصور العامة رقم مركبات موثوقًا ولا هوية المعدات أو الانبعاثات.'
    },
    subsurface: {
      title: 'تحليل مؤشرات تحت سطحية',
      indicators: ['تشوهات سطحية', 'تدرجات رطوبة', 'فروق NDVI', 'طيف حراري غير طبيعي'],
      limit: 'لا يوجد مستشعر بصري قادر على كشف الحفريات تحت الأرض مباشرة في هذه المنصة؛ يلزم رادار اختراق أرضي أو مسح جيولوجي.'
    },
    thermal: {
      title: 'الوميض الحراري والانبعاثات',
      indicators: ['قيمة بكسلية حرارية', 'وميض عابر', 'تجمعات نقطية', 'اتساق Landsat/FIRMS'],
      limit: 'يلزم Landsat ST_B10 أو GOES/FIRMS أو EMIT؛ لا يكفي الألوان المرئية لتقدير الحرارة أو الانبعاث.'
    },
    smoke: {
      title: 'الدخان والهبوط المرئي',
      indicators: ['عمود متناثر', 'أثير/رياح مهيمنة', 'هبوط في الخضرة', 'تغير حراري منفصل'],
      limit: 'الدخان والغيوم والسحب المعدنية والظلال يمكن أن تتشابه بصريًا.'
    },
    ndvi: {
      title: 'تحليل الغطاء النباتي NDVI',
      indicators: ['فروق Red/NIR', 'هبوط موسمي', 'تغيير كتلة حيوية', 'حدود هندسية'],
      limit: 'يتطلب نطاقات Red وNIR معدلة؛ لا يثبت سبب الانخفاض.'
    },
    change: {
      title: 'رصد التغيرات البصري',
      indicators: ['فرق رقمي موزون', 'تغير سطوع', 'تغير لوني', 'تجمع بكسلي'],
      limit: 'قد تنتج القيم عن الغيوم والإضاءة واتجاه الشمس والموسمية.'
    }
  };

  function analyze(options) {
    const mode = options.mode || 'change';
    const profile = MODE_PROFILES[mode] || MODE_PROFILES.change;
    const percent = Number.isFinite(options.percent) ? options.percent : 0;
    const brightness = Number.isFinite(options.brightnessDelta) ? options.brightnessDelta : 0;
    let confidence = 'منخفض';
    if (percent >= 12 && brightness >= 12) confidence = 'متوسط إلى مرتفع';
    else if (percent >= 5) confidence = 'متوسط';

    const findings = [];
    if (mode === 'subsurface') {
      findings.push('لا توجد نتيجة مثبتة تحت سطحية؛ كل مؤشر سطحي يحتاج مسحًا متخصصًا.');
    } else if (mode === 'vehicles') {
      findings.push(percent >= 5
        ? 'يوجد تغير بصري كافٍ لفرض احتمال مسارات أو نشاط معدات، لكنه غير محدد.'
        : 'لم تظهر نقطة تغير بصري قوية تدعم فرض نشاط مركبات.');
    } else if (mode === 'historical') {
      findings.push(percent >= 5
        ? 'يوجد تباين قابل للمقارنة يدعم فحص أثر قديم على التسلسل الزمني.'
        : 'التسلسل الحالي لا يقدم دليل بصري قوي لموقع قديم.');
    } else {
      findings.push(percent >= 12
        ? 'تغير بصري واسع يتطلب تحققًا متعدد المصادر.'
        : percent >= 5
          ? 'تغير بصري محدود يدعم فرضية تحتاج تحققًا.'
          : 'التغير الحالي ضعيف ولا يثبت حدثًا.');
    }

    return {
      mode,
      title: profile.title,
      confidence,
      percent,
      brightness,
      indicators: profile.indicators,
      findings,
      limit: profile.limit
    };
  }

  function evidenceCards(result, items, location) {
    const cards = [];
    items.forEach((item, index) => {
      cards.push({
        title: index === 0 ? 'مرجع الأثر' : 'مشهد المقارنة',
        date: item.properties && item.properties.datetime ? item.properties.datetime : '',
        source: item.collection || '',
        id: item.id || '',
        location: `${location.lat}, ${location.lon}`
      });
    });
    cards.push({
      title: 'طبقات تحقق مستحبة',
      date: 'مستقل',
      source: 'NASA FIRMS / Worldview / Sentinel-1 / Landsat',
      id: result.mode,
      location: `${location.lat}, ${location.lon}`
    });
    return cards;
  }

  function reportObject(result, items, location) {
    return {
      schema: 'geoint-satellite/analytical-report/v1',
      generated_at: new Date().toISOString(),
      location,
      analysis: result,
      observations: items.map(item => ({
        id: item.id,
        collection: item.collection,
        acquired_at: item.properties && item.properties.datetime,
        cloud_cover: item.properties && item.properties['eo:cloud_cover'],
        stac: item.links && item.links.find(link => link.rel === 'self') ? item.links.find(link => link.rel === 'self').href : ''
      })),
      disposition: 'تحليل إشاري، لا يمثل حُكمًا استخبارياً نهائيًا.',
      prohibited_claim: 'لا توجد في هذه المنصة قدرة مثبتة لكشف عبوات، مركبات فردية، هويات أو جيولوجيا تحت سطحية.'
    };
  }

  function downloadJson(report) {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `geoint-report-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function downloadHtml(report) {
    const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>GEOINT Report</title>
      <style>body{font-family:Tahoma,Arial,sans-serif;background:#f4f7f8;color:#17202a;padding:40px}main{max-width:900px;margin:auto;background:white;padding:30px;border:1px solid #ccd8dc}h1{color:#176a55}.muted{color:#60717a}.card{border-right:4px solid #65d5b0;padding:12px;background:#eef8f4;margin:10px 0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd8dc;padding:8px;text-align:right}</style>
      <main><h1>${escape(report.analysis.title)}</h1><p class="muted">${escape(report.generated_at)} · ثقة: ${escape(report.analysis.confidence)}</p>
      <div class="card">${escape(report.analysis.findings.join(' '))}</div>
      <h2>الملاحظات الرقمية</h2><table><tr><th>المؤشر</th><td>${escape(report.analysis.percent.toFixed(2))}% تغير</td></tr><tr><th>الموقع</th><td>${escape(report.location.lat)}, ${escape(report.location.lon)}</td></tr></table>
      <h2>المشاهد</h2>${report.observations.map(item => `<div class="card"><b>${escape(item.collection)}</b><br>${escape(item.id)}<br>${escape(item.acquired_at)}<br><a href="${escape(item.stac)}">سجل STAC</a></div>`).join('')}
      <h2>القيود</h2><p>${escape(report.analysis.limit)}</p><p>${escape(report.prohibited_claim)}</p></main>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `geoint-report-${new Date().toISOString().slice(0, 10)}.html`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  window.GEOINTIntelligence = { analyze, evidenceCards, reportObject, downloadJson, downloadHtml };
})();
