# نموذج البيانات — التصميم المستهدف

هذه مواصفة المرحلة التالية؛ النسخة 0.1 تقرأ عناصر STAC مباشرة ولا تحفظ سجلات في قاعدة بيانات.

## image_record

- `image_id`: UUID ثابت داخلياً، لا يُشتق من ترتيب الفهرسة.
- `project_id`: UUID للمشروع والحدود الأمنية.
- `source`: اسم المجموعة/المزوّد.
- `source_item_id`: معرّف العنصر لدى المصدر؛ مع قيد uniqueness مركب مع source.
- `title`, `description`, `tags`.
- `acquired_at`: وقت الالتقاط بصيغة UTC أو NULL.
- `acquisition_time_status`: `verified | estimated | unknown`.
- `uploaded_at`, `metadata_updated_at`: منفصلان عن وقت الالتقاط.
- `acquired_at_epoch`: Unix seconds، لا يُملأ إلا إذا كان وقت الالتقاط صالحاً.
- `representative_point`: Point 4326 للبحث التقريبي.
- `footprint`: Polygon/MultiPolygon 4326 للتغطية الكاملة.
- `gsd_m`: الدقة الأرضية بالمتر؛ NULL عند عدم توفرها.
- `cloud_cover_percent`: نسبة من 0 إلى 100؛ NULL عند عدم توفرها.
- `preview_asset_ref`, `original_asset_ref`, `license`, `processing_status`, `quality_status`.

## report_record

`report_id`, `project_id`, `title`, `summary`, `search_text`, `period_start`, `period_end`, `issued_at`, `area`, `methodology`, `limitations`, `confidence_value`, `confidence_method`, `status`, `viewer_ref`, `download_ref`.

## علاقات ومزامنة

- `report_images(report_id, image_id, role, source_snapshot)` تحفظ العلاقة الكاملة.
- `analyses(analysis_id, project_id, algorithm, version, input_image_ids, output_refs, metrics, created_at)`.
- `index_outbox(event_id, entity_id, operation, payload_version, status, attempts, next_retry_at)` لضمان إعادة المحاولة دون تكرار.
- لا تُرسل مفاتيح خاصة أو روابط تنزيل مؤقتة إلى فهرس عام.

## قواعد زمنية ومكانية

1. الصور ذات `acquisition_time_status != verified` لا تظهر ضمن بحث يتطلب تاريخ التقاط موثقاً.
2. لا يُستخدم `uploaded_at` بديلاً عن `acquired_at`.
3. البحث حول نقطة يستخدم `representative_point` كمرشح أولي فقط.
4. إثبات تغطية منطقة الدراسة يعتمد تقاطع `footprint` مع هندسة منطقة الدراسة، لا نقطة المركز.
5. يجب التحقق من CRS وتحويل الهندسة إلى EPSG:4326 قبل الفهرسة.

## مزودات STAC

- AWS Earth Search للفهرسة العامة.
- Microsoft Planetary Computer لمجموعات Sentinel وLandsat وطبقات STAC متخصصة.
- Copernicus Data Space STAC كمصدر مؤسسي بديل.
- كل نتيجة تحفظ مزود البحث ومعرّف العنصر ورابط STAC؛ مزودات بديلة لا تعتبر تطابقًا استنتاجيًا.

## تقرير التحليل الفني

- `report_schema`, `generated_at`, ونسخة المنهجية.
- ملخص تنفيذي، الجدول الزمني، مشاهد المصدر، الفرضيات البديلة، جودة البيانات، القيود، والتحقق الخارجي.
- دليل JSON وCSV للتدقيق الآلي، وتقرير HTML للطباعة أو الحفظ بصيغة PDF.
- لا يُعامل فرق البكسلات كتقييم نهائي للحادث؛ الثقة الأولية إشارية فقط.
