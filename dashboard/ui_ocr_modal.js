import {
  extractOmanDocumentSample,
  analyzeOmanDocumentImage,
  promptAndSaveOcrKey,
  getSavedOcrKey
} from "./vision_ocr.js";

export function setupOcrModal(onCreateUnit) {
  const modal = document.getElementById("ocrModal");
  const uploadZone = document.querySelector(".ocr-upload-zone");

  const realOcrBar = document.createElement("div");
  realOcrBar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;";
  realOcrBar.innerHTML = [
    `<button type="button" class="btn btn-primary" id="btnRunRealOcr" style="flex:2;">⚡ قراءة سريعة للصورة</button>`,
    `<button type="button" class="btn btn-secondary" id="btnSetOcrKey" style="flex:1;">⚙️ مفتاح API</button>`
  ].join("");
  uploadZone.insertBefore(realOcrBar, document.getElementById("btnSimulateOcr"));

  const statusMsg = document.createElement("small");
  statusMsg.className = "sub-text";
  statusMsg.textContent = getSavedOcrKey()
    ? "✓ القارئ السريع مُفعّل (يضغط الصور تلقائياً لسرعة فائقة)."
    : "أدخل مفتاح Gemini API لقراءة الصور الحقيقية، أو استخدم المحاكاة بالأسفل.";
  uploadZone.appendChild(statusMsg);

  document.getElementById("btnOpenOcr").onclick = () => modal.classList.remove("hidden");
  document.getElementById("btnCloseOcr").onclick = () => modal.classList.add("hidden");

  document.getElementById("btnSetOcrKey").onclick = () => {
    if (promptAndSaveOcrKey()) {
      statusMsg.textContent = "✓ تم حفظ المفتاح في هاتفك بنجاح.";
      statusMsg.style.color = "#10b981";
    }
  };

  const btnRun = document.getElementById("btnRunRealOcr");
  btnRun.onclick = async () => {
    const file = document.getElementById("docFileInput").files?.[0];
    if (!file) {
      window.alert("اختر صورة السند أو الكروكي أولاً.");
      return;
    }
    btnRun.disabled = true;
    btnRun.textContent = "⏳ جاري الضغط والقراءة...";
    try {
      const extracted = await analyzeOmanDocumentImage(file);
      if (extracted.building_name) document.getElementById("inpBuilding").value = extracted.building_name;
      if (extracted.unit_number) document.getElementById("inpUnitNum").value = extracted.unit_number;
      if (extracted.property_type) document.getElementById("inpPropType").value = extracted.property_type;
      if (extracted.owner_name) document.getElementById("inpOwner").value = extracted.owner_name;
      if (extracted.tenant_name) document.getElementById("inpTenant").value = extracted.tenant_name;
      if (extracted.monthly_rent_omr) document.getElementById("inpRent").value = extracted.monthly_rent_omr;
      statusMsg.textContent = "✓ تم استخراج البيانات في ثوانٍ! راجعها ثم اضغط اعتماد.";
      statusMsg.style.color = "#10b981";
    } catch (err) {
      statusMsg.textContent = `⚠️ ${err.message}`;
      statusMsg.style.color = "#f43f5e";
    } finally {
      btnRun.disabled = false;
      btnRun.textContent = "⚡ قراءة سريعة للصورة";
    }
  };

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
    onCreateUnit();
    modal.classList.add("hidden");
  };
}
