/* ════════════════════════════════════════════════════════════════════ *
 *  presenter.js — الطالب الشارح (يشرح لزملائه والمدرس يرى ويسمع)        *
 *  العقدة في Firebase:  rooms/<room>/presenter = { id, name, on, ts }     *
 *    • يكتبها المدرس (واجهة المنح في teacher لاحقًا) — الطالب يقرؤها فقط   *
 *    • id = معرّف الطالب (نفس myId في student.js)  •  on:false أو حذفها = إنهاء *
 *  عند الطالب الشارح: [1] سبورته تُفتح في النصف الأسفل من الصفحة وتبقى       *
 *    متاحة حتى لو لم يفعّل المدرس أداة القلم  [2] خطوطه تذهب إلى            *
 *    studentInk/<id> كالمعتاد (المدرس يراها، ويبثها للكل عبر inkShare)     *
 *    [3] المايك: إن منحه المدرس إذن micPermissions يعمل تلقائيًا (المدرس     *
 *    يسمع)، وإلا تظهر له رسالة اضغط المايك.                                  *
 *  عند بقية الطلاب: شارة «الطالب X يشرح الآن» أعلى الشاشة.                  *
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    let wasMine = false, badge = null, lastKey = '';
    const $ = id => document.getElementById(id);
    const me = () => (window.__stuMe ? window.__stuMe() : {});

    /* [1] الشارة (لغير الشارح) أو لافتة «أنت الشارح» */
    function showBadge(txt, mine) {
        if (!badge) {
            badge = document.createElement('div'); badge.id = 'presBadge';
            badge.style.cssText = 'position:fixed;top:48px;left:50%;transform:translateX(-50%);z-index:9450;padding:5px 16px;border-radius:18px;font:700 12px Cairo,sans-serif;direction:rtl;box-shadow:0 4px 16px rgba(0,0,0,.5);pointer-events:none;white-space:nowrap';
            document.body.appendChild(badge);
        }
        badge.textContent = txt;
        badge.style.background = mine ? '#f59e0b' : '#7c2d12';
        badge.style.color = mine ? '#1a1405' : '#ffedd5';
        badge.style.border = '1px solid ' + (mine ? '#fde047' : '#fdba74');
        badge.style.display = 'block';
    }
    function hideBadge() { if (badge) badge.style.display = 'none'; }

    /* [2] تطبيق حالة الشارح القادمة من Firebase (مكشوفة للاختبار: MCPresenter.apply) */
    function apply(v) {
        const stale = !!(v && v.ts && Date.now() - v.ts > 3 * 3600 * 1000);   /* أقدم من 3 ساعات = بقايا قديمة، تُتجاهل */
        const on = !!(v && v.id && v.on !== false) && !stale, mine = on && v.id === me().id;
        console.info('[presenter]', on ? (mine ? 'أنت الشارح' : 'الشارح: ' + (v.name || v.id)) : 'لا شارح');
        const key = on ? v.id + '|' + (v.ts || '') : '';
        window.__presMine = mine;
        if (on && !mine) showBadge('🎓 الطالب ' + (v.name || '') + ' يشرح الآن', false);
        else if (mine) showBadge('🎓 أنت الشارح الآن — اشرح لزملائك', true);
        else hideBadge();
        const B = window.__stuBoard;
        if (mine && key !== lastKey && B) { B.setPen(true); setTimeout(() => B.grow(0.5), 60); }   /* نصف الصفحة السفلي */
        if (!mine && wasMine && B) { B.reset(); B.setPen(false); }
        /* إشعار المايك للشارح الجديد إن لم يكن مفعّلًا */
        if (mine && !wasMine) { const mb = $('micBtn'); if (mb && !mb.classList.contains('live')) mb.classList.add('hint'); }
        wasMine = mine; lastKey = key;
    }

    /* [3] الاشتراك: في الغرفة الحقيقية القواعد تشترط أن يكون الطالب مقبولًا (approvedStudents) — قبل ذلك
       تُرفض القراءة (permission_denied) ويُلغى المستمع، فنعيد المحاولة كل 3 ثوانٍ حتى ينجح */
    let subbed = false;
    function attach() {
        if (subbed) return;
        if (!(window.__stuRef && me().id)) { setTimeout(attach, 1000); return; }
        let r; try { r = window.__stuRef('presenter'); } catch (e) { setTimeout(attach, 3000); return; }
        subbed = true;
        r.on('value', s => apply(s.val()), err => {
            subbed = false; try { r.off(); } catch (e) { }
            console.warn('[presenter] تعذّرت القراءة، إعادة المحاولة:', err && err.code || err);
            setTimeout(attach, 3000);
        });
    }
    attach();

    window.MCPresenter = { apply };
})();
