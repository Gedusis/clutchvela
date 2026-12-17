import { useId, type CSSProperties } from "react";
import { Map as MapIcon } from '@/components/icons/ClutchIcon';
import { CS2_MAPS } from "@/data/pricing";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import "./boost-controls.css";

/** Competitive maps from the same supported list used by server validation. */
export function MapSelect({value,onChange,label,id,compact=false}:{value:string;onChange:(value:string)=>void;label:string;id?:string;compact?:boolean}){
  const uid=useId(),controlId=id||uid;
  const selected=CS2_MAPS.some(map=>map.id===value)?value:CS2_MAPS[0].id;
  const artwork=(id:string)=>({'--map-image':'url("/maps/cs2/'+id+'.jpg")'} as CSSProperties);
  return <div className={`boost-map-select ${compact?"is-compact":""}`}><Label htmlFor={controlId} className={compact?"sr-only":"boost-control-label"}>{label}</Label>
    <Select value={selected} onValueChange={onChange}>
      <SelectTrigger id={controlId} className="boost-select-trigger boost-map-trigger" style={artwork(selected)}><span className="flex items-center gap-2"><MapIcon size={16} aria-hidden="true"/><SelectValue/></span></SelectTrigger>
      <SelectContent className="boost-select-content boost-map-content" position="popper">{CS2_MAPS.map(map=><SelectItem key={map.id} value={map.id} className="boost-select-item boost-map-option" style={artwork(map.id)} textValue={map.name}><span className="boost-map-name">{map.name}</span></SelectItem>)}</SelectContent>
    </Select>
  </div>;
}
