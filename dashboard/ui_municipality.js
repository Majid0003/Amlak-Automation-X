export function registerMunicipalityContract(unit) {
  const annualRent = unit.lease.monthly_rent_omr * 12;
  const feeOmr = (annualRent * 0.03).toFixed(3);
  const portal = unit.location.includes("مسقط") || unit.location.includes("السيب")
    ? "منصة أنجز (بلدية مسقط)"
    : "منصة تنمية (البلديات الإقليمية)";

  const receipt = window.prompt(
    `توثيق العقد في ${portal}\n` +
    `الوحدة: ${unit.building_name} - ${unit.unit_number}\n` +
    `رسم البلدية المستحق (3% سنوياً): ${feeOmr} ر.ع\n\n` +
    `أدخل رقم إيصال البلدية الرسمي لإغلاق التنبيه القانوني:`,
    "ANJAZ-2026-"
  );

  if (!receipt || receipt.trim().length < 4) return false;

  unit.lease.municipality_registered = true;
  unit.lease.municipal_receipt_no = receipt.trim();
  unit.lease.municipal_portal = portal;
  return true;
}
