// Copy button for the quick start commands
{
  const b = document.getElementById('copy');
  b?.addEventListener('click', async () => {
    const text = document.getElementById('cmd').innerText.replace(/\s+#.*$/gm, '');
    try { await navigator.clipboard.writeText(text); const t = b.textContent; b.textContent = b.dataset.done; setTimeout(() => (b.textContent = t), 1600); } catch {}
  });
}
