import type { Stats } from "@/hooks/useTeamStats";

// Use inline vectors so Windows and mobile browsers render the same flags.
// Region names are provided by the adjacent localized text.
const star = "M0 -1 .225 -.31 .951 -.309 .364 .118 .588 .809 0 .382 -.588 .809 -.364 .118 -.951 -.309 -.225 -.31Z";

export function RegionFlag({ region }: { region: Stats["regions"][number] }) {
  const shape = "h-4 w-6 shrink-0 rounded-[3px] ring-1 ring-foreground/15";
  if (region === "EU") {
    return <svg aria-hidden="true" className={shape} viewBox="0 0 36 24" data-region="EU">
      <rect width="36" height="24" fill="rgb(0 51 153)"/>
      <g fill="rgb(255 204 0)">
        {Array.from({ length: 12 }, (_, i) =>
          <path key={i} d={star} transform={`translate(18 12) rotate(${30*i}) translate(0 -8) rotate(${-30*i}) scale(1.65)`}/>
        )}
      </g>
    </svg>;
  }
  if (region !== "NA") return null;
  return <svg aria-hidden="true" className={shape} viewBox="0 0 117 78" data-region="NA">
    <rect width="117" height="78" fill="white"/>
    <path d="M0 3H117M0 15H117M0 27H117M0 39H117M0 51H117M0 63H117M0 75H117"
      stroke="rgb(191 10 48)" strokeWidth="6"/>
    <rect width="54" height="42" fill="rgb(0 40 104)"/>
    <g fill="white">
      {Array.from({ length: 9 }, (_, row) =>
        Array.from({ length: 6 - row%2 }, (_, column) =>
          <path key={row*6+column} d={star}
            transform={`translate(${4.5*(1+row%2)+9*column} ${4.2*(row+1)}) scale(2.2)`}/>
        )
      )}
    </g>
  </svg>;
}
