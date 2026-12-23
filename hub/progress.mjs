// Upload progress: hands a file to fetch() in small pieces and reports how many bytes have gone out.
// fetch only asks for the next piece when the connection has room, so the count follows the real upload
// (give or take the network buffer), which is enough for a progress bar and a speed.

const PIECE = 256 * 1024;

/** fetch() options for sending `data` with progress. Pass the result's body and duplex to fetch; keep your own Content-Length. */
export const trackedBody = (data, onProgress, gate) => {
  let sent = 0;
  const body = new ReadableStream({
    // gate (optional) waits while the upload is paused and throws when it is cancelled, which ends the request.
    async pull(controller) {
      if (gate) await gate();
      if (sent >= data.length) { controller.close(); return; }
      const piece = data.subarray(sent, Math.min(sent + PIECE, data.length));
      sent += piece.length;
      controller.enqueue(piece);
      try { onProgress?.(sent, data.length); } catch {}
    },
  }, { highWaterMark: 0 });
  return { body, duplex: "half" };
};

/** Waits ms, checking the gate every second: a pause stretches the wait, a cancel ends it at once. */
export const wait = async (ms, gate) => {
  const end = Date.now() + (process.env.FAST_RETRY ? 10 : ms);
  while (Date.now() < end) {
    await new Promise((r) => setTimeout(r, Math.min(1000, end - Date.now())));
    if (gate) await gate();
  }
};
