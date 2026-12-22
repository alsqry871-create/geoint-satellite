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

  function buildTradecraft(result, items, location) {
    const observationCount = items.length;
    const datedObservations = items.filter(item => item.properties && item.properties.datetime).length;
    const cloudValues = items.map(item => item.properties && item.properties['eo:cloud_cover']).filter(value => Number.isFinite(value));
    const averageCloud = cloudValues.length ? cloudValues.reduce((sum, value) => sum + value, 0) / cloudValues.length : null;
    const independentSources = [...new Set(items.map(item => item.collection || 'source').filter(Boolean))].length;

    const hypotheses = [
      { name: 'تغير فعلي موثق', evidence: result.percent >= 12 ? 'support' : result.percent >= 5 ? 'neutral' : 'conflict', rationale: 'التغير الرقمي أعيد قياسه بين مشهدين مؤرخين.' },
      { name: 'تغير بسبب موسمية/إضاءة', evidence: result.percent < 5 ? 'support' : 'neutral', rationale: 'غياب ظاهرة قوية لا ينفي الاختلاف الموسمي أو الإضاءة.' },
      { name: 'نتيجة من الغيوم/المعالجة', evidence: averageCloud !== null && averageCloud >= 10 ? 'support' : 'neutral', rationale: averageCloud !== null ? `متوسط الغيوم المعلن ${averageCloud.toFixed(1)}%.` : 'الغيوم غير مثبتة في بيانات المشهد.' }
    ];

    const collectionPlan = [
      'جمع مشاهد إضافية من تاريخ محايد للشمس لتقليل أثر الزاوية والإضاءة.',
      'مطابقة المشاهد تاريخيًا ومكانيًا والتحقق من COREGISTERED raster وCRS متطابق.',
      'إضافة مصدر مستقل: Sentinel-1 للرادار، Landsat للحرارة، وNASA FIRMS للفرصة الحرارية.',
      'تسجيل فجوات الجمع، الغيوم، الافتقار للنطاقات، وسلسلة المعالجة لدى المزود.'
    ];

    const judgment = result.percent >= 12
      ? 'يوجد تباين بصري واسع يتطلب تحققًا تقنيًا ومصدرًا مستقلًا.'
      : result.percent >= 5
        ? 'يوجد تباين بصري محدود، ولا يثبت أن التغير ناتج عن حدث بعينه.'
        : 'لا يدعم الدليل البصري الحالي حكمًا إيجابيًا قويًا، ويظل التفسير البديل قائمًا.';

    return {
      report_id: `GEO-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().slice(0, 8).toUpperCase() : `${Date.now().toString(36).toUpperCase()}`}`,
      key_judgment: judgment,
      decision_significance: result.percent >= 12 ? 'يتطلب فحصًا عاجلًا متعدد المصادر' : 'يتطلب متابعة وتحسين جودة الأدلة',
      collection_gap: independentSources < 2
        ? 'لا يوجد حتى الآن تحقق مستقل من مستشعر ثاني؛ الدليل أحادي المصدر.'
        : 'توجد مصادر مجموعة متنوعة؛ يلزم مطابقة زمنية ومكانية دقيقة.',
      hypotheses,
      collection_plan: collectionPlan,
      source_assessment: [
        { rating: 'A', label: 'جدارة المصدر', value: 'مؤسسة STAC عامة موثقة أو مزود مسجل، مع رابط أصل قابل للتحقق.' },
        { rating: '2', label: 'دقة المعلومة', value: `${datedObservations}/${observationCount} مشاهد مؤرخة؛ تاريخ الالتقاط، لا تاريخ الرفع، هو معيار الفصل.` },
        { rating: 'LIMITED', label: 'حالة التحليل', value: 'معاينة مصغرة لا توفر orthorectified pixel-geolocation وتجانس طيفيًا.' }
      ]
    };
  }

  function reportObject(result, items, location, provider) {
    const tradecraft = buildTradecraft(result, items, location);
    return {
      schema: 'geoint-satellite/analytical-report/v1',
      generated_at: new Date().toISOString(),
      location,
      catalog_provider: provider,
      tradecraft,
      data_grade: 'معاينات STAC أصلية عند توفرها؛ المقارنة البكسلية ليست تحليلاً جغرافيًا مسندًا أو Raster orthorectified.',
      geometry_status: 'غير مسند تلقائيًا؛ يلزم COREGISTERED rasters وEPSG متطابق ومصدر غطاء ارتفاع.',
      analysis: result,
      observations: items.map(item => ({
        id: item.id,
        collection: item.collection,
        acquired_at: item.properties && item.properties.datetime,
        cloud_cover: item.properties && item.properties['eo:cloud_cover'],
        stac: item.links && item.links.find(link => link.rel === 'self') ? item.links.find(link => link.rel === 'self').href : ''
      })),
      methodology: {
        spatial_comparison: 'تناظري بصري خشن ومقارنة فرق بكسلي على معاينات مصغرة.',
        temporal_comparison: 'فرز المشاهد بحسب تاريخ الالتقاط، لا بحسب تاريخ الرفع.',
        confidence_model: 'ثقة مبنية على اتساع التغير وفرق السطوع فقط؛ ليست احتمالية ختامية.',
        external_validation: 'NASA FIRMS وWorldview وSentinel-1 وLandsat المطلوبة للتحقق المستقل.'
      },
      quality_control: {
        cloud_filter: 'مرشح الغيوم متاح للعينات التي تحتوي eo:cloud_cover.',
        provenance: 'معرّفات STAC وتواريخ الالتقاط روابط المصدر محفوظة.',
        unresolved_biases: ['اختلاف الإضاءة', 'الموسمية', 'الغيوم والظلال', 'فرق المعالجة', 'عدم تغطية Pixel-accurate']
      },
      alternative_hypotheses: [
        'تغير موسمي طبيعي في الغطاء أو الرطوبة',
        'تآكل أو بناء أو زراعة غير موضوع التحليل',
        'فرق سحاب وظل واتجاه إضاءة',
        'اختلاف معايرة أو تصحيح مزود STAC'
      ],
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

  function downloadCsv(report) {
    const rows = [
      ['schema', 'report_id', 'location_lat', 'location_lon', 'analysis', 'confidence', 'percent', 'key_judgment', 'observation_id', 'collection', 'acquired_at', 'cloud_cover', 'stac'],
      ...report.observations.map(item => [
        report.schema,
        report.tradecraft.report_id,
        report.location.lat,
        report.location.lon,
        report.analysis.title,
        report.analysis.confidence,
        report.analysis.percent,
        report.tradecraft.key_judgment,
        item.id,
        item.collection,
        item.acquired_at,
        item.cloud_cover ?? '',
        item.stac
      ])
    ];
    const csv = rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `geoint-observations-${new Date().toISOString().slice(0, 10)}.csv`;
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
      <p>فهرس الكتالوج: ${escape(report.catalog_provider)}</p>
      <h2>المنهجية وضبط الجودة</h2><table><tr><th>المقارنة المكانية</th><td>${escape(report.methodology.spatial_comparison)}</td></tr><tr><th>المقارنة الزمنية</th><td>${escape(report.methodology.temporal_comparison)}</td></tr><tr><th>نموذج الثقة</th><td>${escape(report.methodology.confidence_model)}</td></tr><tr><th>التحقق الخارجي</th><td>${escape(report.methodology.external_validation)}</td></tr><tr><th>درجة البيانات</th><td>${escape(report.data_grade)}</td></tr><tr><th>حالة الهندسة</th><td>${escape(report.geometry_status)}</td></tr></table>
      <h2>المشاهد</h2>${report.observations.map(item => `<div class="card"><b>${escape(item.collection)}</b><br>${escape(item.id)}<br>${escape(item.acquired_at)}<br><a href="${escape(item.stac)}">سجل STAC</a></div>`).join('')}
      <h2>الفرضيات البديلة</h2><ul>${report.alternative_hypotheses.map(item => `<li>${escape(item)}</li>`).join('')}</ul>
      <h2>الحكم التحليلي الرئيسي</h2><div class="card">${escape(report.tradecraft.key_judgment)}</div>
      <h2>مصفوفة الفرضيات المتنافسة</h2><table><tr><th>الفرضية</th><th>الحالة</th><th>التبرير</th></tr>${report.tradecraft.hypotheses.map(item=>`<tr><td>${escape(item.name)}</td><td>${escape(item.evidence)}</td><td>${escape(item.rationale)}</td></tr>`).join('')}</table>
      <h2>خطة جمع الإضافية</h2><ol>${report.tradecraft.collection_plan.map(item=>`<li>${escape(item)}</li>`).join('')}</ol>
      <h2>تقييم المصادر وسلسلة الحيازة</h2><table><tr><th>التقييم</th><th>البند</th><th>الدليل</th></tr>${report.tradecraft.source_assessment.map(item=>`<tr><td>${escape(item.rating)}</td><td>${escape(item.label)}</td><td>${escape(item.value)}</td></tr>`).join('')}</table>
      <h2>القيود</h2><p>${escape(report.analysis.limit)}</p><p>${escape(report.prohibited_claim)}</p></main>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `geoint-report-${new Date().toISOString().slice(0, 10)}.html`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function printPdf(report) {
    const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) {
      downloadHtml(report);
      return;
    }
    win.document.write(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>GEOINT Technical Report</title>
      <style>@page{size:A4;margin:12mm}body{font-family:Tahoma,Arial,sans-serif;color:#17202a}h1,h2{color:#176a55}.header{border-bottom:3px solid #65d5b0;padding-bottom:10px}.card{border-right:4px solid #65d5b0;padding:10px;background:#eef8f4;margin:8px 0;break-inside:avoid}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd8dc;padding:7px;text-align:right}footer{margin-top:20px;border-top:1px solid #ccd8dc;color:#60717a;font-size:10px}</style>
      <main><header class="header"><h1>${escape(report.analysis.title)}</h1><p>GEOINT Satellite · ${escape(report.generated_at)}</p></header>
      <h2>ملخص تنفيذي</h2><div class="card">${escape(report.analysis.findings.join(' '))}</div>
      <h2>منهجية وتحليل مؤشرات</h2><table><tr><th>الموقع</th><td>${escape(report.location.lat)}, ${escape(report.location.lon)}</td></tr><tr><th>الثقة الرقمية</th><td>${escape(report.analysis.confidence)}</td></tr><tr><th>التغير المرئي</th><td>${escape(report.analysis.percent.toFixed(2))}%</td></tr><tr><th>المؤشرات</th><td>${escape(report.analysis.indicators.join(' · '))}</td></tr></table>
      <p>فهرس الكتالوج: ${escape(report.catalog_provider)}</p>
      <h2>المشاهد والدليل</h2>${report.observations.map(item => `<div class="card"><b>${escape(item.collection)} — ${escape(item.id)}</b><br>التاريخ: ${escape(item.acquired_at)} · الغيوم: ${escape(item.cloud_cover ?? 'غير متوفر')}<br>${escape(item.stac)}</div>`).join('')}
      <h2>الفرضيات البديلة</h2><p>التغيّر الموسمي، الاختلافات الشمسية، الغيوم، الظلال، معالجة المزود، والبناء غير المقصود محتملة وقد تنتج نمطًا مطابقًا جزئيًا.</p>
      <h2>الحكم التحليلي</h2><div class="card">${escape(report.tradecraft.key_judgment)}</div>
      <h2>مصفوفة الفرضيات المتنافسة</h2><table><tr><th>الفرضية</th><th>الحالة</th><th>التبرير</th></tr>${report.tradecraft.hypotheses.map(item=>`<tr><td>${escape(item.name)}</td><td>${escape(item.evidence)}</td><td>${escape(item.rationale)}</td></tr>`).join('')}</table>
      <h2>خطة جمع الإضافة</h2><ol>${report.tradecraft.collection_plan.map(item=>`<li>${escape(item)}</li>`).join('')}</ol>
      <h2>درجة البيانات والهندسة</h2><p>${escape(report.data_grade)}</p><p>${escape(report.geometry_status)}</p>
      <h2>القيود</h2><p>${escape(report.analysis.limit)}</p><p>${escape(report.disposition)}</p><p>${escape(report.prohibited_claim)}</p>
      <footer>تقرير إشاري قابل للتدقيق؛ لا يستخدم بديلاً عن مسح ميداني أو بيانات محكومة الحقوق.</footer></main>`);
    win.document.close();
    setTimeout(() => win.print(), 300);
  }

  window.GEOINTIntelligence = { analyze, evidenceCards, reportObject, downloadJson, downloadHtml, downloadCsv, printPdf };
})();
