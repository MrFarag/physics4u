/* ════════════════════════════════════════════════════════════════════ *
 *  student.js — الطالب (مشاهدة فقط)                                    *
 *  يستقبل: session {order, current} + slideImgs/{id} من المدرس.          *
 *  يُرسل: joinRequests / onlineStudents / handRaised.                     *
 *  لا يرسم ولا يعدّل على الشرائح. (الصوت والملفات: مراحل لاحقة)           *
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const SECRET = '135';   /* تنبيه: يُفحص هنا فقط — الحماية الحقيقية في قواعد Firebase */

    /* ── Firebase + الغرفة التجريبية (?room=test) ── */
    const CFG = window.MC_CONFIG || {};
    /* وضع محلي: إن فشل مفتاح Firebase API أو لم يُحمَّل، يبقى التطبيق يعمل بواجهة محدودة (غرفة تجريبية) */
    let LOCAL_MODE = false;
    let db = null;
    try {
        firebase.initializeApp(CFG.firebase || {
            apiKey: 'AIzaSyB7E4NsGQbCehVSQ3Kj97yExRZwpHzTOl8',
            databaseURL: 'https://myclaive-default-rtdb.firebaseio.com'
        });
        db = firebase.database();
    } catch (e) {
        console.warn('Firebase.initialize فشل — وضع محلي:', e && e.code || e);
        LOCAL_MODE = true;
    }
    const isApiKeyErr = c => /api-key-not-valid|api-key|invalid-api-key|INTERNAL_NOT_FOUND|admin-restricted-operation/.test(String(c));
    const LIVE_ROOM = CFG.liveRoom || 'live';
    const ROOM = (new URLSearchParams(location.search).get('room') || LIVE_ROOM).replace(/[.#$\[\]\/]/g, '_');
    const IS_TEST = ROOM === 'test';          /* التجريبية: بلا حساب ولا أكواد */
    /* في الوضع المحلي: نُجبر الغرفة لتجريبي حتى لا ينتظر الطالب اتصالاً مستحيلًا */
    const EFF_ROOM = LOCAL_MODE ? 'test' : ROOM;
    const BASE = 'rooms/' + EFF_ROOM + '/';
    const ref = p => db ? db.ref(BASE + p) : { once: () => Promise.resolve({ exists: () => false, val: () => null }), on: () => {}, set: () => Promise.resolve(), update: () => Promise.resolve(), remove: () => Promise.resolve() };
    /* [IX2] تحقق مُشفَّر من الكود + رقم الواتس: المعلم ينشر codeIndex/{sha('c|'+كود)} = sha(كود+'|'+آخر9أرقام) (الكود المفعَّل فقط) */
    function sha(m){var K=[],H=[],p=2,i,j;function f(x){return((x-Math.floor(x))*4294967296)|0;}function r(x,n){return(x>>>n)|(x<<(32-n));}
    for(;K.length<64;p++){for(j=2;j*j<=p&&p%j;j++);if(j*j>p){if(H.length<8)H.push(f(Math.pow(p,.5)));K.push(f(Math.pow(p,1/3)));}}
    var b=unescape(encodeURIComponent(m)),l=b.length,w=[],N=(((l+8)>>6)+1)*16;for(i=0;i<N;i++)w[i]=0;
    for(i=0;i<l;i++)w[i>>2]|=b.charCodeAt(i)<<(24-(i%4)*8);w[l>>2]|=0x80<<(24-(l%4)*8);w[N-1]=l*8;
    for(i=0;i<N;i+=16){var a=H.slice(0),W=w.slice(i,i+16);for(j=0;j<64;j++){if(j>=16){var s0=r(W[j-15],7)^r(W[j-15],18)^(W[j-15]>>>3),s1=r(W[j-2],17)^r(W[j-2],19)^(W[j-2]>>>10);W[j]=(W[j-16]+s0+W[j-7]+s1)|0;}
    var e=a[4],t1=(a[7]+(r(e,6)^r(e,11)^r(e,25))+((e&a[5])^(~e&a[6]))+K[j]+W[j])|0,A=a[0],t2=((r(A,2)^r(A,13)^r(A,22))+((A&a[1])^(A&a[2])^(a[1]&a[2])))|0;a=[(t1+t2)|0,a[0],a[1],a[2],(a[3]+t1)|0,a[4],a[5],a[6]];}
    for(j=0;j<8;j++)H[j]=(H[j]+a[j])|0;}
    return H.map(function(x){return('00000000'+(x>>>0).toString(16)).slice(-8);}).join('');}
    const l9 = x => String(x || '').replace(/\D/g, '').slice(-9);
    async function idxCheck(code, phone) {   /* 'ok' | 'phone' (الكود موجود لرقم آخر) | 'none' */
        try { const v = (await ref('codeIndex/' + sha('c|' + code)).once('value')).val(); if (!v) return 'none'; return v === sha(code + '|' + l9(phone)) ? 'ok' : 'phone'; } catch (e) { console.warn('[codeIndex]', e); return 'err'; }
    }
    const $ = id => document.getElementById(id);
    const toArr = o => Array.isArray(o) ? o.filter(Boolean) : Object.values(o || {});

    if (EFF_ROOM !== LIVE_ROOM) $('brandName').textContent = 'تجريبي: ' + EFF_ROOM;
    if (LOCAL_MODE) {
        const bar = document.createElement('div');
        bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99997;background:#7c2d12;color:#fff;text-align:center;font:12px Cairo,sans-serif;padding:5px;direction:rtl';
        bar.innerHTML = '⚠️ وضع محلي — مفتاح Firebase غير صالح. يعمل التطبيق بواجهة تجريبية محدودة. أبلغ المدرس. (auth/api-key-not-valid)';
        document.body.appendChild(bar);
    }

    /* ── حالة الطالب ── */
    let myId = 's' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);   /* في الغرفة الحقيقية يصبح معرّف حسابي (uid) */
    let authReady = IS_TEST || LOCAL_MODE || !firebase.auth;
    let myName = '', myPhone = '';
    let myGrade = '', myCountry = '', myGov = '', myDistr = '';
    let approved = false, entered = false;
    let order = [];            /* ترتيب الشرائح من المدرس */
    const pagesData = {};      /* id → { bg, g, s:strokes, i:images, w, h, ts } */
    const imgSrc = {};         /* مفتاح الصورة → dataURL */
    let teacherCur = null;     /* شريحة المدرس الحالية */
    let active = null;         /* الشريحة المعروضة عندي */
    let fitMode = 'one', fitF = 'one', scale = 1;   /* [FV1] fitF: ملاءمة الملف (one=100% | page=Fit كامل الصفحة) */
    (function () { const st = document.createElement('style'); st.textContent = '.view-wrap.is-file{direction:ltr;justify-content:flex-start;align-items:flex-start}.is-file #slideBox{margin:0!important}.zoomgrp{display:contents!important}#zoomOut,#zoomIn,#zoomVal{display:none!important}#fitBtn{display:inline-flex!important}'; document.head.appendChild(st); })();   /* one = 100% مثل المدرس (الافتراضي) | width | page | free */
    let segs = [];             /* رسم القلم المباشر الذي لم تصل صفحته بعد */
    let shapePrev = null;      /* معاينة الشكل أثناء سحبه */
    let shownSlide = null;
    const SESS = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const DEV = (function () { const u = navigator.userAgent; const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? (/Mobile/.test(u) ? 'موبايل Android' : 'تابلت Android') : /Windows/.test(u) ? 'كمبيوتر Windows' : /Macintosh/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'جهاز'; const br = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /Firefox\//.test(u) ? 'Firefox' : ''; return os + (br ? ' · ' + br : ''); })();

    /* [TB1] كل التنبيهات والترحيب والتعليمات تظهر داخل حدود الشريط العلوي فقط ولا تصل للسبورة (حتى أثناء الاختبار) */
    (function () {
        const st = document.createElement('style'); st.id = 'tbToastCss';
        st.textContent = '#toastBox{position:fixed!important;top:0!important;left:50%!important;right:auto!important;bottom:auto!important;transform:translateX(-50%)!important;width:auto!important;max-width:44vw;height:var(--tbh,40px);display:flex!important;align-items:center;justify-content:center;overflow:hidden;z-index:99996;pointer-events:none;margin:0!important;padding:0!important;background:transparent!important}' +
            '#toastBox .toast{position:static!important;margin:0!important;max-width:100%;padding:3px 14px!important;font-size:12px!important;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-radius:999px!important;transform:none!important}' +
            '#cbToast{top:calc((var(--tbh,40px) - 26px) / 2)!important;bottom:auto!important;max-width:44vw!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:3px 14px!important;font-size:12px!important;border-radius:999px!important}';
        document.head.appendChild(st);
        const fit = () => { const tb = document.querySelector('.top-bar'); if (tb) document.documentElement.style.setProperty('--tbh', Math.round(tb.getBoundingClientRect().height) + 'px'); };
        fit(); window.addEventListener('resize', fit); setTimeout(fit, 600);
    })();
    /* [MC2] ألوان المايك: أحمر = أوقفه الطالب | باهت = غير مفعّل من المعلم | أخضر = مفعّل من الطرفين. العناوين أصغر. السبورة بلا هوامش */
    (function () {
        const st = document.createElement('style'); st.id = 'mc2Css';
        st.textContent = '#micBtn:not(.live):not(.muted){background:transparent!important;border-color:#60a5fa!important;color:#dbeafe!important}#micBtn:not(.live):not(.muted) .mic-svg{stroke:currentColor!important}#micBtn.live,#micBtn.muted{filter:none!important}' +   /* [MC6] المايك غير المفعّل بنفس مظهر زر الكاميرا */
            '#micBtn.live{opacity:1;background:#14532d!important;border-color:#22c55e!important;color:#4ade80!important}#micBtn.live .mic-svg{filter:drop-shadow(0 0 5px #22c55e)!important}#micBtn.live .mic-dots i{background:#4ade80!important}#micBtn.live .mic-dots i.lit{background:#4ade80!important;box-shadow:0 0 5px #22c55e!important}' +
            '#micBtn.muted{opacity:1;background:#450a0a!important;border-color:#ef4444!important;color:#f87171!important}#micBtn.tmuted{background:var(--panel2)!important;color:var(--text)!important}' +
            '.sb-head,.sp-head{font-size:11px!important;padding-top:4px!important;padding-bottom:4px!important}.brand-name{font-size:12px!important}' +
            '#slideBox,.fit-width #slideBox{margin:0 auto!important;outline:0!important}.view-wrap{padding:0!important}' +
            'body.fit-full .slides-panel,body.fit-full .side-bar{display:none!important}' +
            'html,body{height:100dvh!important;touch-action:pan-x pan-y!important;overscroll-behavior:none}body{position:fixed!important;inset:0!important;width:100%!important}.view-wrap{touch-action:pan-x pan-y!important}.bot{position:absolute!important;left:0!important;right:0!important;bottom:0!important;z-index:60!important;transform:none!important}.main-area{padding-bottom:var(--bot-h,56px)!important}' +
            '.top-bar{position:relative}.top-bar .xs-btn{position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)!important;margin:0!important;z-index:5}' +
            '.stats .live{flex-direction:column!important;gap:1px!important;font-size:9px!important;line-height:1!important;align-items:center}.stats .live .dot-live{width:6px!important;height:6px!important}' +
            '.brand-name{display:flex!important;flex-direction:column;line-height:1!important;font-size:11px!important;gap:0}.brand-name span{display:block}' +   /* [MC4] الشريط السفلي ثابت ولا ينزلق بالتكبير */
            '#tmBanner{top:7px!important;max-width:min(70vw,420px)!important;padding:2px 12px!important;font-size:11px!important;line-height:1.5!important;border-radius:20px!important;z-index:100000!important;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
            '.follow-btn{position:fixed!important;top:8px!important;left:50%!important;z-index:99990!important;padding:2px 12px!important;font-size:11px!important}';   /* [MC3] التنبيهات في الشريط العلوي فقط */
        document.head.appendChild(st);
    })();
    /* [RL1] شريط أدوات عمودي مستقل على اليمين (خارج السبورة) */
    (function () {
        const st = document.createElement('style'); st.id = 'railCss';
        st.textContent =
          'body .bot{position:absolute!important;top:42px!important;bottom:0!important;right:0!important;left:auto!important;width:58px!important;height:auto!important;min-height:0!important;flex-direction:column!important;justify-content:flex-start!important;align-items:center!important;overflow-y:auto!important;overflow-x:hidden!important;padding:6px 3px!important;gap:5px!important;border-top:0!important;border-left:1px solid var(--border,#334155)!important;z-index:60!important}' +
          'body .bot .bb{width:48px!important;min-width:48px!important;height:44px!important;flex:0 0 auto!important}' +
          'body .bot .zoomgrp{display:flex!important;flex-direction:column!important;gap:5px!important;align-items:center}' +
          'body .bot .bb-txt{min-width:0!important;font-size:11px}body .bot .bb-sep{display:block!important;width:34px!important;height:1px!important;margin:2px 0!important}' +
          'body .bot .rail-off{display:none!important}' +
          'body .main-area{padding-bottom:0!important;padding-right:58px!important;box-sizing:border-box}' +
          /* [TB1] الشريط العلوي: خروج أقصى اليمين، الزمن+مباشر في المنتصف، واتس+الاسم أقصى اليسار، والتنبيهات بين الخروج والمنتصف */
          'body .top-bar{position:relative!important;justify-content:flex-start!important;gap:8px!important;padding:0 6px!important}' +
          'body .top-bar #exitBtn{display:inline-flex!important;align-items:center;justify-content:center;width:34px!important;min-width:34px!important;height:28px!important;padding:0!important;border-radius:8px;border:1px solid #f87171;background:linear-gradient(135deg,#7f1d1d,#dc2626);color:#fee2e2;cursor:pointer;flex:0 0 auto}' +
          'body .top-bar #exitBtn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}body .top-bar #exitBtn .bl{display:none}' +
          'body .top-bar #exitBtn{position:absolute!important;left:6px!important;top:50%!important;transform:translateY(-50%)!important;z-index:70!important;visibility:visible!important;opacity:1!important}body .top-bar .brand{gap:5px!important}body .top-bar{height:32px!important;min-height:32px!important}body .top-bar #exitBtn{height:24px!important;width:30px!important;min-width:30px!important}body .bot{top:var(--tbh,32px)!important}' +
          'body .top-bar .wa-btn{width:20px!important;height:20px!important;font-size:11px!important}' +
          'body .top-bar .brand-name{flex-direction:row!important;gap:4px!important;font:700 12px Cairo,sans-serif!important;color:#cbd5e1!important;white-space:nowrap}' +
          'body .top-bar .welcome{display:none!important}' +
          'body .top-bar .stats{position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)!important;gap:10px!important;white-space:nowrap}body .top-bar .stats span:nth-child(3){display:none!important}' +
          'body #toastBox{left:48px!important;right:auto!important;transform:none!important;max-width:calc(50vw - 125px)!important}' +
          'body #tmBanner{left:48px!important;right:auto!important;transform:none!important;max-width:calc(50vw - 125px)!important}body .follow-btn{left:48px!important;right:auto!important;transform:none!important}body .top-bar .xs-btn{left:48px!important;right:auto!important;transform:translateY(-50%)!important;max-width:calc(50vw - 125px)!important}' +
          '@media(max-width:600px){body #toastBox,body #tmBanner,body .top-bar .xs-btn{max-width:calc(100vw - 48px - 150px)!important}}' +
          '#snapBtn{background:linear-gradient(135deg,#065f46,#10b981)!important;color:#ecfdf5!important;border-color:#34d399!important}' +
          /* [RL4] السبب الحقيقي لاختفاء القلم: student.css سطر 219 يخفي #penBtn و#saveBtn و#saveMenu بـ !important */
          'body .bot #penBtn,body .bot #saveBtn:not(.rail-off){display:inline-flex!important}body .bot #penBtn.dis{opacity:.38!important;filter:grayscale(.7)}body #saveMenu[style*="flex"]{display:flex!important}' +
          'body .bot #penBtn.pen-on{box-shadow:0 0 0 2px #f59e0b inset}';
        document.head.appendChild(st);
    })();
    /* [MC5] ارتفاع الشريط السفلي يُقاس فيبقى مستقلًا في مكانه مهما كُبّرت السبورة */
    (function () {
        const set = () => { const b = document.querySelector('.bot'); document.documentElement.style.setProperty('--bot-h', '0px'); };
        set(); window.addEventListener('resize', set); window.addEventListener('orientationchange', set); setTimeout(set, 600); setTimeout(set, 2000);
    })();
    function toast(msg, cls) {
        const bx = $('toastBox'); if (bx) bx.innerHTML = '';   /* تنبيه واحد فقط داخل الشريط */
        const t = document.createElement('div');
        t.className = 'toast ' + (cls || '');
        t.textContent = msg;
        $('toastBox').appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 500); }, 3500);
    }
    const store = {
        get: k => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } },
        set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { } }
    };

    /* ════════ الدخول ════════
       واجهة جديدة: الاسم + رقم الواتس + الصف (قائمة) + البلد + المحافظة + القطر + الكود.
       زر واحد فقط ينقلب بين «دخول» و«طلب كود» حسب حالة الطالب.
       البيانات تُحفظ في: localStorage + Firebase (students/<uid>) — فلا تضيع. */

    /* استرجاع البيانات المحفوظة محليًا وتعبئة الحقول تلقائيًا */
    function fillFormFromStorage() {
        $('studentName').value = store.get('mc_name') || '';
        $('studentPhone').value = '';   /* [EN5] يُملأ بعد تحديد القطر (لنزع مفتاح الدولة المحفوظ) */
        const grade = store.get('mc_grade') || '';
        if (grade && $('studentGrade')) $('studentGrade').value = grade;
        $('studentCountry').value = store.get('mc_country') || '';
        geoInit(store.get('mc_distr') || 'مصر', store.get('mc_gov') || '');
        cityUpdate();
        let ph = store.get('mc_phone') || ''; const dk = DIAL[$('studentDistr').value] || '20';
        if (dk !== '20' && ph.replace(/\D/g, '').indexOf(dk) === 0) ph = ph.replace(/\D/g, '').slice(dk.length);
        $('studentPhone').value = ph; dialUpdate();
    }
    /* [EN5] مفتاح الدولة يتغير تلقائيًا مع القطر، ويُحفظ الرقم دوليًا (مفتاح + رقم بلا صفر) لغير مصر؛ ومصر تبقى كما هي (يضيف المدرس 20) */
    const DIAL = { 'مصر':'20','السعودية':'966','الإمارات':'971','الكويت':'965','قطر':'974','البحرين':'973','عُمان':'968','الأردن':'962','فلسطين':'970','لبنان':'961','العراق':'964','ليبيا':'218','السودان':'249','اليمن':'967','سوريا':'963','تونس':'216','الجزائر':'213','المغرب':'212' };
    function dialUpdate() { const d = DIAL[$('studentDistr').value] || '20'; const el = $('dialKey'); if (el) el.textContent = '+' + d; }
    function fullPhone() { const raw = $('studentPhone').value.trim(), d = DIAL[$('studentDistr').value] || '20'; if (d === '20' || !raw) return raw; const n = raw.replace(/\D/g, ''); return n.indexOf(d) === 0 && n.length > 11 ? n : d + n.replace(/^0+/, ''); }
    /* [EN3] «القطر» = قائمة دول عربية، و«المحافظة» تُملأ تلقائيًا حسب القطر المختار (القيم المحفوظة سابقًا بالكتابة تبقى كما هي) */
    const GEO = {
        'مصر': ['القاهرة','الجيزة','الإسكندرية','القليوبية','الشرقية','الدقهلية','الغربية','المنوفية','كفر الشيخ','البحيرة','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','الفيوم','بني سويف','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','البحر الأحمر','الوادي الجديد','مطروح'],
        'السعودية': ['الرياض','مكة المكرمة','المدينة المنورة','القصيم','المنطقة الشرقية','عسير','تبوك','حائل','الحدود الشمالية','جازان','نجران','الباحة','الجوف'],
        'الإمارات': ['أبوظبي','دبي','الشارقة','عجمان','أم القيوين','رأس الخيمة','الفجيرة'],
        'الكويت': ['العاصمة','حولي','الفروانية','الأحمدي','الجهراء','مبارك الكبير'],
        'قطر': ['الدوحة','الريان','الوكرة','الخور','الشمال','أم صلال','الظعاين','الشحانية'],
        'البحرين': ['العاصمة','المحرق','الجنوبية','الشمالية'],
        'عُمان': ['مسقط','ظفار','مسندم','البريمي','الداخلية','شمال الباطنة','جنوب الباطنة','جنوب الشرقية','شمال الشرقية','الظاهرة','الوسطى'],
        'الأردن': ['عمّان','إربد','الزرقاء','البلقاء','مادبا','الكرك','الطفيلة','معان','العقبة','جرش','عجلون','المفرق'],
        'فلسطين': ['القدس','رام الله والبيرة','نابلس','الخليل','بيت لحم','جنين','طولكرم','قلقيلية','سلفيت','طوباس','أريحا','غزة','شمال غزة','دير البلح','خان يونس','رفح'],
        'لبنان': ['بيروت','جبل لبنان','الشمال','الجنوب','البقاع','النبطية','عكار','بعلبك الهرمل'],
        'العراق': ['بغداد','البصرة','نينوى','أربيل','النجف','كربلاء','السليمانية','دهوك','كركوك','الأنبار','ديالى','صلاح الدين','واسط','ميسان','ذي قار','المثنى','القادسية','بابل'],
        'ليبيا': ['طرابلس','بنغازي','مصراتة','الزاوية','سبها','البيضاء','طبرق','سرت','الخمس','زليتن'],
        'السودان': ['الخرطوم','الجزيرة','البحر الأحمر','كسلا','القضارف','النيل الأبيض','النيل الأزرق','نهر النيل','الشمالية','شمال كردفان','جنوب كردفان','شمال دارفور','جنوب دارفور'],
        'اليمن': ['صنعاء','عدن','تعز','حضرموت','الحديدة','إب','ذمار','مأرب','لحج','أبين'],
        'سوريا': ['دمشق','ريف دمشق','حلب','حمص','حماة','اللاذقية','طرطوس','إدلب','درعا','السويداء','دير الزور','الحسكة','الرقة','القنيطرة'],
        'تونس': ['تونس','أريانة','بن عروس','منوبة','نابل','سوسة','صفاقس','القيروان','بنزرت','قابس'],
        'الجزائر': ['الجزائر','وهران','قسنطينة','عنابة','سطيف','باتنة','البليدة','تلمسان','بجاية','غرداية'],
        'المغرب': ['الدار البيضاء-سطات','الرباط-سلا-القنيطرة','فاس-مكناس','مراكش-آسفي','طنجة-تطوان-الحسيمة','سوس-ماسة','الشرق','بني ملال-خنيفرة','درعة-تافيلالت'],
        'دولة أخرى': []
    };
    function geoOpts(sel, list, first, cur) {
        const arr = list.slice(); if (cur && arr.indexOf(cur) < 0) arr.push(cur);   /* حتى لا تضيع قيمة محفوظة سابقًا */
        sel.innerHTML = ''; const o0 = document.createElement('option'); o0.value = ''; o0.textContent = first; sel.appendChild(o0);
        arr.forEach(x => { const o = document.createElement('option'); o.value = x; o.textContent = x; sel.appendChild(o); });
        sel.value = cur || '';
    }
    function geoGov(cur) {
        const c = $('studentDistr').value, list = GEO[c] || [];
        geoOpts($('studentGov'), c === 'دولة أخرى' ? ['غير محدد'] : list, c ? 'المحافظة' : 'المحافظة', cur);
    }
    /* [EN7] مدن كل محافظة (اقتراحات في خلية البلد — ويمكن للطالب كتابة غيرها) */
    const CITIES = {"مصر": {"القاهرة": "مدينة نصر،مصر الجديدة،المعادي،حلوان،شبرا،عين شمس،المطرية،الزيتون،التجمع الخامس،الشروق،بدر،الرحاب،مدينتي،المقطم،السيدة زينب،وسط البلد،15 مايو،المرج،النزهة،دار السلام،البساتين،الأميرية،الزمالك،العبور", "الجيزة": "الدقي،المهندسين،العجوزة،إمبابة،بولاق الدكرور،الهرم،فيصل،6 أكتوبر،الشيخ زايد،العياط،الصف،أطفيح،البدرشين،الحوامدية،أبو النمرس،كرداسة،أوسيم،منشأة القناطر،الواحات البحرية", "الإسكندرية": "المنتزه،شرق،وسط،غرب،الجمرك،العجمي،العامرية،برج العرب،سيدي جابر،سموحة،العطارين،كرموز،الدخيلة،سيدي بشر", "القليوبية": "بنها،شبرا الخيمة،القناطر الخيرية،الخانكة،قليوب،كفر شكر،طوخ،شبين القناطر،الخصوص،العبور", "الشرقية": "الزقازيق،العاشر من رمضان،بلبيس،أبو حماد،منيا القمح،فاقوس،ههيا،أبو كبير،الحسينية،ديرب نجم،كفر صقر،مشتول السوق،الإبراهيمية،القرين،صان الحجر،القنايات", "الدقهلية": "المنصورة،ميت غمر،طلخا،أجا،السنبلاوين،منية النصر،بلقاس،المطرية،شربين،دكرنس،الجمالية،ميت سلسيل،نبروه،بني عبيد،تمي الأمديد،المنزلة،جمصة", "الغربية": "طنطا،المحلة الكبرى،كفر الزيات،زفتى،السنطة،بسيون،قطور،سمنود", "المنوفية": "شبين الكوم،مدينة السادات،منوف،أشمون،الباجور،قويسنا،بركة السبع،تلا،الشهداء،سرس الليان", "كفر الشيخ": "كفر الشيخ،دسوق،فوه،بيلا،الحامول،سيدي سالم،قلين،بلطيم،مطوبس،الرياض،البرلس", "البحيرة": "دمنهور،كفر الدوار،رشيد،إدكو،أبو حمص،الدلنجات،المحمودية،إيتاي البارود،شبراخيت،كوم حمادة،حوش عيسى،أبو المطامير،النوبارية،وادي النطرون،بدر", "دمياط": "دمياط،رأس البر،فارسكور،كفر سعد،الزرقا،كفر البطيخ،دمياط الجديدة،عزبة البرج", "بورسعيد": "بورسعيد،بورفؤاد،الزهور،الضواحي،العرب،المناخ،الشرق", "الإسماعيلية": "الإسماعيلية،القنطرة شرق،القنطرة غرب،فايد،التل الكبير،القصاصين،أبو صوير", "السويس": "السويس،الأربعين،عتاقة،الجناين،فيصل", "شمال سيناء": "العريش،الشيخ زويد،رفح،بئر العبد،الحسنة،نخل", "جنوب سيناء": "شرم الشيخ،دهب،نويبع،طابا،سانت كاترين،الطور،رأس سدر،أبو رديس،أبو زنيمة", "الفيوم": "الفيوم،سنورس،إطسا،طامية،يوسف الصديق،إبشواي", "بني سويف": "بني سويف،الواسطي،ناصر،إهناسيا،ببا،الفشن،سمسطا،بني سويف الجديدة", "المنيا": "المنيا،ملوي،مغاغة،بني مزار،سمالوط،أبو قرقاص،العدوة،مطاي،دير مواس،المنيا الجديدة", "أسيوط": "أسيوط،ديروط،القوصية،منفلوط،أبنوب،الفتح،أبو تيج،صدفا،الغنايم،البداري،ساحل سليم،أسيوط الجديدة", "سوهاج": "سوهاج،أخميم،جرجا،طهطا،المراغة،طما،البلينا،دار السلام،جهينة،المنشأة،ساقلتة،العسيرات", "قنا": "قنا،نجع حمادي،دشنا،قوص،فرشوط،أبو تشت،نقادة،الوقف،قفط", "الأقصر": "الأقصر،إسنا،أرمنت،الطود،البياضية،القرنة", "أسوان": "أسوان،إدفو،كوم أمبو،دراو،نصر النوبة،أبو سمبل،كلابشة", "البحر الأحمر": "الغردقة،سفاجا،القصير،مرسى علم،رأس غارب،الشلاتين،حلايب", "الوادي الجديد": "الخارجة،الداخلة،الفرافرة،باريس،بلاط", "مطروح": "مرسى مطروح،الحمام،العلمين،الضبعة،سيوة،سيدي براني،السلوم،النجيلة"}, "السعودية": {"الرياض": "الرياض،الخرج،الدرعية،المجمعة،الزلفي،وادي الدواسر،الدوادمي،عفيف،شقراء،الأفلاج", "مكة المكرمة": "مكة المكرمة،جدة،الطائف،رابغ،القنفذة،الليث،خليص،الجموم", "المدينة المنورة": "المدينة المنورة،ينبع،العلا،بدر،خيبر،المهد،الحناكية", "القصيم": "بريدة،عنيزة،الرس،المذنب،البكيرية،البدائع", "المنطقة الشرقية": "الدمام،الخبر،الظهران،الأحساء،الهفوف،الجبيل،القطيف،حفر الباطن،رأس تنورة،النعيرية", "عسير": "أبها،خميس مشيط،بيشة،النماص،محايل عسير،سراة عبيدة،أحد رفيدة", "تبوك": "تبوك،الوجه،ضباء،تيماء،حقل،أملج", "حائل": "حائل،بقعاء،الغزالة،الشنان", "الحدود الشمالية": "عرعر،رفحاء،طريف،العويقيلة", "جازان": "جازان،صبيا،أبو عريش،صامطة،فرسان،بيش", "نجران": "نجران،شرورة،حبونا،بدر الجنوب", "الباحة": "الباحة،بلجرشي،المخواة،العقيق", "الجوف": "سكاكا،دومة الجندل،القريات،طبرجل"}, "الإمارات": {"أبوظبي": "أبوظبي،العين،الظفرة،المرفأ،الرويس،مدينة زايد،ليوا", "دبي": "دبي،ديرة،بر دبي،جبل علي،القوز،الخوانيج،حتا", "الشارقة": "الشارقة،خورفكان،كلباء،دبا الحصن،الذيد،مليحة", "عجمان": "عجمان،مصفوت،مناما", "أم القيوين": "أم القيوين،فلج المعلا", "رأس الخيمة": "رأس الخيمة،الرمس،دفتا،شعم", "الفجيرة": "الفجيرة،دبا الفجيرة،مسافي،البثنة"}, "الكويت": {"العاصمة": "مدينة الكويت،الشويخ،القبلة،الشرق،كيفان،الخالدية،الروضة،النزهة", "حولي": "حولي،السالمية،الجابرية،سلوى،الرميثية،بيان", "الفروانية": "الفروانية،خيطان،جليب الشيوخ،العارضية،الأندلس", "الأحمدي": "الأحمدي،الفحيحيل،المنقف،الفنطاس،أبو حليفة،الصباحية", "الجهراء": "الجهراء،القصر،العيون،تيماء،النعيم", "مبارك الكبير": "مبارك الكبير،صباح السالم،العدان،القرين،القصور"}, "قطر": {"الدوحة": "الدوحة،الدفنة،الوعب،اللقطة،الغرافة،مشيرب", "الريان": "الريان،الغرافة،الوعب،معيذر", "الوكرة": "الوكرة،الوكير،مسيعيد", "الخور": "الخور،الذخيرة", "الشمال": "مدينة الشمال،الرويس،أبو دلوف", "أم صلال": "أم صلال محمد،أم صلال علي", "الظعاين": "الظعاين،الشحانية", "الشحانية": "الشحانية،دخان"}, "البحرين": {"العاصمة": "المنامة،السيف،الجفير،الحورة،القضيبية", "المحرق": "المحرق،الحد،عراد،البسيتين،سماهيج", "الجنوبية": "الرفاع،مدينة عيسى،الزلاق،عسكر،سترة", "الشمالية": "مدينة حمد،البديع،جدحفص،سار،الدراز"}, "الأردن": {"عمّان": "عمّان،ماركا،صويلح،الجبيهة،سحاب،ناعور،اليادودة", "إربد": "إربد،الرمثا،الحصن،بيت راس،المزار الشمالي", "الزرقاء": "الزرقاء،الرصيفة،الهاشمية،الأزرق", "البلقاء": "السلط،عين الباشا،الشونة الجنوبية،الفحيص", "مادبا": "مادبا،ذيبان", "الكرك": "الكرك،المزار،مؤتة،الأغوار الجنوبية", "الطفيلة": "الطفيلة،بصيرا", "معان": "معان،الشوبك،البتراء", "العقبة": "العقبة", "جرش": "جرش،سوف", "عجلون": "عجلون،كفرنجة", "المفرق": "المفرق،الرويشد"}, "عُمان": {"مسقط": "مسقط،مطرح،بوشر،السيب،العامرات،قريات", "ظفار": "صلالة،طاقة،مرباط،سدح،ثمريت", "مسندم": "خصب،بخاء", "البريمي": "البريمي،محضة،السنينة", "الداخلية": "نزوى،بهلا،سمائل،أدم،إزكي", "شمال الباطنة": "صحار،شناص،لوى،صحم،الخابورة", "جنوب الباطنة": "الرستاق،بركاء،المصنعة،العوابي", "جنوب الشرقية": "صور،جعلان بني بو علي،الكامل والوافي", "شمال الشرقية": "إبراء،بدية،المضيبي،القابل", "الظاهرة": "عبري،ينقل،ضنك", "الوسطى": "هيما،أدم،محوت"}};
    function cityUpdate() {
        const dl = $('cityList'); if (!dl) return;
        const c = $('studentDistr').value, g = $('studentGov').value; const raw = (CITIES[c] && CITIES[c][g]) || '';
        dl.innerHTML = ''; raw.split('،').filter(Boolean).forEach(x => { const o = document.createElement('option'); o.value = x; dl.appendChild(o); });
        $('studentCountry').placeholder = raw ? 'البلد ▾' : 'البلد';
    }
    function geoInit(country, gov) { geoOpts($('studentDistr'), Object.keys(GEO), 'القطر', country); geoGov(gov); }
    $('studentDistr').addEventListener('change', () => { geoGov(''); dialUpdate(); $('studentCountry').value = ''; cityUpdate(); });
    $('studentGov').addEventListener('change', () => { $('studentCountry').value = ''; cityUpdate(); });   /* [EN7] تغيير المحافظة يفرّغ البلد ويعرض مدن المحافظة الجديدة */
    fillFormFromStorage();
    /* [هوية-1] جهاز مشترك: تظهر لافتة باسم صاحب البيانات المحفوظة، و«لست أنا» تمسح بيانات الجهاز (الاسم/الرقم/الكود) وتبدّل الحساب المجهول
       (فلا يرث الطالب الجديد اسم غيره ولا سبورته القديمة). */
    (function () {
        const nm = store.get('mc_name'); if (!nm) return;
        const ttl = document.querySelector('#formPart .entry-ttl'), bar = document.createElement('div');
        bar.id = 'whoBar'; bar.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin:0 0 8px;padding:6px 8px;border-radius:10px;background:rgba(125,211,252,.10);border:1px solid rgba(125,211,252,.28);font:600 12px Cairo,system-ui,sans-serif;color:#cbd5e1;direction:rtl';
        const b = document.createElement('b'); b.style.color = '#fde68a'; b.textContent = nm;
        const a = document.createElement('button'); a.type = 'button'; a.textContent = 'لست أنا — مسح'; a.style.cssText = 'border:1px solid #7dd3fc;background:transparent;color:#7dd3fc;border-radius:8px;padding:2px 9px;font:700 12px Cairo,system-ui,sans-serif;cursor:pointer';
        bar.append('البيانات المحفوظة على هذا الجهاز لـ ', b, ' ', a);
        if (ttl && ttl.parentNode) ttl.parentNode.insertBefore(bar, ttl.nextSibling);
        a.addEventListener('click', async () => {
            ['mc_name', 'mc_phone', 'mc_grade', 'mc_country', 'mc_gov', 'mc_distr', 'mc_code'].forEach(k => store.set(k, ''));
            ['studentName', 'studentPhone', 'studentCountry', 'studentSecret'].forEach(id => { const el = $(id); if (el) el.value = ''; });
            if ($('studentGrade')) $('studentGrade').value = '';
            geoInit('مصر', ''); cityUpdate(); dialUpdate(); updateEntryButton();
            bar.remove();
            try { if (firebase.auth && firebase.auth().currentUser) { await firebase.auth().signOut(); const c = await firebase.auth().signInAnonymously(); myId = c.user.uid; } } catch (e) { console.warn('[هوية-1]', e); }
            toast('تم مسح بيانات الجهاز — اكتب بياناتك');
        });
    })();

    /* حفظ كل البيانات محليًا + في Firebase عند كل تغيير (حتى لا تضيع) */
    function saveStudentProfile(silent) {
        const name = $('studentName').value.trim();
        const phone = fullPhone();
        const grade = $('studentGrade') ? $('studentGrade').value : '';
        const country = $('studentCountry').value.trim();
        const gov = $('studentGov').value.trim();
        const distr = $('studentDistr').value.trim();
        /* 1) localStorage فوري */
        store.set('mc_name', name);
        store.set('mc_phone', phone);
        store.set('mc_grade', grade);
        store.set('mc_country', country);
        store.set('mc_gov', gov);
        store.set('mc_distr', distr);
        /* 2) لا نكتب في Firebase هنا — قد تمنع القواعد ذلك.
           البيانات تُحفظ في joinRequests/<uid> عند الدخول (مسموح به). */
        if (!silent && name) toast('✅ تم حفظ بياناتك');
    }
    /* حفظ تلقائي عند كل تغيير في أي حقل */
    ['studentName','studentPhone','studentGrade','studentCountry','studentGov','studentDistr'].forEach(id => {
        const el = $(id); if (el) el.addEventListener('change', () => saveStudentProfile(true));
    });

    const TEMP_QUICK = true;
    if (!IS_TEST && !LOCAL_MODE) {
        $('studentSecret').type = 'text'; $('studentSecret').placeholder = 'كود الاشتراك (إن وُجد)'; $('studentSecret').autocomplete = 'off';
        $('secretErr').textContent = '';
        if (firebase.auth) firebase.auth().signInAnonymously().then(async c => {
            myId = c.user.uid; authReady = true;
            /* بعد المصادقة: نسترجع الكود المحفوظ محليًا (localStorage)
               لكن نتأكد من صحته في Firebase قبل ملء الحقل */
            try {
                const savedCode = store.get('mc_code');
                if (savedCode && savedCode.length > 2) {
                    /* نتأكد إن كان الكود لا يزال صالحاً في Firebase */
                    try {
                        const c = (await db.ref('codes/' + savedCode).once('value').catch(() => ({ val: () => null }))).val();
                        const ix = (c && c.item === 'live') ? 'ok' : await idxCheck(savedCode, $('studentPhone').value);
                        if (ix === 'ok') {
                            $('studentSecret').value = savedCode;
                            updateEntryButton();
                            toast('✅ مرحبًا بعودتك — كودك محفوظ');
                        } else {
                            /* الكود لم يعد صالحاً → نحذفه محليًا */
                            store.set('mc_code', '');
                        }
                    } catch (e) {
                        /* تعذرت القراءة → نترك الحقل فارغاً ليُدخل الطالب الكود يدويًا */
                        console.warn('تعذرت قراءة الكود المحفوظ من Firebase:', e);
                    }
                }
            } catch (e) { /* لا بأس */ }
        })
        .catch(e => {
            const c = e && e.code || String(e);
            if (isApiKeyErr(c)) {
                LOCAL_MODE = true; authReady = true;
                $('secretErr').style.display = 'block';
                $('secretErr').style.color = '#fde68a';
                $('secretErr').textContent = '⚠️ مفتاح Firebase غير صالح — الدخول بوضع محلي محدود. اكتب الكود 135 للمتابعة.';
                $('studentSecret').placeholder = 'الكود التجريبي: 135';
            } else {
                $('secretErr').style.display = 'block';
                $('secretErr').textContent = '❌ تعذر الاتصال بالخادم، حدّث الصفحة';
            }
        });
        setTimeout(function () {
            if (authReady || LOCAL_MODE) return;
            LOCAL_MODE = true; authReady = true;
            $('secretErr').style.display = 'block';
            $('secretErr').style.color = '#fde68a';
            $('secretErr').textContent = '⚠️ مفتاح Firebase غير صالح — الدخول بوضع محلي محدود. اكتب الكود 135 للمتابعة.';
            $('studentSecret').placeholder = 'الكود التجريبي: 135';
        }, 7000);
    }

    /* [RQ1] زر «طلب كود»: رسمة إرسال ثم العبارة ثم رسمة واتس */
    const REQ_HTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg> <span>طلب كود</span> <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/><path d="M9 10c.5 2 2 3.5 4 4l1.2-1.2 1.6.8c-.3 1-1.2 1.6-2.3 1.4C10.5 14.4 8.6 12.5 8.3 10.2c-.1-1 .5-1.9 1.4-2.2l.8 1.6z"/></svg>';
    (function () { const st = document.createElement('style'); st.textContent = '.entry-ttl{font:400 11px Cairo,system-ui,sans-serif;color:#93a9cf;letter-spacing:.4px;text-align:center;margin:0 0 8px;display:flex;align-items:center;gap:8px}.entry-ttl:before,.entry-ttl:after{content:"";flex:1;height:1px;background:rgba(147,169,207,.25)}#entryBtn svg{flex-shrink:0}#entryBtn.btn-request{display:inline-flex;align-items:center;justify-content:center;gap:6px}'; document.head.appendChild(st); })();
    /* تحديث نص الزر حسب حالة الطالب: «دخول» إن وُجد كود، «طلب كود» إن لم يُسجّل */
    function updateEntryButton() {
        const btn = $('entryBtn');
        const code = ($('studentSecret').value || '').trim();
        if (!code) {
            btn.innerHTML = REQ_HTML;
            btn.dataset.mode = 'request';
            btn.classList.add('btn-request');
        } else {
            btn.textContent = '🚪 دخول';
            btn.dataset.mode = 'enter';
            btn.classList.remove('btn-request');
        }
    }
    ['studentName','studentPhone','studentSecret'].forEach(id => {
        const el = $(id); if (el) el.addEventListener('input', updateEntryButton);
    });

    async function checkAccess() {
        if (LOCAL_MODE) return true;
        const code = $('studentSecret').value.trim();
        if (!code) throw new Error('اكتب كود الاشتراك الذي أرسله لك المدرس');
        const k = code.replace(/[.#$\[\]\/]/g, '_');
        /* 1) الفهرس المُشفَّر (كود + رقم الواتس المسجَّلان عند المعلم، والمفعَّلان فقط) */
        let valid = false, st = await idxCheck(code, $('studentPhone').value);
        if (st === 'ok') valid = true;
        /* 2) اشتراكات الجذر codes/ (النظام القديم) */
        if (!valid && st !== 'phone') {
            try {
                const c = (await db.ref('codes/' + code).once('value')).val();
                if (c && c.item === 'live') valid = true;
            } catch (e) { /* قد تمنع القواعد */ }
        }
        if (!valid) throw new Error(st === 'phone' ? 'هذا الكود مسجَّل لرقم واتس آخر' : st === 'err' ? 'تعذّر التحقق من الكود الآن (إعدادات الخادم) — أبلغ المدرس' : 'الكود غير صحيح أو غير مفعّل — تأكد من الكود ومن رقم الواتس المسجَّل');
        /* الكود صحيح → نحفظه محليًا للزيارات القادمة */
        store.set('mc_code', code);
        return true;
    }

    /* إرسال طلب كود جديد:
       - نحذف أي كود قديم مرتبط برقم الواتس هذا (حتى لا يظهر "هذا الرقم مسجل بكود آخر")
       - نكتب الطلب في codeRequests/<uid> */
    async function requestCode() {
        const name = $('studentName').value.trim();
        const phone = fullPhone();
        const grade = $('studentGrade') ? $('studentGrade').value : '';
        const country = $('studentCountry').value.trim();
        const gov = $('studentGov').value.trim();
        const distr = $('studentDistr').value.trim();

        if (!name) { $('studentName').focus(); toast('الرجاء إدخال الاسم', 'a'); return; }
        if (name.split(/\s+/).length < 2) { $('studentName').focus(); toast('اكتب اسمك الثنائي على الأقل', 'a'); return; }
        if (!phone) { $('studentPhone').focus(); toast('الرجاء إدخال رقم الواتس', 'a'); return; }
        if (phone.replace(/\D/g, '').length < 8) { $('studentPhone').focus(); toast('رقم الواتس غير صحيح', 'a'); return; }
        if (!grade) { $('studentGrade').focus(); toast('اختر الصف الدراسي', 'a'); return; }

        saveStudentProfile(true);

        /* [WS1] يرسل الطالب بياناته إلى واتساب المدرس مباشرة (يُفتح فورًا ضمن ضغطة الزر حتى لا يحجبه المتصفح) */
        try {
            const wa = document.querySelector('.wa-btn'), tn = ((wa && wa.href.match(/wa\.me\/(\d+)/)) || [])[1] || '201011418992';
            const gradeTxt = $('studentGrade').selectedOptions && $('studentGrade').selectedOptions[0] ? $('studentGrade').selectedOptions[0].textContent.trim() : grade;
            const txt = ['السلام عليكم يا مستر، أرجو إرسال كود الدخول لي:', '', 'الاسم: ' + name, 'رقم الواتس: ' + phone, 'الصف: ' + gradeTxt,
                'البلد: ' + (country || '-'), 'المحافظة: ' + (gov || '-'), 'القطر/المنطقة: ' + (distr || '-')].join('\n');
            const w = window.open('https://wa.me/' + tn + '?text=' + encodeURIComponent(txt), '_blank');
            if (!w) { toast('⚠ اسمح للصفحة بفتح واتساب (النوافذ المنبثقة) ثم اضغط «طلب كود» مرة أخرى', 'a'); return; }   /* لا يُسجَّل الطلب في الصفحة إلا بعد فتح واتساب فعلًا */
            try { w.opener = null; } catch (e2) { }
        } catch (e) { console.warn('[WS1]', e); return; }

        if (LOCAL_MODE || IS_TEST) {
            toast('✅ تم تسجيل طلبك (وضع تجريبي) — الكود التجريبي: 135');
            $('studentSecret').value = SECRET;
            updateEntryButton();
            return;
        }

        if (!db) { toast('تعذّر الاتصال بقاعدة البيانات', 'a'); return; }

        /* نحصل على UID حقيقي من Firebase Auth */
        let uid = myId;
        try {
            if (firebase.auth && firebase.auth().currentUser) {
                uid = firebase.auth().currentUser.uid;
                myId = uid;
            } else if (firebase.auth) {
                toast('جارٍ الاتصال بالخادم… انتظر لحظة', 'a');
                try {
                    const cred = await firebase.auth().signInAnonymously();
                    uid = cred.user.uid;
                    myId = uid;
                    authReady = true;
                } catch (e) {
                    toast('تعذّر الاتصال بالخادم', 'a');
                    return;
                }
            }
        } catch (e) { }

        const btn = $('entryBtn');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ جارٍ الإرسال…'; }

        /* نحذف أي كود قديم مرتبط برقم الواتس هذا في codesByPhone/<phone> */
        try {
            const oldCodeSnap = await db.ref('codesByPhone/' + phone).once('value');
            if (oldCodeSnap.exists()) {
                const oldCode = oldCodeSnap.val();
                if (oldCode && typeof oldCode === 'string') {
                    /* نحذف الربط القديم */
                    await db.ref('codesByPhone/' + phone).remove();
                    /* نحذف الكود القديم نفسه إن لم يعد مرتبطاً بأحد */
                    await db.ref('codes/' + oldCode).remove();
                }
            }
        } catch (e) { console.warn('[requestCode] تعذّر حذف الكود القديم:', e); }

        /* نكتب الطلب في rooms/live/codeRequests/<uid> */
        const reqData = {
            id: uid, name: name, phone: phone, grade: grade,
            country: country, gov: gov, distr: distr,
            dev: DEV, sess: SESS, ts: Date.now()
        };

        try {
            await ref('codeRequests/' + uid).set(reqData);
            toast('✅ وصل طلبك للمدرس — أرسل رسالة واتساب التي فُتحت لك، وسيصلك الكود على واتس');
            if (btn) { btn.disabled = false; btn.innerHTML = REQ_HTML; btn.classList.add('btn-request'); }
        } catch (e) {
            console.error('[requestCode] فشل:', e);
            if (btn) { btn.disabled = false; btn.innerHTML = REQ_HTML; btn.classList.add('btn-request'); }
            const ecode = e && e.code || '';
            const emsg = e && e.message || String(e);
            if (ecode === 'PERMISSION_DENIED' || /permission/i.test(emsg)) {
                toast('تعذّر الإرسال — قواعد Firebase تمنع الكتابة', 'a');
            } else {
                toast('تعذّر الإرسال: ' + (ecode || emsg).slice(0, 80), 'a');
            }
        }
    }

    async function submitEntry(quick) {
        const name = $('studentName').value.trim();
        const phone = fullPhone();
        const grade = $('studentGrade') ? $('studentGrade').value : '';
        const country = $('studentCountry').value.trim();
        const gov = $('studentGov').value.trim();
        const distr = $('studentDistr').value.trim();
        const sec = $('studentSecret').value.trim();
        const mode = $('entryBtn').dataset.mode || 'enter';

        /* إن كان وضع «طلب كود» ولا يوجد كود → ننفّذ requestCode بدل الدخول */
        if (mode === 'request' && !sec) { return requestCode(); }

        if (!name) { $('studentName').focus(); toast('الرجاء إدخال الاسم', 'a'); return; }
        if (name.split(/\s+/).length < 2) { $('studentName').focus(); toast('اكتب اسمك الثنائي على الأقل', 'a'); return; }
        if (!phone) { $('studentPhone').focus(); toast('الرجاء إدخال رقم الواتس', 'a'); return; }
        if (phone.replace(/\D/g, '').length < 8) { $('studentPhone').focus(); toast('رقم الواتس غير صحيح', 'a'); return; }
        if (!grade) { $('studentGrade').focus(); toast('اختر الصف الدراسي', 'a'); return; }

        if (IS_TEST || LOCAL_MODE) {
            if (sec !== SECRET) {
                $('secretErr').style.display = 'block';
                $('secretErr').textContent = '❌ الكود التجريبي هو 135';
                return;
            }
        } else {
            /* لا نمنع الدخول إذا فشل authReady — نحاول التحقق على أي حال */
            try { if (!(quick && TEMP_QUICK)) await checkAccess(); }
            catch (e) {
                $('secretErr').style.display = 'block';
                $('secretErr').textContent = '❌ ' + (e.message || 'تعذر التحقق من الكود');
                return;
            }
        }
        $('secretErr').style.display = 'none';
        myName = name; myPhone = phone;
        myGrade = grade; myCountry = country; myGov = gov; myDistr = distr;
        saveStudentProfile(true);
        if (sec) store.set('mc_code', sec);

        /* نتأكد من وجود UID حقيقي */
        if (firebase.auth && firebase.auth().currentUser) {
            myId = firebase.auth().currentUser.uid;
        }

        $('formPart').style.display = 'none';
        $('waitPart').style.display = 'block';

        /* نكتب طلب الدخول في rooms/live/joinRequests/<uid> */
        ref('joinRequests/' + myId).set({
            id: myId, name: myName, phone: myPhone,
            grade: myGrade, country: myCountry, gov: myGov, distr: myDistr,
            code: sec || '',
            dev: DEV, sess: SESS, ts: Date.now()
        });
        ref('joinRequests/' + myId).onDisconnect().remove();

        /* لا نكتب في rooms/live/students/ — قد تمنع القواعد ذلك.
           البيانات محفوظة في localStorage فقط. */

        ref('approvedStudents/' + myId).on('value', snap => {
            if (snap.exists() && !approved && snap.val().sess === SESS) { approved = true; enter(); setTimeout(showMicHint, 600); }
            else if (!snap.exists() && approved) {
                approved = false;
                /* [NB1] رسالة داخلية بدل نافذة المتصفح */
                const kd = document.createElement('div'); kd.textContent = 'تم إخراجك من الحصة من قِبل المدرس'; kd.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,.88);color:#fbbf24;font:700 18px Cairo,Tahoma,sans-serif;direction:rtl';
                document.body.appendChild(kd); setTimeout(() => location.reload(), 2200);
            }
        });
    }
    /* زر واحد فقط: ينقلب بين «دخول» و«طلب كود» حسب الحالة */
    $('entryBtn').addEventListener('click', () => submitEntry(false));
    $('studentSecret').addEventListener('keydown', e => { if (e.key === 'Enter') submitEntry(false); });
    updateEntryButton();

    function enter() {
        if (entered) return; entered = true;
        $('entryScreen').classList.add('hidden');
        toast('✅ مرحبًا ' + myName);
        $('welcome').textContent = 'مرحبًا بك يا ' + myName + ' في حصة Mr. Farag Physics 🌟';
        ref('joinRequests/' + myId).remove();

        /* الحضور: يُعاد تسجيله عند كل إعادة اتصال */
        db.ref('.info/connected').on('value', s => {
            if (!s.val()) return;
            const p = ref('onlineStudents/' + myId);
            p.onDisconnect().remove();
            p.set({ name: myName, online: true, dev: DEV });
        });
        const beat = () => { try { if (approved) { const q = ref('onlineStudents/' + myId); q.onDisconnect().remove(); q.set({ name: myName, online: true, dev: DEV }); } } catch (e) {} };
        document.addEventListener('visibilitychange', () => { if (!document.hidden) beat(); });
        window.addEventListener('online', beat); window.addEventListener('focus', beat);
        ref('onlineStudents').on('value', s => { $('cnt').textContent = Object.keys(s.val() || {}).length; });
        /* المدرس قد ينزل يدي */

        connectAudio(); watchMicPermission(); listenShare();
        listen();
        let sec = 0;
        setInterval(() => {
            sec++;
            $('sessionTimer').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
        }, 1000);
    }


    /* ════════ الصوت (WebRTC) ════════ */
    const ICE = (window.CUSTOM_ICE && window.CUSTOM_ICE.length) ? window.CUSTOM_ICE : [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turns:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }
    ];
    function addCand(pc, c) { if (!pc || !c) return; if (pc.remoteDescription && pc.remoteDescription.type) pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {}); else (pc._q = pc._q || []).push(c); }
    function flushCand(pc) { (pc._q || []).splice(0).forEach(c => pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {})); }
    let tPc = null, sPc = null, sStream = null, micOn = false, micAllowed = false;

    /* استقبال صوت المدرس */
    function connectAudio() {
        ref('rtc/t2s_offer/' + myId).on('value', async snap => {
            const off = snap.val(); if (!off || !off.sdp) return;
            if (tPc) { try { tPc.close(); } catch (e) {} }
            const pc = tPc = new RTCPeerConnection({ iceServers: ICE });
            pc.ontrack = e => { try { e.receiver.jitterBufferTarget = 200; } catch (er) {} const a = $('audioEl'); a.srcObject = e.streams[0]; a.play().catch(() => toast('اضغط على الشاشة لتشغيل صوت المدرس', 'a')); };
            pc.onicecandidate = e => { if (e.candidate) ref('rtc/s2t_ice/' + myId).push(e.candidate.toJSON()); };
            pc.onconnectionstatechange = () => {
                if (tPc === pc && ['failed', 'disconnected'].includes(pc.connectionState)) setTimeout(() => { if (tPc === pc) ref('rtc/join_notify').push(myId); }, 3000);
            };
            ref('rtc/t2s_ice/' + myId).off();
            ref('rtc/t2s_ice/' + myId).on('child_added', s => {
                const c = s.val(); s.ref.remove();
                if (c && tPc === pc) addCand(pc, c);
            });
            await pc.setRemoteDescription(new RTCSessionDescription(off)); flushCand(pc);
            const ans = await pc.createAnswer({ offerToReceiveAudio: true, offerToReceiveVideo: false });
            await pc.setLocalDescription(ans);
            ref('rtc/s2t_answer/' + myId).set({ sdp: ans.sdp, type: ans.type, ts: Date.now(), for: off.ts });
        });
        document.addEventListener('click', () => { const a = $('audioEl'); if (a.srcObject && a.paused) a.play().catch(() => {}); });
    }

    /* مايك الطالب: طلب ← سماح المدرس ← إرسال */
    let lvAn = null, lvCtx = null, selfMuted = false, wasAllowed = false;
    function setMicState(st) {
        const b = $('micBtn');
        b.classList.toggle('on', st === 'requesting');
        b.classList.toggle('live', st === 'allowed');
        b.classList.toggle('muted', st === 'muted');
        b.classList.toggle('tmuted', st === 'tmuted');
        const txt = 'مايك';
        const HAND = '<svg viewBox="0 0 24 24" class="mic-svg hand-svg"><rect x="6.2" y="4.5" width="2.8" height="10" rx="1.4"/><rect x="9.6" y="2" width="2.8" height="12" rx="1.4"/><rect x="13" y="2.6" width="2.8" height="12" rx="1.4"/><rect x="16.4" y="5.2" width="2.8" height="9.6" rx="1.4"/><path d="M5 13.5c0 5 3.2 8.5 7.4 8.5 3.9 0 6.8-3 6.8-7.2V12.5H5z"/><rect x="1.8" y="10.6" width="2.8" height="8.4" rx="1.4" transform="rotate(-28 3.2 14.8)"/></svg>';
        const MIC = '<svg viewBox="0 0 24 24" class="mic-svg"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>';
        b.innerHTML = MIC + '<b class="mic-dots"><i></i><i></i><i></i><i></i></b><span class="bl">' + txt + '</span><b class="mic-dots-x" style="display:none"><i></i><i></i><i></i><i></i></b>';
        if (st === 'allowed' && sStream && !lvAn) {
            try {
                lvCtx = new (window.AudioContext || window.webkitAudioContext)();
                lvAn = lvCtx.createAnalyser(); lvAn.fftSize = 256;
                lvCtx.createMediaStreamSource(sStream).connect(lvAn);
                (function lp() {
                    if (!lvAn) return;
                    const d = new Uint8Array(lvAn.frequencyBinCount); lvAn.getByteFrequencyData(d);
                    let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i];
                    const lv = Math.min(4, Math.round(sum / d.length / 14));
                    document.querySelectorAll('#micBtn .mic-dots i').forEach((el, k) => el.classList.toggle('lit', k < lv));
                    requestAnimationFrame(lp);
                })();
            } catch (e) {}
        }
        if (st !== 'allowed' && lvAn) { lvAn = null; try { lvCtx.close(); } catch (e) {} lvCtx = null; }
    }
    /* المايك يُلتقط مرة واحدة (طلب إذن واحد من المتصفح) ويبقى مغلقًا صامتًا حتى يسمح المدرس؛ لا إعادة طلب في كل مرة */
    let micPromise = null, micWarned = false;
    function ensureMic() {
        if (sStream && sStream.getAudioTracks().some(x => x.readyState === 'live')) return Promise.resolve(sStream);
        if (!micPromise) micPromise = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, sampleRate: 48000, channelCount: 1 }, video: false })
            .then(s => { sStream = s; s.getAudioTracks().forEach(x => { x.enabled = false; }); return s; })
            .finally(() => { micPromise = null; });
        return micPromise;
    }
    async function openMic() {
        await ensureMic();
        sStream.getAudioTracks().forEach(x => { x.enabled = !selfMuted; });
        micOn = true;
    }
    function stopMic() {                         /* إيقاف الإرسال (المايك يبقى مفتوحًا صامتًا لتفادي تكرار الإذن) */
        micOn = false; selfMuted = false; wasAllowed = false; reqPending = false;
        if (sStream) sStream.getAudioTracks().forEach(x => { x.enabled = false; });
        if (sPc) { try { sPc.close(); } catch (e) {} sPc = null; }
        ref('micRequests/' + myId).remove(); ref('micSelf/' + myId).remove();
        ref('rtc/s2t_stu_offer/' + myId).remove(); ref('rtc/s2t_stu_ice/' + myId).remove();
        setMicState('idle');
    }
    function watchMicPermission() {
        ref('micPermissions/' + myId).on('value', async snap => {
            const prevAllowed = micAllowed;
            micAllowed = !!(snap.val() && snap.val().allowed);
            if (micAllowed) {
                if (!prevAllowed && selfMuted) { selfMuted = false; ref('micSelf/' + myId).remove(); }   /* إذن جديد من المدرس بعد كتمي لنفسي */
                wasAllowed = true;
                reqPending = false;
                if (!micOn && !selfMuted) {                          /* أول سماح: يعمل المايك فورًا */
                    if (opening) return; opening = true;
                    try { await openMic(); } catch (e) { opening = false; setMicState('idle'); if (!micWarned) { micWarned = true; toast('لم يُسمح بالمايك: فعّله من إعدادات المتصفح ثم اضغط زر المايك', 'a'); } return; }
                    opening = false;
                }
                if (!micOn) return;
                setMicState(selfMuted ? 'muted' : 'allowed');
                ref('micRequests/' + myId).remove();
                if (!sPc) await startMicRTC();
            } else {
                if (wasAllowed) { stopMic(); setMicState('tmuted'); }   /* المدرس كتمه: رمادي فاتح، وضغطة منه تعيد الطلب */
                else setMicState(reqPending ? 'requesting' : (micOn ? 'requesting' : 'idle'));
            }
        });
    }
    async function startMicRTC() {
        if (sPc) return;
        const pc = sPc = new RTCPeerConnection({ iceServers: ICE });
        sStream.getTracks().forEach(t => pc.addTrack(t, sStream));
        pc.getSenders().forEach(sn => { try { const pr = sn.getParameters(); if (!pr.encodings || !pr.encodings.length) pr.encodings = [{}]; pr.encodings[0].maxBitrate = 64000; pr.encodings[0].priority = 'high'; sn.setParameters(pr).catch(() => {}); } catch (e) {} });
        pc.onicecandidate = e => { if (e.candidate) ref('rtc/s2t_stu_ice/' + myId).push(e.candidate.toJSON()); };
        pc.onconnectionstatechange = () => {
            if (sPc === pc && ['failed', 'disconnected'].includes(pc.connectionState)) {
                try { pc.close(); } catch (e) {} sPc = null;
                if (micAllowed && micOn) setTimeout(startMicRTC, 3000);
            }
        };
        ref('rtc/t2s_stu_ice/' + myId).off();
        ref('rtc/t2s_stu_ice/' + myId).on('child_added', s => {
            const c = s.val(); s.ref.remove();
            if (c && sPc === pc) addCand(pc, c);
        });
        const oTs = Date.now();
        ref('rtc/t2s_stu_answer/' + myId).off();
        ref('rtc/t2s_stu_answer/' + myId).on('value', s => {
            const a = s.val();
            if (a && a.sdp && (a.for == null || a.for === oTs) && sPc === pc && pc.signalingState === 'have-local-offer') pc.setRemoteDescription(new RTCSessionDescription(a)).then(() => flushCand(pc)).catch(() => {});
        });
        const off = await pc.createOffer({ offerToReceiveAudio: false });
        await pc.setLocalDescription(off);
        ref('rtc/s2t_stu_offer/' + myId).set({ sdp: off.sdp, type: off.type, ts: oTs });
    }
    let reqPending = false, opening = false;
    /* بعد قبول الدخول: المايك ينبض وتظهر رسالة صغيرة تطلب الضغط عليه (الضغطة تمنح المتصفح إذن المايك) */
    function showMicHint() {
        if (micOn || micAllowed || reqPending) return;
        const b = $('micBtn'); if (!b) return; b.classList.add('hint');
        let h = document.getElementById('micHint');
        if (!h) { h = document.createElement('div'); h.id = 'micHint'; h.textContent = 'اضغط على المايك لتفعيله'; document.body.appendChild(h); clearTimeout(window.__mhT); window.__mhT = setTimeout(hideMicHint, 15000); }
        const r = b.getBoundingClientRect(); h.style.left = Math.max(8, r.left - 172) + 'px'; h.style.bottom = 'auto'; h.style.top = Math.max(6, r.top) + 'px';
        h.style.setProperty('--ax', (r.left + r.width / 2 - parseFloat(h.style.left)) + 'px');
    }
    function hideMicHint() { const b = $('micBtn'); if (b) b.classList.remove('hint'); const h = document.getElementById('micHint'); if (h) h.remove(); }
    window.addEventListener('resize', () => { if (document.getElementById('micHint')) showMicHint(); });
    async function toggleMic() {
        if (!approved) return;
        hideMicHint();
        if (!micOn && !micAllowed) {                    /* طلب الكلام: بدون تشغيل المايك قبل إذن المدرس */
            if (reqPending) { reqPending = false; ref('micRequests/' + myId).remove(); setMicState('idle'); return; }
            try { await ensureMic(); } catch (e) { toast('لم يُسمح بالمايك — فعّله من إعدادات المتصفح ثم اضغط المايك', 'a'); }
            reqPending = true; setMicState('requesting');
            ref('micRequests/' + myId).set({ studentId: myId, studentName: myName, ts: Date.now() });
            ref('micRequests/' + myId).onDisconnect().remove();
        } else if (!micOn && micAllowed) {              /* مأذون له لكن المايك لم يُفتح (لم يسمح المتصفح تلقائيًا) */
            try { await openMic(); } catch (e) { toast('تعذر تشغيل الميكروفون: ' + (e.message || ''), 'a'); return; }
            setMicState('allowed'); if (!sPc) await startMicRTC();
        } else if (!micAllowed) {                       /* ألغى */
            stopMic();
        } else {                                        /* كتم/إلغاء كتم من عندي — له الأولوية على المدرس */
            selfMuted = !selfMuted;
            if (sStream) sStream.getAudioTracks().forEach(t => { t.enabled = !selfMuted; });
            if (selfMuted) ref('micSelf/' + myId).set(true); else ref('micSelf/' + myId).remove();
            setMicState(selfMuted ? 'muted' : 'allowed');
        }
    }
    $('micBtn').addEventListener('click', toggleMic);
    window.__stuRef = ref; window.__stuMe = () => ({ id: myId, name: myName, phone: myPhone });
    /* [PR2] واجهة للسبورة تستعملها presenter.js (وضع الطالب الشارح) */
    window.__stuBoard = { setPen: on => setPen(on), grow: frac => { if (!sbBox) return; const R = sbRegion(), h = Math.round(innerHeight * frac); Object.assign(sbBox, { _h: Math.min(h, R.b - R.t), _w: R.r - R.l, _l: R.l }); sbBox._t = R.b - sbBox._h; sbPlace(false); sbSize(); }, reset: () => { if (sbBox) { sbPlace(true); sbSize(); } } };
    (function () {                                   /* رسائل المدرس + صلاحية التقاط الشاشة */
        const t0 = Date.now();
        const go = () => {
            ChatBox.init({
                role: 's', ref: ref, me: { name: myName }, convKey: () => myId + '_' + SESS,
                diag: () => { let au = ''; try { au = firebase.auth().currentUser ? firebase.auth().currentUser.uid : 'no-auth'; } catch (e) {} return 'auth=' + au.slice(0, 8) + ' myId=' + String(myId).slice(0, 8) + ' room=' + BASE; },
                say: m => toast(m, 'a'),
                onUnread: tot => { const bd = document.getElementById('msgBadge'); if (bd) { bd.textContent = tot; bd.classList.toggle('on', tot > 0); } }
            });
            ref('capture').on('value', s => { window.__capOK = !!s.val(); });
            ref('widget').on('value', s => { try { window.MCWidgetStudent && window.MCWidgetStudent(s.val()); } catch (e) {} });
            ref('exam').on('value', s => { try { window.MCExamStudent && window.MCExamStudent(s.val()); } catch (e) {} });
            ref('videoData').on('value', s => { try { window.MCVideoData && window.MCVideoData(s.val()); } catch (e) {} });
            ref('video').on('value', s => { try { window.MCVideoState && window.MCVideoState(s.val()); } catch (e) {} });
        };
        const w = setInterval(() => { if (typeof approved !== 'undefined' && approved) { clearInterval(w); go(); } }, 800);
    })();
    /* سماعة الطالب: يُبلَّغ المدرس، وكتمها يكتم المايك تلقائيًا */
    window.__stuSpk = function (muted) {
        if (!approved) return;
        if (muted) { ref('spkMuted/' + myId).set(true); ref('spkMuted/' + myId).onDisconnect().remove(); } else ref('spkMuted/' + myId).remove();
        if (muted && micOn && micAllowed && !selfMuted) {
            selfMuted = true;
            if (sStream) sStream.getAudioTracks().forEach(t => { t.enabled = false; });
            ref('micSelf/' + myId).set(true); setMicState('muted');
        }
    };

    /* ── رسالة للمدرس ── */
    let lastMsg = 0;
    $('msgBtn').addEventListener('click', () => { if (window.ChatBox) ChatBox.toggle(); });
    const hb2 = $('hwBtn2'); if (hb2) hb2.addEventListener('click', () => { if (window.ChatBox) ChatBox.attach(); });
    $('msgCancel').addEventListener('click', () => { $('msgModal').style.display = 'none'; });
    $('msgText').addEventListener('input', () => { $('msgCnt').textContent = $('msgText').value.length + '/300'; });
    $('msgSend').addEventListener('click', () => {
        const t = $('msgText').value.trim(); if (!t || !approved) return;
        if (Date.now() - lastMsg < 5000) { toast('انتظر قليلًا قبل إرسال رسالة أخرى', 'a'); return; }
        lastMsg = Date.now();
        ref('messages').push({ id: myId, name: myName, text: t.slice(0, 300), ts: Date.now() });
        $('msgText').value = ''; $('msgCnt').textContent = '0/300'; $('msgModal').style.display = 'none';
        toast('✅ تم إرسال رسالتك للمدرس');
    });


    /* ════════ ما يُظهره المدرس: vis + الملف + الحفظ ════════ */
    let tools = {};
    let vis = { board: true, file: false, save: false, slides: false }, fileMeta = null, viewMode = 'board', fileShown = false;
    const fileBg = {}, fileStr = {};
    function buildFile(n) {
        const im = fileBg[n]; if (!fileMeta || !im) return;
        const st = fileStr[n] || { s: [], ts: 0 };
        pagesData['F' + n] = { bg: '#ffffff', g: 0, s: st.s, i: [], w: fileMeta.bw, h: fileMeta.bh, ts: st.ts, zoom: fileMeta.zoom || 1, bgImg: im };
        if (viewMode === 'file' && String(fileMeta.cur) === String(n)) renderMain();
        else if (vis.file && viewMode === 'board' && !fileShown && String(fileMeta.cur) === String(n)) { fileShown = true; viewMode = 'file'; applyVis(); }
    }
    /* [SB1] سبورة الطالب: لوح مستقل في الثلث السفلي، خلفية داكنة، قلم فاتح، ممحاة، زر إغلاق. خطوطها تُرسَل للمعلم (studentInk/<id>) */
    let penOn = false, penCv = null, penDown = false, sbBox = null, sbStrokes = [], sbEraser = false, sbCur = null;
    let SB_COL = '#fde047'; const SB_W = 0.006, SB_COLS = ['#fde047', '#6ee7b7', '#f9a8d4'];   /* [SB5] 3 ألوان فاتحة */
    const penCur = (col, er) => { const svg = er ? "<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 24 24'><path d='M3 17l9-9 6 6-6 6H6z' fill='#f9a8d4' stroke='#111' stroke-width='1.3'/></svg>" : "<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 24 24'><path d='M3 21l1.5-5L16 4.5 19.5 8 8 19.5z' fill='" + col + "' stroke='#111' stroke-width='1.2'/><path d='M3 21l1.5-5 3.5 3.5z' fill='#111'/></svg>"; return 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '") ' + (er ? '4 20' : '3 21') + ', crosshair'; };
    function sbDraw() {
        if (!penCv) return; const c = penCv.getContext('2d'); c.clearRect(0, 0, penCv.width, penCv.height); c.lineCap = c.lineJoin = 'round';
        sbStrokes.concat(sbCur ? [sbCur] : []).forEach(st => { if (!st.pts.length) return; c.strokeStyle = st.c; c.lineWidth = Math.max(2, SB_W * penCv.width); c.beginPath();
            st.pts.forEach((q, k) => k ? c.lineTo(q[0] * penCv.width, q[1] * penCv.width) : c.moveTo(q[0] * penCv.width, q[1] * penCv.width));
            if (st.pts.length === 1) c.lineTo(st.pts[0][0] * penCv.width + 0.1, st.pts[0][1] * penCv.width); c.stroke(); });
    }
    function sbSize() { if (!penCv || !sbBox || sbBox.style.display === 'none') return; const r = penCv.getBoundingClientRect(); const w = Math.round(r.width), h = Math.round(r.height); if (w > 10 && h > 10 && (penCv.width !== w || penCv.height !== h)) { penCv.width = w; penCv.height = h; } sbDraw(); }
    /* [SB2] السبورة قابلة للتحريك داخل الحيّز: من الشريط الأيمن (الأدوات) حتى حافة الشاشة اليسرى (السكرول) ومن أسفل الشريط العلوي للأسفل */
    function sbRegion() { const b = document.querySelector('.bot'), tb = document.querySelector('.top-bar'); return { l: 0, r: b ? b.getBoundingClientRect().left : innerWidth - 58, t: tb ? tb.getBoundingClientRect().bottom : 42, b: innerHeight }; }
    function sbPlace(reset) {
        if (!sbBox) return;        if (!sbBox) return; const R = sbRegion(), W = R.r - R.l, H = R.b - R.t;
        let w = reset || !sbBox._w ? W : Math.min(sbBox._w, W), h = reset || !sbBox._h ? Math.round(innerHeight / 3) : Math.min(sbBox._h, H);
        let l = reset || sbBox._l == null ? R.l : sbBox._l, t = reset || sbBox._t == null ? R.b - h : sbBox._t;
        l = Math.max(R.l, Math.min(R.r - w, l)); t = Math.max(R.t, Math.min(R.b - h, t));
        Object.assign(sbBox, { _w: w, _h: h, _l: l, _t: t }); const S = sbBox.style; S.left = l + 'px'; S.top = t + 'px'; S.width = w + 'px'; S.height = h + 'px';
    }
    /* [SB4] إرسال لحظي: يُرسَل الخط أثناء الكتابة (كل ~80ms) لا عند رفع الإصبع */
    function sbFlush(st, force) {
        if (!st || !st.r) return; const now = Date.now(); if (!force && now - st.t < 80) return; st.t = now;
        try { let pts = st.pts; if (pts.length > 600) { const k = pts.length / 600; pts = Array.from({ length: 600 }, (_, n) => st.pts[Math.floor(n * k)]); pts.push(st.pts[st.pts.length - 1]); }
            st.r.set({ p: pts.map(q => q[0].toFixed(4) + ',' + q[1].toFixed(4)).join(';'), c: st.c, w: SB_W, a: +(penCv.width / Math.max(1, penCv.height)).toFixed(3), ts: now }); } catch (er) { }
    }
    const penSvg = col => '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 21l1.5-5L16 4.5 19.5 8 8 19.5z" fill="' + col + '" stroke="#0f172a" stroke-width="1.2"/><path d="M3 21l1.5-5 3.5 3.5z" fill="#0f172a"/></svg>';
    function sbBuild() {
        if (sbBox) return;
        const st = document.createElement('style'); st.textContent =
            '#sBoard{position:fixed;left:0;top:60vh;width:300px;height:33.3vh;z-index:55;background-color:#12170b;background-image:linear-gradient(rgba(190,210,120,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(190,210,120,.07) 1px,transparent 1px);background-size:20px 20px;border:3px solid #f59e0b;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.6);display:none;flex-direction:column;direction:rtl;box-sizing:border-box}' +
            '#sBoard .sbh{cursor:move;touch-action:none;user-select:none;height:32px;flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:0 6px;background:linear-gradient(#64748b,#475569);color:#f1f5f9;font:700 12px Cairo,sans-serif;border-radius:6px 6px 0 0}' +
            '#sBoard .sbh button,#sBoard .sbf button{height:24px;min-width:30px;padding:0 6px;white-space:nowrap;line-height:1;display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;border-radius:6px;border:1px solid #94a3b8;background:#334155;color:#f1f5f9;font:700 12px Cairo,sans-serif;cursor:pointer}' +
            '#sBoard .sbf button.pc{min-width:26px;padding:0 4px}#sBoard .sbf button.on{background:#f59e0b;color:#1a1405;border-color:#fde047}#sBoard .sbh .sx{background:#7f1d1d;border-color:#fca5a5}#sBoard .sbh span{flex:1}#sBoard .sbf{flex:0 0 auto;height:34px;display:flex;align-items:center;gap:6px;padding:0 8px;background:linear-gradient(#475569,#64748b);border-radius:0 0 6px 6px}#sBoard.mn .sbc,#sBoard.mn .sbf{display:none}' +
            '#sBoard #sbEr,#sBoard #sbClr,#sBoard #sbX{display:none}' +   /* [سبورة-3] لا ممحاة ولا مسح ولا إغلاق عند الطالب */
            '#sBoard .sbc{flex:1;min-height:0;position:relative;overflow:hidden;border-radius:0 0 6px 6px}#penCv{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair}' +
            '#sBoard .rz{position:absolute;z-index:5;touch-action:none}#sBoard .rz.n,#sBoard .rz.s{left:12px;right:12px;height:12px;cursor:ns-resize}#sBoard .rz.n{top:-6px}#sBoard .rz.s{bottom:-6px}' +
            '#sBoard .rz.e,#sBoard .rz.w{top:12px;bottom:12px;width:12px;cursor:ew-resize}#sBoard .rz.e{right:-6px}#sBoard .rz.w{left:-6px}' +
            '#sBoard .rz.ne,#sBoard .rz.nw,#sBoard .rz.se,#sBoard .rz.sw{width:20px;height:20px}#sBoard .rz.ne{top:-6px;right:-6px;cursor:nesw-resize}#sBoard .rz.nw{top:-6px;left:-6px;cursor:nwse-resize}#sBoard .rz.se{bottom:-6px;right:-6px;cursor:nwse-resize}#sBoard .rz.sw{bottom:-6px;left:-6px;cursor:nesw-resize}';
        document.head.appendChild(st);
        sbBox = document.createElement('div'); sbBox.id = 'sBoard';
        sbBox.innerHTML = '<div class="sbh"><span>سبورتي</span><button id="sbMn" title="تصغير"><svg viewBox=\'0 0 24 24\' width=\'14\' height=\'14\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'><path d=\'M5 12h14\'/></svg></button><button id="sbMx" title="تكبير"><svg viewBox=\'0 0 24 24\' width=\'14\' height=\'14\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'><rect x=\'5\' y=\'5\' width=\'14\' height=\'14\' rx=\'1\'/></svg></button><button class="sx" id="sbX" title="إغلاق السبورة"><svg viewBox=\'0 0 24 24\' width=\'14\' height=\'14\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'><path d=\'M6 6l12 12M18 6L6 18\'/></svg></button></div><div class="sbc"><canvas id="penCv"></canvas></div><div class="sbf"><button class="pc on" data-c="0" title="قلم أصفر">'+penSvg(SB_COLS[0])+'</button><button class="pc" data-c="1" title="قلم أخضر">'+penSvg(SB_COLS[1])+'</button><button class="pc" data-c="2" title="قلم وردي">'+penSvg(SB_COLS[2])+'</button><button id="sbEr" title="ممحاة">🧽</button><button id="sbClr" title="مسح الكل">🗑</button></div>';
        document.body.appendChild(sbBox); penCv = sbBox.querySelector('#penCv');
        const rr = () => ref('studentInk/' + myId);
        const npos = e => { const r = penCv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.max(0, (e.clientY - r.top) / r.width)]; };   /* y بوحدة العرض: مقياس واحد = لا تشويه عند تغيير الحجم */
        const eraseAt = q => { const rad = 0.035; let ch = false;
            sbStrokes = sbStrokes.filter(st => { const hit = st.pts.some(p => Math.hypot((p[0] - q[0]) * penCv.width, (p[1] - q[1]) * penCv.width) < rad * penCv.width); if (hit) { ch = true; try { rr().child(st.key).remove(); } catch (er) { } } return !hit; });
            if (ch) sbDraw(); };
        penCv.addEventListener('pointerdown', e => { e.preventDefault(); penDown = true; try { penCv.setPointerCapture(e.pointerId); } catch (er) { } const q = npos(e); if (sbEraser) eraseAt(q); else { sbCur = { c: SB_COL, pts: [q], t: 0 }; try { const r0 = rr().push(); sbCur.r = r0; sbCur.key = r0.key; } catch (er) { } sbDraw(); sbFlush(sbCur, true); } });
        penCv.addEventListener('pointermove', e => { if (!penDown) return; e.preventDefault(); const q = npos(e); if (sbEraser) eraseAt(q); else if (sbCur) { sbCur.pts.push(q); sbDraw(); sbFlush(sbCur, false); } });
        const end = () => { if (!penDown) return; penDown = false; const st = sbCur; sbCur = null; if (!st || sbEraser) return;
            sbStrokes.push(st); sbFlush(st, true);
            sbDraw(); };
        penCv.addEventListener('pointerup', end); penCv.addEventListener('pointercancel', end); penCv.addEventListener('lostpointercapture', end);
        const pcs = [...sbBox.querySelectorAll('.pc')];
        const setTool = (er, ci) => { sbEraser = er; if (ci != null) SB_COL = SB_COLS[ci]; sbBox.querySelector('#sbEr').classList.toggle('on', er); pcs.forEach((b, k) => b.classList.toggle('on', !er && SB_COLS[k] === SB_COL)); penCv.style.cursor = penCur(SB_COL, er); };
        pcs.forEach((b, k) => b.onclick = () => setTool(false, k)); sbBox.querySelector('#sbEr').onclick = () => setTool(true); setTool(false, 0);
        penCv.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); penCv.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
        sbBox.querySelector('#sbClr').onclick = () => { sbStrokes = []; sbDraw(); try { rr().remove(); } catch (er) { } };
        sbBox.querySelector('#sbX').onclick = () => setPen(false);
        /* [PR5] تصغير (الرأس فقط) وتكبير (كل الحيّز) بأيقونات */
        sbBox.querySelector('#sbMn').onclick = () => { if (!sbBox.classList.contains('mn')) { sbBox._pre = { h: sbBox._h }; sbBox.classList.add('mn'); sbBox._t += sbBox._h - 38; sbBox._h = 38; } else { sbBox.classList.remove('mn'); const h = (sbBox._pre && sbBox._pre.h) || 200; sbBox._t -= h - sbBox._h; sbBox._h = h; } sbPlace(false); sbSize(); };
        sbBox.querySelector('#sbMx').onclick = () => { sbBox.classList.remove('mn'); const R = sbRegion(); if (sbBox._mx) { Object.assign(sbBox, sbBox._mx); sbBox._mx = null; } else { sbBox._mx = { _l: sbBox._l, _t: sbBox._t, _w: sbBox._w, _h: sbBox._h }; Object.assign(sbBox, { _l: R.l, _t: R.t, _w: R.r - R.l, _h: R.b - R.t }); } sbPlace(false); sbSize(); };
        const hd = sbBox.querySelector('.sbh');
        const act = (mode, e) => { e.preventDefault(); e.stopPropagation(); const sx = e.clientX, sy = e.clientY, o = { l: sbBox._l, t: sbBox._t, w: sbBox._w, h: sbBox._h }, R = sbRegion(), MINW = 170, MINH = 110;
            const mv = ev => { const dx = ev.clientX - sx, dy = ev.clientY - sy; let l = o.l, t = o.t, w = o.w, h = o.h;
                if (mode === 'move') { l += dx; t += dy; }
                else { if (mode.includes('e')) w = Math.max(MINW, Math.min(R.r - o.l, o.w + dx)); if (mode.includes('s')) h = Math.max(MINH, Math.min(R.b - o.t, o.h + dy));
                    if (mode.includes('w')) { w = Math.max(MINW, Math.min(o.l + o.w - R.l, o.w - dx)); l = o.l + o.w - w; } if (mode.includes('n')) { h = Math.max(MINH, Math.min(o.t + o.h - R.t, o.h - dy)); t = o.t + o.h - h; } }
                Object.assign(sbBox, { _l: l, _t: t, _w: w, _h: h }); sbPlace(false); sbSize(); };
            const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
            addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); };
        hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; act('move', e); });
        ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(m => { const h = document.createElement('div'); h.className = 'rz ' + m; h.addEventListener('pointerdown', e => act(m, e)); sbBox.appendChild(h); });
        window.addEventListener('resize', () => setTimeout(() => { sbPlace(false); sbSize(); }, 100)); window.addEventListener('orientationchange', () => setTimeout(sbSize, 300));
    }
    function setPen(on) {   /* إظهار/إخفاء السبورة فقط (الخطوط تبقى) */
        penOn = on; const b = $('penBtn'); if (b) b.classList.toggle('pen-on', on);   /* [SB3] الزر ثابت «سبورة» (لا يتحوّل لقلم) */
        if (on) sbBuild(); if (!sbBox) return;
        sbBox.style.display = on ? 'flex' : 'none'; if (on) { if (sbBox._l == null) sbPlace(true); else sbPlace(false); setTimeout(sbSize, 30); }
    }
    /* [SB7] تحرير المعلم لسبورة الطالب: خطوط studentInk/<myId> هي المرجع (تشمل خطوط المعلم) + عرض سبورة طالب للكل (inkShare) */
    function sbParse(o) { const out = []; Object.keys(o || {}).forEach(k => { const v = o[k]; if (!v || !v.p) return; out.push({ key: k, c: v.c || '#fde047', pts: v.p.split(';').map(t => t.split(',').map(Number)) }); }); return out; }
    let sbListening = null;
    function sbListen() {
        if (!myId || sbListening === myId) return; const first = !sbListening;
        if (sbListening) { try { ref('studentInk/' + sbListening).off(); } catch (er) { } } sbListening = myId;
        try { ref('studentInk/' + myId).on('value', sn => { sbStrokes = sbParse(sn.val()); sbDraw(); }); } catch (er) { }
        if (first) { try { ref('inkShare').on('value', sn => { shareData = sn.val(); shareDraw(); }); } catch (er) { } setInterval(shareDraw, 1500); window.addEventListener('resize', () => setTimeout(shareDraw, 150)); }
    }
    let shareData = null, shareCv = null;
    function shareDraw() {
        const box = document.getElementById('slideBox'); if (!box) return;
        if (!shareData || !shareData.strokes || shareData.id === myId) {   /* [PR4] الشارح لا يرى نسخة سبورته فوق سبورة المدرس */ if (shareCv) shareCv.style.display = 'none'; return; }
        if (!shareCv || shareCv.parentNode !== box) { shareCv = document.createElement('canvas'); shareCv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:40'; box.appendChild(shareCv); }
        shareCv.style.display = 'block'; const W = Math.max(1, box.clientWidth), H = Math.max(1, box.clientHeight); if (shareCv.width !== W || shareCv.height !== H) { shareCv.width = W; shareCv.height = H; }
        const c = shareCv.getContext('2d'); c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
        Object.keys(shareData.strokes).forEach(k => { const v = shareData.strokes[k]; if (!v || !v.p) return; const pts = v.p.split(';').map(t => t.split(',').map(Number)); c.strokeStyle = v.c || '#fde047'; c.lineWidth = Math.max(2, (v.w || 0.006) * W); c.beginPath();
            pts.forEach((q, i) => i ? c.lineTo(q[0] * W, q[1] * W) : c.moveTo(q[0] * W, q[1] * W)); if (pts.length === 1) c.lineTo(pts[0][0] * W + 0.1, pts[0][1] * W); c.stroke(); });
        c.font = '700 13px Cairo,sans-serif'; c.fillStyle = 'rgba(15,23,42,.75)'; const tx = '✏️ سبورة: ' + (shareData.name || 'طالب'); c.fillRect(W - c.measureText(tx).width - 18, 6, c.measureText(tx).width + 12, 22); c.fillStyle = '#fde68a'; c.fillText(tx, W - c.measureText(tx).width - 12, 22);
    }
    function penWipe() {   /* المعلم أوقف القلم: إخفاء ومسح */
        setPen(false); if (sbStrokes.length || penCv) { sbStrokes = []; sbCur = null; sbDraw(); try { ref('studentInk/' + myId).remove(); } catch (er) { } }
    }
    function applyVis() {
        const fileOk = !!(vis.file && fileMeta && fileMeta.n);
        const fileReady = fileOk && !!pagesData['F' + fileMeta.cur];
        if (viewMode === 'file' && !fileReady) viewMode = 'board';   /* لا تُخفِ السبورة قبل جاهزية الملف */
        if (!fileOk && viewMode === 'file') viewMode = 'board';
        $('fileBtn').style.display = 'none';
        viewMode = fileReady ? 'file' : 'board';
        sbListen(); const penOk = !!(tools.pen || window.__presMine);   /* [PR1] الطالب الشارح يملك السبورة دائمًا */
        /* [سبورة-2] تظهر سبورة الطالب تلقائيًا حين يفعّلها المدرس وتُخفى (دون مسح خطوطه) حين يوقفها؛ لا زر عند الطالب ولا حذف من جهته */
        if (penOk !== penOn) setPen(penOk);   /* [SB6] زر السبورة ثابت وخافت عند عدم التفعيل */   /* [RL2] class بدل style (كانت قاعدة !important تُلغي الإخفاء) */
        $('saveBtn').style.display = ''; $('saveBtn').classList.toggle('rail-off', !tools.save);
        if (!tools.save) $('saveMenu').style.display = 'none';
        const hide = viewMode === 'board' && !vis.board;
        $('hiddenMsg').style.display = hide ? 'flex' : 'none';
        wrap.style.visibility = hide ? 'hidden' : '';
        $('fileView').style.display = 'none';
        renderMain();
    }
    function listenShare() {
        ref('studentTools/' + myId).on('value', sn => { tools = sn.val() || {}; try { applyVis(); } catch (e) {} }, () => {});
        ref('vis').on('value', snap => {
            const v = snap.val() || { board: true, file: false, save: false, slides: false };
            if (v.file && !vis.file) fileShown = false;          /* أظهر المدرس الملف → ينتقل إليه عند جاهزيته */
            if (!v.file) { viewMode = 'board'; fileShown = false; }
            vis = { board: v.board !== false, file: !!v.file, save: !!v.save, slides: v.slides === true };
            { const pn = $('slidesPanel'); if (pn) { pn.classList.toggle('hide', !vis.slides); requestAnimationFrame(() => { try { renderMain(); } catch (e) {} }); } }
            applyVis();
        });
        ref('fileShare/meta').on('value', snap => {
            const m = snap.val(), was = !!(fileMeta && fileMeta.n);
            fileMeta = m;
            if (!m) { for (const k in fileBg) { delete fileBg[k]; delete fileStr[k]; delete pagesData['F' + k]; } }
            else { Object.keys(fileBg).forEach(buildFile); if (vis.file && !was) fileShown = false; }
            applyVis();
        });
        ref('fileShare/pages').on('value', snap => {                 /* خلفيات الصفحات */
            const v = snap.val() || {};
            Object.keys(v).forEach(n => {
                if (fileBg[n] && fileBg[n]._ts === v[n].ts) return;
                const im = new Image(); im._ts = v[n].ts; fileBg[n] = im;
                im.onload = () => buildFile(n); im.src = v[n].d;
            });
        });
        const strk = s => { try { const o = unpack(s.val().j); fileStr[s.key] = { s: o.s || [], ts: s.val().ts || 0 }; } catch (e) { return; }
            segs = segs.filter(g => g.sl !== 'F' + s.key || g.t > fileStr[s.key].ts);
            if (shapePrev && shapePrev.sl === 'F' + s.key && shapePrev.t <= fileStr[s.key].ts) shapePrev = null;
            buildFile(s.key); };
        ref('fileShare/strokes').on('child_added', strk);
        ref('fileShare/strokes').on('child_changed', strk);
        $('fileBtn').addEventListener('click', () => { viewMode = viewMode === 'file' ? 'board' : 'file'; applyVis(); });
    }

    /* ── الحفظ (بإذن المدرس) ── */
    function b64bytes(d) { const b = atob(d.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
    function makePdf(pages) {            /* pages: [{d: jpegDataURL, w, h}] */
        const enc = new TextEncoder(), parts = [], off = []; let len = 0;
        const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
        const obj = (id, fn) => { off[id] = len; add(id + ' 0 obj\n'); fn(); add('\nendobj\n'); };
        add('%PDF-1.4\n');
        const n = pages.length, kids = pages.map((_, i) => (3 + 3 * i) + ' 0 R').join(' ');
        obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
        obj(2, () => add('<< /Type /Pages /Kids [' + kids + '] /Count ' + n + ' >>'));
        pages.forEach((p, i) => {
            const pid = 3 + 3 * i, cid = pid + 1, iid = pid + 2, W = Math.round(p.w * 0.75), H = Math.round(p.h * 0.75);
            const content = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
            obj(pid, () => add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' + iid + ' 0 R >> >> /Contents ' + cid + ' 0 R >>'));
            obj(cid, () => add('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'));
            const jb = b64bytes(p.d);
            obj(iid, () => { add('<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jb.length + ' >>\nstream\n'); add(jb); add('\nendstream'); });
        });
        const total = 3 + 3 * n, xref = len;
        let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
        for (let i = 1; i < total; i++) x += String(off[i]).padStart(10, '0') + ' 00000 n \n';
        add(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
        return new Blob(parts, { type: 'application/pdf' });
    }
    function download(blob, name) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
    const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    function slideJpeg(id, k) {
        const pg = pagesData[id]; if (!pg) return null;
        const cv = document.createElement('canvas'); cv.width = Math.round(pg.w * k); cv.height = Math.round(pg.h * k);
        paintPage(cv.getContext('2d'), pg, k);
        return { d: cv.toDataURL('image/jpeg', 0.92), w: cv.width, h: cv.height, cv };
    }
    const SAVE = {
        slide() { const r = slideJpeg(active, 2); if (!r) return; r.cv.toBlob(b => download(b, 'slide-' + stamp() + '.png'), 'image/png'); },
        slides() { const pgs = order.map(id => slideJpeg(id, 1.5)).filter(Boolean); if (!pgs.length) return toast('لا توجد شرائح', 'a'); download(makePdf(pgs), 'slides-' + stamp() + '.pdf'); },
        file() {
            const ks = Object.keys(fileBg).map(Number).filter(k => pagesData['F' + k]).sort((x, y) => x - y); if (!ks.length) return toast('لا توجد صفحات ملف', 'a');
            const pgs = ks.map(k => slideJpeg('F' + k, 1500 / pagesData['F' + k].w)).filter(Boolean);
            download(makePdf(pgs), ((fileMeta && fileMeta.name) || 'file').replace(/\.[^.]+$/, '') + '-' + stamp() + '.pdf');
            if (fileMeta && ks.length < (fileMeta.n || 0)) toast('تم حفظ الصفحات التي فتحها المدرس فقط (' + ks.length + ' من ' + fileMeta.n + ')', 'a');
        }
    };
    $('saveBtn').addEventListener('click', e => {
        e.stopPropagation(); const m = $('saveMenu');
        if (m.style.display !== 'none') { m.style.display = 'none'; return; }
        const items = [];
        if (vis.board) items.push(['slide', '🖼 حفظ الشريحة الحالية (صورة)'], ['slides', '📑 حفظ كل الشرائح (PDF)']);
        if (vis.file && Object.keys(fileBg).length) items.push(['file', '📄 حفظ الملف (PDF)']);
        if (!items.length) { toast('لا يوجد ما يُحفظ الآن', 'a'); return; }
        m.innerHTML = items.map(i => '<button data-k="' + i[0] + '">' + i[1] + '</button>').join('');
        const r = $('saveBtn').getBoundingClientRect();
        m.style.display = 'flex'; m.style.left = 'auto'; m.style.right = (window.innerWidth - r.left + 6) + 'px'; m.style.bottom = 'auto'; m.style.top = Math.max(6, r.top) + 'px';
    });
    $('saveMenu').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; $('saveMenu').style.display = 'none'; SAVE[b.dataset.k](); });
    document.addEventListener('click', () => { $('saveMenu').style.display = 'none'; });

    /* ════════ استقبال الشرائح (متجهات) ════════ */
    function listen() {
        ref('session').on('value', snap => {
            const d = snap.val();
            order = d ? toArr(d.order) : [];
            const cur = d ? d.current : null;
            if (cur && cur !== teacherCur) { teacherCur = cur; active = cur; }   /* المدرس انتقل → أتبعه */
            if (active && order.indexOf(active) === -1) active = (teacherCur && order.indexOf(teacherCur) !== -1) ? teacherCur : (order[0] || null);
            renderList(); renderMain();
        });
        ref('slidesData').on('child_added', onPage);
        ref('slidesData').on('child_changed', onPage);
        ref('slidesData').on('child_removed', s => { delete pagesData[s.key]; renderList(); renderMain(); });
        ref('slideImages').on('child_added', onImgData);
        ref('slideImages').on('child_changed', onImgData);
        ref('live').on('child_added', onLive);
        ref('liveShape').on('value', onLiveShape);
        ref('view').on('value', snap => { tView = snap.val(); applyView(); });
    }

    /* تمرير المدرس → أحاكيه (ما دمت على شريحته). الإحداثيات بوحدات الصفحة */
    let tView = null;
    function applyView() {
        const id = curId(), pg = pagesData[id];
        if (viewMode === 'file') { wrap.scrollTop = 0; wrap.scrollLeft = 0; return; }   /* [FV1] الملف ثابت عند left=0 top=0 */
        if (!tView || !pg || (viewMode !== 'file' && active !== teacherCur) || tView.sl !== id) return;
        wrap.scrollTop = Math.round(tView.y * scale);
        const maxX = box.offsetWidth - wrap.clientWidth;      /* RTL: scrollLeft بين -maxX و0 */
        if (maxX > 0) wrap.scrollLeft = Math.max(-maxX, Math.min(0, Math.round(tView.x * scale - maxX)));
    }

    /* فك ضغط النقاط (f:[x,y,...] → [{x,y}]) */
    function unpack(str) {
        return JSON.parse(str, (k, v) => {
            if (k === 'points' && v && Array.isArray(v.f)) {
                const out = [];
                for (let i = 0; i + 1 < v.f.length; i += 2) out.push({ x: v.f[i], y: v.f[i + 1] });
                return out;
            }
            return v;
        });
    }

    function onPage(snap) {
        const v = snap.val();
        if (!v || !v.j) return;
        let pg;
        try { pg = unpack(v.j); } catch (e) { console.warn('صفحة تالفة', e); return; }
        pg.w = v.w || 794; pg.h = v.h || 1123; pg.ts = v.ts || 0;
        pagesData[snap.key] = pg;
        /* الصفحة الجديدة تشمل كل ما رُسم قبل وقتها */
        segs = segs.filter(g => g.sl !== snap.key || g.t > pg.ts);
        if (shapePrev && shapePrev.sl === snap.key && shapePrev.t <= pg.ts) shapePrev = null;
        paintThumb(snap.key);
        if (snap.key === active) renderMain();
        renderList();
    }
    function onImgData(snap) {
        const v = snap.val();
        if (v && v.d) { imgSrc[snap.key] = v.d; repaintAll(); }
    }
    function onLive(snap) {
        const d = snap.val();
        if (!d || !d.p || !d.p.length) return;
        const pg = pagesData[d.sl];
        if (pg && d.t <= pg.ts) return;                  /* دخل سابقًا في الصفحة */
        segs.push(d);
        if (segs.length > 3000) segs.shift();
        if (d.sl === curId() && pagesData[d.sl]) { setLiveTransform(); drawSeg(d, lastPt); }
    }
    function onLiveShape(snap) {
        const d = snap.val();
        if (!d) { shapePrev = null; redrawLive(); return; }
        const pg = pagesData[d.sl];
        if (pg && d.t <= pg.ts) return;
        try { shapePrev = { sl: d.sl, t: d.t, shape: JSON.parse(d.s) }; } catch (_) { return; }
        if (d.sl === curId()) redrawLive();
    }

    /* ════════ الرسم ════════ */
    const wrap = $('viewWrap'), box = $('slideBox');
    const baseCv = $('baseCv'), baseCx = baseCv.getContext('2d');
    const liveCv = $('liveCv'), liveCx = liveCv.getContext('2d');
    const dpr = () => Math.min(2, window.devicePixelRatio || 1);
    let curK = 1, lastPt = {};

    /* صفحة كاملة على سياق معيّن: الخلفية + الشبكة + الصور + الرسم (نفس كود المدرس) */
    function paintPage(ctx, pg, k) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ctx.fillStyle = pg.bg || '#0a101d';
        ctx.fillRect(0, 0, pg.w, pg.h);
        if (pg.bgImg && pg.bgImg.complete && pg.bgImg.naturalWidth) ctx.drawImage(pg.bgImg, 0, 0, pg.w, pg.h);
        if (pg.g) {
            ctx.fillStyle = 'rgba(56,189,248,0.08)';
            for (let x = 0; x < pg.w; x += 20) ctx.fillRect(x, 0, 1, pg.h);
            for (let y = 0; y < pg.h; y += 20) ctx.fillRect(0, y, pg.w, 1);
        }
        const imgs = (pg.i || []).map(im => ({ src: imgSrc[im.k], x: im.x, y: im.y, w: im.w, h: im.h, rotation: im.rotation })).filter(im => im.src);
        if (imgs.length) MCR.drawImagesOnCtx(ctx, imgs);
        MCR.drawStrokesOnCtx(ctx, pg.s || []);
    }

    /* رسم قطعة قلم مباشرة فوق الصفحة */
    function drawSeg(d, last) {
        const p = d.p, n = p.length / 2;
        liveCx.save();
        liveCx.lineCap = 'round'; liveCx.lineJoin = 'round';
        liveCx.strokeStyle = d.c; liveCx.fillStyle = d.c; liveCx.lineWidth = d.w || 4;
        if (d.k === 'fh') { liveCx.shadowBlur = 15; liveCx.shadowColor = d.c; liveCx.globalAlpha = (d.o != null ? d.o : 0.1); }
        else liveCx.globalAlpha = (d.o != null ? d.o : 1);
        const prev = last[d.id];
        if (n === 1 && !prev) {
            liveCx.beginPath(); liveCx.arc(p[0], p[1], Math.max(1, (d.w || 4) / 2), 0, Math.PI * 2); liveCx.fill();
        } else {
            liveCx.beginPath();
            let i = 0;
            if (prev) liveCx.moveTo(prev.x, prev.y); else { liveCx.moveTo(p[0], p[1]); i = 1; }
            for (; i < n; i++) liveCx.lineTo(p[2 * i], p[2 * i + 1]);
            liveCx.stroke();
        }
        last[d.id] = { x: p[p.length - 2], y: p[p.length - 1] };
        liveCx.restore();
    }
    function setLiveTransform() { liveCx.setTransform(curK, 0, 0, curK, 0, 0); }
    function redrawLive() {
        const id = curId(), pg = pagesData[id];
        liveCx.setTransform(1, 0, 0, 1, 0, 0);
        liveCx.clearRect(0, 0, liveCv.width, liveCv.height);
        lastPt = {};
        if (!pg) return;
        setLiveTransform();
        segs.forEach(d => { if (d.sl === id && d.t > pg.ts) drawSeg(d, lastPt); });
        if (shapePrev && shapePrev.sl === id && shapePrev.t > pg.ts) {
            liveCx.save(); MCR.drawShape(liveCx, shapePrev.shape); liveCx.restore();
        }
    }

    function computeScale(pg) {
        /* [FV1] الملف: يبدأ بحجمه الطبيعي 100% عند left=0 / top=0 ثابتًا (لا يتبع تكبير المدرس ولا تمريره)، وزر Fit يلاءم الصفحة كاملة فلا حاجة لتحريك الشاشة */
        const isF = viewMode === 'file';
        document.body.classList.toggle('fit-full', (isF ? fitF : fitMode) === (isF ? 'page' : 'width'));   /* [MC3] عند Fit تختفي اللوحات الجانبية فتملأ السبورة الشاشة */
        const W = wrap.offsetWidth, H = wrap.clientHeight, sb = (wrap.offsetWidth - wrap.clientWidth) || 9;
        wrap.classList.toggle('is-file', isF);
        let mode = isF ? fitF : fitMode;
        wrap.classList.toggle('fit-width', !isF && mode === 'width');
        wrap.style.overflowX = (!isF && mode === 'width') ? 'hidden' : 'auto';
        wrap.style.background = (!isF && mode === 'width') ? (pg.bg || '') : '';   /* عند ملاءمة العرض تمتد خلفية السبورة */
        const natK = (isF && fileMeta && fileMeta.mode === 'pdf') ? 96 / 72 : 1;   /* [NK1] الحجم الطبيعي للـPDF عند المعلم = 96/72 (وليس 1) فكان يظهر أصغر */
        if (mode === 'one') scale = natK;
        else if (mode === 'width') { scale = W / pg.w; if (pg.h * scale > H) scale = (W - sb) / pg.w; }   /* [MC2] بلا هوامش */
        else if (mode === 'page') scale = Math.min(wrap.clientWidth / pg.w, H / pg.h);
        if (pg.zoom && !isF) { mode = 'one'; scale = pg.zoom; wrap.style.overflowX = 'auto'; wrap.classList.remove('fit-width'); wrap.style.background = ''; }
        scale = Math.max(0.1, Math.min(5, scale));
        const next = { one: 'Fit', width: '100%', page: '100%', free: '100%', auto: 'Fit' };
        $('fitBtn').querySelector('.bl').textContent = next[mode] || '100%';
        $('fitBtn').dataset.mode = mode;
    }

    const curId = () => (viewMode === 'file' && fileMeta) ? 'F' + fileMeta.cur : active;
    function renderMain() {
        const empty = $('viewEmpty'), id = curId();
        const pg = id && pagesData[id];
        if (!pg) {
            box.style.display = 'none'; empty.style.display = '';
            empty.textContent = order.length ? '⏳ جاري تحميل الشريحة...' : '⏳ بانتظار المدرس لبدء الشرح...';
            return;
        }
        empty.style.display = 'none';
        const changed = shownSlide !== id;
        if (changed) { shownSlide = id; wrap.scrollTop = 0; wrap.scrollLeft = 0; }
        computeScale(pg);
        box.style.display = 'block';
        box.style.width = Math.round(pg.w * scale) + 'px';
        box.style.height = Math.round(pg.h * scale) + 'px';
        /* دقة الكانفس = حجم العرض × دقة الشاشة (بحد أقصى 4096) فيبقى الرسم حادًّا */
        curK = Math.min(scale * dpr(), 4096 / Math.max(pg.w, pg.h));
        const cw = Math.round(pg.w * curK), ch = Math.round(pg.h * curK);
        if (baseCv.width !== cw) baseCv.width = cw;
        if (baseCv.height !== ch) baseCv.height = ch;
        if (liveCv.width !== cw) liveCv.width = cw;
        if (liveCv.height !== ch) liveCv.height = ch;
        paintPage(baseCx, pg, curK);
        redrawLive();
        $('zoomVal').textContent = Math.round(scale / ((viewMode === 'file' && fileMeta && fileMeta.mode === 'pdf') ? 96 / 72 : 1) * 100) + '%';
        if (viewMode !== 'file') $('curNum').textContent = order.indexOf(active) + 1;
        if (changed) applyView();
    }

    /* ════════ قائمة الشرائح (مصغّرات من نفس الرسم) ════════ */
    const thumbs = {};   /* id → { cv, ts } */
    const THUMB_W = 232;
    function thumbOf(id) {
        if (!thumbs[id]) {
            const cv = document.createElement('canvas');
            cv.width = THUMB_W; cv.height = Math.round(THUMB_W * 1123 / 794);
            thumbs[id] = { cv: cv, ts: -1 };
        }
        return thumbs[id];
    }
    function paintThumb(id, force) {
        const pg = pagesData[id]; if (!pg) return;
        const t = thumbOf(id);
        if (!force && t.ts === pg.ts) return;
        t.ts = pg.ts;
        t.cv.height = Math.round(THUMB_W * pg.h / pg.w);
        paintPage(t.cv.getContext('2d'), pg, THUMB_W / pg.w);
    }
    function renderList() {
        const list = $('slidesList');
        list.innerHTML = '';
        order.forEach((id, i) => {
            const c = document.createElement('div');
            c.className = 'slide-card' + (id === active ? ' active' : '');
            if (pagesData[id]) { paintThumb(id); c.appendChild(thumbOf(id).cv); }
            else { const ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = '...'; c.appendChild(ph); }
            const n = document.createElement('span'); n.className = 'slide-num'; n.textContent = i + 1; c.appendChild(n);
            if (id === teacherCur) { const t = document.createElement('span'); t.className = 'slide-teacher'; t.textContent = 'المدرس'; c.appendChild(t); }
            c.addEventListener('click', () => { active = id; if (viewMode === 'file') { viewMode = 'board'; applyVis(); } renderList(); renderMain(); });
            list.appendChild(c);
        });
        $('slidesCount').textContent = order.length;
        $('totNum').textContent = order.length;
        $('curNum').textContent = order.indexOf(active) + 1;
        $('followBtn').style.display = (active && teacherCur && active !== teacherCur && order.indexOf(teacherCur) !== -1) ? '' : 'none';
        const act = list.querySelector('.slide-card.active');
        if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
    }

    /* إعادة رسم الكل (عند اكتمال صورة/خط) */
    let rafId = 0;
    function repaintAll() {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = 0;
            Object.keys(pagesData).forEach(id => paintThumb(id, true));
            renderMain();
        });
    }
    MCR.onImageLoad = repaintAll;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(repaintAll);
    window.addEventListener('resize', () => requestAnimationFrame(renderMain));

    /* ════════ الأزرار ════════ */
    function step(d) {
        const i = order.indexOf(active) + d;
        if (i < 0 || i >= order.length) return;
        active = order[i]; renderList(); renderMain();
    }
    $('prevBtn').addEventListener('click', () => step(-1));
    $('nextBtn').addEventListener('click', () => step(1));
    /* [سبورة-1] لا زر سبورة عند الطالب: تظهر سبورته وحدها حين يفعّلها المدرس */
    $('zoomIn').addEventListener('click', () => { if (viewMode === 'file') fitF = 'free'; else fitMode = 'free'; scale *= 1.15; renderMainFree(); });
    $('zoomOut').addEventListener('click', () => { if (viewMode === 'file') fitF = 'free'; else fitMode = 'free'; scale /= 1.15; renderMainFree(); });
    function renderMainFree() {            /* تكبير يدوي: نحفظ المقياس ثم نرسم */
        const keep = scale; renderMainWithScale(keep);
    }
    /* [ZM1] أقل تصغير = حجم السبورة كاملة (لا يصغّر الطالب أكثر من ذلك) */
    function minScale(pg) { const W = wrap.clientWidth, H = wrap.clientHeight; return (pg && pg.w && pg.h && W > 40 && H > 40) ? Math.min(W / pg.w, H / pg.h) : 0.1; }
    function renderMainWithScale(sc) {
        const pg = pagesData[curId()]; if (!pg) return;   /* [FV1] curId بدل active ليعمل التكبير على الملف */
        scale = Math.max(0.1, minScale(pg), Math.min(5, sc));
        box.style.width = Math.round(pg.w * scale) + 'px';
        box.style.height = Math.round(pg.h * scale) + 'px';
        wrap.classList.remove('fit-width'); wrap.style.overflowX = 'auto'; document.body.classList.remove('fit-full');
        curK = Math.min(scale * dpr(), 4096 / Math.max(pg.w, pg.h));
        baseCv.width = liveCv.width = Math.round(pg.w * curK);
        baseCv.height = liveCv.height = Math.round(pg.h * curK);
        paintPage(baseCx, pg, curK); redrawLive();
        $('zoomVal').textContent = Math.round(scale / ((viewMode === 'file' && fileMeta && fileMeta.mode === 'pdf') ? 96 / 72 : 1) * 100) + '%';
        $('fitBtn').querySelector('.bl').textContent = '100%'; $('fitBtn').dataset.mode = 'free';
    }
    /* [MC4] تكبير السبورة/الملف بالإصبعين (Pinch) مع بقاء النقطة بين الإصبعين ثابتة */
    (function () {
        let d0 = 0, s0 = 1, k = 1, on = false, px = 0, py = 0, cx0 = 0, cy0 = 0;
        const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
        wrap.addEventListener('touchstart', e => {
            if (e.touches.length !== 2) return;
            const pg = pagesData[curId()]; if (!pg || box.style.display === 'none') return;
            on = true; d0 = dist(e.touches) || 1; s0 = scale; k = 1;
            cx0 = (e.touches[0].clientX + e.touches[1].clientX) / 2; cy0 = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            const r = box.getBoundingClientRect(); px = (cx0 - r.left) / s0; py = (cy0 - r.top) / s0;
            box.style.transformOrigin = (cx0 - r.left) + 'px ' + (cy0 - r.top) + 'px';
        }, { passive: true });
        wrap.addEventListener('touchmove', e => {
            if (!on || e.touches.length !== 2) return; e.preventDefault();
            const pgm = pagesData[curId()]; k = Math.max(Math.max(0.3, minScale(pgm)) / s0, Math.min(5 / s0, dist(e.touches) / d0)); box.style.transform = 'scale(' + k + ')';
        }, { passive: false });
        const end = e => {
            if (!on || (e.touches && e.touches.length >= 2)) return; on = false;
            box.style.transform = ''; box.style.transformOrigin = '';
            if (Math.abs(k - 1) < 0.02) return;
            if (viewMode === 'file') fitF = 'free'; else fitMode = 'free';
            renderMainWithScale(s0 * k);
            const r2 = box.getBoundingClientRect();
            wrap.scrollLeft += (r2.left + px * scale) - cx0; wrap.scrollTop += (r2.top + py * scale) - cy0;
        };
        wrap.addEventListener('touchend', end); wrap.addEventListener('touchcancel', end);
        ['gesturestart', 'gesturechange', 'gestureend'].forEach(g => document.addEventListener(g, e => e.preventDefault()));   /* iOS: لا يكبّر الصفحة كلها */
    })();
    $('fitBtn').addEventListener('click', () => {
        const m = $('fitBtn').dataset.mode || 'one';
        if (viewMode === 'file') fitF = (m === 'page') ? 'one' : 'page';   /* [FV1] ملف: 100% ⇄ Fit كامل الصفحة */
        else fitMode = (m === 'one') ? 'width' : 'one';
        renderMain();
    });
    $('followBtn').addEventListener('click', () => { if (teacherCur) { active = teacherCur; renderList(); renderMain(); } });
    $('fsBtn').addEventListener('click', () => {
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { });
    });

    const panel = $('slidesPanel');
/* إرسال الواجب (صورة أو PDF) للمدرس */
(function () {
    const b = document.getElementById('hwBtn'), f = document.getElementById('hwFile'); if (!b || !f) return;
    let last = 0;
    b.addEventListener('click', () => { if (typeof approved !== 'undefined' && !approved) return; f.value = ''; f.click(); });
    const MAXPDF = 2.5 * 1024 * 1024;
    function readAsData(file) { return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); }); }
    async function shrink(file) {
        const url = await readAsData(file);
        return new Promise((ok, no) => {
            const im = new Image(); im.onerror = no;
            im.onload = () => {
                const k = Math.min(1, 1600 / Math.max(im.width, im.height));
                const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
                const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
                ok(c.toDataURL('image/jpeg', 0.82));
            };
            im.src = url;
        });
    }
    const sn = document.getElementById('snapFile'), sb = document.getElementById('snapBtn');   /* [RL3] كاميرا: التقاط صورة وإرسالها للمعلم */
    if (sb && sn) { sb.addEventListener('click', () => { if (typeof approved !== 'undefined' && !approved) return; sn.value = ''; sn.click(); }); sn.addEventListener('change', () => { if (sn.files && sn.files[0]) sendFile(sn.files[0]); }); }
    f.addEventListener('change', () => { if (f.files && f.files[0]) sendFile(f.files[0]); });
    async function sendFile(file) {
        if (Date.now() - last < 8000) { toast('انتظر قليلًا قبل إرسال واجب آخر', 'a'); return; }
        try {
            let data, type;
            if (/^image\//.test(file.type)) { data = await shrink(file); type = 'image/jpeg'; }
            else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
                if (file.size > MAXPDF) { toast('ملف PDF كبير (الحد 2.5MB) — صوّره كصورة أو صغّر حجمه', 'a'); return; }
                data = await readAsData(file); type = 'application/pdf';
            } else { toast('أرسل صورة أو ملف PDF فقط', 'a'); return; }
            last = Date.now();
            await ref('homework').push({ id: myId, name: myName, fname: String(file.name).slice(0, 80), type: type, data: data, ts: Date.now() });
            toast('✅ تم إرسال الواجب للمدرس');
        } catch (e) { toast('تعذر إرسال الواجب: ' + ((e && (e.code || e.message)) || ''), 'a'); }
    }
})();

})();


/* ════════ حماية المحتوى (قدر المستطاع داخل المتصفح) ════════ */
(function () {
    const sh = document.createElement('div'); sh.id = 'shield';
    sh.style.cssText = 'position:fixed;inset:0;background:#000;z-index:99999;display:none';
    document.body.appendChild(sh);
    const flash = ms => { if (window.__capOK) return; sh.style.display = 'block'; setTimeout(() => sh.style.display = 'none', ms || 1500); };
    const st = document.createElement('style');
    st.textContent = '@media print{body{display:none!important}} body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none} textarea,input{-webkit-user-select:text;user-select:text}';
    document.head.appendChild(st);
    document.addEventListener('contextmenu', e => { if (!window.__capOK && !/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
    document.addEventListener('dragstart', e => e.preventDefault());
    document.addEventListener('keydown', e => {
        const k = e.key, c = e.ctrlKey || e.metaKey;
        if (window.__capOK) return;
        if (k === 'PrintScreen') { flash(); try { navigator.clipboard.writeText(''); } catch (x) {} e.preventDefault(); }
        if (c && /^[psu]$/i.test(k)) e.preventDefault();
        if (e.metaKey && e.shiftKey && /^[345]$/.test(k)) { flash(2500); e.preventDefault(); }
    });
    document.addEventListener('keyup', e => { if (e.key === 'PrintScreen') { flash(); try { navigator.clipboard.writeText(''); } catch (x) {} } });
    try { if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) { const og = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getDisplayMedia = (...a) => window.__capOK ? og(...a) : Promise.reject(new DOMException('blocked', 'NotAllowedError')); } } catch (e) {}
})();


/* سماعة الطالب: كتم/تشغيل صوت المدرس */
(function () {
    const b = document.getElementById('spkBtn'); if (!b) return;
    b.addEventListener('click', e => {
        e.stopPropagation();
        const a = document.getElementById('audioEl'); if (!a) return;
        let p = document.getElementById('volPop'); if (p) { p.remove(); return; }
        p = document.createElement('div'); p.id = 'volPop'; p.className = 'vol-pop';
        const v = a.muted ? 0 : Math.round((a.volume == null ? 1 : a.volume) * 100);
        p.innerHTML = '<span>🔈</span><input type="range" min="0" max="100" value="' + v + '"><b id="volVal">' + v + '</b>';
        document.body.appendChild(p);
        const r = b.getBoundingClientRect(); p.style.left = Math.max(6, r.left - p.offsetWidth - 8) + 'px'; p.style.bottom = 'auto'; p.style.top = Math.max(6, r.top) + 'px';
        const inp = p.querySelector('input');
        inp.oninput = () => {
            const x = +inp.value; a.volume = x / 100; a.muted = x === 0; p.querySelector('#volVal').textContent = x;
            b.classList.toggle('off', a.muted);
            if (!a.muted && a.srcObject && a.paused) a.play().catch(() => {});
            if (window.__stuSpk) window.__stuSpk(a.muted);
        };
        setTimeout(() => document.addEventListener('click', function f(ev) { if (!p.contains(ev.target)) { p.remove(); document.removeEventListener('click', f); } }), 0);
    });
})();


/* الشريط الجانبي: دورات + رسالة */
(function () {
    const sb = document.getElementById('sideBar'); if (!sb) return;
    const grid = document.getElementById('sbCourses'), H = window.HOME;
    const room = new URLSearchParams(location.search).get('room');
    if (H && H.courses) grid.innerHTML = H.courses.map(c => '<a class="sb-c" style="background:' + c.color + '" target="_blank" rel="noopener" href="student.html' + (room ? '?room=' + encodeURIComponent(room) : '') + '#courses"><i>' + c.icon + '</i><span>' + String(c.title).split(/\s*—\s*/)[0] + '</span></a>').join('');
    if (window.innerWidth < 700) sb.classList.add('hide');
    document.getElementById('sideBtn').addEventListener('click', () => { sb.classList.toggle('hide'); window.dispatchEvent(new Event('resize')); });
    document.getElementById('sideSend').addEventListener('click', () => {
        const t = document.getElementById('sideText'), m = document.getElementById('msgText');
        if (!t.value.trim()) return;
        m.value = t.value; document.getElementById('msgSend').click();
        if (!m.value) t.value = '';
    });
})();
