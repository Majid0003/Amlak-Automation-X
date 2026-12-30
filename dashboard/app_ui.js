import { AmlakOmanKernel } from "../kernel/double_entry_ledger.js";
import { renderUnitsAndKpis } from "./ui_cards.js";
import { renderOwnerStatement, renderLedger } from "./ui_reports.js";
import { registerMunicipalityContract } from "./ui_municipality.js";
import { recordMaintenanceInvoice } from "./ui_maintenance.js";
import { manageHandoverAndDeposit } from "./ui_handover.js";
import { setupOcrModal } from "./ui_ocr_modal.js";
import { editOfficeGovernanceSettings } from "./ui_office_settings.js";
import { exportPortfolioBackup, triggerPortfolioRestore } from "./ui_backup.js";
import { openSubscriptionPortal } from "./ui_subscription.js";

const STORAGE_KEY = "amlak_oman_portfolio_v1";
let kernel;
let rulesData;
let portfolioData;

async function initApp() {
  try {
    const rulesRes = await fetch("../plugins/oman_compliance_plugin.json");
    rulesData = await rulesRes.json();

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      portfolioData = JSON.parse(saved);
    } else {
      const dataRes = await fetch("../data/sample_portfolio.json");
      portfolioData = await dataRes.json();
      saveState();
    }

    injectDynamicToolbarButtons();
    refreshAll();
    bindEvents();
  } catch (err) {
    console.error("Initialization Error:", err);
    document.getElementById("officeName").textContent = "خطأ في تحميل البيانات — يرجى تحديث الصفحة";
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolioData));
}

function injectDynamicToolbarButtons() {
  const headerActions = document.querySelector(".header-actions");
  if (headerActions && !document.getElementById("btnOfficeSettings")) {
    const btn = document.createElement("button");
    btn.id = "btnOfficeSettings";
    btn.className = "btn btn-secondary";
    btn.style.padding = "7px 12px";
    btn.textContent = "⚙️ هوية المكتب";
    btn.onclick = () => {
      if (editOfficeGovernanceSettings(portfolioData.saas_tenant)) {
        saveState();
        refreshAll();
      }
    };
    headerActions.insertBefore(btn, headerActions.firstChild);
  }

  const trialBadge = document.getElementById("trialBadge");
  if (trialBadge) {
    trialBadge.style.cursor = "pointer";
    trialBadge.title = "اضغط لترقية وتفعيل الاشتراك";
    trialBadge.onclick = () => {
      openSubscriptionPortal(portfolioData.saas_tenant, () => {
        saveState();
        refreshAll();
      });
    };
  }

  const actionBar = document.querySelector(".action-bar");
  if (actionBar && !document.getElementById("btnExportBackup")) {
    const btnExport = document.createElement("button");
    btnExport.id = "btnExportBackup";
    btnExport.className = "btn btn-secondary";
    btnExport.textContent = "💾 حفظ نسخة احتياطية";
    btnExport.onclick = () => exportPortfolioBackup(portfolioData);

    const btnImport = document.createElement("button");
    btnImport.id = "btnImportBackup";
    btnImport.className = "btn btn-secondary";
    btnImport.textContent = "📥 استعادة نسخة";
    btnImport.onclick = () => {
      triggerPortfolioRestore((restoredData) => {
        portfolioData = restoredData;
        saveState();
        refreshAll();
      });
    };

    actionBar.appendChild(btnExport);
    actionBar.appendChild(btnImport);
  }
}

function rebuildKernel() {
  kernel = new AmlakOmanKernel(rulesData);
  portfolioData.properties.forEach((unit) => {
    const activeCheque = unit.pdc_cheques[unit.pdc_cheques.length - 1];
    const maintList = unit.maintenance_expenses || [];
    const maintSum = maintList.reduce((s, m) => s + m.amount_omr, 0);
    const invoiceRefs = maintList.map(m => m.invoice_ref).join(",") || null;

    if (activeCheque && activeCheque.status === "CLEARED") {
      kernel.recordRentOrCheque({
        txId: `TX-${unit.unit_id}-${activeCheque.cheque_no}`,
        office: portfolioData.saas_tenant,
        unit,
        chequeNo: activeCheque.cheque_no,
        maintenanceOmr: maintSum,
        invoiceRef: invoiceRefs,
        status: "CLEARED"
      });
    }

    if (unit.handover) {
      kernel.recordSecurityDeposit({
        txId: `DEP-${unit.unit_id}`,
        officeId: portfolioData.saas_tenant.office_id,
        unit,
        depositOmr: unit.handover.deposit_omr,
        handoverPhotosAttached: true
      });
    }
  });
}

function refreshAll() {
  rebuildKernel();
  const office = portfolioData.saas_tenant;
  document.getElementById("officeName").textContent = office.office_name;
  document.getElementById("officeMeta").textContent = `ترخيص الوساطة: ${office.brokerage_license_no} | ${office.wilayah}`;
  const badge = document.getElementById("trialBadge");
  if (office.subscription_tier === "PRO_ACTIVE") {
    badge.textContent = "✓ اشتراك سنوي/شهري مُفعّل (PRO)";
    badge.style.borderColor = "#10b981";
    badge.style.color = "#34d399";
  } else {
    badge.textContent = `نسخة تجريبية: متبقي ${office.trial_days_remaining} يوماً (اضغط للاشتراك)`;
  }

  renderUnitsAndKpis({
    portfolioData,
    kernel,
    onChequeAction: (idx, action) => {
      const unit = portfolioData.properties[idx];
      const chq = unit.pdc_cheques[unit.pdc_cheques.length - 1];
      if (!chq) return;
      chq.status = action === "clear" ? "CLEARED" : "BOUNCED";
      saveState();
      refreshAll();
    },
    onMunicipalAction: (idx) => {
      if (registerMunicipalityContract(portfolioData.properties[idx])) {
        saveState();
        refreshAll();
      }
    },
    onMaintenanceAction: (idx) => {
      if (recordMaintenanceInvoice(portfolioData.properties[idx])) {
        saveState();
        refreshAll();
      }
    },
    onHandoverAction: (idx) => {
      if (manageHandoverAndDeposit(portfolioData.properties[idx])) {
        saveState();
        refreshAll();
      }
    }
  });

  renderLedger(kernel);
}

function bindEvents() {
  setupOcrModal(() => {
    const start = document.getElementById("inpStartDate").value;
    const endObj = new Date(start);
    endObj.setFullYear(endObj.getFullYear() + 1);
    const rent = parseFloat(document.getElementById("inpRent").value);
    const propType = document.getElementById("inpPropType").value;

    portfolioData.properties.unshift({
      unit_id: `PROP-${100 + portfolioData.properties.length + 1}`,
      building_name: document.getElementById("inpBuilding").value,
      location: portfolioData.saas_tenant.wilayah || "السيب - محافظة مسقط",
      unit_number: document.getElementById("inpUnitNum").value,
      property_type: propType,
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
        monthly_rent_omr: rent,
        start_date: start,
        end_date: endObj.toISOString().split("T")[0],
        municipality_registered: false
      },
      pdc_cheques: [
        {
          cheque_no: `CHQ-${Math.floor(1000 + Math.random() * 9000)}`,
          bank: "بنك مسقط",
          due_date: start,
          amount_omr: propType === "COMMERCIAL" ? rent * 1.05 : rent,
          status: "SCHEDULED"
        }
      ]
    });

    saveState();
    refreshAll();
  });

  const stmtModal = document.getElementById("statementModal");
  const ownerSelect = document.getElementById("selectOwnerStatement");
  document.getElementById("btnOpenStatement").onclick = () => {
    const uniqueOwners = [...new Set(portfolioData.properties.map(u => u.owner.name))];
    ownerSelect.innerHTML = uniqueOwners.map(o => `<option value="${o}">${o}</option>`).join("");
    renderOwnerStatement(portfolioData, uniqueOwners[0]);
    stmtModal.classList.remove("hidden");
  };
  ownerSelect.onchange = () => renderOwnerStatement(portfolioData, ownerSelect.value);
  document.getElementById("btnCloseStatement").onclick = () => stmtModal.classList.add("hidden");

  const ledgerSec = document.getElementById("ledgerSection");
  document.getElementById("btnShowLedger").onclick = () => ledgerSec.classList.remove("hidden");
  document.getElementById("btnCloseLedger").onclick = () => ledgerSec.classList.add("hidden");

  document.getElementById("btnResetData").onclick = () => {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  };
}

initApp();
