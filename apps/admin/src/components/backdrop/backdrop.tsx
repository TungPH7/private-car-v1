// ADM-SET01.18: the fixed layer behind every glass surface, the wall gradient and five glowing orbs. Their colours come
// from the --wall and --orb-* tokens, so the light, dark and holiday themes change them without touching this markup.
const ORB_MODIFIERS = ['1', '2', '3', '4', '5'] as const;

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      {ORB_MODIFIERS.map((modifier) => (
        <span key={modifier} className={`backdrop__orb backdrop__orb--${modifier}`} />
      ))}
    </div>
  );
}
