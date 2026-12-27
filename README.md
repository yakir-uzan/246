# 246

אפליקציית ספורט אישית ליקיר (כדורגל וכדורסל), במקום 365. אקספו, בלי שרת משלה.

- קוד: `app/` · מסכים ב-`app/app`, רכיבים ב-`app/src/ui`, משחק ב-`app/src/match`, וידאו ב-`app/src/video`.
- נתונים: הממשק הלא רשמי של 365 (`app/src/api/client.ts`). הוא יכול להשתנות בלי הודעה.
- וידאו: רק ערוצים רשמיים של ליגות, מועדונים ומשדרים (`OFFICIAL` ב-`app/src/video/pick.ts`). לא מחברים מקורות לא מורשים.
- מטמון: כל שאלה לשירות מוגדרת פעם אחת ב-`app/src/api/asks.ts`; `store.ts` שומר בזיכרון ובטלפון; `fill.ts` מביא מראש ברקע תשובות ותמונות; כל תמונה מהרשת עוברת דרך `app/src/ui/Pic.tsx`.
- שפת המצבים (טעינה, אין קליטה, מחכים לתקציר, ריק): רכיב אחד, `app/src/ui/State.tsx`, עם הספרות המשתנות ב-`Morph.tsx`. הצורות נוצרות ב-`scripts/shapes.cjs`.
- ליגיונרים: `node scripts/legionnaires.mjs` מעדכן את `app/src/data/legion.json`.
- פיתוח: שירות `app246-expo.service` (פורט 8099, קישור לאקספו גו).
- בדיקות: `cd app && npx tsc --noEmit && npm test`.
- גופן: Google Sans ברישיון OFL. סימן 246 צויר אצלנו.
