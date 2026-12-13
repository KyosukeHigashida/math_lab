if (new URLSearchParams(location.search).get("from") === "permanent") {
  for (const link of document.querySelectorAll("a.back, a[data-catalog-link]")) {
    link.href = "../../permanent.html";
    link.textContent = link.matches(".back") ? "← 常設展に戻る" : "常設展";
  }
}
