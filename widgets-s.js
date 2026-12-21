/* ============================================================
 *  عرض البرامج التفاعلية عند الطالب (للقراءة فقط)
 *  يُستدعى من student.js عند تغيّر rooms/live/widget
 *
 *  يدعم:
 *    - projectile: run = طابع زمني (حدث تشغيل)
 *    - pendulum:   run = true/false (حالة تشغيل)
 *    - resetTs:    إشارة إعادة ضبط (لزر ↺ في البندول)
 *
 *  الإصلاحات:
 *    [إ1] التحقق من وجود دالة run/reset قبل استدعائها
 *    [إ2] التمييز بين run الرقمي (حدث) والمنطقي (حالة)
 *    [إ3] دعم إشارة resetTs لإعادة الضبط الصريحة
 * ============================================================ */
(function () {
'use strict';
let inst = null,
    name = '',
    last = 0,
    lastReset = 0,
    cur = null,
    lastSt = '';
const PW = 794;

function place() {
    if (!inst || !cur) return;
    const box = document.getElementById('slideBox');
    if (!box) return;
    const k = (box.clientWidth || PW) / PW,
          e = inst.el,
          W = inst.W,
          sc = cur.sc || 1;
    e.style.left = (((cur.x || 0) + W / 2) * k - W / 2) + 'px';
    e.style.top  = (((cur.y || 0) + (e.offsetHeight || 272) / 2) * k - (e.offsetHeight || 272) / 2) + 'px';
    e.style.transformOrigin = '50% 50%';
    e.style.transform = 'rotate(' + (cur.rot || 0) + 'deg) scale(' + k * sc + ')';
    e.style.zIndex = 6;
}

function kill() {
    if (inst) { inst.destroy(); inst = null; }
    name = ''; last = 0; lastReset = 0; lastSt = '';
}

window.MCWidgetStudent = function (v) {
    if (!v || !v.on) { kill(); return; }
    const box = document.getElementById('slideBox');
    if (!box || !window.MCPlugins || !MCPlugins[v.name]) return;

    /* تركيب الوحدة إن كانت جديدة */
    if (!inst || name !== v.name) {
        kill();
        inst = MCPlugins[v.name].mount(box, { editable: false });
        name = v.name;
        if (window.ResizeObserver) new ResizeObserver(place).observe(box);
        /* ✅ تطبيق الحالة فوراً بعد التركيب */
        if (v.st && inst.setState) {
            inst.setState(v.st);
            lastSt = JSON.stringify(v.st);
        }
    }
    cur = v;
    place();
    if (inst.setInteract) inst.setInteract(!!v.ia);   /* سماح المدرس بالتفاعل: سحب بالماوس فقط */

    /* مزامنة الحالة */
    if (v.st) {
        const j = JSON.stringify(v.st);
        if (j !== lastSt) {
            lastSt = j;
            if (inst.setState) inst.setState(v.st);
        }
    }

    /* run الرقمي = حدث تشغيل (projectile) */
    if (typeof v.run === 'number' && v.run !== last) {
        last = v.run;
        if (v.run && inst.run) inst.run();
    }
    /* run الرقمي = 0 → إعادة ضبط */
    if (typeof v.run === 'number' && !v.run && last) {
        last = 0;
        if (inst.reset) inst.reset();
    }

    /* إشارة إعادة ضبط صريحة (البندول) */
    if (v.resetTs && v.resetTs !== lastReset) {
        lastReset = v.resetTs;
        if (inst.reset) inst.reset();
    }
};
})();