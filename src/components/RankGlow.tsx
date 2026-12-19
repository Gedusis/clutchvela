import type {CSSProperties} from "react";
import "./rank-glow.css";
// The existing icon alpha (or the rating plate clip) supplies every glow silhouette.
export const RankGlow = ({image,premier}:{image?:string;premier:boolean}) => <span aria-hidden="true" className={'bundle-silhouette'+(premier?' bundle-silhouette-plate':'')} style={{'--rank-mask':image?'url('+JSON.stringify(image)+')':'none'} as CSSProperties}>
  {[0,1,2].map(index=><i key={index} className={'bundle-silhouette-layer bundle-silhouette-layer-'+index}><b/></i>)}
  <i className="bundle-silhouette-light"><b/></i><i className="bundle-silhouette-backing"><b/></i>
</span>;

