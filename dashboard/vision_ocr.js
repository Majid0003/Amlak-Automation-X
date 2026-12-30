const OCR_KEY_STORAGE = "amlak_gemini_api_key";

export function getSavedOcrKey() {
  return localStorage.getItem(OCR_KEY_STORAGE) || "";
}

export function promptAndSaveOcrKey() {
  const current = getSavedOcrKey();
  const key = window.prompt(
    "إعداد القارئ الذكي فائق السرعة (Gemini Flash)\n" +
    "يُحفظ المفتاح في ذاكرة هاتفك فقط لحمايته ولا يُرفع إلى GitHub.\n\n" +
    "أدخل مفتاح Gemini API:",
    current
  );
  if (key && key.trim().length > 10) {
    localStorage.setItem(OCR_KEY_STORAGE, key.trim());
    return true;
  }
  return false;
}

export function extractOmanDocumentSample() {
  return {
    building_name: "بناية الخوض السكنية التجارية (قطعة 412)",
    unit_number: "معرض رقم 2 - الواجهة الأمامية",
    property_type: "COMMERCIAL",
    owner_name: "خالد بن ناصر السيابي",
    management_contract_ref: "MGT-2026-108",
    tenant_name: "شركة مسقط للخدمات اللوجستية ش.م.م",
    tenant_phone: "96895544332",
    monthly_rent_omr: 550.000,
    start_date: "2026-12-30"
  };
}

function compressImageOnMobile(file, maxDim = 1024, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      resolve(dataUrl.split(",")[1]);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("تعذر قراءة ملف الصورة على الهاتف."));
    };
    img.src = url;
  });
}

export async function analyzeOmanDocumentImage(file) {
  const apiKey = getSavedOcrKey();
  if (!apiKey) {
    throw new Error("أدخل مفتاح API أولاً من زر (⚙️ مفتاح API).");
  }

  const compressedBase64 = await compressImageOnMobile(file);
  const promptText =
    "أنت خبير توثيق عقاري في سلطنة عُمان. استخرج البيانات من هذه الصورة (سند ملكية، كروكي، بطاقة مدنية، أو سجل تجاري) بصيغة JSON فقط بدون أي شرح:\n" +
    '{"building_name":"اسم البناية أو رقم القطعة والمربع والولاية","unit_number":"رقم الوحدة أو الاستعمال","property_type":"COMMERCIAL للتجاري/الصناعي، و RESIDENTIAL للسكني","owner_name":"اسم المالك","tenant_name":"اسم المستأجر أو الشركة","monthly_rent_omr":0}';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const apiHost = ["generativelanguage", "googleapis", "com"].join(".");
    const apiPath = "/v1beta/models/gemini-2.5-flash:generateContent?key=";
    const endpoint = `https://${apiHost}${apiPath}${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: promptText },
            { inline_data: { mime_type: "image/jpeg", data: compressedBase64 } }
          ]
        }]
      })
    });

    clearTimeout(timeoutId);
    if (!res.ok) throw new Error("تأكد من صحة مفتاح API أو اتصال الإنترنت.");

    const data = await res.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const cleanJson = rawText.replace(/```json|```/g, "").trim();
    return JSON.parse(cleanJson);
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      throw new Error("انتهت مهلة الاتصال (15 ثانية) — يرجى المحاولة مجدداً.");
    }
    throw err;
  }
}
