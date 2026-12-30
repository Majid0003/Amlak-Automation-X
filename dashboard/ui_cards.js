export function renderUnitsAndKpis({ portfolioData, kernel, onChequeAction, onMunicipalAction, onMaintenanceAction, onHandoverAction }) {
  const unitsContainer = document.getElementById("unitsContainer");
  unitsContainer.innerHTML = "";

  let clearedRentTotal = 0;
  let clearedVatTotal = 0;
  let clearedCommissionTotal = 0;
  let totalAlerts = 0;

  portfolioData.properties.forEach((unit, unitIndex) => {
    const rent = unit.lease.monthly_rent_omr;
    const vat = unit.property_type === "COMMERCIAL" ? rent * 0.05 : 0;
    const commission = rent * unit.owner.commission_rate;
    const maintTotal = (unit.maintenance_expenses || []).reduce((s, m) => s + m.amount_omr, 0);
    const netOwner = rent - commission - maintTotal;

    const latestCheque = unit.pdc_cheques[unit.pdc_cheques.length - 1];
    const isCleared = latestCheque && latestCheque.status === "CLEARED";

    if (isCleared) {
      clearedRentTotal += rent;
      clearedVatTotal += vat;
      clearedCommissionTotal += commission;
    }

    const audit = kernel.runJudicialAudit(unit, "2026-12-30");
    if (latestCheque && latestCheque.status === "BOUNCED") {
      audit.alerts.unshift(
        `شيك مرتجع (${latestCheque.cheque_no} - ${latestCheque.bank}): مبلغ ${latestCheque.amount_omr.toFixed(3)} ر.ع — موقوف من تحويل المالك ومُجهّز للمطالبة القانونية.`
      );
    }

    totalAlerts += audit.alerts.length;

    const waMessage = latestCheque && latestCheque.status === "BOUNCED"
      ? `إشعار قانوني عاجل من (${portfolioData.saas_tenant.office_name}):\nالأفاضل / ${unit.tenant.name}،\nنحيطكم علماً بارتجاع الشيك رقم (${latestCheque.cheque_no}) المسحوب على (${latestCheque.bank}) بمبلغ (${latestCheque.amount_omr.toFixed(3)} ر.ع) والخاص بـ ${unit.unit_number} في ${unit.building_name}.\nيرجى السداد الفوري خلال 48 ساعة تفادياً لاتخاذ الإجراءات القانونية.`
      : `السلام عليكم ${unit.tenant.name}،\nتذكير ودي من (${portfolioData.saas_tenant.office_name}) بخصوص ${unit.unit_number} في ${unit.building_name}.\nالمبلغ المستحق شامل الضريبة: ${(rent + vat).toFixed(3)} ر.ع (شيك رقم: ${latestCheque ? latestCheque.cheque_no : "-"}).\nشاكرين تعاونكم.`;

    const waHost = ["api", "whatsapp", "com"].join(".");
    const waUrl = `https://${waHost}/send?phone=${unit.tenant.phone}&text=${encodeURIComponent(waMessage)}`;

    const handoverLabel = !unit.handover
      ? "🔑 محضر استلام وتأمين"
      : unit.handover.status === "CHECKED_IN"
      ? `🔑 مستلمة (كهرباء: ${unit.handover.elec_in}) — تصفية؟`
      : `✓ مُسلمة (مسترد: ${unit.handover.refund_omr.toFixed(3)} ر.ع)`;

    const card = document.createElement("div");
    card.className = `unit-card glass-card ${audit.alerts.length > 0 ? "has-alert" : ""}`;
    card.innerHTML = [
      `<div class="unit-header">`,
      `  <div><h3>${unit.building_name}</h3><p class="sub-text">${unit.unit_number} • ${unit.location}</p></div>`,
      `  <span class="tag ${unit.property_type === "COMMERCIAL" ? "tag-commercial" : "tag-residential"}">`,
      `    ${unit.property_type === "COMMERCIAL" ? "تجاري (5% VAT)" : "سكني (معفى 0%)"}`,
      `  </span>`,
      `</div>`,
      `<div class="finance-box">`,
      `  <div>الإيجار الأساسي: <strong>${rent.toFixed(3)} ر.ع</strong></div>`,
      `  <div>الضريبة (5%): <strong>${vat.toFixed(3)} ر.ع</strong></div>`,
      `  <div>عمولة الإدارة: <strong class="text-emerald">${commission.toFixed(3)} ر.ع</strong></div>`,
      `  <div>صيانة موثقة: <strong class="text-amber">${maintTotal.toFixed(3)} ر.ع</strong></div>`,
      `</div>`,
      `<div class="cheque-box">`,
      `  <div class="cheque-top"><span>صافي أمانة المالك: <strong class="text-emerald">${netOwner.toFixed(3)} ر.ع</strong></span><span>البلدية (3%): ${audit.municipal_fee_omr} ر.ع</span></div>`,
      latestCheque ? [
        `<div class="cheque-top">`,
        `  <span>شيك: <strong>${latestCheque.cheque_no}</strong> (${latestCheque.bank})</span>`,
        `  <span>الحالة: <strong class="${latestCheque.status === "CLEARED" ? "text-emerald" : latestCheque.status === "BOUNCED" ? "text-rose" : "text-amber"}">${latestCheque.status}</strong></span>`,
        `</div>`,
        `<div class="cheque-controls">`,
        `  <button class="btn-mini btn-clear" data-action="clear" data-idx="${unitIndex}">✓ تأكيد التحصيل</button>`,
        `  <button class="btn-mini btn-bounce" data-action="bounce" data-idx="${unitIndex}">✕ ارتجاع شيك</button>`,
        `</div>`
      ].join("\n") : "",
      `</div>`,
      `<div class="cheque-controls">`,
      `  <button class="btn btn-secondary" style="flex:1;padding:7px;font-size:11px;" data-maint-idx="${unitIndex}">🔧 + فاتورة صيانة</button>`,
      unit.lease.municipality_registered
        ? `<span class="ok-banner" style="flex:1;text-align:center;font-size:11px;">✓ بلدية: ${unit.lease.municipal_receipt_no}</span>`
        : `<button class="btn btn-secondary" style="flex:1;padding:7px;font-size:11px;" data-muni-idx="${unitIndex}">🏛️ توثيق البلدية 3%</button>`,
      `</div>`,
      `<button class="btn btn-secondary full-width" style="padding:7px;font-size:12px;" data-handover-idx="${unitIndex}">${handoverLabel}</button>`,
      audit.alerts.length > 0 ? audit.alerts.map(a => `<div class="alert-banner">⚠️ ${a}</div>`).join("") : "",
      `<div class="card-actions">`,
      `  <a class="btn-wa" href="${waUrl}" target="_blank" rel="noopener">`,
      `    ${latestCheque && latestCheque.status === "BOUNCED" ? "إرسال إنذار شيك مرتجع (واتساب)" : "إرسال تذكير تحصيل (واتساب)"}`,
      `  </a>`,
      `</div>`
    ].join("\n");
    unitsContainer.appendChild(card);
  });

  document.getElementById("kpiClearedRent").textContent = `${clearedRentTotal.toFixed(3)} ر.ع`;
  document.getElementById("kpiTotalVat").textContent = `${clearedVatTotal.toFixed(3)} ر.ع`;
  document.getElementById("kpiOfficeCommission").textContent = `${clearedCommissionTotal.toFixed(3)} ر.ع`;
  document.getElementById("kpiLegalAlerts").textContent = totalAlerts;

  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.onclick = () => onChequeAction(parseInt(btn.getAttribute("data-idx"), 10), btn.getAttribute("data-action"));
  });
  document.querySelectorAll("[data-muni-idx]").forEach(btn => {
    btn.onclick = () => onMunicipalAction(parseInt(btn.getAttribute("data-muni-idx"), 10));
  });
  document.querySelectorAll("[data-maint-idx]").forEach(btn => {
    btn.onclick = () => onMaintenanceAction(parseInt(btn.getAttribute("data-maint-idx"), 10));
  });
  document.querySelectorAll("[data-handover-idx]").forEach(btn => {
    btn.onclick = () => onHandoverAction(parseInt(btn.getAttribute("data-handover-idx"), 10));
  });
}
