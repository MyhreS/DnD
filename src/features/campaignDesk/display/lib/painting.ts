/** Fetch public art in the workshop. The disconnected session screen can only display
 * local blobs and never needs cookies, campaign URLs or a network policy. */
export function paint(host: HTMLElement, asset: string, property: string) {
  const load = new AbortController();
  let url: string | undefined;
  void fetch(asset, {
    signal: load.signal, credentials: "omit", referrerPolicy: "no-referrer",
  }).then(async response => {
    if (!response.ok) return;
    const image = await response.blob();
    if (load.signal.aborted || !host.isConnected) return;
    url = URL.createObjectURL(image);
    host.style.setProperty(property, 'url("' + url + '")');
  }).catch(() => { /* Keep the dark background if the artwork is offline. */ });
  return () => {
    load.abort();
    host.style.removeProperty(property);
    if (url) URL.revokeObjectURL(url);
  };
}
