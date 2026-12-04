# إعداد إشعارات سعد
1. Cloudflare Workers Builds: name سعد بالاسم التقني saad-notifications، Path /notifications، Build command npm install، Deploy command npx wrangler deploy، Preview builds off.
2. أنشئ D1 باسم saad-push-db. نفذ محتويات schema.sql في Console. اربطها بالـ Worker باسم DB. لا تُضف مفاتيح خاصة إلى GitHub.
3. من جهازك داخل notifications نفذ npm install ثم npx web-push generate-vapid-keys. أضف Public Key وPrivate Key في Settings > Variables and Secrets باسم VAPID_PUBLIC_KEY وVAPID_PRIVATE_KEY (الأخير Secret). احتفظ بالمفتاح الخاص سريًا.
4. أضف أيام الدراسة المؤكدة فقط إلى school_days باستخدام INSERT OR IGNORE INTO school_days(date) VALUES ('YYYY-MM-DD'); لا تُدرج الإجازات. لا إرسال بدون قائمة أيام مؤكدة.
5. افتح رابط Worker /health. يجب أن يكون ready true بعد الربط. أرسل رابط Worker العام فقط لتوصيله بالواجهة.
6. اختبر اشتراكًا واحدًا على جهاز حقيقي، ثم قارن الإشعار بالجدول. دقة وصول الإشعار غير مضمونة. خدمة الجدول اليومي يجب أن تستجيب بنجاح. الحد الحالي 500 اشتراك؛ راجع حدود Cloudflare قبل التوسع.
ملحوظة: لا يزال تكامل واجهة الاشتراك بحاجة إلى عنوان Worker الحقيقي. لا تنشر مفاتيح VAPID الخاصة أو رموز API.
