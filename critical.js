/* ════════════════════════════════════════════════════════════════════
 * critical.js — الزاوية الحرجة والانعكاس الكلي الداخلي: sinθc = n₂/n₁ (n₁ > n₂) — يحتاج phys-base.js قبله
 * الحالة: { n1, n2, th1, speed, run } · عند التشغيل تتغير θ₁ ذهابًا وإيابًا (0 → 89°) بسرعة speed °/s
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    const D = Math.PI / 180, L = 175, OX = 280, OY = 205;
    MCPlugins.make({
        name: 'critical', W: 560, H: 440,
        params: [
            { k: 'n1', label: 'n₁ (كثيف)', min: 1, max: 2.5, step: 0.01, def: 1.5 },
            { k: 'n2', label: 'n₂', min: 1, max: 2, step: 0.01, def: 1 },
            { k: 'th1', label: 'θ₁°', min: 0, max: 89, step: 0.5, def: 0 },
            { k: 'speed', label: 'السرعة °/s', min: 1, max: 30, step: 1, def: 6 }
        ],
        onInput(S, c, k) { if (k === 'th1') { S.run = false; } },   /* [ح1] تعديل θ₁ يدويًا يوقف المسح */
        reset(S, c) { c.dir = 1; S.th1 = 0; },   /* [ح2] Stop/إعادة = العودة إلى θ₁ = 0 عند الطرفين (مدرس وطالب) */
        step(S, c, dt) {
            S.th1 += c.dir * S.speed * dt;
            if (S.th1 >= 89) { S.th1 = 89; c.dir = -1; } else if (S.th1 <= 0) { S.th1 = 0; c.dir = 1; }
        },
        draw(cx, S, c) {
            const W = 560, tc = S.n1 > S.n2 ? Math.asin(S.n2 / S.n1) / D : null, s = S.n1 * Math.sin(S.th1 * D) / S.n2, tir = s > 1, atc = tc !== null && Math.abs(S.th1 - tc) < 0.6;
            cx.fillStyle = 'rgba(125,211,252,' + (0.04 + 0.07 * (S.n2 - 1)) + ')'; cx.fillRect(0, 60, W, OY - 60);
            cx.fillStyle = 'rgba(125,211,252,' + (0.04 + 0.07 * (S.n1 - 1)) + ')'; cx.fillRect(0, OY, W, 440 - OY);
            cx.strokeStyle = 'rgba(226,232,240,.9)'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(0, OY); cx.lineTo(W, OY); cx.stroke();
            cx.setLineDash([5, 4]); cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(OX, OY - 150); cx.lineTo(OX, OY + 200); cx.stroke(); cx.setLineDash([]);
            cx.font = '700 12px Cairo,sans-serif'; cx.fillStyle = '#cbd5e1'; cx.textAlign = 'left'; cx.fillText('الوسط الأقل كثافة (n₂)', 12, OY - 10); cx.fillText('الوسط الكثيف (n₁)', 12, OY + 20);
            const ray = (x1, y1, x2, y2, col, w, al, dash) => { cx.globalAlpha = al; cx.setLineDash(dash || []); cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; };
            /* شعاع الزاوية الحرجة مرجعيًا (منقّط) */
            if (tc !== null) { ray(OX - L * Math.sin(tc * D), OY + L * Math.cos(tc * D), OX, OY, '#38bdf8', 1.2, 0.8, [4, 4]); cx.fillStyle = '#38bdf8'; cx.textAlign = 'center'; cx.fillText('θc', OX - (L + 14) * Math.sin(tc * D), OY + (L + 14) * Math.cos(tc * D)); }
            const a1 = S.th1 * D, ix = OX - L * Math.sin(a1), iy = OY + L * Math.cos(a1);
            ray(ix, iy, OX, OY, '#fde047', 2.6, 1);
            ray(OX, OY, OX + L * Math.sin(a1), iy, '#fde047', 2, tir ? 1 : 0.28);
            if (!tir) { const t2 = Math.asin(s); ray(OX, OY, OX + L * Math.sin(t2), OY - L * Math.cos(t2), '#86efac', 2.6, 1); }
            if (S.th1 > 0.5) { cx.strokeStyle = '#fde047'; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(OX, OY, 44, Math.PI / 2, Math.PI / 2 + a1); cx.stroke(); cx.fillStyle = '#fde047'; cx.textAlign = 'center'; cx.fillText('θ₁', OX - 62 * Math.sin(a1 / 2), OY + 62 * Math.cos(a1 / 2) + 4); }
            cx.font = '800 15px Cairo,sans-serif'; cx.textAlign = 'center'; cx.fillStyle = tir ? '#fcd34d' : atc ? '#fde047' : '#86efac';
            cx.fillText(tc === null ? 'n₁ ≤ n₂ : لا زاوية حرجة' : atc ? 'الزاوية الحرجة: المنكسر ينزلق على السطح' : tir ? 'انعكاس كلي داخلي' : 'انكسار وانعكاس جزئي', OX, OY + 215);
            cx.textAlign = 'left';
        },
        given(S) { return [['n₁', S.n1, '', 'n1', 2], ['n₂', S.n2, '', 'n2', 2], ['θ₁', S.th1, '°', 'th1', 1]]; },
        /* [ح3] عند التوقف: اسحب منبع الضوء داخل الوسط الكثيف فتتغير θ₁ ويبقى الشعاع في مكانه الجديد */
        grab: {
            hit(S, c, p) { const a = S.th1 * D; return Math.hypot(p.x - (OX - L * Math.sin(a)), p.y - (OY + L * Math.cos(a))) < 22; },
            move(S, c, p) { S.th1 = Math.max(0, Math.min(89, Math.round(Math.atan2(OX - p.x, p.y - OY) / D * 10) / 10)); }
        },
        result(S) {
            const tc = S.n1 > S.n2 ? Math.asin(S.n2 / S.n1) * 180 / Math.PI : null, s = S.n1 * Math.sin(S.th1 * Math.PI / 180) / S.n2, tir = s > 1;
            return [['sinθc = n₂/n₁', tc === null ? '—' : (S.n2 / S.n1).toFixed(3), ''], ['θc', tc === null ? '—' : tc.toFixed(2), tc === null ? '' : '°'],
                ['θ₂', tir ? '—' : (Math.asin(s) * 180 / Math.PI).toFixed(2), tir ? '' : '°'],
                ['الحالة', tc === null ? 'لا انعكاس كلي' : tir ? 'انعكاس كلي' : (tc !== null && Math.abs(S.th1 - tc) < 0.6 ? 'عند θc' : 'θ₁ < θc : انكسار'), '']];
        }
    });
})();
