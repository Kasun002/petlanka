/**
 * Saves a file without ever showing it: an uploaded "PDF" may hold HTML, and a blob URL opened as a page
 * would run it on this origin. So the type is replaced and the link only downloads.
 */
export function downloadFile(content: Blob, name: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers start the download after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
