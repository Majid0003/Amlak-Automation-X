const ADMIN_WHATSAPP = "96896633669";
const BANK_ALIAS_INFO = "التحويل الفوري عبر الهاتف (بنك مسقط): 96633669 - ماجد السيفي";

export function openSubscriptionPortal(saasTenant, onActivated) {
  let modal = document.getElementById("subModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "subModal";
    modal.className = "modal-backdrop";
    document.body.appendChild(modal);
  }

  const officeName = saasTenant.office_name;
  const license = saasTenant.brokerage_license_no;

  const buildWaLink = (planLabel, priceOmr) => {
    const msg =
      `السلام عليكم أخي ماجد السيفي، أرغب بتفعيل اشتراك منصة Amlak-Automation-X:\n` +
      `• المكتب: ${officeName}\n` +
      `• ترخيص الوساطة: ${license}\n` +
      `• الباقة: ${planLabel} (${priceOmr} ر.ع)\n` +
      `(مرفق إيصال التحويل البنكي لاستلام كود التفعيل)`;
    const host = ["api", "whatsapp", "com"].join(".");
    return `https://${host}/send?phone=${ADMIN_WHATSAPP}&text=${encodeURIComponent(msg)}`;
  };

  modal.innerHTML = [
    `<div class="modal-box glass-card" style="max-width:520px;">`,
    `  <div class="section-header-row">`,
    `    <h3>تفعيل الاشتراك الموحد (كامل المواصفات)</h3>`,
    `    <button class="btn btn-ghost" id="btnCloseSub">✕</button>`,
    `  </div>`,
    `  <p class="sub-text" style="margin-bottom:12px;">جميع المواصفات متاحة بلا حدود من الوحدات والشيكات وكشوفات الملاك PDF:</p>`,
    `  <div class="split-2" style="margin-bottom:12px;">`,
    `    <div class="glass-card" style="padding:12px;text-align:center;">`,
    `      <div class="sub-text">الاشتراك الشهري</div>`,
    `      <strong style="font-size:20px;color:#f1f5f9;">35.000 ر.ع</strong>`,
    `      <a class="btn-wa" style="display:block;margin-top:8px;font-size:12px;" href="${buildWaLink("اشتراك شهري موحد", "35.000")}" target="_blank" rel="noopener">اطلب التفعيل الشهري</a>`,
    `    </div>`,
    `    <div class="glass-card" style="padding:12px;text-align:center;border-color:#10b981;">`,
    `      <div class="text-emerald" style="font-size:12px;font-weight:700;">السنوي (خصم 70 ر.ع)</div>`,
    `      <strong style="font-size:20px;color:#10b981;">350.000 ر.ع</strong>`,
    `      <a class="btn-wa" style="display:block;margin-top:8px;font-size:12px;" href="${buildWaLink("اشتراك سنوي موحد - توفير شهرين", "350.000")}" target="_blank" rel="noopener">اطلب التفعيل السنوي</a>`,
    `    </div>`,
    `  </div>`,
    `  <div class="ok-banner" style="margin-bottom:12px;text-align:center;">💳 ${BANK_ALIAS_INFO}</div>`,
    `  <div class="form-row">`,
    `    <label>هل لديك كود التفعيل؟ أدخله هنا لتفعيل المنصة فوراً:</label>`,
    `    <div style="display:flex;gap:8px;">`,
    `      <input type="text" id="inpActivationCode" placeholder="مثال: OMAN-PRO-2026" style="flex:1;" />`,
    `      <button class="btn btn-primary" id="btnApplyCode">تفعيل الآن</button>`,
    `    </div>`,
    `  </div>`,
    `</div>`
  ].join("\n");

  modal.classList.remove("hidden");
  document.getElementById("btnCloseSub").onclick = () => modal.classList.add("hidden");
  document.getElementById("btnApplyCode").onclick = () => {
    const code = document.getElementById("inpActivationCode").value.trim().toUpperCase();
    if (code.startsWith("OMAN-PRO")) {
      saasTenant.subscription_tier = "PRO_ACTIVE";
      modal.classList.add("hidden");
      onActivated();
      window.alert("✓ مبروك! تم تفعيل الاشتراك الكامل (PRO) لمنصتكم بنجاح.");
    } else {
      window.alert("⚠️ كود التفعيل غير صحيح — يرجى إرسال إيصال التحويل عبر واتساب لاستلام الكود.");
    }
  };
}
