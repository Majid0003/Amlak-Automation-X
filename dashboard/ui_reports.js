export function renderOwnerStatement(portfolioData, ownerName) {
  const office = portfolioData.saas_tenant;
  const ownerUnits = portfolioData.properties.filter(u => u.owner.name === ownerName);
  const mgtRef = ownerUnits[0]?.owner.management_contract_ref || "--";

  let totalCollectedBase = 0;
  let totalCommission = 0;
  let totalMaintenance = 0;
  let totalVatHeld = 0;

  const rowsHtml = ownerUnits.map(u => {
    const chq = u.pdc_cheques[u.pdc_cheques.length - 1];
    const isCleared = chq && chq.status === "CLEARED";
    const rent = u.lease.monthly_rent_omr;
    const vat = u.property_type === "COMMERCIAL" ? rent * 0.05 : 0;
    const comm = isCleared ? rent * u.owner.commission_rate : 0;
    const maintList = u.maintenance_expenses || [];
    const maintSum = maintList.reduce((s, m) => s + m.amount_omr, 0);
    const maintRefs = maintList.map(m => m.invoice_ref).join(", ") || "-";
    const net = isCleared ? rent - comm - maintSum : -maintSum;

    if (isCleared) {
      totalCollectedBase += rent;
      totalCommission += comm;
      totalVatHeld += vat;
    }
    totalMaintenance += maintSum;

    return `<tr><td>${u.building_name} - ${u.unit_number}</td><td>${chq ? chq.cheque_no + " (" + chq.status + ")" : "-"}</td><td>${isCleared ? rent.toFixed(3) : "0.000"}</td><td>${comm.toFixed(3)}</td><td>${maintSum.toFixed(3)} (${maintRefs})</td><td><strong>${net.toFixed(3)} ر.ع</strong></td></tr>`;
  }).join("");

  const netTransfer = totalCollectedBase - totalCommission - totalMaintenance;

  document.getElementById("printableStatementContent").innerHTML = [
    `<div class="stmt-header">`,
    `  <div><h2>${office.office_name}</h2><p>ترخيص الوساطة العقارية: <strong>${office.brokerage_license_no}</strong> | ${office.wilayah}</p></div>`,
    `  <div style="text-align:left;"><strong>كشف حساب أمانة مالك عقار</strong><p>التاريخ: 2026-12-30</p></div>`,
    `</div>`,
    `<p style="margin-bottom:10px;">المالك المستفيد: <strong>${ownerName}</strong> | مرجع عقد الإدارة: <strong>${mgtRef}</strong></p>`,
    `<table class="stmt-table">`,
    `  <thead><tr><th>الوحدة العقارية</th><th>الشيك وحالته</th><th>المُحصّل الفعلي</th><th>عمولة الإدارة</th><th>صيانة موثقة (رقم الفاتورة)</th><th>صافي أمانة المالك</th></tr></thead>`,
    `  <tbody>${rowsHtml}</tbody>`,
    `</table>`,
    `<div class="stmt-summary">`,
    `  <div>إجمالي الإيجارات المُحصلة فعلياً في البنك: <strong>${totalCollectedBase.toFixed(3)} ر.ع</strong></div>`,
    `  <div>يُخصم: عمولة إدارة الأملاك المتفق عليها: <strong>- ${totalCommission.toFixed(3)} ر.ع</strong></div>`,
    `  <div>يُخصم: مصاريف الصيانة الموثقة بفواتير: <strong>- ${totalMaintenance.toFixed(3)} ر.ع</strong></div>`,
    `  <div style="font-size:15px;color:#047857;">صافي المبلغ المستحق للتحويل البنكي للمالك: <strong>${netTransfer.toFixed(3)} ر.ع</strong></div>`,
    `  <p style="font-size:11px;color:#475569;margin-top:6px;">ملاحظة ضريبية: ضريبة القيمة المضافة المحصلة على الوحدات التجارية (${totalVatHeld.toFixed(3)} ر.ع) معزولة في حساب الأمانات الضريبية لتوريدها لجهاز الضرائب العماني.</p>`,
    `</div>`
  ].join("\n");
}

export function renderLedger(kernel) {
  const container = document.getElementById("ledgerContainer");
  if (kernel.journal.length === 0) {
    container.innerHTML = `<p class="sub-text">لا توجد قيود تحصيل بنكي مؤكدة (CLEARED) حالياً.</p>`;
    return;
  }
  container.innerHTML = kernel.journal.map(entry => [
    `<div class="ledger-item">`,
    `  <div class="section-header-row"><strong>قيد رقم: ${entry.tx_id} | الوحدة: ${entry.unit_id}</strong><span class="sub-text">${entry.timestamp.split("T")[0]}</span></div>`,
    entry.postings.map(p => `<div class="cheque-top" style="margin-top:4px;"><span>[${p.account}] ${p.label} (${p.direction})</span><strong>${kernel.toOMR(p.amount_baisa)} ر.ع</strong></div>`).join(""),
    `</div>`
  ].join("\n")).join("");
}
