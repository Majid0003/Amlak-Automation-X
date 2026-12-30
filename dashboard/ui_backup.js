export function exportPortfolioBackup(portfolioData) {
  const payload = {
    backup_version: "1.0",
    exported_at: new Date().toISOString(),
    office_id: portfolioData.saas_tenant.office_id,
    data: portfolioData
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  const dateTag = new Date().toISOString().split("T")[0];
  a.href = url;
  a.download = `amlak-oman-backup-${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function triggerPortfolioRestore(onSuccess) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";

  input.onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const restored = parsed.data || parsed;
        if (!restored.saas_tenant || !Array.isArray(restored.properties)) {
          throw new Error("ملف النسخة الاحتياطية غير صالح أو تالف.");
        }
        onSuccess(restored);
        window.alert("✓ تم استعادة بيانات المحفظة العقارية بنجاح!");
      } catch (err) {
        window.alert(`⚠️ تعذر الاستيراد: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  input.click();
}
