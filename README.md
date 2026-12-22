# בקטנה (הבית)

אפליקציית אנדרואיד קטנה שמרכזת במקום אחד את האפליקציות שלנו:
יחד, Club it, היום שלי, אימון קצר, Baktana English.

היא גנרית: בלי שמות של אנשים, וכל מי שמתקין אותה רואה את כל האפליקציות ומסתיר את אלה שהוא לא צריך (נשמר בטלפון).

## שתי מהדורות
| | הבית (sideload) | בקטנה (Google Play) |
|---|---|---|
| חבילה | `com.baktana.home` | `com.baktana.home.play` |
| שם | הבית | בקטנה |
| אפליקציה שלא מותקנת | התקנה והורדת עדכונים ישר מ-GitHub | כפתור "להורדה מגוגל פליי", או "בקרוב בגוגל פליי" |
| הרשאת התקנה מהמקור | כן | לא, גוגל פליי מעדכנת |

כדי שאפליקציה תקבל כפתור הורדה בבקטנה, מוסיפים לה `playPkg` ב-`APPS` ב-`index.html` אחרי שהיא פורסמה בגוגל פליי (כרגע רק Club it).

## מה היא עושה
- כרטיס לכל אפליקציה: פתיחה אם היא מותקנת (גם אם זו מהדורת Play שלה), ובמהדורת ה-sideload גם התקנה ועדכון כשיש גרסה חדשה.
- רשימה של מה מחובר למה בין האפליקציות.

הבית לא נוגעת בנתונים של האפליקציות האחרות. כל אפליקציה נשארת נפרדת ושומרת על הנתונים שלה.

## מאיפה מגיעות הגרסאות
| אפליקציה | חבילה | גרסה אחרונה |
|---|---|---|
| יחד | com.yachad.app | Supabase Storage, app-releases/version.json |
| Club it | com.clubit.app | RikiGrossman/Club-it, release android-latest |
| היום שלי | com.mytasks.app | my-task, release latest |
| אימון קצר | com.baktana.shortworkout | Sport-, release latest |
| Baktana English | com.baktana.english.sideload | baktana-english, release android-latest |

רשימת האפליקציות נמצאת ב-`android/app/src/main/assets/index.html` (APPS),
ואפליקציה חדשה צריכה להופיע גם ב-`<queries>` ב-AndroidManifest.xml וב-APPS ב-MainActivity.java.

## בנייה
כל push ל-main בונה APK בענן ומפרסם אותו כ-release בשם latest (Home.apk).
ה-workflow `Play bundle` בונה את מהדורת Play כ-AAB לא חתום (release בשם `play-latest`), שחותמים במפתח ההעלאה של גוגל פליי.
המפתח הקבוע ב-android/signing מאפשר להתקין גרסה חדשה מעל הישנה.
