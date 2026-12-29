export function openLocalCamera(
  acquire: () => Promise<MediaStream>,
  attach: (stream: MediaStream) => void,
  unavailable: () => void,
) {
  let closed = false;
  let active: MediaStream | undefined;
  const stop = (stream: MediaStream) => stream.getTracks().forEach(track => track.stop());
  void Promise.resolve().then(async () => {
    if (closed) return;
    const stream = await acquire();
    if (closed) { stop(stream); return; }
    active = stream;
    attach(stream);
  }).catch(() => { if (!closed) unavailable(); });
  return () => { closed = true; if (active) stop(active); };
}
