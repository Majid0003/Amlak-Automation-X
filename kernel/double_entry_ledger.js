/**
 * Amlak-Automation-X | Global PropTech Kernel (Oman Edition)
 * Architecture: Multi-Tenant SaaS Microkernel + Immutable Double-Entry Ledger
 */

export class AmlakOmanKernel {
  constructor(compliancePlugin) {
    this.rules = compliancePlugin;
    this.journal = [];       // دفتر الأستاذ المزدوج غير القابل للتعديل
    this.legalNotices = [];  // سجل التبليغات القانونية الموثق زمنياً
  }

  toBaisa(omr) {
    return Math.round(omr * this.rules.currency.minor_units);
  }

  toOMR(baisa) {
    return (baisa / this.rules.currency.minor_units).toFixed(3);
  }

  // 1. فحص قفل الحوكمة والصفة القانونية للمكتب قبل تفعيل أي وحدة
  validateGovernance(office, unit) {
    if (this.rules.municipal_and_judicial_rules.require_brokerage_license && !office.brokerage_license_no) {
      throw new Error(`خطأ حوكمة: لا يمكن تفعيل الوحدة ${unit.unit_id} بدون رقم ترخيص الوساطة العقارية.`);
    }
    if (!unit.owner.management_contract_ref) {
      throw new Error(`خطأ قانوني: الوحدة ${unit.unit_id} تفتقد مرجع عقد الإدارة الموقع مع المالك.`);
    }
    return true;
  }

  // 2. تسجيل قيد تحصيل إيجار أو شيك كقيد مزدوج متوازن 100%
  recordRentOrCheque({ txId, office, unit, chequeNo = "CASH/TRANSFER", maintenanceOmr = 0, invoiceRef = null, status = "CLEARED" }) {
    this.validateGovernance(office, unit);

    if (maintenanceOmr > 0 && !invoiceRef) {
      throw new Error(`رفض محاسبي: لا يُسمح بخصم مصاريف صيانة (${maintenanceOmr} ر.ع) للوحدة ${unit.unit_id} بدون رقم فاتورة موثق.`);
    }

    const baseBaisa = this.toBaisa(unit.lease.monthly_rent_omr);
    const vatRate = this.rules.tax_rules.vat_rates[unit.property_type] || 0;
    const vatBaisa = Math.round(baseBaisa * vatRate);
    const totalCollectedBaisa = baseBaisa + vatBaisa;

    const commissionBaisa = Math.round(baseBaisa * unit.owner.commission_rate);
    const maintenanceBaisa = this.toBaisa(maintenanceOmr);
    const netOwnerBaisa = baseBaisa - commissionBaisa - maintenanceBaisa;

    const entry = {
      tx_id: txId,
      office_id: office.office_id,
      timestamp: new Date().toISOString(),
      unit_id: unit.unit_id,
      cheque_no: chequeNo,
      status,
      invoice_ref: invoiceRef,
      postings: [
        { account: "1010", direction: "DEBIT", amount_baisa: totalCollectedBaisa, label: "المستلم من المستأجر (إيجار + ضريبة)" },
        { account: "2020", direction: "CREDIT", amount_baisa: vatBaisa, label: "ضريبة القيمة المضافة 5% (جهاز الضرائب)" },
        { account: "4010", direction: "CREDIT", amount_baisa: commissionBaisa, label: "عمولة إدارة المكتب العقاري" },
        { account: "5010", direction: "CREDIT", amount_baisa: maintenanceBaisa, label: "استقطاع صيانة موثق بفاتورة" },
        { account: "2010", direction: "CREDIT", amount_baisa: netOwnerBaisa, label: "صافي أمانة المالك المستحقة" }
      ]
    };

    const debit = entry.postings.filter(p => p.direction === "DEBIT").reduce((s, p) => s + p.amount_baisa, 0);
    const credit = entry.postings.filter(p => p.direction === "CREDIT").reduce((s, p) => s + p.amount_baisa, 0);

    if (debit !== credit) {
      throw new Error(`خلل في توازن القيد ${txId}: المدين (${debit}) لا يساوي الدائن (${credit})`);
    }

    Object.freeze(entry);
    this.journal.push(entry);
    return entry;
  }

  // 3. تسجيل أمانة التأمين في حساب مستقل (2040) مع محضر التسليم المصور
  recordSecurityDeposit({ txId, officeId, unit, depositOmr, handoverPhotosAttached = false }) {
    const depositBaisa = this.toBaisa(depositOmr);
    const entry = {
      tx_id: txId,
      office_id: officeId,
      timestamp: new Date().toISOString(),
      unit_id: unit.unit_id,
      type: "SECURITY_DEPOSIT_ESCROW",
      handover_photos_verified: handoverPhotosAttached,
      postings: [
        { account: "1010", direction: "DEBIT", amount_baisa: depositBaisa, label: "استلام مبلغ التأمين" },
        { account: "2040", direction: "CREDIT", amount_baisa: depositBaisa, label: "أمانات مبالغ التأمين والضمان" }
      ]
    };
    Object.freeze(entry);
    this.journal.push(entry);
    return entry;
  }

  // 4. التدقيق القانوني الشامل للوحدة (مهلة البلدية 30 يوماً + إنذار الإخلاء 100 يوم)
  runJudicialAudit(unit, todayStr = "2026-12-29") {
    const today = new Date(todayStr);
    const start = new Date(unit.lease.start_date);
    const end = new Date(unit.lease.end_date);

    const daysSinceStart = Math.floor((today - start) / (1000 * 60 * 60 * 24));
    const daysToRegister = this.rules.municipal_and_judicial_rules.registration_grace_days - daysSinceStart;
    const daysUntilExpiry = Math.floor((end - today) / (1000 * 60 * 60 * 24));

    const annualRent = unit.lease.monthly_rent_omr * 12;
    const municipalFee = annualRent * this.rules.municipal_and_judicial_rules.registration_fee_rate;

    const alerts = [];
    if (!unit.lease.municipality_registered) {
      alerts.push(
        daysToRegister >= 0
          ? `تنبيه بلدي: متبقي ${daysToRegister} يوماً لتسجيل العقد ودفع رسم 3% (${this.toOMR(this.toBaisa(municipalFee))} ر.ع) لتجنب الغرامة.`
          : `مخالفة بلدية حرجة: انتهت مهلة الـ 30 يوماً منذ ${Math.abs(daysToRegister)} يوماً — يجب التوثيق فوراً لحماية حق التقاضي.`
      );
    }

    if (daysUntilExpiry <= this.rules.municipal_and_judicial_rules.eviction_early_warning_days && daysUntilExpiry >= 90) {
      alerts.push(`إنذار قانوني مبكر: متبقي ${daysUntilExpiry} يوماً على نهاية العقد — يجب توجيه إخطار عدم التجديد/الإخلاء قبل الوصول لحد الـ 90 يوماً.`);
    }

    return {
      unit_id: unit.unit_id,
      municipal_fee_omr: this.toOMR(this.toBaisa(municipalFee)),
      days_until_expiry: daysUntilExpiry,
      alerts
    };
  }
}
