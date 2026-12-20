// Shown once on the reader's device, before its microphone is used for the
// first time.
export function GrownUpConsent({
  readerName,
  action,
  onAgree,
}: {
  readerName: string;
  action: string;
  onAgree: () => void;
}) {
  return (
    <div className="rounded-xl border-2 border-ink bg-card p-6">
      <p className="text-xl font-extrabold">For a grown-up, before the microphone turns on</p>
      <ul className="mt-3 grid list-disc gap-2 pl-5 text-soft">
        <li>
          While {readerName} reads, their voice goes to AssemblyAI, a speech-to-text service, so each word can light
          up. Listening stops after a minute of quiet.
        </li>
        <li>
          When you turn on talking or the camera, your voices and faces go straight between your devices. The camera is
          off until you turn it on.
        </li>
        <li>
          Read To Me records no audio. It saves only the place in the story and a short reading summary for your
          family's reading room.
        </li>
      </ul>
      <button className="mt-5 h-14 rounded-xl bg-pink px-6 text-lg font-bold text-white" onClick={onAgree}>
        I'm a grown-up. {action}
      </button>
    </div>
  );
}
