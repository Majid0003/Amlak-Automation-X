export function manageHandoverAndDeposit(unit) {
  const deposit = unit.lease.security_deposit_omr || unit.lease.monthly_rent_omr;

  if (!unit.handover) {
    const elec = window.prompt(
      `محضر استلام وحدة وأمانة تأمين (${deposit.toFixed(3)} ر.ع)\n` +
      `الوحدة: ${unit.building_name} - ${unit.unit_number}\n\n` +
      `1. أدخل قراءة عداد الكهرباء (نماء) عند الاستلام:`,
      "14520"
    );
    if (!elec) return false;

    const water = window.prompt("2. أدخل قراءة عداد الماء عند الاستلام:", "840");
    if (!water) return false;

    const keys = window.prompt("3. عدد المفاتيح المسلمة وحالة الوحدة:", "3 مفاتيح أصلية - حالة ممتازة");
    if (!keys) return false;

    unit.handover = {
      status: "CHECKED_IN",
      deposit_omr: deposit,
      elec_in: elec.trim(),
      water_in: water.trim(),
      keys_note: keys.trim(),
      check_in_date: "2026-12-30",
      deduction_omr: 0,
      refund_omr: deposit
    };
    return true;
  }

  const dmgStr = window.prompt(
    `محضر تسليم وإخلاء وحدة (تصفية أمانة التأمين: ${unit.handover.deposit_omr.toFixed(3)} ر.ع)\n` +
    `قراءة الكهرباء عند الدخول: ${unit.handover.elec_in} | الماء: ${unit.handover.water_in}\n\n` +
    `أدخل قيمة خصم التلفيات أو فواتير الكهرباء/الماء المتبقية (0 إذا كانت سليمة):`,
    "0.000"
  );

  const deduction = parseFloat(dmgStr);
  if (isNaN(deduction) || deduction < 0) return false;

  const refund = Math.max(0, unit.handover.deposit_omr - deduction);
  unit.handover.status = "CHECKED_OUT";
  unit.handover.deduction_omr = deduction;
  unit.handover.refund_omr = refund;
  unit.handover.check_out_date = "2026-12-30";

  window.alert(
    `تم اعتماد محضر التسليم وتصفية التأمين:\n` +
    `• أمانة التأمين: ${unit.handover.deposit_omr.toFixed(3)} ر.ع\n` +
    `• المستقطع للتلفيات/الفواتير: ${deduction.toFixed(3)} ر.ع\n` +
    `• صافي المسترد للمستأجر: ${refund.toFixed(3)} ر.ع`
  );
  return true;
}
