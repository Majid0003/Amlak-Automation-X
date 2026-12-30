export function recordMaintenanceInvoice(unit) {
  const amountStr = window.prompt(
    `تسجيل فاتورة صيانة موثقة على حساب المالك\n` +
    `الوحدة: ${unit.building_name} - ${unit.unit_number}\n` +
    `المالك: ${unit.owner.name}\n\n` +
    `أدخل مبلغ الصيانة بالريال العماني (مثال: 15.500):`,
    "15.000"
  );

  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) return false;

  const invoiceRef = window.prompt(
    `قيد حوكمة: لا يُعتمد خصم الصيانة من المالك إلا برقم فاتورة موثق.\nأدخل رقم الفاتورة / الإيصال الضريبي:`,
    "INV-OM-2026-"
  );

  if (!invoiceRef || invoiceRef.trim().length < 4) return false;

  const note = window.prompt("وصف مختصر لأعمال الصيانة (مثال: صيانة مكيف سبليت):", "صيانة عامة للوحدة") || "صيانة موثقة";

  if (!unit.maintenance_expenses) unit.maintenance_expenses = [];
  unit.maintenance_expenses.push({
    invoice_ref: invoiceRef.trim(),
    amount_omr: amount,
    note: note.trim(),
    date: "2026-12-30"
  });

  return true;
}
