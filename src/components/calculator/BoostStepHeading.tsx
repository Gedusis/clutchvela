export function BoostStepHeading({ number, title }: { number: number; title: string }) {
  return <div className="boost-step-heading"><span aria-hidden="true">{String(number).padStart(2,"0")}</span><h2 id={`boost-step-title-${number}`}>{title}</h2></div>;
}
