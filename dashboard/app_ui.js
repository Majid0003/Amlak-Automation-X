import { AmlakOmanKernel } from "../kernel/double_entry_ledger.js";
import { extractOmanDocumentSample } from "./vision_ocr.js";

let kernel;
let portfolioData;

async function initApp() {
  try {
    const [rulesRes, dataRes] = await Promise.all([
      fetch("../plugins/oman_compliance_plugin.json"),
      fetch("../data/sample_portfolio.json")
    ]);

    const rules = await rulesRes.json();
    portfolioData = await dataRes.json();
    kernel = new AmlakOmanKernel(rules);

    // توليد القيود المحاسبية الأولية من بيانات الشيكات
    portfolioData.properties.forEach((unit, idx) => {
      const latestCheque = unit.pdc_cheques[0];
      kernel.recordRentOrCheque({
        txId: `TX-INIT-${idx + 1}`,
        office: portfolioData.saas_tenant,
        unit,
        chequeNo: latestCheque ? latestCheque.cheque_no : "CASH",
        status: latestCheque ? latestCheque.status : "CLEARED"
      });
    });

    renderHeader();
    renderDashboard();
    bindEvents();
  } catch (err) {
    console.error("Initialization Error:", err);
    document.getElementById("officeName").textContent = "يرجى فتح المنصة عبر خادم محلي أو GitHub Pages";
  }
}

function renderHeader() {
  const office = portfolioData.saas_tenant;
  document.getElementById("officeName").textContent = office.office_name;
  document.getElementById("officeMeta").textContent =
    `ترخيص الوساطة: ${office.brokerage_license_no} | ${office.wilayah}`;
  document.getElementById("trialBadge").textContent =
    `نسخة تجريبية: متبقي ${office.trial_days_remaining} يوماً`;
}

function renderDashboard() {
  const unitsContainer = document.getElementById("unitsContainer");
  unitsContainer.innerHTML = "";

  let totalRent = 0;
  let totalVat = 0;
  let totalCommission = 0;
  let totalAlerts = 0;

  portfolioData.properties.forEach((unit) => {
    const rent = unit.lease.monthly_rent_omr;
    const vat = unit.property_type === "COMMERCIAL" ? rent * 0.05 : 0;
    const commission = rent * unit.owner.commission_rate;
    const netOwner = rent - commission;

    totalRent += rent;
    totalVat += vat;
    totalCommission += commission;

    const audit = kernel.runJudicialAudit(unit, "2026-12-29");
    const bouncedCheque = unit.pdc_cheques.find(c => c.status === "BOUNCED");
    if (bouncedCheque) {
      audit.alerts.unshift(`شيك مرتجع (${bouncedCheque.cheque_no} - ${bouncedCheque.bank}): مبلغ ${bouncedCheque.amount_omr.toFixed(3)} ر.ع مستحق فوراً!`);
    }

    totalAlerts += audit.alerts.length;

    const latestCheque = unit.pdc_cheques[unit.pdc_cheques.length - 1];
    const waText = encodeURIComponent(
      `السلام عليكم ${unit.tenant.name}،\nنود تذكيركم من (${portfolioData.saas_tenant.office_name}) بخصوص ${unit.unit_number} في ${unit.building_name}.\nالمبلغ المستحق شامل الضريبة: ${(rent + vat).toFixed(3)} ر.ع.\nرقم الشيك: ${latestCheque ? latestCheque.cheque_no : "-"}.\nشاكرين تعاونكم.`
    );

    const card = document.createElement("div");
    card.className = `unit-card glass-card ${audit.alerts.length > 0 ? "has-alert" : ""}`;
    card.innerHTML = `
      <div class="unit-header">
        <div>
          <h3>${unit.building_name}</h3>
          <p class="sub-text">${unit.unit_number} • ${unit.location}</p>
        </div>
        <span class="tag ${unit.property_type === "COMMERCIAL" ? "tag-commercial" : "tag-residential"}">
          ${unit.property_type === "COMMERCIAL" ? "تجاري (5% VAT)" : "سكني (معفى 0%)"}
        </span>
      </div>

      <div class="finance-box">
        <div>الإيجار الأساسي: <strong>${rent.toFixed(3)} ر.ع</strong></div>
        <div>الضريبة (5%): <strong>${vat.toFixed(3)} ر.ع</strong></div>
        <div>عمولة المكتب: <strong class="text-emerald">${commission.toFixed(3)} ر.ع</strong></div>
        <div>صافي المالك: <strong>${netOwner.toFixed(3)} ر.ع</strong></div>
      </div>

      <div class="cheque-row">
        <span>المالك: ${unit.owner.name}</span>
        <span>رسم البلدية (3%): ${audit.municipal_fee_omr} ر.ع</span>
      </div>

      ${
        latestCheque
          ? `<div class="cheque-row">
              <span>الشيك: <strong>${latestCheque.cheque_no}</strong> (${latestCheque.bank})</span>
              <span>${latestCheque.due_date} • <strong>${latestCheque.status}</strong></span>
            </div>`
          : ""
      }

      ${
        audit.alerts.length > 0
          ? audit.alerts.map(a => `<div class="alert-banner">⚠️ ${a}</div>`).join("")
          : `<div class="ok-banner">✓ العقد موثق في البلدية ومطابق للاشتراطات القانونية</div>`
      }

      <div class="card-actions">
        <a class="btn-wa" href="https://whatsapp.com{unit.tenant.phone}&text=${waText}" target="_blank" rel="noopener">
          إرسال مطالبة / تذكير عبر واتساب
        </a>
      </div>
    `;
    unitsContainer.appendChild(card);
  });

  document.getElementById("kpiTotalRent").textContent = `${totalRent.toFixed(3)} ر.ع`;
  document.getElementById("kpiTotalVat").textContent = `${totalVat.toFixed(3)} ر.ع`;
  document.getElementById("kpiOfficeCommission").textContent = `${totalCommission.toFixed(3)} ر.ع`;
  document.getElementById("kpiLegalAlerts").textContent = totalAlerts;

  renderLedger();
}

function renderLedger() {
  const container = document.getElementById("ledgerContainer");
  container.innerHTML = kernel.journal.map(entry => `
    <div class="ledger-item">
      <div class="section-header-row">
        <strong>قيد رقم: ${entry.tx_id} | الوحدة: ${entry.unit_id}</strong>
        <span class="sub-text">${entry.timestamp.split("T")[0]}</span>
      </div>
      ${entry.postings.map(p => `
        <div class="cheque-row" style="margin-top:4px;">
          <span>[${p.account}] ${p.label} (${p.direction})</span>
          <strong>${kernel.toOMR(p.amount_baisa)} ر.ع</strong>
        </div>
      `).join("")}
    </div>
  `).join("");
}

function bindEvents() {
  const modal = document.getElementById("ocrModal");
  document.getElementById("btnOpenOcr").onclick = () => modal.classList.remove("hidden");
  document.getElementById("btnCloseOcr").onclick = () => modal.classList.add("hidden");

  document.getElementById("btnSimulateOcr").onclick = () => {
    const sample = extractOmanDocumentSample();
    document.getElementById("inpBuilding").value = sample.building_name;
    document.getElementById("inpUnitNum").value = sample.unit_number;
    document.getElementById("inpPropType").value = sample.property_type;
    document.getElementById("inpOwner").value = sample.owner_name;
    document.getElementById("inpMgtRef").value = sample.management_contract_ref;
    document.getElementById("inpTenant").value = sample.tenant_name;
    document.getElementById("inpPhone").value = sample.tenant_phone;
    document.getElementById("inpRent").value = sample.monthly_rent_omr;
    document.getElementById("inpStartDate").value = sample.start_date;
  };

  document.getElementById("newUnitForm").onsubmit = (e) => {
    e.preventDefault();
    const start = document.getElementById("inpStartDate").value;
    const endObj = new Date(start);
    endObj.setFullYear(endObj.getFullYear() + 1);

    const newUnit = {
      unit_id: `PROP-${100 + portfolioData.properties.length + 1}`,
      building_name: document.getElementById("inpBuilding").value,
      location: "السيب - محافظة مسقط",
      unit_number: document.getElementById("inpUnitNum").value,
      property_type: document.getElementById("inpPropType").value,
      owner: {
        id: "OWN-NEW",
        name: document.getElementById("inpOwner").value,
        commission_rate: 0.05,
        management_contract_ref: document.getElementById("inpMgtRef").value
      },
      tenant: {
        name: document.getElementById("inpTenant").value,
        phone: document.getElementById("inpPhone").value
      },
      lease: {
        monthly_rent_omr: parseFloat(document.getElementById("inpRent").value),
        start_date: start,
        end_date: endObj.toISOString().split("T")[0],
        municipality_registered: false
      },
      pdc_cheques: []
    };

    kernel.recordRentOrCheque({
      txId: `TX-${Date.now()}`,
      office: portfolioData.saas_tenant,
      unit: newUnit,
      chequeNo: "CHQ-NEW-01",
      status: "SCHEDULED"
    });

    portfolioData.properties.unshift(newUnit);
    modal.classList.add("hidden");
    renderDashboard();
  };

  const ledgerSec = document.getElementById("ledgerSection");
  document.getElementById("btnShowLedger").onclick = () => ledgerSec.classList.remove("hidden");
  document.getElementById("btnCloseLedger").onclick = () => ledgerSec.classList.add("hidden");
}

initApp();
