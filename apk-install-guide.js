(function(){
'use strict';
var LINKS={actions:'https://github.com/karakokliai-ux/jarvis-android/actions/workflows/android.yml',releases:'https://github.com/karakokliai-ux/jarvis-android/releases'};
function guideHtml(){
 return '<h3>התקנת APK (SYSTEM)</h3>'
 +'<p><strong>אזהרה בכנות:</strong> ה־APK הנוכחי הוא debug-only — גרסת בדיקה לא חתומה לפרסום, לא גרסת חנות. התקינו רק אם אתם מבינים זאת ורק ממקור זה.</p>'
 +'<ol>'
 +'<li>פתחו את <a href="'+LINKS.actions+'" target="_blank" rel="noopener noreferrer">ריצות הבנייה ב־GitHub Actions</a> ובחרו ריצה ירוקה אחרונה של Build JARVIS APK.</li>'
 +'<li>בתחתית עמוד הריצה הורידו את ה־artifact (קובץ ZIP) וחלצו ממנו את קובץ ה־APK. לחלופין בדקו <a href="'+LINKS.releases+'" target="_blank" rel="noopener noreferrer">Releases</a> אם פורסמה גרסה.</li>'
 +'<li>העבירו את ה־APK לטלפון ופתחו אותו. אם Android חוסם, אשרו התקנה ממקור זה רק עבור הדפדפן/מנהל הקבצים שבו הורדתם, ובטלו את האישור אחרי ההתקנה אם תרצו.</li>'
 +'<li>אם מופיעה אזהרת Play Protect על אפליקציה לא מוכרת, עצרו ובדקו שהקובץ אכן הגיע מהריצה שלמעלה לפני שתמשיכו.</li>'
 +'<li>אחרי ההתקנה פתחו את GRAVIS ובדקו קול, התראות ו־Watchlist במכשיר — אלה בדיקות ידניות שלא ניתן לאמת מהדפדפן.</li>'
 +'</ol>';
}
function init(){
 if(document.getElementById('apk-install-guide'))return;
 var box=document.createElement('section');box.id='apk-install-guide';box.setAttribute('aria-label','מדריך התקנת APK');box.innerHTML=guideHtml();
 var anchor=document.querySelector('[id*="system" i]');
 if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(box,anchor.nextSibling);else document.body.appendChild(box);
}
if(typeof module!=='undefined'&&module.exports){module.exports={LINKS:LINKS,guideHtml:guideHtml};}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
})();
