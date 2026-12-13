import { useEffect, useRef, useState } from 'react';

const SCAN_EVERY_MS = 250;
/** A code is only sent again after it has been out of view this long. */
const REPEAT_AFTER_MS = 4000;

/** Reads QR codes from the camera and hands each one to onCode. */
export function QrScanner({ onCode }: { onCode: (code: string) => void }) {
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  // Kept in a ref so that a new callback doesn't restart the camera.
  const send = useRef(onCode);
  send.current = onCode;

  useEffect(() => {
    if (!on) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let last = { code: '', at: 0 };

    async function start() {
      const [{ default: jsQR }, camera] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }),
      ]);
      if (stopped) return camera.getTracks().forEach((t) => t.stop());
      stream = camera;
      const view = video.current!;
      view.srcObject = camera;
      await view.play();
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true })!;

      timer = window.setInterval(() => {
        if (!view.videoWidth) return;
        canvas.width = view.videoWidth;
        canvas.height = view.videoHeight;
        context.drawImage(view, 0, 0);
        const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(data, width, height)?.data;
        if (!found) return;
        const stillThere = found === last.code && Date.now() - last.at < REPEAT_AFTER_MS;
        // Each sighting restarts the wait, so a ticket left in view is sent only once.
        last = { code: found, at: Date.now() };
        if (stillThere) return;
        send.current(found);
      }, SCAN_EVERY_MS);
    }

    start().catch(() => {
      setProblem('Could not open the camera. Check the permission, or type the code instead.');
      setOn(false);
    });
    return () => {
      stopped = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [on]);

  function toggle() {
    setProblem(null);
    // Browsers only offer the camera on HTTPS or localhost.
    if (!on && !navigator.mediaDevices?.getUserMedia) {
      setProblem('This browser can only use the camera on a secure (https) page. Type the code instead.');
      return;
    }
    setOn((o) => !o);
  }

  return (
    <div className="scanner">
      <button type="button" className="btn btn-primary" onClick={toggle}>
        {on ? 'Stop camera' : 'Scan with camera'}
      </button>
      {on && <video ref={video} className="scanner-view" muted playsInline aria-label="Camera view" />}
      {problem && (
        <p className="field-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
