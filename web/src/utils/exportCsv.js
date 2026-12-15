/**
 * Download rows as an Excel-compatible UTF-8 BOM CSV file.
 * Optionally opens a backend streaming export endpoint directly.
 */
export function downloadCsvRows(filename, headers, rows) {
  const escape = (val) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };
  const headerLine = headers.map(escape).join(",");
  const bodyLines = (rows || []).map((row) =>
    (Array.isArray(row) ? row : headers.map((_, idx) => row?.[idx] ?? ""))
      .map(escape)
      .join(",")
  );
  const csvContent = "\uFEFF" + [headerLine, ...bodyLines].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadApiCsv(apiClient, endpoint, params = {}, fallbackFilename = "export.csv") {
  const response = await apiClient.get(endpoint, {
    params,
    responseType: "blob",
  });
  const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const disposition = response.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
  const resolvedName = match ? match[1].replace(/['"]/g, "") : fallbackFilename;
  link.download = resolvedName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
