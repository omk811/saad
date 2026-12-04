# إعداد إشعارات سعد
1. Cloudflare Workers Builds: name سعد بالاسم التقني saad-notifications، Path /notifications، Build command npm install، Deploy command npx wrangler deploy، Preview builds off.
2. أنشئ D1 باسم saad-push-db. نفذ محتويات schema.sql في Console. اربطها بالـ Worker باسم DB. لا تُضف مفاتيح خاصة إلى GitHub.
3. من جهازك داخل notifications نفذ npm install ثم npx web-push generate-vapid-keys. أضف Public Key وPrivate Key في Settings > Variables and Secrets باسم VAPID_PUBLIC_KEY وVAPID_PRIVATE_KEY (الأخير Secret). احتفظ بالمفتاح الخاص سريًا.
4. التقويم تلقائي في calendar.mjs للفصلين: 6–17 ديسمبر 2026 و31 يناير–31 مايو 2027، مع استثناء الجمعة والسبت ويوم المعلم وفترات الأعياد التقديرية. لم تعد قائمة school_days القديمة شرطًا للإرسال. تُنشأ school_day_overrides تلقائيًا: لإيقاف يوم طارئ نفذ INSERT INTO school_day_overrides(date,closed) VALUES ('YYYY-MM-DD',1) ON CONFLICT(date) DO UPDATE SET closed=1; يمكن إدخال bells كصفيف JSON لثماني حصص مؤكدة وتحديد closed=0. لا إرسال بمواعيد غير مؤكدة في رمضان المتوقع من 8 فبراير أو بعد 25 مارس؛ حدّث الأوقات والتواريخ بناء على القرارات الرسمية.
5. افتح رابط Worker /health. يجب أن يكون ready true بعد الربط. أرسل رابط Worker العام فقط لتوصيله بالواجهة.
6. اختبر اشتراكًا واحدًا على جهاز حقيقي، ثم قارن الإشعار بالجدول. دقة وصول الإشعار غير مضمونة. خدمة الجدول اليومي يجب أن تستجيب بنجاح. الحد الحالي 500 اشتراك؛ راجع حدود Cloudflare قبل التوسع.
ملحوظة: واجهة الاشتراك مرتبطة بالخادم المنشور. لا تنشر مفاتيح VAPID الخاصة أو رموز API.
